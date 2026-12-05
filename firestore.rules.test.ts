import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static & structural security rule verifier matching the Dirty Dozen specification
 * in security_spec.md. Validates every Eight-Pillar guard is present in firestore.rules.
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
const activePath = fs.existsSync(rulesPath) ? rulesPath : draftPath;
const rulesContent = fs.readFileSync(activePath, 'utf8');

test('Dirty Dozen #1: Global default-deny safety net is declared first', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('Dirty Dozen #2: Email verification is enforced for admin and writes', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
});

test('Dirty Dozen #3 & #4: Strict key allowlists prevent shadow/ghost field injection', () => {
  assert.match(rulesContent, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesContent, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /incoming\(\)\.ownerId == request\.auth\.uid/);
});

test('Dirty Dozen #5 & #6: Path variable hardening and string size bounds enforced', () => {
  assert.match(rulesContent, /function isValidId\(id\)/);
  assert.match(rulesContent, /id\.size\(\) <= 128/);
  assert.match(rulesContent, /data\.title\.size\(\) <= 100/);
});

test('Dirty Dozen #7 & #8: No blanket isSignedIn() list queries and PII is isolated to owner', () => {
  assert.doesNotMatch(rulesContent, /allow list:\s*if\s+isSignedIn\(\)\s*;/);
  assert.match(rulesContent, /match \/private\/\{docId\}/);
  assert.match(rulesContent, /request\.auth\.uid == userId/);
});

test('Dirty Dozen #9 & #10: Completions are append-only and locked chores enforce terminal state', () => {
  assert.match(rulesContent, /match \/completions\/\{completionId\}[\s\S]*allow update, delete: if false;/);
  assert.match(rulesContent, /existing\(\)\.locked == false/);
});

test('Dirty Dozen #11 & #12: Action-based affectedKeys allowlists and server timestamp checks', () => {
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
});
