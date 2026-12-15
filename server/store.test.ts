import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { GalleryServerStore } from './store';
import { createDefaultDesignConfig } from '../src/utils/galleryUtils';

function startMockUpstashServer() {
  const kv = new Map<string, string>();
  const server = http.createServer((req, res) => {
    const auth = req.headers.authorization;
    if (auth !== 'Bearer test-redis-token') {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }

    if (req.method === 'GET' && req.url?.startsWith('/get/')) {
      const key = decodeURIComponent(req.url.slice('/get/'.length));
      const value = kv.has(key) ? kv.get(key) : null;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ result: value }));
      return;
    }

    if (req.method === 'POST' && req.url === '/') {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        try {
          const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as [string, string, string];
          if (parsed[0] === 'SET') {
            kv.set(parsed[1], parsed[2]);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ result: 'OK' }));
            return;
          }
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Unsupported command' }));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON' }));
        }
      });
      return;
    }

    res.writeHead(404);
    res.end();
  });

  return new Promise<{ url: string; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      resolve({
        url: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((done) => server.close(() => done())),
      });
    });
  });
}

test('GalleryServerStore persists deletions of template galleries and new galleries across cold starts via Redis', async () => {
  const mockRedis = await startMockUpstashServer();
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const tmpFileA = path.join(os.tmpdir(), `pg-test-a-${Date.now()}.json`);
  const tmpFileB = path.join(os.tmpdir(), `pg-test-b-${Date.now()}.json`);
  const tmpFileC = path.join(os.tmpdir(), `pg-test-c-${Date.now()}.json`);

  const superAdminClaims = {
    uid: 'uid-super-admin',
    email: 'martiligando@gmail.com',
    emailVerified: true,
    fullName: 'Marti Admin',
    signInProvider: 'google.com',
    iat: Math.floor(Date.now() / 1000) - 60,
    exp: Math.floor(Date.now() / 1000) + 3600,
  };

  try {
    process.env.UPSTASH_REDIS_REST_URL = mockRedis.url;
    process.env.UPSTASH_REDIS_REST_TOKEN = 'test-redis-token';

    // Container 1: boot with demo templates, claim as super_admin, delete all of them, create a real event gallery
    const storeA = new GalleryServerStore(tmpFileA);
    assert.equal(storeA.getPersistenceStatus().mode, 'redis');
    assert.equal(storeA.getPersistenceStatus().persistent, true);

    await storeA.ensureHydrated(false);
    const ownerRes = storeA.syncAuthenticatedUser(superAdminClaims);
    assert.equal(ownerRes.ok, true);
    if (!ownerRes.ok) return;
    const owner = ownerRes.profile;
    assert.equal(owner.role, 'super_admin');

    const initialBootstrap = storeA.getWorkspaceBootstrapForUser(owner);
    const initialIds = initialBootstrap.galleries.map((g) => g.id);
    assert.ok(initialIds.length >= 3, 'Should initially contain template galleries');

    for (const id of initialIds) {
      const del = storeA.deleteGallery(id, owner.uid);
      assert.equal(del.ok, true);
    }

    // Verify Drive folder ownership for the new real gallery
    storeA.verifyDriveFolderOwnership(owner, {
      folderId: 'folder-abc-123',
      folderName: 'Ana & Marco Folder',
      ownerEmails: ['martiligando@gmail.com'],
      description: '',
      mimeType: 'application/vnd.google-apps.folder',
      trashed: false,
    });

    const settings = initialBootstrap.settings;
    const created = storeA.createGallery(owner, {
      gallery: {
        slug: 'real-wedding-cebu',
        eventName: 'Real Cebu Wedding',
        clientName: 'Ana & Marco',
        eventDate: '2026-12-20',
        category: 'Wedding',
        description: 'Actual client gallery',
        status: 'published',
        accessMode: 'unlisted',
        hasPassword: false,
        allowIndividualDownload: true,
        allowBulkDownload: true,
        expiresAt: new Date(Date.now() + 86400000 * 30).toISOString(),
        photoCount: 1,
        driveFolderId: 'folder-abc-123',
        driveFolderName: 'Ana & Marco Folder',
        driveLastSyncedAt: new Date().toISOString(),
        isSampleDemo: false,
        draftConfig: createDefaultDesignConfig(settings, 'm-real-1'),
        publishedConfig: null,
        hasUnpublishedChanges: false,
      },
      collections: [],
      media: [
        {
          id: 'm-real-1',
          galleryId: 'pending',
          driveFileId: 'driveFile1234567890',
          filename: 'IMG_0001.jpg',
          mimeType: 'image/jpeg',
          width: 1600,
          height: 1200,
          sizeBytes: 2500000,
          collectionId: '',
          sortOrder: 0,
          hidden: false,
          isPhotostrip: false,
          takenAt: new Date().toISOString(),
          thumbUrl: '',
          previewUrl: '',
        },
      ],
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    await storeA.flushPersistence();

    // Container 2 (simulated Vercel cold start with fresh /tmp): must load ONLY the real gallery, never templates
    const storeB = new GalleryServerStore(tmpFileB);
    await storeB.ensureHydrated(false);
    const ownerBRes = storeB.syncAuthenticatedUser(superAdminClaims);
    assert.equal(ownerBRes.ok, true);
    if (!ownerBRes.ok) return;
    const ownerB = ownerBRes.profile;
    const afterColdStart = storeB.getWorkspaceBootstrapForUser(ownerB);
    assert.equal(afterColdStart.galleries.length, 1);
    assert.equal(afterColdStart.galleries[0].id, created.gallery.id);
    assert.equal(afterColdStart.galleries[0].slug, 'real-wedding-cebu');
    assert.equal(afterColdStart.media.length, 1);
    assert.equal(afterColdStart.persistence?.lastError, null);

    // Delete the last remaining gallery so workspace is completely empty (0 galleries)
    const delLast = storeB.deleteGallery(created.gallery.id, ownerB.uid);
    assert.equal(delLast.ok, true);
    await storeB.flushPersistence();

    // Container 3 (another cold start): workspace must remain empty (0 galleries), NOT revert to templates
    const storeC = new GalleryServerStore(tmpFileC);
    await storeC.ensureHydrated(false);
    const ownerCRes = storeC.syncAuthenticatedUser(superAdminClaims);
    assert.equal(ownerCRes.ok, true);
    if (!ownerCRes.ok) return;
    const ownerC = ownerCRes.profile;
    const emptyWorkspace = storeC.getWorkspaceBootstrapForUser(ownerC);
    assert.equal(emptyWorkspace.galleries.length, 0);
  } finally {
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;

    for (const f of [tmpFileA, tmpFileB, tmpFileC]) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {
        // Ignore cleanup failure
      }
    }
    await mockRedis.close();
  }
});

test('GalleryServerStore preserves blank optional metadata, enforces password publish rules, persists new defaults, and isolates analyticsByGallery', async () => {
  const tmpFile = path.join(os.tmpdir(), `pg-test-new-gallery-${Date.now()}.json`);
  const store = new GalleryServerStore(tmpFile);

  try {
    const ownerARes = store.syncAuthenticatedUser({
      uid: 'uid-owner-a',
      email: 'owner-a@example.com',
      emailVerified: true,
      fullName: 'Owner A',
      signInProvider: 'password',
      iat: Math.floor(Date.now() / 1000) - 60,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const ownerBRes = store.syncAuthenticatedUser({
      uid: 'uid-owner-b',
      email: 'owner-b@example.com',
      emailVerified: true,
      fullName: 'Owner B',
      signInProvider: 'password',
      iat: Math.floor(Date.now() / 1000) - 60,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    assert.equal(ownerARes.ok, true);
    assert.equal(ownerBRes.ok, true);
    if (!ownerARes.ok || !ownerBRes.ok) return;

    const ownerA = ownerARes.profile;
    const ownerB = ownerBRes.profile;

    // 1. Settings persistence for defaultAccessMode & defaultAutoSync
    const updatedSettings = store.updateWorkspaceSettings(ownerA.uid, {
      defaultAccessMode: 'password',
      defaultAutoSync: false,
    });
    assert.equal(updatedSettings.defaultAccessMode, 'password');
    assert.equal(updatedSettings.defaultAutoSync, false);

    // 2. Verify Drive folder ownership for ownerA
    store.verifyDriveFolderOwnership(ownerA, {
      folderId: 'folder-owner-a-001',
      folderName: 'Siargao Sessions',
      ownerEmails: ['owner-a@example.com'],
      description: '',
      mimeType: 'application/vnd.google-apps.folder',
      trashed: false,
    });

    // 3. Reject publishing password-protected gallery without a >=4 char password
    const badPublish = store.createGallery(ownerA, {
      gallery: {
        slug: 'siargao-bad-pw',
        eventName: 'Siargao Sessions',
        clientName: '',
        eventDate: '',
        category: '',
        description: '',
        status: 'published',
        accessMode: 'password',
        hasPassword: false,
        allowIndividualDownload: true,
        allowBulkDownload: true,
        expiresAt: new Date(Date.now() + 86400000 * 90).toISOString(),
        photoCount: 0,
        driveFolderId: 'folder-owner-a-001',
        driveFolderName: 'Siargao Sessions',
        driveLastSyncedAt: new Date().toISOString(),
        isSampleDemo: false,
        draftConfig: createDefaultDesignConfig(updatedSettings, ''),
        publishedConfig: null,
        hasUnpublishedChanges: false,
      },
      password: '12',
      collections: [],
      media: [],
    });
    assert.equal(badPublish.ok, false);

    // 4. Create published gallery with empty optional metadata (must NOT fabricate Wedding or today's date)
    const created = store.createGallery(ownerA, {
      gallery: {
        slug: 'siargao-sessions-clean',
        eventName: 'Siargao Sessions',
        clientName: '',
        eventDate: '',
        category: '',
        description: '',
        status: 'published',
        accessMode: 'unlisted',
        hasPassword: false,
        allowIndividualDownload: true,
        allowBulkDownload: true,
        expiresAt: new Date(Date.now() + 86400000 * 90).toISOString(),
        photoCount: 1,
        driveFolderId: 'folder-owner-a-001',
        driveFolderName: 'Siargao Sessions',
        driveLastSyncedAt: new Date().toISOString(),
        isSampleDemo: false,
        draftConfig: createDefaultDesignConfig(updatedSettings, 'm1'),
        publishedConfig: null,
        hasUnpublishedChanges: false,
      },
      collections: [],
      media: [
        {
          id: 'm1',
          galleryId: 'pending',
          driveFileId: 'driveFileOwnerA0001',
          filename: 'IMG_01.jpg',
          mimeType: 'image/jpeg',
          width: 1600,
          height: 1200,
          sizeBytes: 1200000,
          collectionId: '',
          sortOrder: 0,
          hidden: false,
          isPhotostrip: false,
          takenAt: new Date().toISOString(),
          thumbUrl: '',
          previewUrl: '',
        },
      ],
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.gallery.category, '');
    assert.equal(created.gallery.eventDate, '');
    assert.equal(created.gallery.clientName, '');

    // 5. Record visit and downloads, then verify analyticsByGallery isolation between Owner A and Owner B
    store.recordGalleryVisit(created.gallery.slug, true);
    store.recordDownload(created.gallery.slug, 'single', 1);
    store.recordDownload(created.gallery.slug, 'bulk', 12);

    const bootstrapA = store.getWorkspaceBootstrapForUser(ownerA);
    const bootstrapB = store.getWorkspaceBootstrapForUser(ownerB);

    const aPoints = bootstrapA.analyticsByGallery?.[created.gallery.id] || [];
    assert.ok(aPoints.length >= 1);
    assert.equal(aPoints[0].visits, 1);
    assert.equal(aPoints[0].photoDownloads, 1);
    assert.equal(aPoints[0].bulkDownloads, 1);
    // Overview downloadsCount tracks total delivered files (1 single + 12 inside ZIP = 13)
    const refreshedGal = bootstrapA.galleries.find((g) => g.id === created.gallery.id);
    assert.equal(refreshedGal?.downloadsCount, 13);

    // Owner B must NOT see Owner A's gallery analytics
    assert.equal(bootstrapB.analyticsByGallery?.[created.gallery.id], undefined);
  } finally {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // Ignore cleanup
    }
  }
});

test('GalleryServerStore defaults gallery links to https://piclaya.com and migrates legacy paper-gallery-drive.vercel.app URLs on load', () => {
  const tmpFile = path.join(os.tmpdir(), `pg-store-domain-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
  const prevVercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const prevPublicBase = process.env.PUBLIC_BASE_URL;

  try {
    delete process.env.PUBLIC_BASE_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'paper-gallery-drive.vercel.app';

    // 1. Fresh store never defaults to paper-gallery-drive.vercel.app
    const freshStore = new GalleryServerStore(tmpFile);
    assert.equal(freshStore.getPlatformSettings().publicBaseUrl, 'https://piclaya.com');
    const synced = freshStore.syncAuthenticatedUser({
      uid: 'uid-domain-check',
      email: 'creator@example.com',
      emailVerified: true,
      fullName: 'Creator Studio',
      signInProvider: 'password',
      iat: Math.floor(Date.now() / 1000) - 60,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    assert.equal(synced.ok, true);
    assert.equal(freshStore.getWorkspaceSettings('uid-domain-check').publicBaseUrl, 'https://piclaya.com');

    // 2. Simulate legacy persisted JSON containing paper-gallery-drive.vercel.app
    const raw = JSON.parse(fs.readFileSync(tmpFile, 'utf-8')) as Record<string, any>;
    raw.platformSettings.publicBaseUrl = 'https://paper-gallery-drive.vercel.app';
    raw.settings.publicBaseUrl = 'https://paper-gallery-drive.vercel.app';
    raw.workspaceSettingsByUser['uid-domain-check'].publicBaseUrl = 'https://paper-gallery-drive.vercel.app';
    fs.writeFileSync(tmpFile, JSON.stringify(raw), 'utf-8');

    const reloadedStore = new GalleryServerStore(tmpFile);
    assert.equal(reloadedStore.getPlatformSettings().publicBaseUrl, 'https://piclaya.com');
    assert.equal(reloadedStore.getWorkspaceSettings('uid-domain-check').publicBaseUrl, 'https://piclaya.com');
    assert.equal(reloadedStore.getPublicSiteInfo().websiteUrl, 'https://piclaya.com');
  } finally {
    if (prevVercelProd === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = prevVercelProd;
    if (prevPublicBase === undefined) delete process.env.PUBLIC_BASE_URL;
    else process.env.PUBLIC_BASE_URL = prevPublicBase;
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // Ignore cleanup
    }
  }
});

