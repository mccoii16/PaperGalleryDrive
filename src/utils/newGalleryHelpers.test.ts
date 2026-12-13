import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMoreOptionsSummary,
  findExistingGalleriesForFolder,
  resolveGalleryNameOnFolderConnect,
  shouldAutoExpandAccessHelp,
  validateNewGallerySubmission,
} from './newGalleryHelpers';
import type { GalleryRecord } from '../types/gallery';
import { createDefaultDesignConfig } from './galleryUtils';

test('resolveGalleryNameOnFolderConnect suggests folder name initially and preserves user edits', () => {
  assert.equal(
    resolveGalleryNameOnFolderConnect({
      folderName: '  Siargao   Sessions ',
      currentName: '',
      userEditedName: false,
    }),
    'Siargao Sessions',
  );

  // User hasn't edited yet -> changing folder updates name to new folder name
  assert.equal(
    resolveGalleryNameOnFolderConnect({
      folderName: 'Cebu Reception',
      currentName: 'Siargao Sessions',
      userEditedName: false,
    }),
    'Cebu Reception',
  );

  // User edited name -> retrying or swapping folder preserves user edit
  assert.equal(
    resolveGalleryNameOnFolderConnect({
      folderName: 'RAW_2026_12_13',
      currentName: 'Andrea & Miguel',
      userEditedName: true,
    }),
    'Andrea & Miguel',
  );
});

test('buildMoreOptionsSummary produces accurate one-line summaries', () => {
  assert.equal(
    buildMoreOptionsSummary({
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expirationDays: 90,
      autoSyncEnabled: true,
    }),
    'Downloads on · Expires in 90 days · Auto-sync on',
  );

  assert.equal(
    buildMoreOptionsSummary({
      allowIndividualDownload: true,
      allowBulkDownload: false,
      expirationDays: 30,
      autoSyncEnabled: false,
    }),
    'Photo downloads only · Expires in 30 days · Auto-sync off',
  );

  assert.equal(
    buildMoreOptionsSummary({
      allowIndividualDownload: false,
      allowBulkDownload: false,
      expirationDays: 1,
      autoSyncEnabled: false,
    }),
    'Downloads off · Expires in 1 day · Auto-sync off',
  );
});

test('shouldAutoExpandAccessHelp opens help for permission failures but not link syntax errors', () => {
  assert.equal(shouldAutoExpandAccessHelp('Google Drive returned 403 permission denied'), true);
  assert.equal(shouldAutoExpandAccessHelp('Could not find folder or folder not shared with reader email'), true);
  assert.equal(shouldAutoExpandAccessHelp('Enter a valid Google Drive folder URL (e.g., https://drive.google.com/drive/folders/...).'), false);
  assert.equal(shouldAutoExpandAccessHelp('This looks like a single file link. Please paste a Google Drive folder link instead.'), false);
});

test('validateNewGallerySubmission enforces deliberate privacy choice and password on publish', () => {
  // Publishing without choosing access mode when no default is saved must fail
  const missingMode = validateNewGallerySubmission({
    intent: 'publish',
    eventName: 'Siargao Sessions',
    slug: 'siargao-sessions-abc123',
    accessMode: '',
    password: '',
    driveFolderId: 'folder-123',
  });
  assert.equal(missingMode.valid, false);
  assert.ok(missingMode.fieldErrors.accessMode);

  // Publishing password-protected gallery with short password must fail
  const shortPw = validateNewGallerySubmission({
    intent: 'publish',
    eventName: 'Siargao Sessions',
    slug: 'siargao-sessions-abc123',
    accessMode: 'password',
    password: '123',
    driveFolderId: 'folder-123',
  });
  assert.equal(shortPw.valid, false);
  assert.ok(shortPw.fieldErrors.password);

  // Saving a private draft without yet picking access mode succeeds
  const draftOk = validateNewGallerySubmission({
    intent: 'draft',
    eventName: 'Siargao Sessions',
    slug: 'siargao-sessions-abc123',
    accessMode: '',
    password: '',
    driveFolderId: 'folder-123',
  });
  assert.equal(draftOk.valid, true);

  // Publishing unlisted gallery with verified folder passes
  const publishOk = validateNewGallerySubmission({
    intent: 'publish',
    eventName: 'Siargao Sessions',
    slug: 'siargao-sessions-abc123',
    accessMode: 'unlisted',
    password: '',
    driveFolderId: 'folder-123',
  });
  assert.equal(publishOk.valid, true);
});

test('findExistingGalleriesForFolder detects existing owner galleries for a Drive folder', () => {
  const baseConfig = createDefaultDesignConfig(
    {
      businessName: 'Studio',
      logoText: 'Studio',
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
      maxZipFiles: 50,
      maxZipMb: 250,
    },
    '',
  );

  const galleries: GalleryRecord[] = [
    {
      id: 'g1',
      ownerId: 'u1',
      slug: 'older',
      eventName: 'Older',
      clientName: '',
      eventDate: '',
      category: '',
      description: '',
      status: 'published',
      accessMode: 'unlisted',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: '2027-01-01T00:00:00.000Z',
      photoCount: 10,
      driveFolderId: 'folder-abc',
      driveFolderName: 'My Folder',
      driveLastSyncedAt: '2026-12-01T00:00:00.000Z',
      isSampleDemo: false,
      draftConfig: baseConfig,
      publishedConfig: baseConfig,
      hasUnpublishedChanges: false,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 'g2',
      ownerId: 'u1',
      slug: 'newer',
      eventName: 'Newer',
      clientName: '',
      eventDate: '',
      category: '',
      description: '',
      status: 'draft',
      accessMode: 'private',
      hasPassword: false,
      allowIndividualDownload: true,
      allowBulkDownload: true,
      expiresAt: '2027-01-01T00:00:00.000Z',
      photoCount: 10,
      driveFolderId: 'folder-abc',
      driveFolderName: 'My Folder',
      driveLastSyncedAt: '2026-12-10T00:00:00.000Z',
      isSampleDemo: false,
      draftConfig: baseConfig,
      publishedConfig: null,
      hasUnpublishedChanges: true,
      visitsCount: 0,
      downloadsCount: 0,
      favoritesCount: 0,
      createdAt: '2026-12-10T00:00:00.000Z',
      updatedAt: '2026-12-10T00:00:00.000Z',
    },
  ];

  const found = findExistingGalleriesForFolder(galleries, 'folder-abc');
  assert.equal(found.length, 2);
  assert.equal(found[0].id, 'g2');
});
