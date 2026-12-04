import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesText = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules enforces strict multi-tenant ownerId isolation on galleries and sub-collections', () => {
  assert.match(rulesText, /match \/galleries\/\{galleryId\}/);
  assert.match(rulesText, /isOwner\(resource\.data\.ownerId\)/);
  assert.match(rulesText, /request\.resource\.data\.ownerId == request\.auth\.uid/);
  assert.match(rulesText, /request\.resource\.data\.ownerId == resource\.data\.ownerId/);
  assert.match(rulesText, /match \/collections\/\{collectionId\}/);
  assert.match(rulesText, /match \/galleryMedia\/\{mediaId\}/);
  assert.match(rulesText, /match \/workspaceSettings\/\{uid\}/);
});

test('firestore.rules enforces standard user self-registration and blocks role/plan self-escalation', () => {
  assert.match(rulesText, /match \/users\/\{uid\}/);
  assert.match(rulesText, /request\.resource\.data\.role == 'user'/);
  assert.match(rulesText, /request\.resource\.data\.status == 'active'/);
  assert.match(rulesText, /request\.resource\.data\.planId == 'early_access'/);
  assert.match(rulesText, /request\.resource\.data\.role == resource\.data\.role/);
  assert.match(rulesText, /request\.resource\.data\.planId == resource\.data\.planId/);
  assert.match(rulesText, /request\.resource\.data\.entitlementVersion == resource\.data\.entitlementVersion/);
});

test('firestore.rules restricts plans, platformSettings, and driveAuthorizations appropriately', () => {
  assert.match(rulesText, /match \/plans\/\{planId\}[\s\S]*allow write: if isSuperAdmin\(\)/);
  assert.match(rulesText, /match \/platformSettings\/\{docId\}[\s\S]*allow write: if isSuperAdmin\(\)/);
  assert.match(rulesText, /match \/driveAuthorizations\/\{folderId\}[\s\S]*allow write: if false/);
});

test('firestore.rules preserves legacy invitation collections read-only for super_admin and denies unknown paths', () => {
  assert.match(rulesText, /match \/galleryMemberships\/\{docId\}[\s\S]*allow write: if false/);
  assert.match(rulesText, /match \/galleryInvitations\/\{docId\}[\s\S]*allow write: if false/);
  assert.match(rulesText, /match \/\{document=\*\*\}[\s\S]*allow read, write: if false/);
});
