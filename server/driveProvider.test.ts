import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { createServiceAccountJwtAssertion, resizeGoogleThumbnailUrl } from './driveProvider';
import { GalleryServerStore } from './store';
import { createDefaultDesignConfig } from '../src/utils/galleryUtils';

test('createServiceAccountJwtAssertion produces a valid RS256 signed JWT', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const jwt = createServiceAccountJwtAssertion(
    'svc@pd-event-gallery.iam.gserviceaccount.com',
    privateKey,
    1_700_000_000,
  );

  const parts = jwt.split('.');
  assert.equal(parts.length, 3);

  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
    alg: string;
    typ: string;
  };
  const claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
    iss: string;
    scope: string;
    iat: number;
    exp: number;
  };
  assert.equal(header.alg, 'RS256');
  assert.equal(header.typ, 'JWT');
  assert.equal(claims.iss, 'svc@pd-event-gallery.iam.gserviceaccount.com');
  assert.equal(claims.scope, 'https://www.googleapis.com/auth/drive.readonly');
  assert.equal(claims.exp - claims.iat, 3600);

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  verifier.end();
  assert.equal(verifier.verify(publicKey, Buffer.from(parts[2], 'base64url')), true);
});

test('resizeGoogleThumbnailUrl rewrites Drive CDN size suffixes safely', () => {
  const base = 'https://lh3.googleusercontent.com/drive-storage/AJQWtBExample=s220';
  assert.equal(
    resizeGoogleThumbnailUrl(base, 640),
    'https://lh3.googleusercontent.com/drive-storage/AJQWtBExample=s640',
  );
  assert.equal(
    resizeGoogleThumbnailUrl('https://lh3.googleusercontent.com/drive-storage/XYZ=s220-c', 1600),
    'https://lh3.googleusercontent.com/drive-storage/XYZ=s1600',
  );
  assert.equal(
    resizeGoogleThumbnailUrl(base, 99999),
    'https://lh3.googleusercontent.com/drive-storage/AJQWtBExample=s2048',
  );
  assert.equal(
    resizeGoogleThumbnailUrl('https://example.com/static.jpg', 640),
    'https://example.com/static.jpg',
  );
});

