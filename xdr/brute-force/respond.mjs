
import { readFile, appendFile } from 'node:fs/promises';

const resultPath = new URL('./result.json', import.meta.url);
const logPath = new URL('../alerts.log', import.meta.url);

const result = JSON.parse(await readFile(resultPath, 'utf8'));

let existing = [];
try {
  const content = await readFile(logPath, 'utf8');
  existing = content.split('\n').filter(Boolean).map(line => JSON.parse(line));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const recordedIds = new Set(existing.map(item => item.alertId));

const blocked = result.decisions.filter(
  item => item.action === 'block' && !recordedIds.has(item.alertId)
);

const lines = blocked.map(item => JSON.stringify({
  alertId: item.alertId,
  action: item.action,
  reason: item.reason,
  timestamp: new Date().toISOString()
}));

if (lines.length) {
  await appendFile(logPath, lines.join('\n') + '\n', 'utf8');
}

console.log(`신규 기록 ${lines.length}건 완료`);
