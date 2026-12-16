import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const fixtureUrl = new URL('../fixtures/exfiltration.json', import.meta.url);

export async function readAlerts() {
  const raw = await readFile(fileURLToPath(fixtureUrl), 'utf8');
  const fixture = JSON.parse(raw);

  if (
    fixture?.schema !== 'aleph.xdr.fixture.v1' ||
    fixture.moduleKey !== 'exfiltration' ||
    !Array.isArray(fixture.alerts)
  ) {
    throw new Error('exfiltration 경보 목록 형식이 올바르지 않습니다.');
  }

  return fixture.alerts.map(alert => ({
    id: alert.id,
    timestamp: alert.timestamp ?? null,
    level: alert.rule?.level ?? null,
    mitre: alert.rule?.mitre ?? [],
    description: alert.rule?.description ?? '',
    sourceAddress: alert.data?.srcip ?? null,
    destinationAddress: alert.data?.dstip ?? null
  }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const alerts = await readAlerts();
  console.log(JSON.stringify(alerts, null, 2));
  console.log(`경보 건수: ${alerts.length}`);
}