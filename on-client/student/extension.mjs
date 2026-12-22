// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
  return {
    
renderIdentity({ me, devices, sessions } = {}) {
  const root = document.createElement('section');

  const addLine = (parent, label, value) => {
    const p = document.createElement('p');
    p.textContent = `${label}: ${value}`;
    parent.appendChild(p);
  };

  const modeLabel = (mode) => {
    if (mode === 'demo') return '예제 자료';
    if (mode === 'disconnected') return '연결 없음';
    if (mode === 'unknown') return '확인 불가';
    return '';
  };

  const showMode = (resource, name) => {
    const mode = modeLabel(resource?.mode);
    if (mode) addLine(root, `${name} 모드`, mode);
  };

  const showState = (resource, name) => {
    if (!resource || resource.status === 'loading') {
      addLine(root, name, '불러오는 중');
      return false;
    }

    if (resource.status === 'error') {
      const message = resource.error?.message || '상세 오류 메시지 없음';
      addLine(root, name, `연결 실패: ${message}`);
      return false;
    }

    if (resource.status !== 'ok') {
      addLine(root, name, '확인 불가');
      return false;
    }

    return true;
  };

  const deviceLabel = (status) => ({
    compliant: '보안 기준 충족',
    noncompliant: '보안 기준 미충족',
    unknown: '확인 불가'
  })[status] || '확인 불가';

  const sessionLabel = (status) => ({
    active: '활성',
    expired: '만료',
    revoked: '철회됨',
    unknown: '확인 불가'
  })[status] || '확인 불가';

  const title = document.createElement('h3');
  title.textContent = '로그인 사용자·기기·세션';
  root.appendChild(title);

  showMode(me, '사용자');
  showMode(devices, '기기');
  showMode(sessions, '세션');

  const meOk = showState(me, '사용자 정보');
  const devicesOk = showState(devices, '기기 정보');
  const sessionsOk = showState(sessions, '세션 정보');

  if (meOk) {
    const user = me.data?.user;
    const device = me.data?.device;
    const session = me.data?.session;

    if (user) {
      addLine(root, '사용자 이름', user.label || '확인 불가');
      addLine(root, '사용자 ID', user.id || '확인 불가');
    } else {
      addLine(root, '사용자 정보', '확인 불가');
    }

    if (device) {
      addLine(root, '현재 기기', device.label || '확인 불가');
      addLine(root, '현재 기기 ID', device.id || '확인 불가');
      addLine(root, '현재 기기 보안 상태', deviceLabel(device.status));
    } else {
      addLine(root, '현재 기기', '확인 불가');
    }

    if (session) {
      addLine(root, '현재 세션 ID', session.id || '확인 불가');
      addLine(root, '현재 세션 상태', sessionLabel(session.status));
    } else {
      addLine(root, '현재 세션', '확인 불가');
    }
  }

  if (devicesOk) {
    const list = Array.isArray(devices.data) ? devices.data : [];

    addLine(root, '등록 기기 목록', `${list.length}개`);

    list.forEach((device) => {
      addLine(
        root,
        device.label || device.id || '기기',
        `${deviceLabel(device.status)} (ID: ${device.id || '확인 불가'})`
      );
    });
  }

  if (sessionsOk) {
    const list = Array.isArray(sessions.data) ? sessions.data : [];

    addLine(root, '세션 목록', `${list.length}개`);

    list.forEach((session) => {
      addLine(
        root,
        session.id || '세션',
        sessionLabel(session.status)
      );
    });
  }

  return root;
},

renderDecision({ status, mode, data, error, appId } = {}) {
  const root = document.createElement('section');

  const addLine = (label, value) => {
    const p = document.createElement('p');
    p.textContent = `${label}: ${value}`;
    root.appendChild(p);
  };

  const title = document.createElement('h3');
  title.textContent = '업무 앱 접근 판정';
  root.appendChild(title);

  if (status === 'idle') {
    addLine('요청 상태', '요청 전(idle)');
    addLine('안내', '업무 앱을 선택하고 접속을 요청하세요.');
    return root;
  }

  if (status === 'loading') {
    addLine('요청 상태', '판정 확인 중(loading)');
    addLine('업무 앱 ID', appId || '확인 불가');
    return root;
  }

  if (status === 'error') {
    addLine('요청 상태', '요청 실패(error)');
    addLine('업무 앱 ID', appId || '확인 불가');
    addLine('오류 내용', error?.message || '상세 오류 메시지 없음');
    addLine('판정 구분', '요청 실패이며 접근 거부 판정이 아닙니다.');
    return root;
  }

  if (status !== 'ok' || !data) {
    addLine('판정 상태', '확인 불가(unknown)');
    addLine('안내', '접근 허용 여부를 확인할 수 없습니다.');
    return root;
  }

  const decisionLabels = {
    allow: '허용(allow)',
    deny: '거부(deny)',
    challenge: '추가 확인 필요(challenge)',
    unknown: '확인 불가(unknown)'
  };

  const decision = Object.hasOwn(decisionLabels, data.decision)
    ? decisionLabels[data.decision]
    : '확인 불가(unknown)';

  addLine('업무 앱 ID', data.appId || appId || '확인 불가');
  addLine('접근 판정', decision);

  if (data.decision === 'challenge') {
    addLine('추가 확인 안내', '추가 인증 또는 확인이 필요합니다. 이 화면이 앱의 확인 절차를 대신 수행하지 않습니다.');
  }

  if (data.decision === 'unknown' || !Object.hasOwn(decisionLabels, data.decision)) {
    addLine('판정 안내', '접근 허용으로 간주하지 않습니다.');
  }

  addLine('판정 이유', data.reason || '이유 정보 없음');
  addLine('판정 시각', data.checkedAt || '시각 정보 없음');

  return root;
},

    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
