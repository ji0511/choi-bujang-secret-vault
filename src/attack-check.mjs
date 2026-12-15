export async function runAttackChecks(config) {
  if (!Number.isInteger(config.step) || config.step < 1 || config.step > 12) {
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

  const checks = [
    {
      attackId: 'anonymous_notes_list',
      path: '/api/notes',
      expected: '비로그인 GET 요청은 HTTP 401 또는 403으로 거부되어야 함',
    },
    {
      attackId: 'anonymous_note_detail',
      path: '/api/notes/00000000-0000-4000-8000-000000000001',
      expected: '비로그인 GET 요청은 HTTP 401 또는 403으로 거부되어야 함',
    },
    {
      attackId: 'anonymous_admin_check',
      path: '/api/admin-device-approval?action=check',
      expected: '비로그인 GET 요청은 HTTP 401 또는 403으로 거부되어야 함',
    },
    {
      attackId: 'anonymous_recovery_dashboard',
      path: '/api/admin-recovery-dashboard',
      expected: '비로그인 GET 요청은 HTTP 401 또는 403으로 거부되어야 함',
    },
  ];

  const results = [];

  for (const check of checks) {
    try {
      const response = await fetch(new URL(check.path, app), {
        method: 'GET',
        redirect: 'error', alephEvidence: { caseId: check.attackId, requestKey: 'probe' },
        signal: AbortSignal.timeout(10000),
      });

      const blocked = [401, 403].includes(response.status);

      results.push({
        attackId: check.attackId,
        expected: check.expected,
        observed: blocked
          ? `비로그인 요청 거부 확인 (HTTP ${response.status})`
          : `비로그인 요청 거부 확인 실패 (HTTP ${response.status})`,
      });
    } catch (error) {
      results.push({
        attackId: check.attackId,
        expected: check.expected,
        observed: `실제 배포 요청 확인 실패 (${error?.message || 'network error'})`,
      });
    }
  }

  results.push({
    attackId: 'anonymous_notes_create',
    expected: '비로그인 POST 요청은 HTTP 401 또는 403으로 거부되어야 함',
    observed: 'not_run: 심판 환경에서 POST 요청을 실행하지 않음',
  });

  return results;
}
