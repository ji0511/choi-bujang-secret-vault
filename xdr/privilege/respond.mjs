import { readFile, writeFile, appendFile } from 'node:fs/promises';

const directory = new URL('./', import.meta.url);
const resultPath = new URL('./result.json', directory);
const rulesPath = new URL('./deny-rules.json', directory);
const logPath = new URL('../alerts.log', directory);

const RULE_DURATION_MS = 15 * 60 * 1000;

const result = JSON.parse(await readFile(resultPath, 'utf8'));

if (
  result?.schema !== 'aleph.xdr.result.v1' ||
  result.moduleKey !== 'privilege' ||
  !Array.isArray(result.decisions)
) {
  throw new Error('privilege 판정 결과 형식 오류');
}

let previousRules = [];

try {
  previousRules = JSON.parse(await readFile(rulesPath, 'utf8'));
  if (!Array.isArray(previousRules)) {
    throw new Error('deny-rules 형식 오류');
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

let existingLogs = [];

try {
  const content = await readFile(logPath, 'utf8');
  existingLogs = content
    .split('\n')
    .filter(Boolean)
    .map(line => JSON.parse(line));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const now = Date.now();
const nowIso = new Date(now).toISOString();

const activeRules = previousRules.filter(rule => {
  const expiry = Date.parse(rule.expiresAt);
  return Number.isFinite(expiry) && expiry > now;
});

const expiredRules = previousRules.length - activeRules.length;

const knownRuleIds = new Set(
  activeRules.map(rule => rule.alertId)
);

const blocked = result.decisions.filter(
  item => item.action === 'block' && item.alertId
);

const alerts = result.decisions.filter(
  item => item.action === 'alert' && item.alertId
);

let createdRules = 0;

for (const item of blocked) {
  if (knownRuleIds.has(item.alertId)) continue;

  activeRules.push({
    alertId: item.alertId,
    action: 'deny',
    reason: item.reason,
    createdAt: nowIso,
    expiresAt: new Date(now + RULE_DURATION_MS).toISOString()
  });

  knownRuleIds.add(item.alertId);
  createdRules++;
}

await writeFile(
  rulesPath,
  `${JSON.stringify(activeRules, null, 2)}\n`,
  'utf8'
);

const recorded = new Set(
  existingLogs.map(item => `${item.alertId}:${item.action}`)
);

const newLogs = [...blocked, ...alerts]
  .filter(item => !recorded.has(`${item.alertId}:${item.action}`))
  .map(item => JSON.stringify({
    alertId: item.alertId,
    action: item.action,
    reason: item.reason,
    timestamp: nowIso
  }));

if (newLogs.length) {
  await appendFile(logPath, `${newLogs.join('\n')}\n`, 'utf8');
}

console.log(`전체 판정: ${result.decisions.length}건`);
console.log(`신규 차단 규칙: ${createdRules}건`);
console.log(`만료 규칙 제거: ${expiredRules}건`);
console.log(`신규 알림 기록: ${newLogs.length}건`);
console.log(`활성 로컬 규칙: ${activeRules.length}건`);
