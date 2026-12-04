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
import { createDefaultDesignConfig } from '../src/utils/galleryUtils';

interface MockDriveFolder {
  name: string;
  ownerEmails: string[];
  description: string;
  files: Array<{ id: string; filename: string }>;
}

interface TestHarness {
  baseUrl: string;
  store: GalleryServerStore;
  tokens: Record<string, VerifiedFirebaseToken>;
  mockFolders: Record<string, MockDriveFolder>;
  close: () => Promise<void>;
}

async function createTestServer(): Promise<TestHarness> {
  const tmpFile = path.join(
    os.tmpdir(),
    `pg-saas-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
  );
  const store = new GalleryServerStore(tmpFile);

  const nowSec = Math.floor(Date.now() / 1000);
  const tokens: Record<string, VerifiedFirebaseToken> = {
    'tok-super-admin': {
      uid: 'uid-super-admin',
      email: 'martiligando@gmail.com',
      emailVerified: true,
      fullName: 'Marti Super Admin',
      signInProvider: 'google.com',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-user-a': {
      uid: 'uid-user-a',
      email: 'alice@studio-a.com',
      emailVerified: true,
      fullName: 'Alice Photographer',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-user-b': {
      uid: 'uid-user-b',
      email: 'bob@studio-b.com',
      emailVerified: true,
      fullName: 'Bob Booths',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
    'tok-user-c-unmatched': {
      uid: 'uid-user-c',
      email: 'clara@studio-c.com',
      emailVerified: true,
      fullName: 'Clara Studio',
      signInProvider: 'password',
      iat: nowSec - 60,
      exp: nowSec + 3600,
    },
  };

  const mockFolders: Record<string, MockDriveFolder> = {
    '1FolderOwnedByAlice1234567890abcd': {
      name: 'Alice Wedding Folder',
      ownerEmails: ['alice@studio-a.com'],
      description: 'Wedding selects for Alice Studio',
      files: [{ id: 'driveFileAlice00001', filename: 'ALICE_001.jpg' }],
    },
    '1FolderOwnedByClara1234567890abcd': {
      name: 'Clara Challenge Folder',
      ownerEmails: ['different-drive-email@gmail.com'],
      description: 'Initial folder description without token',
      files: [{ id: 'driveFileClara00001', filename: 'CLARA_001.jpg' }],
    },
  };

  const mockDrive: ApiDriveAdapter = {
    getStatus(includeShareEmail = false) {
      return {
        configured: true,
        mode: 'service_account',
        serviceAccountEmailMasked: 'svc***@project.iam.gserviceaccount.com',
        ...(includeShareEmail
          ? { serviceAccountShareEmail: 'svc-reader@project.iam.gserviceaccount.com' }
          : {}),
        lastError: null,
        setupSteps: ['Share folder with Viewer permission.'],
      };
    },
    async getFolderOwnershipInfo(folderId: string) {
      const f = mockFolders[folderId];
      if (!f) throw new Error('Folder not found');
      return {
        folderId,
        folderName: f.name,
        ownerEmails: f.ownerEmails,
        description: f.description,
        mimeType: 'application/vnd.google-apps.folder',
        trashed: false,
      };
    },
    async validateAndListFolder(folderId: string) {
      const f = mockFolders[folderId];
      if (!f) {
        throw new Error('Folder not found');
      }
      return {
        folderId,
        folderName: f.name,
        files: f.files.map((file) => ({
          driveFileId: file.id,
          filename: file.filename,
          mimeType: 'image/jpeg',
          width: 1600,
          height: 1200,
          sizeBytes: 1_500_000,
          takenAt: new Date().toISOString(),
        })),
        unsupportedFiles: [],
      };
    },
    async primeFolderThumbnailLinks() {
      // No-op in tests
    },
    getCachedThumbnailLink() {
      return null;
    },
    async fetchThumbnailBuffer() {
      return { buffer: Buffer.from([0xff, 0xd8, 0xff, 0xd9]), contentType: 'image/jpeg' };
    },
    async streamOriginalFile(fileId: string) {
      return {
        stream: Readable.from([Buffer.from('fake-jpeg-bytes')]),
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
    tokens,
    mockFolders,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    },
  };
}

async function apiJson(
  baseUrl: string,
  pathname: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  const headers: Record<string, string> = {
    ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }
  return { res, json, text };
}

test('Multi-tenant SaaS: roles, tenant isolation, Drive ownership verification, public visitors, and Super Admin governance', async () => {
  const harness = await createTestServer();
  try {
    const { baseUrl, mockFolders } = harness;

    // 1. Public site info loads cleanly and exposes ZERO private gallery records or service account emails
    const siteInfo = await apiJson(baseUrl, '/api/public/site-info');
    assert.equal(siteInfo.res.status, 200);
    assert.equal(siteInfo.json?.appName, 'PaperGallery');
    assert.equal('galleries' in (siteInfo.json || {}), false);

    // 2. Unauthenticated requests to workspace & super-admin endpoints return 401
    for (const ep of [
      '/api/workspace/bootstrap',
      '/api/super-admin/overview',
      '/api/super-admin/users',
      '/api/super-admin/plans',
      '/api/super-admin/settings',
    ]) {
      const r = await apiJson(baseUrl, ep);
      assert.equal(r.res.status, 401, `Expected 401 on ${ep}`);
    }
    const anonPatchSettings = await apiJson(baseUrl, '/api/workspace/settings', {
      method: 'PATCH',
      body: { businessName: 'Unauthorized' },
    });
    assert.equal(anonPatchSettings.res.status, 401);

    // 3. Public visitors CAN view published Unlisted galleries WITHOUT logging in
    const pubUnlisted = await apiJson(baseUrl, '/api/public/galleries/cebu-garden-wedding');
    assert.equal(pubUnlisted.res.status, 200);
    assert.equal(pubUnlisted.json?.status, 'ready');

    // 4. Public visitors see password lock screen on Password-Protected gallery & unlock without account
    const pubLocked = await apiJson(baseUrl, '/api/public/galleries/ayala-corporate-gala');
    assert.equal(pubLocked.res.status, 200);
    assert.equal(pubLocked.json?.status, 'locked');

    const badUnlock = await apiJson(baseUrl, '/api/public/galleries/ayala-corporate-gala/unlock', {
      method: 'POST',
      body: { password: 'wrong-password' },
    });
    assert.equal(badUnlock.res.status, 401);

    const goodUnlock = await apiJson(baseUrl, '/api/public/galleries/ayala-corporate-gala/unlock', {
      method: 'POST',
      body: { password: 'cebu2026' },
    });
    assert.equal(goodUnlock.res.status, 200);
    const sessionToken = goodUnlock.json?.sessionToken as string;
    assert.ok(sessionToken);

    const pubUnlocked = await apiJson(baseUrl, '/api/public/galleries/ayala-corporate-gala', {
      headers: { 'x-gallery-session': sessionToken },
    });
    assert.equal(pubUnlocked.res.status, 200);
    assert.equal(pubUnlocked.json?.status, 'ready');

    // 5. Draft galleries are strictly unavailable to public visitors
    const pubDraft = await apiJson(baseUrl, '/api/public/galleries/camille-ken-studio');
    assert.equal(pubDraft.res.status, 200);
    assert.equal(pubDraft.json?.status, 'unavailable');

    // 6. Super Admin authenticates, claims legacy galleries, and can access /api/super-admin/*
    const saSession = await apiJson(baseUrl, '/api/auth/session', {
      method: 'POST',
      token: 'tok-super-admin',
    });
    assert.equal(saSession.res.status, 200);
    assert.equal((saSession.json?.profile as { role: string })?.role, 'super_admin');

    const saBootstrap = await apiJson(baseUrl, '/api/workspace/bootstrap', {
      token: 'tok-super-admin',
    });
    assert.equal(saBootstrap.res.status, 200);
    assert.ok(
      Array.isArray(saBootstrap.json?.galleries) && saBootstrap.json.galleries.length >= 3,
      'Super Admin should claim legacy seeded galleries',
    );

    // 7. User A registers via self-service (NO invitation required), gets role='user' + planId='early_access' + empty workspace
    const userASession = await apiJson(baseUrl, '/api/auth/session', {
      method: 'POST',
      token: 'tok-user-a',
      body: { fullName: 'Alice Photographer' },
    });
    assert.equal(userASession.res.status, 200);
    assert.equal((userASession.json?.profile as { role: string })?.role, 'user');
    assert.equal((userASession.json?.profile as { planId: string })?.planId, 'early_access');

    const userABootstrap = await apiJson(baseUrl, '/api/workspace/bootstrap', {
      token: 'tok-user-a',
    });
    assert.equal(userABootstrap.res.status, 200);
    assert.deepEqual(userABootstrap.json?.galleries, []);

    // 8. Privilege escalation rejection: User A cannot set role/status/planId via PATCH /api/account/profile
    const escalate = await apiJson(baseUrl, '/api/account/profile', {
      method: 'PATCH',
      token: 'tok-user-a',
      body: { fullName: 'Alice Studio', role: 'super_admin', planId: 'studio', status: 'suspended' },
    });
    assert.equal(escalate.res.status, 403);

    const validProfileUpdate = await apiJson(baseUrl, '/api/account/profile', {
      method: 'PATCH',
      token: 'tok-user-a',
      body: { fullName: 'Alice Studio' },
    });
    assert.equal(validProfileUpdate.res.status, 200);
    assert.equal((validProfileUpdate.json?.profile as { role: string })?.role, 'user');
    assert.equal((validProfileUpdate.json?.profile as { planId: string })?.planId, 'early_access');
    assert.equal((validProfileUpdate.json?.profile as { fullName: string })?.fullName, 'Alice Studio');

    // 9. Standard users are blocked (403) from all /api/super-admin/* endpoints
    for (const ep of [
      '/api/super-admin/overview',
      '/api/super-admin/users',
      '/api/super-admin/plans',
      '/api/super-admin/settings',
    ]) {
      const denied = await apiJson(baseUrl, ep, { token: 'tok-user-a' });
      assert.equal(denied.res.status, 403, `Standard user must get 403 on ${ep}`);
    }

    // 10. Drive Folder Ownership Verification (Automatic Owner Email Match) for User A
    const aliceSync = await apiJson(baseUrl, '/api/drive/sync', {
      method: 'POST',
      token: 'tok-user-a',
      body: { folderUrl: 'https://drive.google.com/drive/folders/1FolderOwnedByAlice1234567890abcd' },
    });
    assert.equal(aliceSync.res.status, 200);
    assert.equal(aliceSync.json?.ok, true);
    assert.equal(aliceSync.json?.folderId, '1FolderOwnedByAlice1234567890abcd');

    // 11. Cross-tenant Drive Folder Hijacking Prevention: User B CANNOT sync or verify User A's folder!
    await apiJson(baseUrl, '/api/auth/session', { method: 'POST', token: 'tok-user-b' });
    const bobHijackSync = await apiJson(baseUrl, '/api/drive/sync', {
      method: 'POST',
      token: 'tok-user-b',
      body: { folderUrl: 'https://drive.google.com/drive/folders/1FolderOwnedByAlice1234567890abcd' },
    });
    assert.equal(bobHijackSync.res.status, 403);
    assert.equal(bobHijackSync.json?.code, 'FOLDER_OWNED_BY_OTHER');

    // User B also cannot proxy User A's Drive file ID via /api/workspace/drive-media
    const bobDriveProxyIdor = await apiJson(
      baseUrl,
      '/api/workspace/drive-media/driveFileAlice00001/thumb',
      { token: 'tok-user-b' },
    );
    assert.equal(bobDriveProxyIdor.res.status, 403);

    // 12. Challenge-Response Drive Verification (when Drive owner email differs from Firebase email)
    await apiJson(baseUrl, '/api/auth/session', { method: 'POST', token: 'tok-user-c-unmatched' });
    const claraChallenge = await apiJson(baseUrl, '/api/drive/sync', {
      method: 'POST',
      token: 'tok-user-c-unmatched',
      body: { folderUrl: 'https://drive.google.com/drive/folders/1FolderOwnedByClara1234567890abcd' },
    });
    assert.equal(claraChallenge.res.status, 403);
    assert.equal(claraChallenge.json?.code, 'FOLDER_VERIFICATION_REQUIRED');
    const tokenCode = claraChallenge.json?.verificationToken as string;
    assert.ok(tokenCode?.startsWith('PG-VERIFY-'));

    // Clara places token in Drive folder description -> Verify succeeds -> Sync succeeds
    mockFolders['1FolderOwnedByClara1234567890abcd'].description = `Portfolio ${tokenCode}`;
    const claraVerify = await apiJson(baseUrl, '/api/drive/verify-folder', {
      method: 'POST',
      token: 'tok-user-c-unmatched',
      body: { folderUrl: 'https://drive.google.com/drive/folders/1FolderOwnedByClara1234567890abcd' },
    });
    assert.equal(claraVerify.res.status, 200);
    assert.equal(claraVerify.json?.verified, true);

    const claraSyncAfter = await apiJson(baseUrl, '/api/drive/sync', {
      method: 'POST',
      token: 'tok-user-c-unmatched',
      body: { folderUrl: 'https://drive.google.com/drive/folders/1FolderOwnedByClara1234567890abcd' },
    });
    assert.equal(claraSyncAfter.res.status, 200);
    assert.equal(claraSyncAfter.json?.ok, true);

    // 13. User A creates a Private gallery and an Unlisted gallery; User B cannot view/edit/publish/delete them
    const aliceSettings = (userABootstrap.json?.settings || {}) as Parameters<
      typeof createDefaultDesignConfig
    >[0];

    const aliceCreatePrivate = await apiJson(baseUrl, '/api/workspace/galleries', {
      method: 'POST',
      token: 'tok-user-a',
      body: {
        gallery: {
          slug: 'alice-private-session',
          eventName: 'Alice Private Session',
          clientName: 'Private Client',
          eventDate: '2026-12-20',
          category: 'Studio session',
          description: 'Owner only gallery',
          status: 'published',
          accessMode: 'private',
          hasPassword: false,
          allowIndividualDownload: true,
          allowBulkDownload: true,
          expiresAt: new Date(Date.now() + 86400000 * 30).toISOString(),
          photoCount: 1,
          driveFolderId: '1FolderOwnedByAlice1234567890abcd',
          driveFolderName: 'Alice Wedding Folder',
          driveLastSyncedAt: new Date().toISOString(),
          isSampleDemo: false,
          draftConfig: createDefaultDesignConfig(aliceSettings, 'm-alice-1'),
          publishedConfig: createDefaultDesignConfig(aliceSettings, 'm-alice-1'),
          hasUnpublishedChanges: false,
        },
        collections: [],
        media: [
          {
            id: 'm-alice-1',
            galleryId: 'pending',
            driveFileId: 'driveFileAlice00001',
            filename: 'ALICE_001.jpg',
            mimeType: 'image/jpeg',
            width: 1600,
            height: 1200,
            sizeBytes: 1_500_000,
            collectionId: '',
            sortOrder: 0,
            hidden: false,
            isPhotostrip: false,
            takenAt: new Date().toISOString(),
            thumbUrl: '',
            previewUrl: '',
          },
        ],
      },
    });
    assert.equal(aliceCreatePrivate.res.status, 201);
    const aliceGalleryId = (aliceCreatePrivate.json?.gallery as { id: string }).id;

    // Public anonymous visitor gets 401 auth_required on Private gallery
    const anonPrivate = await apiJson(baseUrl, '/api/public/galleries/alice-private-session');
    assert.equal(anonPrivate.res.status, 401);
    assert.equal(anonPrivate.json?.status, 'auth_required');

    // User B gets 403 forbidden on User A's Private gallery
    const bobPrivate = await apiJson(baseUrl, '/api/public/galleries/alice-private-session', {
      token: 'tok-user-b',
    });
    assert.equal(bobPrivate.res.status, 403);
    assert.equal(bobPrivate.json?.status, 'forbidden');

    // User A (owner) CAN open her own Private gallery
    const alicePrivate = await apiJson(baseUrl, '/api/public/galleries/alice-private-session', {
      token: 'tok-user-a',
    });
    assert.equal(alicePrivate.res.status, 200);
    assert.equal(alicePrivate.json?.status, 'ready');

    // Cross-tenant IDOR checks: User B cannot update, publish, duplicate, or delete User A's gallery
    const bobPatch = await apiJson(
      baseUrl,
      `/api/workspace/galleries/${encodeURIComponent(aliceGalleryId)}`,
      { method: 'PATCH', token: 'tok-user-b', body: { eventName: 'Hacked' } },
    );
    assert.equal(bobPatch.res.status, 403);

    const bobPublish = await apiJson(
      baseUrl,
      `/api/workspace/galleries/${encodeURIComponent(aliceGalleryId)}/publish`,
      { method: 'POST', token: 'tok-user-b' },
    );
    assert.equal(bobPublish.res.status, 403);

    const bobDuplicate = await apiJson(
      baseUrl,
      `/api/workspace/galleries/${encodeURIComponent(aliceGalleryId)}/duplicate`,
      { method: 'POST', token: 'tok-user-b' },
    );
    assert.equal(bobDuplicate.res.status, 403);

    const bobDelete = await apiJson(
      baseUrl,
      `/api/workspace/galleries/${encodeURIComponent(aliceGalleryId)}`,
      { method: 'DELETE', token: 'tok-user-b' },
    );
    assert.equal(bobDelete.res.status, 403);

    // User B's workspace remains completely empty and isolated
    const bobBootstrap = await apiJson(baseUrl, '/api/workspace/bootstrap', {
      token: 'tok-user-b',
    });
    assert.equal(bobBootstrap.res.status, 200);
    assert.deepEqual(bobBootstrap.json?.galleries, []);

    // 14. Per-user Workspace Branding Isolation: User A updates her studio name -> User B's settings unchanged
    const aliceSettingsUpdate = await apiJson(baseUrl, '/api/workspace/settings', {
      method: 'PATCH',
      token: 'tok-user-a',
      body: { businessName: 'Alice Fine Art Photography' },
    });
    assert.equal(aliceSettingsUpdate.res.status, 200);
    assert.equal(
      (aliceSettingsUpdate.json?.settings as { businessName: string }).businessName,
      'Alice Fine Art Photography',
    );

    const bobBootstrapAfter = await apiJson(baseUrl, '/api/workspace/bootstrap', {
      token: 'tok-user-b',
    });
    assert.notEqual(
      (bobBootstrapAfter.json?.settings as { businessName: string }).businessName,
      'Alice Fine Art Photography',
    );

    // 15. Super Admin platform overview, user suspension, plan update, and platform settings
    const saOverview = await apiJson(baseUrl, '/api/super-admin/overview', {
      token: 'tok-super-admin',
    });
    assert.equal(saOverview.res.status, 200);
    assert.ok((saOverview.json?.overview as { totalUsers: number }).totalUsers >= 4);

    // Suspend User B -> User B is immediately blocked (403) from workspace APIs
    const suspendBob = await apiJson(baseUrl, '/api/super-admin/users/uid-user-b', {
      method: 'PATCH',
      token: 'tok-super-admin',
      body: { status: 'suspended' },
    });
    assert.equal(suspendBob.res.status, 200);

    const bobBlocked = await apiJson(baseUrl, '/api/workspace/bootstrap', {
      token: 'tok-user-b',
    });
    assert.equal(bobBlocked.res.status, 403);

    // Reactivate User B -> access restored
    const reactivateBob = await apiJson(baseUrl, '/api/super-admin/users/uid-user-b', {
      method: 'PATCH',
      token: 'tok-super-admin',
      body: { status: 'active', planId: 'pro' },
    });
    assert.equal(reactivateBob.res.status, 200);
    assert.equal((reactivateBob.json?.user as { planId: string }).planId, 'pro');

    const bobRestored = await apiJson(baseUrl, '/api/workspace/bootstrap', {
      token: 'tok-user-b',
    });
    assert.equal(bobRestored.res.status, 200);

    // Update platform settings
    const updatePlatform = await apiJson(baseUrl, '/api/super-admin/settings', {
      method: 'PUT',
      token: 'tok-super-admin',
      body: { earlyAccessBannerText: 'Welcome Early Access Photographers.' },
    });
    assert.equal(updatePlatform.res.status, 200);
    assert.equal(
      (updatePlatform.json?.settings as { earlyAccessBannerText: string }).earlyAccessBannerText,
      'Welcome Early Access Photographers.',
    );
  } finally {
    await harness.close();
  }
});
