import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { GalleryServerStore } from './store.js';
import { createApiApp } from './apiApp.js';
import type { VerifiedFirebaseToken } from './firebaseAuth.js';
import type { GalleryDesignConfig } from '../src/types/gallery.js';
import { sanitizeExternalUrl } from '../src/utils/galleryUtils.js';

test('Phase 6C QA — sanitizeExternalUrl handles undefined, null, and unsafe URLs safely', () => {
  assert.equal(sanitizeExternalUrl(undefined), null);
  assert.equal(sanitizeExternalUrl(null), null);
  assert.equal(sanitizeExternalUrl(''), null);
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('data:text/html,<h1>x</h1>'), null);
  assert.equal(sanitizeExternalUrl('https://piclaya.com/studio'), 'https://piclaya.com/studio');
});

// Minimal valid 1x1 PNG binary
const VALID_1X1_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360606060000000050001a5f645400000000049454e44ae426082',
  'hex',
);

const USER_A: VerifiedFirebaseToken = {
  uid: 'qa-user-a',
  email: 'photographer.a@example.test',
  fullName: 'Studio A',
  emailVerified: true,
  signInProvider: 'password',
  exp: Math.floor(Date.now() / 1000) + 3600,
  iat: Math.floor(Date.now() / 1000),
};

const USER_B: VerifiedFirebaseToken = {
  uid: 'qa-user-b',
  email: 'photographer.b@example.test',
  fullName: 'Studio B',
  emailVerified: true,
  signInProvider: 'password',
  exp: Math.floor(Date.now() / 1000) + 3600,
  iat: Math.floor(Date.now() / 1000),
};

