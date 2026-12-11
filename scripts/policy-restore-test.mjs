import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const backupPath = resolve(root, 'backups/policy-backup.json');
const backup = JSON.parse(readFileSync(backupPath, 'utf8'));
assert.equal(backup.schema, 'aleph.policy-backup.v1', '백업 스키마 불일치');
const required = ['src/decider.mjs', 'aleph.config.json', 'supabase/notes.sql'];
for (const path of required) assert.ok(backup.files?.[path], `백업 누락: ${path}`);
const sha = value => createHash('sha256').update(value, 'utf8').digest('hex');
for (const path of required) {
  const item = backup.files[path];
  assert.equal(sha(item.content), item.sha256, `백업 사본 해시 불일치: ${path}`);
  console.log(`통과 · 백업 사본 무결성 ${path}`);
}

// 실제 운영 파일은 수정하지 않는다. 격리된 임시 사본에서 변조·복구를 재현한다.
const sandbox = mkdtempSync(join(tmpdir(), 'aleph-policy-restore-'));
try {
  for (const path of required) {
    const target = join(sandbox, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, backup.files[path].content, 'utf8');
  }
  const before = Object.fromEntries(required.map(path => [path, readFileSync(join(sandbox, path), 'utf8')]));

  // 시험용 변조: 파일별로 원본에 없는 표식을 추가한다.
  for (const path of required) {
    writeFileSync(join(sandbox, path), before[path] + '\n// POLICY_RESTORE_TEST_TAMPER\n', 'utf8');
    assert.notEqual(sha(readFileSync(join(sandbox, path), 'utf8')), backup.files[path].sha256);
  }
  console.log('통과 · 시험용 정책 사본 3개 변조 감지');

  // 검증된 백업 내용으로 격리 사본을 복구한다.
  for (const path of required) {
    const item = backup.files[path];
    assert.equal(sha(item.content), item.sha256, `복구 전 백업 재검증 실패: ${path}`);
    writeFileSync(join(sandbox, path), item.content, 'utf8');
    const restored = readFileSync(join(sandbox, path), 'utf8');
    assert.equal(sha(restored), item.sha256, `복구 후 해시 불일치: ${path}`);
    assert.equal(restored, before[path], `복구 내용 불일치: ${path}`);
    console.log(`통과 · 백업에서 정책 사본 복구 ${path}`);
  }

  const config = JSON.parse(readFileSync(join(sandbox, 'aleph.config.json'), 'utf8'));
  assert.ok(Array.isArray(config.allowedRoutes));
  for (const route of ['GET /api/notes', 'POST /api/notes', 'GET /api/notices', 'POST /api/my/notes/:id/restore']) {
    assert.ok(config.allowedRoutes.includes(route), `허용 경로 누락: ${route}`);
  }
  console.log('통과 · 복구된 allowedRoutes 핵심 경로 확인');

  const deciderPath = join(sandbox, 'src/decider.mjs');
  const { decide } = await import(pathToFileURL(deciderPath).href + `?run=${Date.now()}`);
  const baseRequest = { schema:'aleph.decision.v1', requestId:'policy-restore-test', deviceRegistered:true, recentEvents:[], service:'notes', method:'GET', route:'GET /notes/:id', path:'/notes/example', signals:{source:'none',region:'unknown',network:'unknown',hour:12} };
  const allowed = await decide(baseRequest);
  assert.equal(allowed.decision, 'allow', '정상 메모 조회가 허용되지 않음');
  const denied = await decide({...baseRequest, method:'POST', route:'POST /notes/:id', path:'/notes/example'});
  assert.equal(denied.decision, 'deny', '허용되지 않은 경로가 거부되지 않음');
  console.log('통과 · 복구된 정책의 정상 요청 허용 및 비허용 요청 거부');
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}
console.log('정책 백업·변조 감지·사본 복구·정상/거부 정책 재시험 완료');
console.log('주의 · 운영 원본 파일과 Supabase 데이터는 변경하지 않았습니다.');
