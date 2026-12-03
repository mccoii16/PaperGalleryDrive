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

  const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as { alg: string; typ: string };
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

test('buildPublicGalleryResponse uses direct CDN + fallback proxy for unlisted galleries, and strict proxy for password galleries', () => {
  const tmpFile = path.join(os.tmpdir(), `pg-cdn-test-${Date.now()}.json`);
  try {
    const store = new GalleryServerStore(tmpFile);
    const settings = store.getAdminBootstrap().settings;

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

    const unlisted = store.createGallery({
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
        publishedConfig: null,
        hasUnpublishedChanges: false,
      },
      collections: [],
      media: makeMedia('m-fast-1'),
    });

    const locked = store.createGallery({
      gallery: {
        slug: 'private-locked-test',
        eventName: 'Private Locked Event',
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
        draftConfig: createDefaultDesignConfig(settings, 'm-priv-1'),
        publishedConfig: null,
        hasUnpublishedChanges: false,
      },
      password: 'secret-event-pass',
      collections: [],
      media: makeMedia('m-priv-1'),
    });

    const resolver = () => 'https://lh3.googleusercontent.com/drive-storage/MockSignedToken=s220';

    const unlistedRes = store.buildPublicGalleryResponse(unlisted.gallery.slug, false, 50, 250, null, resolver);
    assert.equal(unlistedRes.state, 'ready');
    assert.equal(
      unlistedRes.gallery?.media[0].thumbUrl,
      'https://lh3.googleusercontent.com/drive-storage/MockSignedToken=s640',
    );
    assert.equal(
      unlistedRes.gallery?.media[0].previewUrl,
      'https://lh3.googleusercontent.com/drive-storage/MockSignedToken=s1600',
    );
    assert.equal(
      unlistedRes.gallery?.media[0].fallbackThumbUrl,
      '/api/media/fast-unlisted-test/m-fast-1/thumb',
    );

    const unlockedRes = store.buildPublicGalleryResponse(locked.gallery.slug, true, 50, 250, 'signed-tok', resolver);
    assert.equal(unlockedRes.state, 'ready');
    assert.equal(
      unlockedRes.gallery?.media[0].thumbUrl,
      '/api/media/private-locked-test/m-priv-1/thumb?st=signed-tok',
    );
    assert.equal(unlockedRes.gallery?.media[0].fallbackThumbUrl, undefined);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});
