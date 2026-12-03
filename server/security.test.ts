import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  checkPasswordRateLimit,
  hashGalleryPassword,
  issueGallerySessionToken,
  recordFailedPasswordAttempt,
  resetPasswordRateLimit,
  resolveContainedAssetPath,
  sanitizeDownloadFilename,
  verifyGalleryPassword,
  verifyGallerySessionToken,
} from './security';

test('scrypt password hashing verifies matching password and rejects wrong passwords', () => {
  const hash = hashGalleryPassword('cebu2026');
  assert.ok(hash.startsWith('scrypt$'));
  assert.notEqual(hash, 'cebu2026');
  assert.equal(verifyGalleryPassword('cebu2026', hash), true);
  assert.equal(verifyGalleryPassword('wrong-pass', hash), false);
});

test('HMAC gallery session tokens bind strictly to their gallery slug and reject tampering', () => {
  const { token } = issueGallerySessionToken('ayala-corporate-gala', 60);
  assert.equal(verifyGallerySessionToken(token, 'ayala-corporate-gala'), true);
  assert.equal(verifyGallerySessionToken(token, 'cebu-garden-wedding'), false);
  assert.equal(verifyGallerySessionToken(`${token}tampered`, 'ayala-corporate-gala'), false);
});

test('password rate limiter locks after 5 failed attempts and resets on success', () => {
  const key = `test-ip-${Date.now()}:locked-gallery`;
  const start = 1_700_000_000_000;
  for (let i = 0; i < 4; i += 1) {
    const res = recordFailedPasswordAttempt(key, start + i * 1000);
    assert.equal(res.locked, false);
  }
  const fifth = recordFailedPasswordAttempt(key, start + 5000);
  assert.equal(fifth.locked, true);
  assert.equal(checkPasswordRateLimit(key, start + 6000).allowed, false);

  resetPasswordRateLimit(key);
  assert.equal(checkPasswordRateLimit(key, start + 7000).allowed, true);
});

test('path containment and filename sanitization block traversal attempts', () => {
  const baseDir = path.resolve(process.cwd(), 'src/assets/images');
  assert.equal(resolveContainedAssetPath(baseDir, '/../../etc/passwd'), null);
  assert.equal(resolveContainedAssetPath(baseDir, '/src/assets/images/../../server.ts'), null);
  assert.ok(resolveContainedAssetPath(baseDir, '/src/assets/images/sample.jpg')?.startsWith(baseDir + path.sep));
  assert.equal(sanitizeDownloadFilename('../../evil"name.jpg'), 'evil_name.jpg');
});
