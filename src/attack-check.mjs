import { randomUUID } from 'node:crypto';

export async function runAttackChecks(config) {
  if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].includes(config.step)) {
    throw new Error('지원하지 않는 단계입니다.');
  }

  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
    throw new Error('실제 배포 주소를 확인하세요.');
  }

  if (app.protocol !== 'https:' || app.username || app.password || app.search || app.hash
      || app.pathname !== '/' || app.hostname.endsWith('.example')) {
    throw new Error('실제 HTTPS 배포 주소를 입력하세요.');
  }

  if (config.step < 3) {
    const response = await fetch(new URL('/data.json', app), {
      redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    const blocked = [401, 403, 404, 410].includes(response.status);
    return [{
      attackId: 'anonymous_note_read',
      expected: '비로그인 요청으로 자료를 읽을 수 없어야 함',
      observed: blocked ? `비로그인 자료 접근 차단 확인 (HTTP ${response.status})`
        : `비로그인 자료 접근 차단 확인 실패 (HTTP ${response.status})`,
    }];
  }

  const checks = [
    { attackId: 'anonymous_notes_list', path: '/api/notes', method: 'GET' },
    { attackId: 'anonymous_notes_create', path: '/api/notes', method: 'POST', body: { title: 'unauthorized', body: 'unauthorized' } },
    { attackId: 'anonymous_note_detail', path: `/api/notes/${randomUUID()}`, method: 'GET' },
  ];
  const results = [];
  for (const check of checks) {
    try {
      const response = await fetch(new URL(check.path, app), {
        method: check.method,
        headers: check.body ? { 'Content-Type': 'application/json' } : {},
        body: check.body ? JSON.stringify(check.body) : undefined,
        redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      const blocked = [401, 403].includes(response.status);
      results.push({
        attackId: check.attackId,
        expected: '로그인 토큰이 없는 요청은 HTTP 401 또는 403 JSON 오류로 거부되어야 함',
        observed: blocked ? `비로그인 요청 거부 확인 (HTTP ${response.status})`
          : `비로그인 요청 거부 확인 실패 (HTTP ${response.status})`,
      });
    } catch (error) {
      results.push({
        attackId: check.attackId,
        expected: '로그인 토큰이 없는 요청은 HTTP 401 또는 403 JSON 오류로 거부되어야 함',
        observed: `실제 배포 요청을 확인하지 못함 (${error?.message || 'network error'})`,
      });
    }
  }
  return results;
}
