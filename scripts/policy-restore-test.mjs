
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
} from 'node:fs';

import { tmpdir } from 'node:os';
import { dirname, resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');

const backupPath = resolve(
  root,
  'backups/policy-backup.json'
);

const required = [
  'src/decider.mjs',
  'aleph.config.json',
  'supabase/notes.sql',
];

const BACKUP_VERSION = 2;

const sha = value =>
  createHash('sha256').update(value, 'utf8').digest('hex');

const sameList = (a, b) =>
  Array.isArray(a) &&
  a.length === b.length &&
  [...a].sort().every(
    (value, index) => value === [...b].sort()[index]
  );

function readAndVerifyBackup(path) {
  if (!existsSync(path)) {
    throw new Error(`백업 사본이 없습니다: ${path}`);
  }

  let parsed;

  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error(
      '백업 사본을 읽거나 JSON으로 해석할 수 없습니다.'
    );
  }

  assert.equal(
    parsed.schema,
    'aleph.policy-backup.v2',
    '백업 스키마 불일치'
  );

  assert.equal(
    parsed.backupVersion,
    BACKUP_VERSION,
    '백업 버전 불일치'
  );

  assert.ok(
    typeof parsed.createdAt === 'string' &&
      !Number.isNaN(Date.parse(parsed.createdAt)),
    '백업 생성 시각 누락 또는 오류'
  );

  assert.ok(
    sameList(parsed.allowedPolicyFiles, required),
    '허용된 정책 파일 변경 범위 불일치'
  );

  assert.ok(
    parsed.files &&
      sameList(Object.keys(parsed.files), required),
    '백업 파일 목록이 허용 범위와 불일치'
  );

  for (const file of required) {
    const item = parsed.files[file];

    assert.ok(
      item &&
        typeof item.content === 'string' &&
        typeof item.sha256 === 'string',
      `백업 파일 누락: ${file}`
    );

    assert.equal(
      sha(item.content),
      item.sha256,
      `백업 사본 해시 불일치: ${file}`
    );
  }

  return parsed;
}

const initialBackup = readAndVerifyBackup(backupPath);

console.log(
  `통과 · 백업 버전 v${initialBackup.backupVersion} 및 생성 시각 확인`
);

console.log(
  `통과 · 허용된 정책 파일 변경 범위 확인: ${required.join(', ')}`
);

for (const file of required) {
  console.log(`통과 · 최초 백업 무결성 ${file}`);
}

const sandbox = mkdtempSync(
  join(tmpdir(), 'aleph-policy-restore-')
);

const negativeTests = mkdtempSync(
  join(tmpdir(), 'aleph-policy-backup-negative-')
);

