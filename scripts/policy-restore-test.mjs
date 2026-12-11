import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const backupPath = resolve(root, 'backups/policy-backup.json');
const required = ['src/decider.mjs', 'aleph.config.json', 'supabase/notes.sql'];
const sha = value => createHash('sha256').update(value, 'utf8').digest('hex');

function readAndVerifyBackup(path) {
  if (!existsSync(path)) throw new Error(`백업 사본이 없습니다: ${path}`);
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error('백업 사본을 읽거나 JSON으로 해석할 수 없습니다.');
  }
  assert.equal(parsed.schema, 'aleph.policy-backup.v1', '백업 스키마 불일치');
  for (const file of required) {
    const item = parsed.files?.[file];
    assert.ok(item && typeof item.content === 'string' && typeof item.sha256 === 'string',
      `백업 파일 누락: ${file}`);
    assert.equal(sha(item.content), item.sha256, `백업 사본 해시 불일치: ${file}`);
  }
  return parsed;
}

// 복구 시작 전 백업 사본의 존재·구조·해시를 확인한다.
const initialBackup = readAndVerifyBackup(backupPath);
for (const file of required) console.log(`통과 · 최초 백업 무결성 ${file}`);

const sandbox = mkdtempSync(join(tmpdir(), 'aleph-policy-restore-'));
const negativeTests = mkdtempSync(join(tmpdir(), 'aleph-policy-backup-negative-'));
try {
  // 실제 운영 파일이 아닌 격리된 임시 사본만 시험한다.
  for (const file of required) {
    const target = join(sandbox, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, initialBackup.files[file].content, 'utf8');
  }
  const originalCopies = Object.fromEntries(
    required.map(file => [file, readFileSync(join(sandbox, file), 'utf8')]),
  );

  // 백업이 없거나 변조되면 복구 전 검증 단계에서 반드시 중단되는지 확인한다.
  const missingBackup = join(negativeTests, 'missing-policy-backup.json');
  assert.throws(() => readAndVerifyBackup(missingBackup), /백업 사본이 없습니다/u);
  const corruptBackup = join(negativeTests, 'corrupt-policy-backup.json');
  writeFileSync(corruptBackup, JSON.stringify({
    ...initialBackup,
    files: {
      ...initialBackup.files,
      [required[0]]: {
        ...initialBackup.files[required[0]],
        content: initialBackup.files[required[0]].content + '\n// CORRUPTED\n',
      },
    },
  }), 'utf8');
  assert.throws(() => readAndVerifyBackup(corruptBackup), /해시 불일치/u);
  console.log('통과 · 백업 사본 누락 또는 변조 시 복구 중단');

  // 시험용 변조는 임시 사본에만 적용한다.
  for (const file of required) {
    const target = join(sandbox, file);
    writeFileSync(target, originalCopies[file] + '\n// POLICY_RESTORE_TEST_TAMPER\n', 'utf8');
    assert.notEqual(sha(readFileSync(target, 'utf8')), initialBackup.files[file].sha256);
  }
  console.log('통과 · 시험용 정책 사본 3개 변조 감지');

  // 중요: 복원 직전에 원본 백업 파일을 디스크에서 다시 읽는다.
  // 이 재검증이 실패하면 아래의 어떤 writeFileSync 복구 작업도 실행되지 않는다.
  const restoreBackup = readAndVerifyBackup(backupPath);
  console.log('통과 · 복원 직전 백업 사본 재조회 및 해시 재검증');

  for (const file of required) {
    const item = restoreBackup.files[file];
    const target = join(sandbox, file);
    writeFileSync(target, item.content, 'utf8');
    const restored = readFileSync(target, 'utf8');
    assert.equal(sha(restored), item.sha256, `복구 후 해시 불일치: ${file}`);
    assert.equal(restored, originalCopies[file], `복구 내용 불일치: ${file}`);
    console.log(`통과 · 검증된 백업에서 정책 사본 복구 ${file}`);
  }

  const config = JSON.parse(readFileSync(join(sandbox, 'aleph.config.json'), 'utf8'));
  assert.ok(Array.isArray(config.allowedRoutes));
  for (const route of [
    'GET /api/notes',
    'POST /api/notes',
    'GET /api/notices',
    'POST /api/my/notes/:id/restore',
  ]) {
    assert.ok(config.allowedRoutes.includes(route), `허용 경로 누락: ${route}`);
  }
  console.log('통과 · 복구된 allowedRoutes 핵심 경로 확인');

  const deciderPath = join(sandbox, 'src/decider.mjs');
  const { decide } = await import(pathToFileURL(deciderPath).href + `?run=${Date.now()}`);
  const baseRequest = {
    schema: 'aleph.decision.v1',
    requestId: 'policy-restore-test',
    deviceRegistered: true,
    recentEvents: [],
    service: 'notes',
    method: 'GET',
    route: 'GET /notes/:id',
    path: '/notes/example',
    signals: { source: 'none', region: 'unknown', network: 'unknown', hour: 12 },
  };
  const allowed = await decide(baseRequest);
  assert.equal(allowed.decision, 'allow', '정상 메모 조회가 허용되지 않음');
  const denied = await decide({
    ...baseRequest,
    method: 'POST',
    route: 'POST /notes/:id',
    path: '/notes/example',
  });
  assert.equal(denied.decision, 'deny', '허용되지 않은 경로가 거부되지 않음');
  console.log('통과 · 복구된 정책의 정상 요청 허용 및 비허용 요청 거부');
} finally {
  rmSync(sandbox, { recursive: true, force: true });
  rmSync(negativeTests, { recursive: true, force: true });
}

console.log('정책 백업·복원 직전 재검증·변조 감지·사본 복구·정상/거부 정책 재시험 완료');
console.log('주의 · 운영 원본 파일과 Supabase 데이터는 변경하지 않았습니다.');