test('buildPublicGalleryResponse uses fast CDN URLs for unlisted galleries and strict tokenized proxy URLs for password/private galleries', () => {
  const tmpFile = path.join(os.tmpdir(), `pg-cdn-test-${Date.now()}.json`);
  try {
    const store = new GalleryServerStore(tmpFile);
    const ownerRes = store.syncAuthenticatedUser({
      uid: 'uid-owner',
      email: 'owner@studio.com',
      emailVerified: true,
      fullName: 'Owner Studio',
      signInProvider: 'password',
      iat: Math.floor(Date.now() / 1000) - 60,
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    assert.equal(ownerRes.ok, true);
    if (!ownerRes.ok) return;
    const owner = ownerRes.profile;
    const settings = store.getWorkspaceSettings(owner.uid);

    for (const folderId of ['folder-1', 'folder-2', 'folder-3']) {
      store.verifyDriveFolderOwnership(owner, {
        folderId,
        folderName: `Folder ${folderId}`,
        ownerEmails: ['owner@studio.com'],
        description: '',
        mimeType: 'application/vnd.google-apps.folder',
        trashed: false,
      });
    }

    const makeMedia = (id: string) => [
      {
        id,
        galleryId: 'pending',
        driveFileId: '1AbCdEfGhIjKlMnOpQrStUv',
        filename: 'IMG_001.jpg',
        mimeType: 'image/jpeg',
        width: 1600,
        height: 1200,
        sizeBytes: 2400000,
        collectionId: '',
        sortOrder: 0,
        hidden: false,
        isPhotostrip: false,
        takenAt: new Date().toISOString(),
        thumbUrl: '',
        previewUrl: '',
      },
    ];

    const unlisted = store.createGallery(owner, {
      gallery: {
        slug: 'fast-unlisted-test',
        eventName: 'Fast Unlisted Event',
        clientName: 'Client A',
        eventDate: '2026-12-20',
        category: 'Wedding',
        description: '',
        status: 'published',
        accessMode: 'unlisted',
        hasPassword: false,
        allowIndividualDownload: true,
        allowBulkDownload: true,
        expiresAt: new Date(Date.now() + 86400000 * 10).toISOString(),
        photoCount: 1,
        driveFolderId: 'folder-1',
        driveFolderName: 'Folder 1',
        driveLastSyncedAt: new Date().toISOString(),
        isSampleDemo: false,
        draftConfig: createDefaultDesignConfig(settings, 'm-fast-1'),
        publishedConfig: createDefaultDesignConfig(settings, 'm-fast-1'),
        hasUnpublishedChanges: false,
      },
      collections: [],
      media: makeMedia('m-fast-1'),
    });
    assert.equal(unlisted.ok, true);

    const locked = store.createGallery(owner, {
      gallery: {
        slug: 'password-locked-test',
        eventName: 'Password Locked Event',
        clientName: 'Client B',
        eventDate: '2026-12-20',
        category: 'Corporate event',
        description: '',
        status: 'published',
        accessMode: 'password',
        hasPassword: true,
        allowIndividualDownload: true,
        allowBulkDownload: true,
        expiresAt: new Date(Date.now() + 86400000 * 10).toISOString(),
        photoCount: 1,
        driveFolderId: 'folder-2',
        driveFolderName: 'Folder 2',
        driveLastSyncedAt: new Date().toISOString(),
        isSampleDemo: false,
        draftConfig: createDefaultDesignConfig(settings, 'm-pwd-1'),
        publishedConfig: createDefaultDesignConfig(settings, 'm-pwd-1'),
        hasUnpublishedChanges: false,
      },
      password: 'secret-event-pass',
      collections: [],
      media: makeMedia('m-pwd-1'),
    });
    assert.equal(locked.ok, true);

    const priv = store.createGallery(owner, {
      gallery: {
        slug: 'owner-private-test',
        eventName: 'Owner Private Event',
        clientName: 'Client C',
        eventDate: '2026-12-20',
        category: 'Studio session',
        description: '',
        status: 'published',
        accessMode: 'private',
        hasPassword: false,
        allowIndividualDownload: true,
        allowBulkDownload: true,
        expiresAt: new Date(Date.now() + 86400000 * 10).toISOString(),
        photoCount: 1,
        driveFolderId: 'folder-3',
        driveFolderName: 'Folder 3',
        driveLastSyncedAt: new Date().toISOString(),
        isSampleDemo: false,
        draftConfig: createDefaultDesignConfig(settings, 'm-priv-1'),
        publishedConfig: createDefaultDesignConfig(settings, 'm-priv-1'),
        hasUnpublishedChanges: false,
      },
      collections: [],
      media: makeMedia('m-priv-1'),
    });
    assert.equal(priv.ok, true);

    if (!unlisted.ok || !locked.ok || !priv.ok) return;
    const unlistedMediaId = unlisted.media[0].id;
    const lockedMediaId = locked.media[0].id;
    const privMediaId = priv.media[0].id;

    // 1. Unlisted gallery delivers direct Drive CDN URLs + proxy fallback for fast loading
    const unlistedRes = store.buildPublicGalleryResponse('fast-unlisted-test', {
      resolveDirectThumbUrl: () => 'https://lh3.googleusercontent.com/fast=s640',
      resolveDirectPreviewUrl: () => 'https://lh3.googleusercontent.com/fast=s1600',
    });
    assert.equal(unlistedRes.status, 'ready');
    assert.equal(
      unlistedRes.media?.[0].thumbUrl,
      'https://lh3.googleusercontent.com/fast=s640',
    );
    assert.equal(
      unlistedRes.media?.[0].fallbackThumbUrl,
      `/api/media/fast-unlisted-test/${unlistedMediaId}/thumb`,
    );

    // 2. Password-protected gallery strictly uses ?st= proxy URLs (no direct CDN bypass)
    const unlockedRes = store.buildPublicGalleryResponse('password-locked-test', {
      hasValidPasswordSession: true,
      passwordSessionToken: 'signed-tok',
      resolveDirectThumbUrl: () => 'https://lh3.googleusercontent.com/should-not-leak=s640',
    });
    assert.equal(unlockedRes.status, 'ready');
    assert.equal(
      unlockedRes.media?.[0].thumbUrl,
      `/api/media/password-locked-test/${lockedMediaId}/thumb?st=signed-tok`,
    );
    assert.equal(unlockedRes.media?.[0].fallbackThumbUrl, undefined);

    // 3. Private gallery strictly uses ?mt= owner media token (no direct CDN bypass)
    const privateRes = store.buildPublicGalleryResponse('owner-private-test', {
      authenticatedUser: owner,
      privateMediaToken: 'owner-media-tok',
      resolveDirectThumbUrl: () => 'https://lh3.googleusercontent.com/should-not-leak=s640',
    });
    assert.equal(privateRes.status, 'ready');
    assert.equal(
      privateRes.media?.[0].thumbUrl,
      `/api/media/owner-private-test/${privMediaId}/thumb?mt=owner-media-tok`,
    );
    assert.equal(privateRes.media?.[0].fallbackThumbUrl, undefined);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
