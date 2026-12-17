import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import type { AddressInfo } from 'node:net';
import { createApiApp, type ApiDriveAdapter } from './apiApp';
import { GalleryServerStore } from './store';
import type { VerifiedFirebaseToken } from './firebaseAuth';
import type { AppSettings } from '../src/types/gallery';
import { createDefaultDesignConfig } from '../src/utils/galleryUtils';
import { createDefaultBrandingConfig } from '../src/utils/brandingEngine';

// Valid minimal 1x1 PNG (68 bytes)
const VALID_PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082',
  'hex',
);

// Valid minimal JPEG header + EOI
const VALID_JPEG_BYTES = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);

// Valid minimal RIFF/WEBP header
const VALID_WEBP_BYTES = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x14, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
  0x08, 0x00, 0x00, 0x00, 0x30, 0x01, 0x00, 0x9d,
  0x01, 0x2a, 0x01, 0x00,
]);

async function createBrandingTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-brand-test-'));
  const tmpFile = path.join(tmpDir, 'store.json');
  const store = new GalleryServerStore(tmpFile);

  const nowSec = Math.floor(Date.now() / 1000);
  const tokens: Record<string, VerifiedFirebaseToken> = {
    'tok-alice': {
      uid: 'uid-alice',
      email: 'alice@studio-a.com',
      emailVerified: true,
      fullName: 'Alice Studio',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-bob': {
      uid: 'uid-bob',
      email: 'bob@studio-b.com',
      emailVerified: true,
      fullName: 'Bob Studio',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
  };

  const mockDrive: ApiDriveAdapter = {
    getStatus() {
      return {
        configured: true,
        mode: 'service_account',
        serviceAccountEmailMasked: 'svc***@project.iam.gserviceaccount.com',
        lastError: null,
        setupSteps: [],
      };
    },
    async getFolderOwnershipInfo(folderId: string) {
      return {
        folderId,
        folderName: 'Studio Event Folder',
        ownerEmails: ['alice@studio-a.com', 'bob@studio-b.com'],
        description: '',
        mimeType: 'application/vnd.google-apps.folder',
        trashed: false,
      };
    },
    async validateAndListFolder(folderId: string) {
      return {
        folderId,
        folderName: 'Studio Event Folder',
        files: [
          {
            driveFileId: 'driveFile001',
            filename: 'EVENT_001.jpg',
            mimeType: 'image/jpeg',
            width: 1600,
            height: 1066,
            sizeBytes: 1_200_000,
            takenAt: new Date().toISOString(),
          },
        ],
        unsupportedFiles: [],
      };
    },
    async primeFolderThumbnailLinks() {},
    getCachedThumbnailLink() {
      return null;
    },
    async fetchThumbnailBuffer() {
      return { buffer: VALID_JPEG_BYTES, contentType: 'image/jpeg' };
    },
    async streamOriginalFile(fileId: string) {
      return {
        stream: Readable.from([VALID_JPEG_BYTES]),
        contentType: 'image/jpeg',
        filename: `${fileId}.jpg`,
      };
    },
  };

  const app = createApiApp({
    store,
    drive: mockDrive,
    verifyIdToken: async (raw) => (raw && tokens[raw] ? tokens[raw] : null),
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    store,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

async function createOwnedGallery(
  baseUrl: string,
  token: string,
  title: string,
  slug: string,
  folderId: string,
) {
  // Bootstrap user first
  await fetch(`${baseUrl}/api/workspace/bootstrap`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  // Verify Drive folder ownership
  const verifyRes = await fetch(`${baseUrl}/api/drive/verify-folder`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ folderUrl: `https://drive.google.com/drive/folders/${folderId}` }),
  });
  assert.equal(verifyRes.status, 200);

  const baseSettings: AppSettings = {
    businessName: 'Initial Gallery Name',
    logoText: 'INITIAL',
    logoUrl: '',
    contactEmail: '',
    websiteUrl: '',
    facebookUrl: '',
    messengerUrl: '',
    footerMessage: '',
    publicBaseUrl: '',
    defaultExpirationDays: 90,
    defaultAllowIndividualDownload: true,
    defaultAllowBulkDownload: true,
    defaultTheme: 'light',
    defaultBackgroundColor: '#FFFFFF',
    defaultAccentColor: '#7020F8',
    defaultHeadingFont: 'Cormorant Garamond',
    defaultBodyFont: 'Manrope',
    hidePlatformAttribution: false,
    maxZipFiles: 100,
    maxZipMb: 500,
  };
  const defaultCfg = createDefaultDesignConfig(baseSettings);
  const createRes = await fetch(`${baseUrl}/api/workspace/galleries`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      gallery: {
        eventName: title,
        slug,
        subtitle: 'Private collection',
        eventDate: '2026-08-12',
        location: 'Cebu',
        status: 'draft',
        accessMode: 'unlisted',
        allowIndividualDownload: true,
        allowBulkDownload: true,
        driveFolderId: folderId,
        driveFolderUrl: `https://drive.google.com/drive/folders/${folderId}`,
        driveFolderName: 'Studio Event Folder',
        driveSyncStatus: 'synced',
        draftConfig: defaultCfg,
        publishedConfig: defaultCfg,
      },
      collections: [],
      media: [],
    }),
  });
  assert.equal(createRes.status, 201);
  const data = (await createRes.json()) as {
    gallery: { id: string; slug: string; draftConfig: Record<string, unknown> };
  };
  return data.gallery;
}

