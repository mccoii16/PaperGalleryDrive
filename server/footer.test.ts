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
import type { AppSettings, GalleryFooterConfig } from '../src/types/gallery';
import { createDefaultDesignConfig } from '../src/utils/galleryUtils';
import { createDefaultFooterConfig } from '../src/utils/footerEngine';

async function createFooterTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pg-footer-test-'));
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
        ownerEmails: ['alice@studio-a.com'],
        description: '',
        mimeType: 'application/vnd.google-apps.folder',
        trashed: false,
      };
    },
    async validateAndListFolder(folderId: string) {
      return {
        folderId,
        folderName: 'Studio Event Folder',
        files: [],
        unsupportedFiles: [],
      };
    },
    async primeFolderThumbnailLinks() {},
    getCachedThumbnailLink() {
      return null;
    },
    async fetchThumbnailBuffer() {
      return { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]), contentType: 'image/jpeg' };
    },
    async streamOriginalFile(fileId: string) {
      return {
        stream: Readable.from(Buffer.from([0xff, 0xd8, 0xff, 0xd9])),
        contentType: 'image/jpeg',
        filename: `${fileId}.jpg`,
        sizeBytes: 4,
      };
    },
  };

  const app = createApiApp({
    store,
    drive: mockDrive,
    verifyIdToken: async (tok) => {
      const found = tokens[tok];
      if (!found) throw new Error('Invalid token');
      return found;
    },
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const cleanup = () =>
    new Promise<void>((resolve) => {
      server.close(() => {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        resolve();
      });
    });

  return { baseUrl, store, cleanup };
}

function defaultGalleryPayload(slug: string, status: 'draft' | 'published' = 'published') {
  const settings: Partial<AppSettings> = {
    businessName: 'Studio Lumina',
    logoText: 'Studio Lumina',
  };
  const draftConfig = createDefaultDesignConfig(settings as AppSettings, 'm1');
  return {
    gallery: {
      slug,
      eventName: 'Cebu Wedding',
      clientName: 'Mia & Leo',
      eventDate: '2026-11-18',
      category: 'Wedding',
      description: '',
      status,
      accessMode: 'unlisted',
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: new Date(Date.now() + 30 * 86400 * 1000).toISOString(),
      photoCount: 1,
      driveFolderId: '',
      driveFolderName: '',
      driveLastSyncedAt: new Date().toISOString(),
      isSampleDemo: true,
      draftConfig,
      publishedConfig: status === 'published' ? structuredClone(draftConfig) : null,
      hasUnpublishedChanges: status !== 'published',
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
    },
    collections: [],
    media: [
      {
        id: 'm1',
        galleryId: '',
        filename: 'photo1.jpg',
        mimeType: 'image/jpeg',
        width: 1600,
        height: 1200,
        sizeBytes: 123456,
        collectionId: '',
        sortOrder: 0,
        hidden: false,
        isPhotostrip: false,
        takenAt: '2026-11-18T10:00:00Z',
        thumbUrl: '/src/assets/images/wedding_cebu_hero_1796299494343.jpg',
        previewUrl: '/src/assets/images/wedding_cebu_hero_1796299494343.jpg',
      },
    ],
  };
}

test('server sanitizes unsafe footer URLs, strips HTML tags, and preserves draft vs published separation', async () => {
  const { baseUrl, cleanup } = await createFooterTestServer();
  try {
    // Bootstrap Alice
    const bootRes = await fetch(`${baseUrl}/api/workspace/bootstrap`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(bootRes.status, 200);

    // Create published legacy gallery without config.footer
    const createRes = await fetch(`${baseUrl}/api/workspace/galleries`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(defaultGalleryPayload('footer-sanitization-test', 'published')),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { gallery: { id: string; slug: string; draftConfig: any } };
    assert.equal(created.gallery.draftConfig.footer, undefined);

    // Save custom footer with unsafe URLs + HTML in draft
    const customFooter: GalleryFooterConfig = {
      ...createDefaultFooterConfig(),
      layout: 'split',
      closingMessage: {
        enabled: true,
        preset: 'custom',
        heading: '<b>Thank You</b>',
        body: 'Line one.<script>alert(1)</script>\nLine two.',
        alignment: 'left',
        textSize: 'md',
        maxWidth: 'standard',
      },
      social: {
        enabled: true,
        links: [
          { id: 's1', platform: 'instagram', url: 'https://instagram.com/lumina', visible: true },
          { id: 's2', platform: 'facebook', url: 'javascript:alert(1)', visible: true },
        ],
        iconStyle: 'circular-outline',
        iconSize: 'md',
        colorMode: 'theme',
      },
      actionButtons: [
        {
          id: 'b1',
          enabled: true,
          label: 'Book Now',
          actionType: 'booking',
          destination: 'https://lumina.studio/book',
          style: 'filled',
          size: 'md',
          corner: 'pill',
          showIcon: true,
          colorMode: 'theme',
        },
        {
          id: 'b2',
          enabled: true,
          label: 'XSS Attempt',
          actionType: 'custom',
          destination: 'javascript:alert(2)',
          style: 'outline',
          size: 'md',
          corner: 'soft',
          showIcon: false,
          colorMode: 'theme',
        },
      ],
    };

    const patchRes = await fetch(`${baseUrl}/api/workspace/galleries/${created.gallery.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        draftConfig: {
          ...created.gallery.draftConfig,
          footer: customFooter,
        },
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()) as { gallery: { draftConfig: { footer: GalleryFooterConfig } } };

    // Verify sanitization in draft
    const savedFooter = patched.gallery.draftConfig.footer;
    assert.equal(savedFooter.layout, 'split');
    assert.equal(savedFooter.closingMessage.heading, 'Thank You');
    assert.equal(savedFooter.closingMessage.body, 'Line one.alert(1)\nLine two.');
    assert.equal(savedFooter.social.links[0].url, 'https://instagram.com/lumina');
    assert.equal(savedFooter.social.links[1].url, '');
    assert.equal(savedFooter.actionButtons[0].destination, 'https://lumina.studio/book');
    assert.equal(savedFooter.actionButtons[1].destination, '');

    // Before publishing, public gallery must STILL have legacy undefined footer
    const pubBeforeRes = await fetch(`${baseUrl}/api/public/galleries/${created.gallery.slug}`);
    assert.equal(pubBeforeRes.status, 200);
    const pubBefore = (await pubBeforeRes.json()) as { gallery: { config: { footer?: GalleryFooterConfig } } };
    assert.equal(pubBefore.gallery.config.footer, undefined);

    // Publish gallery -> public gallery now serves sanitized Phase 5B footer
    const publishRes = await fetch(`${baseUrl}/api/workspace/galleries/${created.gallery.id}/publish`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-alice' },
    });
    assert.equal(publishRes.status, 200);

    const pubAfterRes = await fetch(`${baseUrl}/api/public/galleries/${created.gallery.slug}`);
    assert.equal(pubAfterRes.status, 200);
    const pubAfter = (await pubAfterRes.json()) as { gallery: { config: { footer?: GalleryFooterConfig } } };
    assert.equal(pubAfter.gallery.config.footer?.layout, 'split');
    assert.equal(pubAfter.gallery.config.footer?.actionButtons[0].destination, 'https://lumina.studio/book');
    assert.equal(pubAfter.gallery.config.footer?.actionButtons[1].destination, '');
  } finally {
    await cleanup();
  }
});

test('Brand Kit footerDefaults apply copy-on-create to new galleries only without exposing private contactEmail', async () => {
  const { baseUrl, cleanup } = await createFooterTestServer();
  try {
    await fetch(`${baseUrl}/api/workspace/bootstrap`, {
      headers: { Authorization: 'Bearer tok-alice' },
    });

    // Existing published gallery created BEFORE Brand Kit footerDefaults
    const existingRes = await fetch(`${baseUrl}/api/workspace/galleries`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(defaultGalleryPayload('existing-pre-defaults', 'published')),
    });
    assert.equal(existingRes.status, 201);

    // Save Brand Kit with private contactEmail + reusable footerDefaults + applyToNewGalleries = true
    const settingsRes = await fetch(`${baseUrl}/api/workspace/settings`, {
      method: 'PATCH',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contactEmail: 'private-owner-secret@studio-a.com',
        brandKit: {
          businessName: 'Atelier Lumina',
          tagline: 'Cebu Weddings',
          websiteUrl: 'https://atelierlumina.com',
          brandAccentColor: '#7020F8',
          useBrandAccentColor: false,
          creditEnabled: false,
          creditPrefixPreset: 'Photography by',
          creditPlacement: 'footer',
          applyToNewGalleries: true,
          footerDefaults: {
            socialLinks: [
              { id: 's1', platform: 'instagram', url: 'https://instagram.com/atelierlumina', visible: true },
            ],
            bookingUrl: 'https://atelierlumina.com/book',
            portfolioUrl: 'https://atelierlumina.com/portfolio',
            publicContactEmail: '',
            publicPhone: '',
            whatsappNumber: '+63 917 555 0148',
            messengerTarget: 'atelierlumina',
            primaryActionLabel: 'Book Your Event',
            primaryActionType: 'booking',
            secondaryActionLabel: 'WhatsApp Us',
            secondaryActionType: 'whatsapp',
            closingHeading: 'Thank you for viewing',
            closingMessage: 'We loved documenting your day.',
          },
        },
      }),
    });
    assert.equal(settingsRes.status, 200);

    // Create a brand new gallery -> should inherit copy-on-create footerDefaults
    const newRes = await fetch(`${baseUrl}/api/workspace/galleries`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer tok-alice',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(defaultGalleryPayload('new-with-footer-defaults', 'published')),
    });
    assert.equal(newRes.status, 201);
    const createdNew = (await newRes.json()) as {
      gallery: { slug: string; draftConfig: { footer?: GalleryFooterConfig } };
    };
    assert.ok(createdNew.gallery.draftConfig.footer);
    assert.equal(createdNew.gallery.draftConfig.footer.actionButtons[0].label, 'Book Your Event');
    assert.equal(
      createdNew.gallery.draftConfig.footer.actionButtons[0].destination,
      'https://atelierlumina.com/book',
    );
    assert.equal(createdNew.gallery.draftConfig.footer.social.links[0].platform, 'instagram');

    // Verify private contactEmail NEVER leaked into public gallery payload
    const newPubRes = await fetch(`${baseUrl}/api/public/galleries/${createdNew.gallery.slug}`);
    const newPubText = await newPubRes.text();
    assert.ok(!newPubText.includes('private-owner-secret@studio-a.com'));

    // Verify existing published gallery created earlier was NOT altered
    const oldPubRes = await fetch(`${baseUrl}/api/public/galleries/existing-pre-defaults`);
    const oldPub = (await oldPubRes.json()) as { gallery: { config: { footer?: GalleryFooterConfig } } };
    assert.equal(oldPub.gallery.config.footer, undefined);
  } finally {
    await cleanup();
  }
});
