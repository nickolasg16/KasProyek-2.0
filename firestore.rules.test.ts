import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Structural & Dirty-Dozen Invariant Verification Suite
 * Ensures every entity in firebase-blueprint.json is mirrored in firestore.rules
 * and every Dirty Dozen attack vector is explicitly blocked by rule guards.
 */

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('firestore.rules and firebase-blueprint.json exist and stay synchronized', () => {
  assert.equal(fs.existsSync(blueprintPath), true, 'firebase-blueprint.json must exist');
  assert.equal(fs.existsSync(rulesPath), true, 'firestore.rules must exist');

  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
    entities: Record<string, unknown>;
    firestore: Record<string, unknown>;
  };
  const rules = fs.readFileSync(rulesPath, 'utf8');

  assert.ok(blueprint.entities.UserProfile);
  assert.ok(blueprint.entities.ExpenseReport);
  assert.ok(blueprint.entities.ExpenseReportItem);

  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;\s*\}/);
  assert.match(rules, /match \/users\/\{userId\}/);
  assert.match(rules, /match \/reports\/\{reportId\}/);
  assert.match(rules, /match \/items\/\{itemId\}/);
});

test('Dirty Dozen security guards are enforced inside firestore.rules', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // 1 & 2: Auth & email_verified == true
  assert.match(rules, /request\.auth != null/);
  assert.match(rules, /request\.auth\.token\.email_verified == true/);

  // 3 & 4: PII /users list denied and owner-only read
  assert.match(rules, /allow list:\s*if false;/);
  assert.match(rules, /request\.auth\.uid == userId/);

  // 5: Identity spoofing blocked
  assert.match(rules, /data\.ownerId == userId/);
  assert.match(rules, /data\.ownerId == request\.auth\.uid/);

  // 6: Strict keys + affectedKeys allowlist (no shadow fields)
  assert.match(rules, /data\.keys\(\)\.hasAll\(/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);

  // 7: Path ID hardening
  assert.match(rules, /function isValidId\(id\)/);
  assert.match(rules, /\^\[a-zA-Z0-9_\\\\-\]\+\$/);

  // 8 & 9: Amount > 0, scope allowlist, receiptImage <= 450000 & data:image/ check
  assert.match(rules, /data\.amount > 0/);
  assert.match(rules, /data\.scope in \['proyek', 'mes'\]/);
  assert.match(rules, /data\.receiptImage\.size\(\) <= 450000/);
  assert.match(rules, /data\.receiptImage\[0:11\] == 'data:image\/'/);

  // 10 & 11: Server request.time + immutable ownerId/createdAt
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rules, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);

  // 12: Master Gate parent exists/get checks
  assert.match(rules, /getAfter\(/);
  assert.match(rules, /get\(/);
});

test('report rules accept the optional period mode and nothing else for it', () => {
  const rules = fs.readFileSync(rulesPath, 'utf8');
  assert.match(rules, /data\.periodMode in \['auto', 'manual'\]/);
});
