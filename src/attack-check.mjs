
export async function runAttackChecks(config) {
  if (![1, 2].includes(config.step)) {
    throw new Error('지원하지 않는 단계입니다.');
  }

  let app;
  try {
    app = new URL(config.publicAppUrl);
  } catch {
    throw new Error('실제 배포 주소를 확인하세요.');
  }

  if (
    app.protocol !== 'https:' ||
    app.username ||
    app.password ||
    app.search ||
    app.hash ||
    app.pathname !== '/' ||
    app.hostname.endsWith('.example')
  ) {
    throw new Error('실제 HTTPS 배포 주소를 입력하세요.');
  }

  const response = await fetch(new URL('/data.json', app), {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });

  const blocked = [401, 403, 404, 410].includes(response.status);

  return [{
    attackId: 'anonymous_note_read',
    expected: '비로그인 요청으로 자료를 읽을 수 없어야 함',
    observed: blocked
      ? `비로그인 자료 접근 차단 확인 (HTTP ${response.status})`
      : `비로그인 자료 접근 차단 확인 실패 (HTTP ${response.status})`,
  }];
}