async function withServer(
  store: GalleryServerStore,
  fn: (baseUrl: string) => Promise<void>,
) {
  const app = createApiApp({
    store,
    verifyIdToken: async (token) => {
      if (token === 'tok-a') return USER_A;
      if (token === 'tok-b') return USER_B;
      return null;
    },
  });
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('Phase 6C QA — Legacy Classic gallery compatibility (missing Studio fields, empty collections, 0 photos)', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'piclaya-qa-legacy-'));
  const dataFile = path.join(tmpDir, 'store.json');

  // Seed a minimal legacy v1 Classic gallery JSON missing Phase 2–5B optional fields
  const legacyPartialConfig = {
    theme: 'light',
    coverLayout: 'center',
    gridStyle: 'masonry',
    columnsDesktop: 4,
    gridSpacing: 'normal',
    aspectRatio: 'original',
    fontPreset: 'editorial',
    accentColor: '#111114',
    businessName: 'Legacy Classic Studio',
    logoText: 'Legacy Classic Studio',
    // Intentionally omit designVersion, motion, lightbox, slideshow, layoutConfig, storytelling, branding, footer
  } as unknown as GalleryDesignConfig;

  const legacyState = {
    settings: {
      businessName: 'Legacy Classic Studio',
      logoText: 'Legacy Classic Studio',
      publicBaseUrl: 'http://localhost:3000',
      defaultExpirationDays: 90,
      defaultAccessMode: 'public',
      maxZipFiles: 50,
      maxZipMb: 250,
    },
    users: [
      {
        uid: USER_A.uid,
        fullName: 'Studio A',
        email: USER_A.email,
        normalizedEmail: USER_A.email,
        role: 'user',
        status: 'active',
        emailVerified: true,
        createdAt: '2025-01-01T00:00:00.000Z',
        updatedAt: '2025-01-01T00:00:00.000Z',
        lastLoginAt: '2025-01-01T00:00:00.000Z',
      },
    ],
    galleries: [
      {
        id: 'gal-legacy-classic-empty',
        ownerId: USER_A.uid,
        slug: 'legacy-classic-2025',
        eventName: 'Legacy Classic Wedding',
        clientName: 'Private Client Note',
        eventDate: '2025-06-14',
        category: 'Wedding',
        description: 'Classic gallery without Studio config fields',
        driveFolderId: '',
        driveFolderName: '',
        status: 'published',
        accessMode: 'public',
        allowIndividualDownload: true,
        allowBulkDownload: false,
        createdAt: '2025-06-14T00:00:00.000Z',
        updatedAt: '2025-06-14T00:00:00.000Z',
        publishedAt: '2025-06-14T00:00:00.000Z',
        hasUnpublishedChanges: false,
        isSampleDemo: false,
        draftConfig: legacyPartialConfig,
        publishedConfig: legacyPartialConfig,
      },
    ],
    collections: [],
    media: [],
    favorites: [],
    analytics: [],
  };

  fs.writeFileSync(dataFile, JSON.stringify(legacyState), 'utf8');
  const store = new GalleryServerStore(dataFile);

  await withServer(store, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/public/galleries/legacy-classic-2025`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      status: string;
      gallery?: {
        slug: string;
        config: Record<string, unknown>;
        collections: unknown[];
        ownerId?: string;
        draftConfig?: unknown;
      };
      media?: unknown[];
    };

    assert.equal(body.status, 'ready');
    assert.ok(body.gallery);
    assert.equal(body.gallery.slug, 'legacy-classic-2025');
    // Must NEVER auto-convert Classic gallery to Studio designVersion 2
    assert.notEqual(body.gallery.config.designVersion, 2);
    assert.equal(body.gallery.config.businessName, 'Legacy Classic Studio');
    assert.deepEqual(body.gallery.collections, []);
    assert.deepEqual(body.media, []);

    // Verify private fields are NEVER leaked in public gallery response
    const serialized = JSON.stringify(body);
    assert.ok(!serialized.includes(USER_A.email!), 'Owner email must never appear in public gallery payload');
    assert.equal(body.gallery.ownerId, undefined);
    assert.equal(body.gallery.draftConfig, undefined);
  });

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Phase 6C QA — Draft edits remain isolated from public guests until published', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'piclaya-qa-draft-'));
  const dataFile = path.join(tmpDir, 'store.json');
  const store = new GalleryServerStore(dataFile);

  await withServer(store, async (baseUrl) => {
    // Sync User A session
    const sessionRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-a', 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(sessionRes.status, 200);

    // Create a draft gallery
    const createRes = await fetch(`${baseUrl}/api/workspace/galleries`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-a', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gallery: {
          slug: 'draft-isolation-test',
          eventName: 'Draft Isolation Test',
          eventDate: '2026-07-01',
          category: 'Portrait',
          status: 'draft',
          accessMode: 'public',
          allowIndividualDownload: true,
          allowBulkDownload: true,
          isSampleDemo: true,
          draftConfig: {
            designVersion: 2,
            businessName: 'Original Published Name',
            welcomeMessage: 'Published Welcome v1',
            theme: 'light',
            coverLayout: 'center',
            gridStyle: 'masonry',
            columnsDesktop: 4,
            gridSpacing: 'normal',
            aspectRatio: 'original',
            fontPreset: 'editorial',
            accentColor: '#111114',
          },
        },
        collections: [],
        media: [],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as { gallery: { id: string; slug: string } };

    // Unpublished draft MUST NOT be visible to public guests
    const draftPublicRes = await fetch(`${baseUrl}/api/public/galleries/${created.gallery.slug}`);
    const draftPublicBody = (await draftPublicRes.json()) as {
      status: string;
      gallery?: unknown;
      media?: unknown;
    };
    assert.equal(draftPublicBody.status, 'unavailable');
    assert.equal(draftPublicBody.gallery, undefined);
    assert.equal(draftPublicBody.media, undefined);

    // Publish gallery
    const pubRes = await fetch(`${baseUrl}/api/workspace/galleries/${created.gallery.id}/publish`, {
      method: 'POST',
      headers: { Authorization: 'Bearer tok-a' },
    });
    assert.equal(pubRes.status, 200);

    // Edit draftConfig ONLY — do NOT publish yet
    const patchRes = await fetch(`${baseUrl}/api/workspace/galleries/${created.gallery.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-a', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        draftConfig: {
          designVersion: 2,
          businessName: 'UNPUBLISHED DRAFT SECRET NAME',
          welcomeMessage: 'Should NOT appear publicly yet',
          theme: 'dark',
          coverLayout: 'minimal',
          gridStyle: 'spotlight',
          columnsDesktop: 3,
          gridSpacing: 'airy',
          aspectRatio: 'original',
          fontPreset: 'modern',
          accentColor: '#7020F8',
        },
      }),
    });
    assert.equal(patchRes.status, 200);

    // Public guests MUST still see the previously published config
    const liveRes = await fetch(`${baseUrl}/api/public/galleries/${created.gallery.slug}`);
    assert.equal(liveRes.status, 200);
    const liveBody = (await liveRes.json()) as {
      status: string;
      gallery: { config: { businessName: string; welcomeMessage: string } };
    };
    assert.equal(liveBody.status, 'ready');
    assert.equal(liveBody.gallery.config.businessName, 'Original Published Name');
    assert.equal(liveBody.gallery.config.welcomeMessage, 'Published Welcome v1');

    // Cross-tenant isolation: User B cannot modify or publish User A's gallery
    const crossEditRes = await fetch(`${baseUrl}/api/workspace/galleries/${created.gallery.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer tok-b', 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventName: 'Hijacked Title' }),
    });
    assert.equal(crossEditRes.status, 403);
  });

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('Phase 6C QA — Uploaded brand logo survives Vercel serverless cold start via remote KV fallback', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'piclaya-qa-kv-'));
  const dataFile = path.join(tmpDir, 'store.json');

  // Lightweight in-memory mock of Upstash REST KV server
  const kvMap = new Map<string, string>();
  const kvServer = http.createServer((req, res) => {
    if (req.headers.authorization !== 'Bearer test-kv-token') {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: 'unauthorized' }));
      return;
    }
    if (req.method === 'GET' && req.url?.startsWith('/get/')) {
      const key = decodeURIComponent(req.url.slice('/get/'.length));
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ result: kvMap.get(key) ?? null }));
      return;
    }
    if (req.method === 'POST') {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as string[];
        if (parsed[0] === 'SET' && parsed[1]) {
          kvMap.set(parsed[1], parsed[2] || '');
        } else if (parsed[0] === 'DEL' && parsed[1]) {
          kvMap.delete(parsed[1]);
        }
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ result: 'OK' }));
      });
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  await new Promise<void>((resolve) => kvServer.listen(0, '127.0.0.1', () => resolve()));
  const kvAddr = kvServer.address();
  assert.ok(kvAddr && typeof kvAddr === 'object');

  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevTok = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = `http://127.0.0.1:${kvAddr.port}`;
  process.env.UPSTASH_REDIS_REST_TOKEN = 'test-kv-token';

  try {
    const store = new GalleryServerStore(dataFile);
    await withServer(store, async (baseUrl) => {
      await fetch(`${baseUrl}/api/auth/session`, {
        method: 'POST',
        headers: { Authorization: 'Bearer tok-a', 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      const uploadRes = await fetch(`${baseUrl}/api/workspace/brand-assets`, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer tok-a',
          'Content-Type': 'image/png',
          'X-Brand-Filename': encodeURIComponent('studio logo (dark) #1.png'),
          'X-Brand-Variant': 'dark',
        },
        body: VALID_1X1_PNG,
      });
      assert.equal(uploadRes.status, 201);
      const uploaded = (await uploadRes.json()) as {
        asset: { id: string; url: string; storageFilename: string; ownerId: string };
      };

      // Simulate Vercel serverless cold start by wiping local disk brand-assets directory completely
      const brandAssetsDir = path.join(path.dirname(dataFile), 'brand-assets');
      assert.ok(fs.existsSync(brandAssetsDir));
      fs.rmSync(brandAssetsDir, { recursive: true, force: true });
      assert.ok(!fs.existsSync(brandAssetsDir), 'Local ephemeral /tmp brand-assets should be wiped');

      // Requesting the logo MUST still return 200 with exact PNG bytes hydrated from remote KV!
      const serveRes = await fetch(`${baseUrl}${uploaded.asset.url}`);
      assert.equal(serveRes.status, 200);
      assert.equal(serveRes.headers.get('content-type'), 'image/png');
      const servedBuf = Buffer.from(await serveRes.arrayBuffer());
      assert.ok(servedBuf.equals(VALID_1X1_PNG), 'Served PNG bytes must match uploaded original exactly');

      // Deleting the unused asset removes it from KV as well
      const delRes = await fetch(`${baseUrl}/api/workspace/brand-assets/${uploaded.asset.id}`, {
        method: 'DELETE',
        headers: { Authorization: 'Bearer tok-a' },
      });
      assert.equal(delRes.status, 200);
      assert.equal(kvMap.has(`papergallery:brand_asset:v1:${uploaded.asset.id}`), false);
    });
  } finally {
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevTok === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevTok;
    await new Promise<void>((resolve) => kvServer.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
