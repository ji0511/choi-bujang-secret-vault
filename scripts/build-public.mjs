
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { deploymentIdentity } from './deployment-identity.mjs';

const root = resolve(import.meta.dirname, '..');
const config = JSON.parse(
  await readFile(resolve(root, 'aleph.config.json'), 'utf8')
);

if (!Number.isInteger(config.step) || config.step < 1) {
  throw new Error('단계별 배포 식별 계약을 확인하세요.');
}

await mkdir(resolve(root, 'public'), { recursive: true });

const supabaseConfig = {
  url: process.env.SUPABASE_URL || '',
  publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || '',
};

await writeFile(
  resolve(root, 'public', 'supabase-config.json'),
  `${JSON.stringify(supabaseConfig)}\n`,
  'utf8'
);

if (!process.argv.includes('--local')) {
  const identity = deploymentIdentity(process.env, config);

  await writeFile(
    resolve(root, 'public', 'aleph.json'),
    `${JSON.stringify(identity, null, 2)}\n`,
    'utf8'
  );

  console.log('배포 저장소·커밋·주소를 public/aleph.json에 기록했습니다.');
}

console.log('공개 자료 복사 없이 빌드를 완료했습니다.');
