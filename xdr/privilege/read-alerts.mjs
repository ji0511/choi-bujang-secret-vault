import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const fixturePath = path.resolve(
  currentDir,
  '../fixtures/privilege.json'
);

const fixture = JSON.parse(
  fs.readFileSync(fixturePath, 'utf8')
);

if (!Array.isArray(fixture.alerts)) {
  throw new Error('경보 배열 alerts를 찾을 수 없습니다.');
}

const rows = fixture.alerts.map((alert) => ({
  timestamp: alert.timestamp ?? '',
  sourceAddress: alert.data?.srcip ?? '',
  account: alert.data?.srcuser ?? '',
  ruleLevel: alert.rule?.level ?? null,
  description: alert.rule?.description ?? ''
}));

for (const row of rows) {
  console.log(JSON.stringify(row));
}

console.log(`경보 건수: ${fixture.alerts.length}`);
console.log(`추출 줄 수: ${rows.length}`);

if (fixture.alerts.length !== rows.length) {
  throw new Error('경보 건수와 추출 줄 수가 일치하지 않습니다.');
}
