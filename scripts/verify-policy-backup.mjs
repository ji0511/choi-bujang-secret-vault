
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

const backup = JSON.parse(
  readFileSync(
    resolve(root, 'backups/policy-backup.json'),
    'utf8'
  )
);

const expected = [
  'src/decider.mjs',
  'aleph.config.json',
  'supabase/notes.sql',
];

const sha256 = value =>
  createHash('sha256').update(value, 'utf8').digest('hex');

const sameList = (a, b) =>
  Array.isArray(a) &&
  a.length === b.length &&
  [...a].sort().every(
    (value, index) => value === [...b].sort()[index]
  );

if (
  backup.schema !== 'aleph.policy-backup.v2' ||
  backup.backupVersion !== 2
) {
  throw new Error(
    '백업 버전 불일치: v2 백업만 복구할 수 있습니다.'
  );
}

if (!sameList(backup.allowedPolicyFiles, expected)) {
  throw new Error(
    '허용된 정책 파일 변경 범위가 기준 목록과 다릅니다.'
  );
}

if (
  !backup.files ||
  !sameList(Object.keys(backup.files), expected)
) {
  throw new Error(
    '백업 파일 목록이 허용된 정책 파일 범위와 다릅니다.'
  );
}

for (const path of expected) {
  const item = backup.files[path];

  if (
    !item ||
    typeof item.content !== 'string' ||
    sha256(item.content) !== item.sha256
  ) {
    throw new Error(`백업 파일 해시 불일치: ${path}`);
  }

  console.log(
    `통과 · 버전 v${backup.backupVersion} · 허용 범위 내 백업 무결성 ${path}`
  );
}

console.log(
  '정책 백업 버전·허용 파일 범위·내용 해시 검증 완료'
);
