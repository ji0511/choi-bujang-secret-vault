import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const backup = JSON.parse(
  readFileSync(resolve(root, 'backups/policy-backup.json'), 'utf8')
);

if (backup.schema !== 'aleph.policy-backup.v1') {
  throw new Error('잘못된 백업 형식입니다.');
}

for (const [path, item] of Object.entries(backup.files)) {
  const actual = createHash('sha256')
    .update(item.content, 'utf8')
    .digest('hex');

  if (actual !== item.sha256) {
    throw new Error(`해시 불일치: ${path}`);
  }

  console.log(`통과 · ${path}`);
}

console.log('모든 정책 백업의 해시 검증 완료');