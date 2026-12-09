
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const fixtureUrl = new URL('../fixtures/brute-force.json', import.meta.url);

export async function readAlerts() {
  const raw = await readFile(fileURLToPath(fixtureUrl), 'utf8');
  const fixture = JSON.parse(raw);

  if (!Array.isArray(fixture.alerts)) {
    throw new Error('경보 목록 형식이 올바르지 않습니다.');
  }

  return fixture.alerts.map((alert) => ({
    id: alert.id,
    srcip: alert.data?.srcip ?? null,
    srcuser: alert.data?.srcuser ?? null,
    accounts: alert.data?.accounts ?? null,
    level: alert.rule?.level ?? null,
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const alerts = await readAlerts();
  console.log(JSON.stringify(alerts, null, 2));
}
