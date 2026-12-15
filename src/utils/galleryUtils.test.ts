import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFavoritesCsv,
  buildPublicGalleryUrl,
  daysUntilExpiration,
  extractDriveFolderId,
  isGalleryExpired,
  normalizePublicBaseUrl,
  sanitizeExternalUrl,
  slugifyEventName,
  splitIntoZipBatches,
} from './galleryUtils';

test('extractDriveFolderId parses standard folder URLs, user-indexed URLs, query URLs, and raw IDs', () => {
  const standard = extractDriveFolderId('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz123456?usp=sharing');
  assert.equal(standard.valid, true);
  assert.equal(standard.folderId, '1AbCdEfGhIjKlMnOpQrStUvWxYz123456');

  const userIndexed = extractDriveFolderId('https://drive.google.com/drive/u/2/folders/1XyZ9876543210AbCdEfGh');
  assert.equal(userIndexed.valid, true);
  assert.equal(userIndexed.folderId, '1XyZ9876543210AbCdEfGh');

  const queryForm = extractDriveFolderId('https://drive.google.com/open?id=1FolderIdViaQuery123456');
  assert.equal(queryForm.valid, true);
  assert.equal(queryForm.folderId, '1FolderIdViaQuery123456');

  const rawId = extractDriveFolderId('1RawFolderIdExample123456789');
  assert.equal(rawId.valid, true);
  assert.equal(rawId.folderId, '1RawFolderIdExample123456789');
});

test('extractDriveFolderId rejects single file links, non-Drive domains, and empty input', () => {
  assert.equal(extractDriveFolderId('').valid, false);
  assert.equal(extractDriveFolderId('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view').valid, false);
  assert.equal(extractDriveFolderId('https://example.com/drive/folders/1AbCdEfGhIjKlMnOpQr').valid, false);
  assert.equal(extractDriveFolderId('javascript:alert(1)').valid, false);
});

test('slugifyEventName produces clean URL-safe slugs', () => {
  assert.equal(slugifyEventName('Isabella & Mateo — Garden Wedding!'), 'isabella-mateo-garden-wedding');
  assert.equal(slugifyEventName('Chloe’s 18th Debut @ Cebu'), 'chloe-s-18th-debut-cebu');
  assert.equal(slugifyEventName('   '), 'untitled-gallery');
});

test('splitIntoZipBatches respects both file count and total size caps', () => {
  const items = [
    { id: '1', sizeBytes: 40 * 1024 * 1024 },
    { id: '2', sizeBytes: 40 * 1024 * 1024 },
    { id: '3', sizeBytes: 40 * 1024 * 1024 },
    { id: '4', sizeBytes: 10 * 1024 * 1024 },
  ];
  const bySize = splitIntoZipBatches(items, 50, 85 * 1024 * 1024);
  assert.equal(bySize.length, 2);
  assert.deepEqual(bySize[0].map((i) => i.id), ['1', '2']);
  assert.deepEqual(bySize[1].map((i) => i.id), ['3', '4']);

  const byCount = splitIntoZipBatches(items, 2, 500 * 1024 * 1024);
  assert.equal(byCount.length, 2);
  assert.equal(byCount[0].length, 2);
  assert.equal(byCount[1].length, 2);
});

test('buildFavoritesCsv escapes quotes and neutralizes spreadsheet formula injection', () => {
  const csv = buildFavoritesCsv([
    {
      filename: 'PDC_001.jpg',
      galleryName: 'Isabella & Mateo, "Cebu"',
      guestName: '=HYPERLINK("http://evil")',
      submittedAt: '2026-12-01',
    },
  ]);
  assert.ok(csv.includes('Filename,Gallery,Guest,Submitted At'));
  assert.ok(csv.includes('"Isabella & Mateo, ""Cebu"""'));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://evil"")"`));
});

test('expiration helpers and URL sanitization behave accurately', () => {
  const now = new Date('2026-12-03T00:00:00Z');
  assert.equal(isGalleryExpired('2026-12-01T00:00:00Z', now), true);
  assert.equal(isGalleryExpired('2026-12-10T00:00:00Z', now), false);
  assert.equal(daysUntilExpiration('2026-12-10T00:00:00Z', now), 7);

  assert.equal(buildPublicGalleryUrl('https://gallery.paperdreamscebu.com/', 'cebu-wedding'), 'https://gallery.paperdreamscebu.com/g/cebu-wedding');
  assert.equal(
    buildPublicGalleryUrl('https://paper-gallery-drive.vercel.app', 'anthony-wedding', 'https://paper-gallery-drive.vercel.app'),
    'https://piclaya.com/g/anthony-wedding',
  );
  assert.equal(
    buildPublicGalleryUrl('', 'anthony-wedding', 'https://paper-gallery-drive.vercel.app'),
    'https://piclaya.com/g/anthony-wedding',
  );
  assert.equal(buildPublicGalleryUrl('', 'anthony-wedding'), 'https://piclaya.com/g/anthony-wedding');
  assert.equal(
    normalizePublicBaseUrl('https://www.google.com/url?sa=E&q=https%3A%2F%2Fais-pre-3nqhzudnspxl3uc4ihcuhr-153258142864.asia-southeast1.run.app'),
    'https://ais-pre-3nqhzudnspxl3uc4ihcuhr-153258142864.asia-southeast1.run.app',
  );
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('https://m.me/paperdreamscebu'), 'https://m.me/paperdreamscebu');
});