try {
  // 격리된 시험용 폴더에 백업 사본을 생성한다.
  for (const file of required) {
    const target = join(sandbox, file);

    mkdirSync(dirname(target), { recursive: true });

    writeFileSync(
      target,
      initialBackup.files[file].content,
      'utf8'
    );
  }

  const originalCopies = Object.fromEntries(
    required.map(file => [
      file,
      readFileSync(join(sandbox, file), 'utf8'),
    ])
  );

  // 1. 백업 파일 누락 검사
  const missingBackup = join(
    negativeTests,
    'missing.json'
  );

  assert.throws(
    () => readAndVerifyBackup(missingBackup),
    /백업 사본이 없습니다/u
  );

  // 2. 내용 변조 검사
  const corruptHash = join(
    negativeTests,
    'corrupt-hash.json'
  );

  const changedContent =
    initialBackup.files[required[0]].content +
    '\n// CORRUPTED\n';

  writeFileSync(
    corruptHash,
    JSON.stringify({
      ...initialBackup,
      files: {
        ...initialBackup.files,
        [required[0]]: {
          ...initialBackup.files[required[0]],
          content: changedContent,
        },
      },
    }),
    'utf8'
  );

  assert.throws(
    () => readAndVerifyBackup(corruptHash),
    /해시 불일치/u
  );

  // 3. 백업 버전 불일치 검사
  const wrongVersion = join(
    negativeTests,
    'wrong-version.json'
  );

  writeFileSync(
    wrongVersion,
    JSON.stringify({
      ...initialBackup,
      backupVersion: 1,
    }),
    'utf8'
  );

  assert.throws(
    () => readAndVerifyBackup(wrongVersion),
    /백업 버전 불일치/u
  );

  // 4. 허용 범위 변조 검사
  const wrongScope = join(
    negativeTests,
    'wrong-scope.json'
  );

  writeFileSync(
    wrongScope,
    JSON.stringify({
      ...initialBackup,
      allowedPolicyFiles: [
        ...required,
        'src/other.mjs',
      ],
    }),
    'utf8'
  );

  assert.throws(
    () => readAndVerifyBackup(wrongScope),
    /허용된 정책 파일 변경 범위 불일치/u
  );

  console.log(
    '통과 · 백업 누락·해시 변조·버전 불일치·허용 범위 변경 시 복구 중단'
  );

  // 5. 시험용 정책 사본 변조
  for (const file of required) {
    const target = join(sandbox, file);

    writeFileSync(
      target,
      originalCopies[file] +
        '\n// POLICY_RESTORE_TEST_TAMPER\n',
      'utf8'
    );

    assert.notEqual(
      sha(readFileSync(target, 'utf8')),
      initialBackup.files[file].sha256
    );
  }

  console.log(
    '통과 · 시험용 정책 사본 3개 변조 감지'
  );

  // 6. 복구 직전 백업 파일을 디스크에서 다시 읽고 검증
  const restoreBackup = readAndVerifyBackup(backupPath);

  assert.equal(
    restoreBackup.backupVersion,
    initialBackup.backupVersion
  );

  assert.deepEqual(
    [...restoreBackup.allowedPolicyFiles].sort(),
    [...initialBackup.allowedPolicyFiles].sort()
  );

  console.log(
    '통과 · 복구 직전 백업 재조회 및 버전·허용 범위·해시 재검증'
  );

  // 7. 검증된 백업으로 격리 사본 복구
  for (const file of required) {
    const item = restoreBackup.files[file];
    const target = join(sandbox, file);

    writeFileSync(target, item.content, 'utf8');

    const restored = readFileSync(target, 'utf8');

    assert.equal(
      sha(restored),
      item.sha256,
      `복구 후 해시 불일치: ${file}`
    );

    assert.equal(
      restored,
      originalCopies[file],
      `복구 내용 불일치: ${file}`
    );

    console.log(
      `통과 · 허용 범위 내 정책 사본 복구 ${file}`
    );
  }

  // 8. 복구된 설정의 주요 경로 확인
  const config = JSON.parse(
    readFileSync(
      join(sandbox, 'aleph.config.json'),
      'utf8'
    )
  );

  assert.ok(Array.isArray(config.allowedRoutes));

  for (const route of [
    'GET /api/notes',
    'POST /api/notes',
    'GET /api/notices',
    'POST /api/my/notes/:id/restore',
  ]) {
    assert.ok(
      config.allowedRoutes.includes(route),
      `허용 경로 누락: ${route}`
    );
  }

  console.log(
    '통과 · 복구된 allowedRoutes 핵심 경로 확인'
  );

  // 9. 복구된 정책의 정상 요청과 비허용 요청 확인
  const deciderPath = join(
    sandbox,
    'src/decider.mjs'
  );

  const { decide } = await import(
    pathToFileURL(deciderPath).href +
      `?run=${Date.now()}`
  );

  const baseRequest = {
    schema: 'aleph.decision.v1',
    requestId: 'policy-restore-test',
    deviceRegistered: true,
    recentEvents: [],
    service: 'notes',
    method: 'GET',
    route: 'GET /notes/:id',
    path: '/notes/example',
    signals: {
      source: 'none',
      region: 'unknown',
      network: 'unknown',
      hour: 12,
    },
  };

  assert.equal(
    (await decide(baseRequest)).decision,
    'allow',
    '정상 메모 조회가 허용되지 않음'
  );

  assert.equal(
    (
      await decide({
        ...baseRequest,
        method: 'POST',
        route: 'POST /notes/:id',
        path: '/notes/example',
      })
    ).decision,
    'deny',
    '허용되지 않은 경로가 거부되지 않음'
  );

  console.log(
    '통과 · 복구된 정책의 정상 요청 허용 및 비허용 요청 거부'
  );
} finally {
  rmSync(sandbox, {
    recursive: true,
    force: true,
  });

  rmSync(negativeTests, {
    recursive: true,
    force: true,
  });
}

console.log(
  '정책 백업 버전·허용 범위·무결성 검증 및 격리 사본 복구 재시험 완료'
);

console.log(
  '주의 · 운영 원본 파일과 Supabase 데이터는 변경하지 않았습니다.'
);
