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

    renderEvents({ status, mode, data, error } = {}) {
      const root = document.createElement('section');

      const addLine = (parent, label, value) => {
        const p = document.createElement('p');
        p.textContent = `${label}: ${value ?? '확인 불가'}`;
        parent.appendChild(p);
      };

      const title = document.createElement('h3');
      title.textContent = '접속 기록 및 XDR 경보';
      root.appendChild(title);

      if (status === 'CONTRACT_MISMATCH' || error?.code === 'CONTRACT_MISMATCH') {
        addLine(root, '조회 상태', '확인 불가(CONTRACT_MISMATCH)');
        addLine(root, '안내', '기록 데이터 계약을 확인할 수 없습니다.');
        return root;
      }

      if (status === 'loading') {
        addLine(root, '조회 상태', '기록을 불러오는 중입니다.');
        return root;
      }

      if (status === 'error') {
        addLine(root, '조회 상태', '기록을 불러오지 못했습니다.');
        addLine(root, '오류 내용', error?.message || '상세 오류 메시지 없음');
        return root;
      }

      if (status !== 'ok' || !Array.isArray(data)) {
        addLine(root, '조회 상태', '확인 불가');
        return root;
      }

      const events = [...data].sort((a, b) =>
        (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0)
      );

      if (events.length === 0) {
        addLine(root, '조회 결과', '표시할 기록이 없습니다.');
        return root;
      }

      const createFilter = (labelText, values) => {
        const wrapper = document.createElement('div');
        const label = document.createElement('label');
        const select = document.createElement('select');

        label.textContent = labelText;
        select.setAttribute('aria-label', labelText);

        const all = document.createElement('option');
        all.value = 'all';
        all.textContent = '전체';
        select.appendChild(all);

        values.forEach(value => {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = value;
          select.appendChild(option);
        });

        wrapper.appendChild(label);
        wrapper.appendChild(select);
        root.appendChild(wrapper);
        return select;
      };

      const uniqueValues = values =>
        [...new Set(values.filter(value => typeof value === 'string' && value))];

      const kindFilter = createFilter(
        '기록 종류',
        uniqueValues(events.map(event => event.kind))
      );

      const appFilter = createFilter(
        '업무 앱',
        uniqueValues(events.map(event => event.appId))
      );

      const accessFilter = createFilter(
        '접속 상태',
        uniqueValues(events.map(event => event.state?.access))
      );

      const list = document.createElement('div');
      root.appendChild(list);

      const detail = document.createElement('section');
      root.appendChild(detail);

      const kindLabel = value => ({
        access: '접속 기록(access)',
        xdr: 'XDR 경보(xdr)'
      })[value] || `기타(${value})`;

      const accessLabel = value => ({
        allowed: '허용(allowed)',
        denied: '거부(denied)',
        unknown: '확인 불가(unknown)'
      })[value] || `확인 불가(${value ?? 'unknown'})`;

      const sessionLabel = value => ({
        active: '활성(active)',
        expired: '만료(expired)',
        revoked: '철회됨(revoked)',
        unknown: '확인 불가(unknown)'
      })[value] || `확인 불가(${value ?? 'unknown'})`;

      const deviceLabel = value => ({
        compliant: '보안 기준 충족(compliant)',
        noncompliant: '보안 기준 미충족(noncompliant)',
        unknown: '확인 불가(unknown)'
      })[value] || `확인 불가(${value ?? 'unknown'})`;

      const showDetail = event => {
        detail.replaceChildren();
        detail.setAttribute('data-student-event-detail', event.id);

        const heading = document.createElement('h3');
        heading.textContent = `${event.id} 상세`;
        detail.appendChild(heading);

        addLine(detail, '사건 ID', event.id);
        addLine(detail, '업무 앱 ID', event.appId || '앱을 확인할 수 없음');
        addLine(detail, '근거', '');

        (Array.isArray(event.evidence) ? event.evidence : []).forEach(item => {
          addLine(detail, item.id, item.text);
        });

        addLine(detail, '규칙', '');

        (Array.isArray(event.rules) ? event.rules : []).forEach(item => {
          addLine(detail, item.id, item.text);
        });

        addLine(detail, '접속 상태', accessLabel(event.state?.access));
        addLine(detail, '세션 상태', sessionLabel(event.state?.session));
        addLine(detail, '기기 상태', deviceLabel(event.state?.device));
      };

      const renderList = () => {
        list.replaceChildren();
        detail.replaceChildren();

        const filtered = events.filter(event =>
          (kindFilter.value === 'all' || event.kind === kindFilter.value) &&
          (appFilter.value === 'all' || event.appId === appFilter.value) &&
          (accessFilter.value === 'all' || event.state?.access === accessFilter.value)
        );

        addLine(list, '표시 건수', `${filtered.length}건`);

        filtered.forEach(event => {
          const row = document.createElement('article');
          row.setAttribute('data-student-event-id', event.id);

          addLine(row, '사건 ID', event.id);
          addLine(row, '시각', event.at);
          addLine(row, '종류', kindLabel(event.kind));
          addLine(row, '업무 앱', event.appId || '앱을 확인할 수 없음');
          addLine(row, '요약', event.summary);

          const button = document.createElement('button');
          button.type = 'button';
          button.textContent = `${event.id} 상세`;
          button.setAttribute('aria-label', `${event.id} 상세`);
          button.addEventListener('click', () => showDetail(event));

          row.appendChild(button);
          list.appendChild(row);
        });

        if (filtered.length === 0) {
          addLine(list, '조회 결과', '조건에 맞는 기록이 없습니다.');
        }
      };

      [kindFilter, appFilter, accessFilter].forEach(filter => {
        filter.addEventListener('change', renderList);
      });

      renderList();
      return root;
    },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
