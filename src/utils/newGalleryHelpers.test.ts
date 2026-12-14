import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMoreOptionsSummary,
  classifyDriveConnectionError,
  detectPhonePlatform,
  detectPreferredDriveGuideDevice,
  findExistingGalleriesForFolder,
  FRIENDLY_DRIVE_ERROR_MESSAGES,
  getManualPasteHint,
  resolveGalleryNameOnFolderConnect,
  shouldAutoExpandAccessHelp,
  shouldShowGuideInitially,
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

test('classifyDriveConnectionError maps every scenario to exact plain-English copy without jargon', () => {
  assert.equal(
    classifyDriveConnectionError({ rawMessage: 'Please paste your Google Drive folder link.' }).message,
    FRIENDLY_DRIVE_ERROR_MESSAGES.empty,
  );

  const singlePhoto = classifyDriveConnectionError({
    rawMessage: 'This link opens a single photo. Please copy the link to the folder containing your photos instead.',
  });
  assert.equal(singlePhoto.kind, 'single_photo');
  assert.equal(singlePhoto.highlightStep2, false);

  const invalidLink = classifyDriveConnectionError({
    rawMessage: 'Enter a valid Google Drive folder URL',
  });
  assert.equal(invalidLink.kind, 'invalid_link');
  assert.equal(invalidLink.message, FRIENDLY_DRIVE_ERROR_MESSAGES.invalid_link);

  const restricted = classifyDriveConnectionError({
    rawMessage: 'Permission denied by Google Drive (403) — share with connector email',
  });
  assert.equal(restricted.kind, 'restricted');
  assert.equal(restricted.message, FRIENDLY_DRIVE_ERROR_MESSAGES.restricted);
  assert.equal(restricted.highlightStep2, true);
  assert.equal(restricted.showOpenDriveAction, true);
  assert.equal(restricted.showRetryAction, true);

  const emptyFolder = classifyDriveConnectionError({ photoCount: 0 });
  assert.equal(emptyFolder.kind, 'empty_folder');
  assert.equal(emptyFolder.message, FRIENDLY_DRIVE_ERROR_MESSAGES.empty_folder);

  const notFound = classifyDriveConnectionError({ rawMessage: '404 Folder in the trash' });
  assert.equal(notFound.kind, 'not_found');
  assert.equal(notFound.message, FRIENDLY_DRIVE_ERROR_MESSAGES.not_found);

  const orgRestricted = classifyDriveConnectionError({
    rawMessage: 'cannotShareOutside domain policy restriction',
  });
  assert.equal(orgRestricted.kind, 'org_restricted');
  assert.equal(orgRestricted.message, FRIENDLY_DRIVE_ERROR_MESSAGES.org_restricted);

  const network = classifyDriveConnectionError({ isNetworkError: true });
  assert.equal(network.kind, 'network');
  assert.equal(network.message, FRIENDLY_DRIVE_ERROR_MESSAGES.network);

  const tempService = classifyDriveConnectionError({
    rawMessage: 'Google Drive API quota limit reached (429)',
  });
  assert.equal(tempService.kind, 'temporary_service');
  assert.equal(tempService.message, FRIENDLY_DRIVE_ERROR_MESSAGES.temporary_service);

  // Must never leak service account or raw API strings
  const unconfigured = classifyDriveConnectionError({
    rawMessage: 'GOOGLE_SERVICE_ACCOUNT_EMAIL not configured',
  });
  assert.equal(unconfigured.kind, 'temporary_service');
  assert.ok(!unconfigured.message.toLowerCase().includes('service account'));
  assert.ok(!unconfigured.message.includes('GOOGLE_SERVICE_ACCOUNT'));
});

test('device detection, phone platform, manual paste hint, and first-time guide visibility work accurately', () => {
  assert.equal(
    detectPreferredDriveGuideDevice({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' }),
    'phone',
  );
  assert.equal(
    detectPreferredDriveGuideDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8)' }),
    'phone',
  );
  assert.equal(
    detectPreferredDriveGuideDevice({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', viewportWidth: 1440 }),
    'computer',
  );
  assert.equal(detectPreferredDriveGuideDevice({ viewportWidth: 390, hasCoarsePointer: true }), 'phone');

  assert.equal(detectPhonePlatform('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), 'android');
  assert.equal(detectPhonePlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), 'iphone');

  assert.equal(
    getManualPasteHint({ isMobile: true }),
    'Press and hold inside the box, then tap Paste.',
  );
  assert.equal(
    getManualPasteHint({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', isMobile: false }),
    'Click inside the box and press Command + V.',
  );
  assert.equal(
    getManualPasteHint({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', isMobile: false }),
    'Click inside the box and press Ctrl + V.',
  );

  assert.equal(shouldShowGuideInitially({ hasConnectedFolders: false, hasExistingGalleries: false }), true);
  assert.equal(shouldShowGuideInitially({ hasConnectedFolders: true, hasExistingGalleries: false }), false);
  assert.equal(shouldShowGuideInitially({ hasConnectedFolders: false, hasExistingGalleries: true }), false);
});
