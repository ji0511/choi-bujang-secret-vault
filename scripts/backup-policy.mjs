import {
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';

const root = resolve(import.meta.dirname, '..');

const targets = [
  'src/decider.mjs',
  'aleph.config.json',
  'supabase/notes.sql',
];

const files = {};

for (const path of targets) {
  const absolute = resolve(root, path);
  const content = readFileSync(absolute, 'utf8');

  files[path] = {
    content,
    sha256: createHash('sha256')
      .update(content, 'utf8')
      .digest('hex'),
  };
}

const backup = {
  schema: 'aleph.policy-backup.v1',
  createdAt: new Date().toISOString(),
  files,
};

const output = resolve(root, 'backups/policy-backup.json');

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(backup, null, 2));

console.log('정책 백업 생성 완료');

for (const [path, item] of Object.entries(files)) {
  console.log(`${path} · SHA-256 ${item.sha256}`);
}