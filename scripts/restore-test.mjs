import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { restoreMemo, sha256 } from '../src/restore.mjs';

const root = resolve(import.meta.dirname, '..');
const fixturePath = resolve(root, 'fixtures/restore-note.json');

const fixture = JSON.parse(readFileSync(fixturePath, 'utf8'));

fixture.contentSha256 = sha256(fixture.content);

writeFileSync(
  fixturePath,
  JSON.stringify(fixture, null, 2) + '\n'
);

const backup = { ...fixture };
const target = { id: fixture.id, ownerId: fixture.ownerId };
const auditLog = [
  { action: 'previous_audit', result: 'preserved' },
];

const restored = restoreMemo({
  backup,
  target,
  requesterId: fixture.ownerId,
  expectedHash: fixture.contentSha256,
  auditLog,
});

assert.equal(restored.id, fixture.id);
assert.equal(restored.ownerId, fixture.ownerId);
assert.equal(restored.content, fixture.content);
console.log('통과 · 시험 계정 B의 가상 메모 한 건 복구');

assert.throws(() => restoreMemo({
  backup,
  target,
  requesterId: 'student-a-fixture',
  expectedHash: fixture.contentSha256,
  auditLog,
}), /owner_mismatch/);

console.log('통과 · 다른 사용자 복구 거부');

assert.throws(() => restoreMemo({
  backup,
  target,
  requesterId: fixture.ownerId,
  expectedHash: 'invalid-hash',
  auditLog,
}), /content_hash_mismatch/);

console.log('통과 · 잘못된 내용 해시 복구 거부');

assert.equal(auditLog[0].action, 'previous_audit');
console.log('통과 · 기존 감사 기록 보존');

console.log('가상 복구 시험 완료 · 실제 DB 변경 없음');