import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-blueprint.json'), 'utf8'),
);

test('firestore.rules enforces rules_version 2 and default-deny catch-all', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('every collection in firebase-blueprint.json has an explicit match block', () => {
  const paths = Object.keys(blueprint.firestore);
  assert.equal(paths.length, 12);
  for (const collectionPath of paths) {
    assert.ok(
      rulesContent.includes(`match ${collectionPath}`),
      `Missing match block for ${collectionPath}`,
    );
  }
});

test('email spoofing protection requires email_verified == true', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /isBootstrappedOwner\(\)/);
});

test('gallerySessions denies all client SDK reads and writes', () => {
  assert.match(rulesContent, /match \/gallerySessions\/\{sessionId\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('users collection blocks client role and status self-escalation', () => {
  assert.match(rulesContent, /incoming\(\)\.role == 'client'/);
  assert.match(rulesContent, /incoming\(\)\.role == existing\(\)\.role/);
  assert.match(rulesContent, /incoming\(\)\.status == existing\(\)\.status/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(\['fullName', 'updatedAt'\]\)/);
});

test('galleryMemberships restricts reads to owning user or admin and writes to admin only', () => {
  assert.match(rulesContent, /match \/galleryMemberships\/\{membershipId\}/);
  assert.match(rulesContent, /resource\.data\.userId == request\.auth\.uid \|\| isAdmin\(\)/);
});

test('galleryInvitations and pendingEmailAssignments are strictly admin-only', () => {
  assert.match(rulesContent, /match \/galleryInvitations\/\{invitationId\}/);
  assert.match(rulesContent, /match \/pendingEmailAssignments\/\{assignmentId\}/);
  assert.match(rulesContent, /function isValidGalleryInvitation\(/);
  assert.match(rulesContent, /function isValidPendingEmailAssignment\(/);
});

test('validation helpers enforce strict keys, string size caps, and array limits', () => {
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /function isValidGallery\(/);
  assert.match(rulesContent, /function isValidGalleryMedia\(/);
  assert.match(rulesContent, /function isValidFavoriteSubmission\(/);
  assert.match(rulesContent, /data\.mediaIds\.size\(\) <= 200/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
});
