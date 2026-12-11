
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');

const allowedPolicyFiles = [
  'src/decider.mjs',
  'aleph.config.json',
  'supabase/notes.sql',
];

const sha256 = value =>
  createHash('sha256').update(value, 'utf8').digest('hex');

let sourceCommit = null;

try {
  sourceCommit = execFileSync(
    'git',
    ['-C', root, 'rev-parse', 'HEAD'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }
  ).trim();
} catch {
  // Git 메타데이터가 없으면 커밋 정보는 null로 저장한다.
}

const files = {};

for (const path of allowedPolicyFiles) {
  const content = readFileSync(resolve(root, path), 'utf8');

  files[path] = {
    content,
    sha256: sha256(content),
  };
}

const backup = {
  schema: 'aleph.policy-backup.v2',
  backupVersion: 2,
  createdAt: new Date().toISOString(),
  sourceCommit,
  allowedPolicyFiles,
  files,
};

const output = resolve(root, 'backups/policy-backup.json');

mkdirSync(dirname(output), { recursive: true });

writeFileSync(
  output,
  `${JSON.stringify(backup, null, 2)}\n`,
  'utf8'
);

console.log(`정책 백업 생성 완료 · 버전 ${backup.backupVersion}`);
console.log(`허용된 복구 범위: ${allowedPolicyFiles.join(', ')}`);

for (const [path, item] of Object.entries(files)) {
  console.log(`${path} · SHA-256 ${item.sha256}`);
}