test('Brand logo upload validates auth, magic bytes, file size, serves safely without PII, and enforces cross-user isolation', async () => {
  const srv = await createBrandingTestServer();
  try {
    // 1. Unauthenticated upload rejected (401)
    const unauthRes = await fetch(`${srv.baseUrl}/api/workspace/brand-assets`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/png' },
      body: VALID_PNG_BYTES,
    });
    assert.equal(unauthRes.status, 401);

    // 2. Spoofed SVG/text masquerading as image/png rejected (400)
    const spoofRes = await fetch(`${srv.baseUrl}/api/workspace/brand-assets`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'image/png',
        'X-Brand-Filename': 'evil.svg',
      },
      body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
    });
    assert.equal(spoofRes.status, 400);

    // 3. Oversized (> 2MB) rejected with 413 JSON response
    const hugeBuf = Buffer.concat([VALID_PNG_BYTES, Buffer.alloc(2 * 1024 * 1024 + 512)]);
    const hugeRes = await fetch(`${srv.baseUrl}/api/workspace/brand-assets`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'image/png',
      },
      body: hugeBuf,
    });
    assert.equal(hugeRes.status, 413);
    const hugeJson = (await hugeRes.json()) as { error?: string };
    assert.ok(hugeJson.error);

    // 4. Valid PNG, JPEG, and WebP uploads succeed (201)
    for (const [mime, bytes, name] of [
      ['image/png', VALID_PNG_BYTES, 'alice-light.png'],
      ['image/jpeg', VALID_JPEG_BYTES, 'alice-mark.jpg'],
      ['image/webp', VALID_WEBP_BYTES, 'alice-dark.webp'],
    ] as const) {
      const res = await fetch(`${srv.baseUrl}/api/workspace/brand-assets`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer tok-alice',
          'Content-Type': mime,
          'X-Brand-Filename': encodeURIComponent(name),
          'X-Brand-Variant': 'light',
        },
        body: bytes,
      });
      assert.equal(res.status, 201);
      const body = (await res.json()) as {
        ok: boolean;
        asset: { assetId: string; url: string; mimeType: string };
      };
      assert.equal(body.ok, true);
      assert.equal(body.asset.mimeType, mime);
      assert.ok(body.asset.url.startsWith('/api/brand-assets/'));

      // Public delivery returns safe image bytes + nosniff + zero owner PII
      const pubRes = await fetch(`${srv.baseUrl}${body.asset.url}`);
      assert.equal(pubRes.status, 200);
      assert.equal(pubRes.headers.get('content-type'), mime);
      assert.equal(pubRes.headers.get('x-content-type-options'), 'nosniff');
      const headerDump = JSON.stringify(Object.fromEntries(pubRes.headers.entries()));
      assert.equal(headerDump.includes('uid-alice'), false);
      assert.equal(headerDump.includes('alice@studio-a.com'), false);
    }

    // 5. Cross-user isolation: Bob cannot attach Alice's assetId to Bob's gallery OR delete Alice's asset
    const listRes = await fetch(`${srv.baseUrl}/api/workspace/brand-assets`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    const listJson = (await listRes.json()) as { assets: Array<{ id: string; url: string }> };
    const aliceAsset = listJson.assets[0];
    assert.ok(aliceAsset);
    assert.ok(aliceAsset.id);

    const bobGallery = await createOwnedGallery(
      srv.baseUrl,
      'tok-bob',
      'Bob Event',
      'bob-event-isolation',
      '1FolderBobIsolation1234567890',
    );

    const hijackRes = await fetch(`${srv.baseUrl}/api/workspace/galleries/${bobGallery.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok-bob',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        draftConfig: {
          ...bobGallery.draftConfig,
          branding: {
            ...createDefaultBrandingConfig({ businessName: 'Bob Hijack Attempt' }),
            enabled: true,
            lightLogo: { assetId: aliceAsset.id, url: aliceAsset.url },
          },
        },
      }),
    });
    assert.equal(hijackRes.status, 403);

    // Bob cannot delete Alice's brand asset either (403 or 404 without leaking ownership)
    const bobDelRes = await fetch(
      `${srv.baseUrl}/api/workspace/brand-assets/${aliceAsset.id}`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer tok-bob' },
      },
    );
    assert.ok(bobDelRes.status === 403 || bobDelRes.status === 404);
    const aliceStillServes = await fetch(`${srv.baseUrl}${aliceAsset.url}`);
    assert.equal(aliceStillServes.status, 200);

    // Base64 data: URLs are stripped/rejected rather than stored in gallery config
    const base64Attempt = await fetch(`${srv.baseUrl}/api/workspace/galleries/${bobGallery.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok-bob',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        draftConfig: {
          ...bobGallery.draftConfig,
          logoUrl: 'data:image/png;base64,iVBORw0KGgo=',
          branding: {
            ...createDefaultBrandingConfig({ businessName: 'Bob Studio' }),
            enabled: true,
            lightLogo: { url: 'data:image/png;base64,iVBORw0KGgo=' },
          },
        },
      }),
    });
    assert.equal(base64Attempt.status, 200);
    const base64Body = (await base64Attempt.json()) as {
      gallery: { draftConfig: { logoUrl: string; branding?: { lightLogo: unknown } } };
    };
    assert.equal(base64Body.gallery.draftConfig.logoUrl, '');
    assert.equal(base64Body.gallery.draftConfig.branding?.lightLogo, null);
  } finally {
    await srv.close();
  }
});

