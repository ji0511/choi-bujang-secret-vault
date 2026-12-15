const checks = [
  {
    name: '비인증 메모 목록 조회',
    path: '/api/notes',
    expected: [401, 403],
  },
  {
    name: '비인증 메모 상세 조회',
    path: '/api/notes/00000000-0000-4000-8000-000000000001',
    expected: [401, 403],
  },
  {
    name: '비인증 관리자 권한 확인',
    path: '/api/admin-device-approval?action=check',
    expected: [401, 403],
  },
  {
    name: '비인증 복구 대시보드 조회',
    path: '/api/admin-recovery-dashboard',
    expected: [401, 403],
  },
];

const button = document.querySelector('#run-check');
const summary = document.querySelector('#summary');
const results = document.querySelector('#results');
const checkedAt = document.querySelector('#checked-at');

async function runCheck() {
  button.disabled = true;
  summary.textContent = '실제 서버에 읽기 전용 GET 요청을 보내고 있습니다.';
  results.replaceChildren();

  let passed = 0;

  for (const check of checks) {
    const row = document.createElement('tr');
    const name = document.createElement('td');
    const path = document.createElement('td');
    const expected = document.createElement('td');
    const observed = document.createElement('td');
    const verdict = document.createElement('td');
    const checked = document.createElement('td');

    name.textContent = check.name;
    path.textContent = check.path;
    expected.textContent = check.expected.map(code => `HTTP ${code}`).join(' 또는 ');

    const timestamp = new Date().toLocaleString('ko-KR');
    checked.textContent = timestamp;

    row.append(name, path, expected, observed, verdict, checked);
    results.append(row);

    try {
      const response = await fetch(check.path, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });

      observed.textContent = `HTTP ${response.status}`;

      if (check.expected.includes(response.status)) {
        verdict.textContent = '차단 확인';
        verdict.className = 'good';
        passed += 1;
      } else {
        verdict.textContent = '기대와 다른 응답';
        verdict.className = 'bad';
      }
    } catch (error) {
      observed.textContent = `요청 오류: ${error.message}`;
      verdict.textContent = '점검 실패';
      verdict.className = 'bad';
    }

    checked.textContent = new Date().toLocaleString('ko-KR');
  }

  summary.textContent =
    `${passed}/${checks.length}개 항목에서 비인증 접근 차단을 확인했습니다.`;

  checkedAt.textContent =
    `마지막 점검: ${new Date().toLocaleString('ko-KR')}`;

  button.disabled = false;
}

button.addEventListener('click', runCheck);