test('Brand asset deletion is reference-safe across Brand Kit + multiple galleries and Brand Kit applies only to newly created galleries', async () => {
  const srv = await createBrandingTestServer();
  try {
    // Upload a logo as Alice
    const uploadRes = await fetch(`${srv.baseUrl}/api/workspace/brand-assets`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'image/png',
        'X-Brand-Filename': 'atelier-logo.png',
      },
      body: VALID_PNG_BYTES,
    });
    assert.equal(uploadRes.status, 201);
    const { asset } = (await uploadRes.json()) as {
      asset: { id: string; url: string; mimeType: string };
    };
    assert.ok(asset.id);

    // Create Existing Gallery #1 BEFORE configuring Brand Kit
    const existingGallery = await createOwnedGallery(
      srv.baseUrl,
      'tok-alice',
      'Existing Gallery Before Kit',
      'existing-before-kit',
      '1FolderAliceExisting123456789',
    );

    // Save Account Brand Kit with applyToNewGalleries: true + private contactEmail
    const settingsRes = await fetch(`${srv.baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        businessName: 'Atelier Alice',
        contactEmail: 'private-billing@studio-a.com',
        brandKit: {
          businessName: 'Atelier Alice',
          tagline: 'Editorial wedding photography',
          websiteUrl: 'https://atelieralice.ph',
          lightLogo: { assetId: asset.id, url: asset.url, mimeType: asset.mimeType },
          useBrandAccentColor: true,
          brandAccentColor: '#7C3AED',
          creditEnabled: true,
          creditPrefixPreset: 'Photography by',
          creditName: 'Alice Reyes',
          applyToNewGalleries: true,
        },
      }),
    });
    assert.equal(settingsRes.status, 200);

    // Create New Gallery #2 AFTER enabling applyToNewGalleries
    const newGallery = await createOwnedGallery(
      srv.baseUrl,
      'tok-alice',
      'New Gallery With Kit',
      'new-with-kit',
      '1FolderAliceNewKit12345678901',
    );

    // Existing Gallery #1 must remain untouched
    const bootstrapRes = await fetch(`${srv.baseUrl}/api/workspace/bootstrap`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    const bootstrap = (await bootstrapRes.json()) as {
      galleries: Array<{
        id: string;
        draftConfig: {
          businessName: string;
          branding?: { businessName: string; lightLogo?: { assetId?: string } | null };
        };
      }>;
    };
    const gExisting = bootstrap.galleries.find((g) => g.id === existingGallery.id)!;
    const gNew = bootstrap.galleries.find((g) => g.id === newGallery.id)!;
    assert.equal(gExisting.draftConfig.businessName, 'Initial Gallery Name');
    assert.equal(gNew.draftConfig.businessName, 'Atelier Alice');
    assert.equal(gNew.draftConfig.branding?.lightLogo?.assetId, asset.id);

    // Publish New Gallery #2 and verify public response exposes branding but NEVER private contactEmail
    const pubAction = await fetch(`${srv.baseUrl}/api/workspace/galleries/${newGallery.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: 'published',
        publishedConfig: gNew.draftConfig,
      }),
    });
    assert.equal(pubAction.status, 200);

    const publicRes = await fetch(`${srv.baseUrl}/api/public/galleries/${newGallery.slug}`);
    assert.equal(publicRes.status, 200);
    const publicText = await publicRes.text();
    assert.equal(publicText.includes('Atelier Alice'), true);
    assert.equal(publicText.includes(asset.url), true);
    assert.equal(publicText.includes('private-billing@studio-a.com'), false);

    // Attempt to delete asset while still referenced by Brand Kit and Gallery #2 -> reference-safe keep
    const delWhileUsed = await fetch(
      `${srv.baseUrl}/api/workspace/brand-assets/${asset.id}`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer tok-alice' },
      },
    );
    assert.equal(delWhileUsed.status, 200);
    const delWhileUsedJson = (await delWhileUsed.json()) as {
      ok: boolean;
      deletedFile: boolean;
      inUseCount: number;
    };
    assert.equal(delWhileUsedJson.ok, true);
    assert.equal(delWhileUsedJson.deletedFile, false);
    assert.ok(delWhileUsedJson.inUseCount >= 2);

    // Asset still serves publicly because Gallery #2 & Brand Kit still reference it
    const stillAlive = await fetch(`${srv.baseUrl}${asset.url}`);
    assert.equal(stillAlive.status, 200);

    // Remove logo from Brand Kit AND delete Gallery #2 -> now unreferenced -> file deletes cleanly
    await fetch(`${srv.baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        brandKit: {
          businessName: 'Atelier Alice',
          lightLogo: null,
          darkLogo: null,
          applyToNewGalleries: false,
        },
      }),
    });
    await fetch(`${srv.baseUrl}/api/workspace/galleries/${newGallery.id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer tok-alice' },
    });

    const delWhenUnused = await fetch(
      `${srv.baseUrl}/api/workspace/brand-assets/${asset.id}`,
      {
        method: 'DELETE',
        headers: { Authorization: 'Bearer tok-alice' },
      },
    );
    assert.equal(delWhenUnused.status, 200);
    const delWhenUnusedJson = (await delWhenUnused.json()) as {
      ok: boolean;
      deletedFile: boolean;
      inUseCount: number;
    };
    assert.equal(delWhenUnusedJson.deletedFile, true);
    assert.equal(delWhenUnusedJson.inUseCount, 0);

    // Public asset URL is now 404
    const goneRes = await fetch(`${srv.baseUrl}${asset.url}`);
    assert.equal(goneRes.status, 404);
  } finally {
    await srv.close();
  }
});
