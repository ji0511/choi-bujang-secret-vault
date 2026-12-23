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
	if (Array.isArray(event.supportedActions) && event.supportedActions.length > 0) {
  event.supportedActions.forEach(action => {
    const unsupported = document.createElement('button');
    unsupported.type = 'button';
    unsupported.textContent = `${action} 미지원`;
    unsupported.disabled = true;
    unsupported.setAttribute('aria-disabled', 'true');
    detail.appendChild(unsupported);
  });

  addLine(
    detail,
    '조치 안내',
    '조치 실행 연결은 준비 중입니다. 이 화면에서는 조치 요청을 전송하지 않습니다.'
  );
}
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

renderStatus({ devices, sessions, notifications, diagnostics, mode } = {}) {
  const root = document.createElement('section');

  const addLine = (parent, label, value) => {
    const p = document.createElement('p');
    p.textContent = `${label}: ${value ?? '확인 불가'}`;
    parent.appendChild(p);
  };

  const title = document.createElement('h3');
  title.textContent = '기기·세션·알림·진단 상태';
  root.appendChild(title);

  if (mode) addLine(root, '자료 모드', mode);

  const renderResource = (resource, name, type) => {
    const heading = document.createElement('h4');
    heading.textContent = name;
    root.appendChild(heading);

    if (!resource || resource.status === 'loading') {
      addLine(root, '조회 상태', '불러오는 중');
      return;
    }

    if (resource.status === 'error') {
      const error = resource.error || {};
      const details = [error.code, error.message].filter(Boolean).join(' · ');
      const timeout = /timeout|timed out|시간 초과/i.test(
        `${error.code || ''} ${error.message || ''}`
      );

      addLine(
        root,
        '조회 상태',
        `${name}을(를) 불러오지 못했습니다${timeout ? ' (시간 초과)' : ''}`
      );
      addLine(root, '오류 내용', details || '상세 오류 메시지 없음');
      addLine(root, '다시 시도', '다시 시도는 위쪽 다시 불러오기 버튼을 직접 누르세요.');
      return;
    }

    if (resource.status !== 'ok' || !Array.isArray(resource.data)) {
      addLine(root, '조회 상태', '확인 불가');
      return;
    }

    const rows = resource.data;

    if (rows.length === 0) {
      addLine(
        root,
        '조회 결과',
        type === 'device' ? '등록된 기기가 없습니다.' : '현재 연결이 없습니다.'
      );
      return;
    }

    addLine(root, '조회 결과', `${rows.length}건`);

    rows.forEach((item) => {
      if (type === 'device') {
        addLine(root, '기기 이름(label)', item.label);
        addLine(root, '기기 상태(status)', item.status);
      } else {
        addLine(root, '세션 ID(id)', item.id);
        addLine(root, '세션 상태(status)', item.status);
      }
    });

    if (type === 'session') {
      addLine(root, '관측 범위', '현재 검증된 연결 한 개입니다. 과거 세션 전체 목록이 아닙니다.');
    }
  };

  renderResource(devices, '기기', 'device');
  renderResource(sessions, '세션', 'session');

  const notificationTitle = document.createElement('h4');
  notificationTitle.textContent = '알림';
  root.appendChild(notificationTitle);

  if (!Array.isArray(notifications) || notifications.length === 0) {
    addLine(root, '알림', '주의할 알림이 없습니다.');
  } else {
    notifications.forEach((notification) => {
      addLine(root, '자료(resource)', notification.resource);
      addLine(root, '코드(code)', notification.code);
      addLine(root, '메시지(message)', notification.message);
    });
  }

  const diagnosticTitle = document.createElement('h4');
  diagnosticTitle.textContent = '진단 정보';
  root.appendChild(diagnosticTitle);

  const diagnosticData = diagnostics?.data;
  const diagnosticMeta = diagnostics?.meta;

  const safeDiagnostics = diagnostics?.status === 'ok' && diagnosticData
    ? {
        requestId: diagnosticData.requestId ?? diagnosticMeta?.requestId ?? null,
        component: diagnosticData.component ?? null,
        version: diagnosticData.version ?? null,
        checkedAt: diagnosticData.checkedAt ?? diagnosticMeta?.checkedAt ?? null,
        engine: {
          mode: diagnosticData.engine?.mode ?? null,
          code: diagnosticData.engine?.code ?? null
        }
      }
    : null;

  if (safeDiagnostics) {
    addLine(root, 'requestId', safeDiagnostics.requestId);
    addLine(root, 'component', safeDiagnostics.component);
    addLine(root, 'version', safeDiagnostics.version);
    addLine(root, 'checkedAt', safeDiagnostics.checkedAt);
    addLine(root, 'engine.mode', safeDiagnostics.engine.mode);
    addLine(root, 'engine.code', safeDiagnostics.engine.code);
  } else if (diagnostics?.status === 'loading') {
    addLine(root, '진단 상태', '불러오는 중');
  } else if (diagnostics?.status === 'error') {
    addLine(root, '진단 상태', '진단 정보를 불러오지 못했습니다.');
    addLine(root, '오류 내용', diagnostics.error?.message || '상세 오류 메시지 없음');
  } else {
    addLine(root, '진단 상태', '진단 정보를 확인할 수 없습니다.');
  }

  addLine(root, '복사 안내', '도움 요청에 사용할 수 있도록 위의 비밀이 아닌 진단 항목만 복사합니다.');

  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.textContent = '도움정보 복사';

  copyButton.addEventListener('click', async () => {
    if (!safeDiagnostics) {
      addLine(root, '복사 상태', '복사할 수 있는 진단 정보가 없습니다.');
      return;
    }

    const copyText = JSON.stringify(safeDiagnostics, null, 2);

    try {
      await navigator.clipboard.writeText(copyText);
      addLine(root, '복사 상태', '도움정보를 클립보드에 복사했습니다.');
    } catch {
      addLine(root, '복사 상태', '클립보드 복사에 실패했습니다. 브라우저 권한을 확인하세요.');
    }
  });

  root.appendChild(copyButton);

  return root;
},

    renderVulnerabilities({
      status = 'idle',
      mode = 'unknown',
      data = null,
      error = null
    } = {}) {
      const root = document.createElement('section');

      const addLine = (parent, label, value) => {
        if (value === null || value === undefined || value === '') return;

        const p = document.createElement('p');
        p.textContent = `${label}: ${String(value)}`;
        parent.appendChild(p);
      };

      const heading = document.createElement('h3');
      heading.textContent = '설치 패키지 버전과 알려진 취약점 조회 결과';
      root.appendChild(heading);

      const currentStatus =
        typeof status === 'string' ? status : 'error';

      const statusLabels = {
        idle: '조회 전(idle)',
        loading: '조회 중(loading)',
        error: '조회 실패(error)',
        ok: '조회 결과 수신(ok)'
      };

      addLine(
        root,
        '처리 상태',
        statusLabels[currentStatus] || `확인 불가(${currentStatus})`
      );

      if (currentStatus === 'idle') {
        addLine(root, '안내', '아직 설치 패키지 취약점 조회를 시작하지 않았습니다.');
        return root;
      }

      if (currentStatus === 'loading') {
        addLine(root, '안내', '설치 패키지의 정확한 버전과 OSV 정보를 조회하고 있습니다.');
        return root;
      }

      if (currentStatus === 'error') {
        addLine(root, '오류 메시지', error?.message);
        return root;
      }

      if (currentStatus !== 'ok') {
        addLine(root, '안내', '조회 결과를 확인할 수 없습니다.');
        return root;
      }

      const scanStatus =
        typeof data?.status === 'string' ? data.status : 'unverifiable';

      const scanLabels = {
        complete: '모두 조회',
        partial: '일부 조회 실패',
        not_checked: '아직 조회 안 함',
        not_configured: '조회 준비 미완료',
        unverifiable: 'lock 파일 확인 불가'
      };

      addLine(
        root,
        '전체 조회 상태',
        `${scanLabels[scanStatus] || '확인 불가'}(${scanStatus})`
      );

      addLine(root, 'lockfileVersion', data?.lockfileVersion);
      addLine(root, 'lockfileHash', data?.lockfileHash);
      addLine(root, '전체 확인 시각', data?.checkedAt);

      if (scanStatus === 'not_configured') {
        addLine(root, '안내', '조회 대상 프로젝트 설정이 준비되지 않았습니다.');
      } else if (scanStatus === 'not_checked') {
        addLine(root, '안내', '승인된 공개 패키지 조회 대상이 없어 아직 조회하지 않았습니다.');
      } else if (scanStatus === 'unverifiable') {
        addLine(root, '안내', 'lock 파일을 확인할 수 없어 패키지 취약점 조회 결과를 검증하지 못했습니다.');
      } else if (scanStatus === 'partial') {
        addLine(root, '안내', '일부 패키지의 조회 결과를 확인하지 못했습니다. 확인된 취약점 ID는 아래에 유지합니다.');
      }

      const packages = Array.isArray(data?.packages)
        ? data.packages
        : [];

      if (packages.length === 0) {
        if (
          scanStatus !== 'not_configured' &&
          scanStatus !== 'not_checked' &&
          scanStatus !== 'unverifiable'
        ) {
          addLine(root, '패키지 결과', '표시할 패키지 결과가 없습니다.');
        }
        return root;
      }

      const packageStatusLabels = {
        known_vulnerabilities: '알려진 항목 있음',
        none_found: '알려진 항목 없음',
        unverifiable: '조회 확인 불가'
      };

      for (const item of packages) {
        const row = document.createElement('section');

        if (typeof item?.name === 'string') {
          row.setAttribute('data-student-package-name', item.name);
        }

        if (typeof item?.version === 'string') {
          row.setAttribute('data-student-package-version', item.version);
        }

        const packageHeading = document.createElement('h4');
        packageHeading.textContent =
          `${String(item?.name ?? '패키지명 확인 불가')}@${String(item?.version ?? '버전 확인 불가')}`;
        row.appendChild(packageHeading);

        const packageStatus =
          typeof item?.status === 'string' ? item.status : 'unverifiable';

        const findings = Array.isArray(item?.vulnerabilities)
          ? item.vulnerabilities
          : [];

        if (packageStatus === 'unverifiable' && findings.length > 0) {
          addLine(
            row,
            '패키지 조회 상태',
            '일부 확인·전체 조회 확인 불가(unverifiable)'
          );
        } else {
          addLine(
            row,
            '패키지 조회 상태',
            `${packageStatusLabels[packageStatus] || '조회 확인 불가'}(${packageStatus})`
          );
        }

        addLine(row, '출처', item?.source);
        addLine(row, '패키지 확인 시각', item?.checkedAt);

        if (packageStatus === 'none_found') {
          addLine(
            row,
            '취약점 안내',
            '조회 범위에서 알려진 취약점 항목이 없습니다. 패키지 전체의 안전성을 보증하는 것은 아닙니다.'
          );
        } else if (packageStatus === 'unverifiable' && findings.length === 0) {
          addLine(
            row,
            '취약점 안내',
            '조회 결과를 확인할 수 없습니다. 취약점이 없다는 뜻이 아닙니다.'
          );
        } else if (packageStatus === 'known_vulnerabilities') {
          addLine(row, '취약점 안내', '알려진 취약점 항목이 확인되었습니다.');
        }

        if (findings.length > 0) {
          const findingsHeading = document.createElement('h5');
          findingsHeading.textContent = '취약점 항목';
          row.appendChild(findingsHeading);

          for (const finding of findings) {
            const findingRow = document.createElement('p');
            findingRow.textContent =
              `취약점 ID: ${String(finding?.id ?? '확인 불가')} · 수정 시각: ${String(finding?.modified ?? '확인 불가')}`;
            row.appendChild(findingRow);
          }
        }

        root.appendChild(row);
      }

      return root;
    },

renderAiConnection({ status, mode, data, error, checkedAt, explanationAccepted } = {}) {
  const root = document.createElement('section');

  const addLine = (label, value) => {
    const p = document.createElement('p');
    p.textContent = `${label}: ${value ?? '확인 불가'}`;
    root.appendChild(p);
  };

  const heading = document.createElement('h3');
  heading.textContent = 'AI 연결 점검';
  root.appendChild(heading);

  if (mode) addLine('실행 모드', mode);

  if (status === 'idle' || !status) {
    addLine('점검 상태', 'AI 연결 점검 전');
    addLine('안내', 'AI 연결을 시작하고 승인을 완료한 뒤 직접 점검하세요.');
    return root;
  }

  if (status === 'loading') {
    addLine('점검 상태', 'AI 연결 점검 중');
    addLine('안내', '응답을 기다려 주세요. 자동으로 다시 점검하지 않습니다.');
    return root;
  }

  if (status === 'ok') {
    addLine('점검 상태', 'AI 연결 점검 완료');

    const authorization = data?.audienceAuthorization;
    if (authorization === 'test') {
      addLine('권한 확인', '시험 연결 점검(test)');
    } else if (authorization === 'verified') {
      addLine('권한 확인', '앱 권한 확인 후 점검(verified)');
    } else {
      addLine('권한 확인', '확인 불가');
    }

    addLine('전송 확인', data?.transportChecked === true ? '확인됨(true)' : '확인 불가');
    addLine('모델 수', data?.modelCount);
    addLine('확인 시각', checkedAt);

    addLine(
      '사건 설명 상태',
      explanationAccepted === true
        ? '사건 설명 요청 승인 상태'
        : '사건 설명은 아직 실행하지 않았습니다.'
    );

    addLine('다시 점검', '다시 점검하려면 사용자가 현재 API 연결 점검을 직접 누르세요.');
    return root;
  }

  if (status === 'error') {
    const code = error?.code || 'AI_REQUEST_UNVERIFIED';
    const message = error?.message || 'AI 연결 점검 결과를 확인할 수 없습니다.';

    const guidance = {
      ON_AI_LOGIN_REQUIRED:
        '학생 앱에서 먼저 포털 계정을 연결하세요.',
      ON_AI_PROVISIONING_PENDING:
        '학생 앱 이용 권한의 발급·연결을 준비 중입니다. 담당자에게 계정 연결과 앱 권한을 확인하세요.',
      WB_CLCO_AUTH_REQUIRED:
        '계정 연결을 다시 확인하고 담당자에게 인증 상태를 확인하세요.',
      WB_CLCO_ACCESS_BLOCKED:
        '앱 접근이 제한됐습니다. 담당자에게 이용 권한을 확인하세요.',
      WB_CLCO_COHORT_BUDGET_EXHAUSTED:
        '반 사용량이 소진됐습니다. 담당자에게 확인하세요.',
      WB_CLCO_LIMIT_REACHED:
        'AI 이용 한도에 도달했습니다. 담당자에게 확인하세요.',
      WB_CLCO_SESSION_CLOSED:
        '현재 AI 이용 시간이 아닙니다. 이용 시간을 확인하세요.',
      WB_CLCO_RATE_LIMITED:
        '요청이 제한됐습니다. 잠시 뒤 직접 다시 점검하세요.',
      WB_CLCO_TIMEOUT:
        'AI 응답 시간이 초과됐습니다. 잠시 뒤 직접 다시 점검하세요.',
      REQUEST_TIMEOUT:
        '요청 시간이 초과됐습니다. 잠시 뒤 직접 다시 점검하세요.',
      ENGINE_TIMEOUT:
        '서버 확인 시간이 초과됐습니다. 잠시 뒤 직접 다시 점검하세요.',
      TIMEOUT:
        '요청 시간이 초과됐습니다. 잠시 뒤 직접 다시 점검하세요.',
      CANCELLED:
        '요청이 취소됐습니다. 이전 결과는 현재 결과가 아닙니다.',
      WB_CLCO_CANCELLED:
        '요청이 취소됐습니다. 이전 결과는 현재 결과가 아닙니다.',
      REQUEST_CANCELLED:
        '요청이 취소됐습니다. 이전 결과는 현재 결과가 아닙니다.',
      MODEL_NOT_CONFIGURED:
        '사용할 수 있는 모델이 없습니다. 담당자에게 모델 허용 설정을 확인하세요.',
      ON_AI_MODEL_LIST_EMPTY:
        '현재 앱 권한으로 사용할 수 있는 모델이 없습니다. 담당자에게 모델 허용 설정을 확인하세요.',
      ON_AI_AUTHORIZATION_CHANGED:
        'AI 이용 권한이 변경됐습니다. 담당자에게 현재 권한을 확인하세요.',
      AI_REQUEST_UNVERIFIED:
        'AI 연결 결과를 확인할 수 없습니다. 담당자에게 확인을 요청하세요.'
    };

    addLine('점검 상태', 'AI 연결 점검 실패');
    addLine('오류 코드(code)', code);
    addLine('오류 안내(message)', message);
    addLine('원인별 조치', guidance[code] || 'AI 연결 상태를 확인할 수 없습니다. 담당자에게 확인을 요청하세요.');
    addLine('다시 점검', '잠시 뒤 사용자가 현재 API 연결 점검을 직접 실행하세요.');
    return root;
  }

  addLine('점검 상태', 'AI 연결 상태 확인 불가');
  return root;
},

renderExplanation({ event, explanation, checkedAt } = {}) {
  const root = document.createElement('section');

  const addLine = (label, value) => {
    const p = document.createElement('p');
    p.textContent = `${label}: ${value ?? '확인 불가'}`;
    root.appendChild(p);
  };

  const heading = document.createElement('h3');
  heading.textContent = '보안 이벤트 설명';
  root.appendChild(heading);

  if (explanation?.status === 'error') {
    addLine('설명 상태', 'AI 사건 설명 실패');
    addLine('오류 코드(code)', explanation.error?.code || 'AI_REQUEST_UNVERIFIED');
    addLine('오류 안내(message)', explanation.error?.message || '사건 설명 결과를 확인할 수 없습니다.');
    addLine('기록 상태', '실패해도 원본 보안 기록은 그대로 유지됩니다.');
    return root;
  }

  if (!event) {
    addLine('설명 상태', '보안 기록에서 기록을 먼저 선택하세요.');
    return root;
  }

  if (explanation?.status === 'loading') {
    addLine('설명 상태', 'AI 사건 설명 요청 중');
    return root;
  }

  if (explanation?.status !== 'ok') {
    addLine('설명 상태', 'AI 사건 설명을 아직 요청하지 않았습니다.');
    return root;
  }

  const data = explanation.data;

  if (!data) {
    addLine('설명 상태', 'AI 설명을 표시할 수 없습니다.');
    addLine('실패 이유', '설명 데이터가 없습니다.');
    return root;
  }

  const evidence = Array.isArray(event.evidence) ? event.evidence : [];
  const rules = Array.isArray(event.rules) ? event.rules : [];
  const supportedActions = Array.isArray(event.supportedActions)
    ? event.supportedActions : [];

  const evidenceById = new Map(evidence.map(item => [item.id, item]));
  const evidenceIds = data?.evidenceIds;

  const evidenceValid =
    Array.isArray(evidenceIds) &&

    new Set(evidenceIds).size === evidenceIds.length &&
    evidenceIds.every(id => evidenceById.has(id));

  if (!evidenceValid) {
    addLine('설명 상태', 'AI 설명을 표시할 수 없습니다.');
    addLine('실패 이유', '인용한 근거 ID가 현재 기록의 근거와 일치하지 않습니다.');
    addLine('기록 상태', '원본 보안 기록은 그대로 유지됩니다.');
    return root;
  }

  if (
    !data ||
    typeof data.summary !== 'string' ||
    !Array.isArray(data.proposals) ||
    data.executed !== false ||
    data.requiresHumanConfirmation !== true
  ) {
    addLine('설명 상태', 'AI 설명을 표시할 수 없습니다.');
    addLine('실패 이유', '설명 데이터 또는 사람 확인 조건을 검증할 수 없습니다.');
    return root;
  }

  const proposalsValid = data.proposals.every(proposal =>
    proposal &&
    typeof proposal.action === 'string' &&
    typeof proposal.reason === 'string' &&
    supportedActions.includes(proposal.action) &&
    Array.isArray(proposal.evidenceIds) &&
    proposal.evidenceIds.length > 0 &&
    new Set(proposal.evidenceIds).size === proposal.evidenceIds.length &&
    proposal.evidenceIds.every(id => evidenceById.has(id))
  );

  if (!proposalsValid) {
    addLine('설명 상태', 'AI 설명을 표시할 수 없습니다.');
    addLine('실패 이유', '제안된 조치 또는 제안 근거가 현재 기록과 일치하지 않습니다.');
    return root;
  }

  root.setAttribute('data-student-explanation-event', event.id);

  addLine('사건 ID', event.id);
  addLine('AI 설명(참고용)', data.summary);
  addLine('확인 시각', checkedAt);

  const evidenceHeading = document.createElement('h4');
  evidenceHeading.textContent = '인용한 근거';
  root.appendChild(evidenceHeading);

  evidenceIds.forEach(id => {
    addLine(`근거 ${id}`, evidenceById.get(id).text);
  });

  const rulesHeading = document.createElement('h4');
  rulesHeading.textContent = '관련 규칙';
  root.appendChild(rulesHeading);

  if (rules.length === 0) {
    addLine('규칙', '없음');
  } else {
    rules.forEach(rule => addLine(`규칙 ${rule.id}`, rule.text));
  }

  const stateHeading = document.createElement('h4');
  stateHeading.textContent = '현재 상태';
  root.appendChild(stateHeading);

  const stateNames = {
    access: '접속',
    session: '세션',
    device: '기기'
  };

  for (const [key, label] of Object.entries(stateNames)) {
    addLine(label, event.state?.[key] === 'unknown'
      ? '확인 불가(unknown)'
      : event.state?.[key] ?? '확인 불가');
  }

  const proposalHeading = document.createElement('h4');
  proposalHeading.textContent = 'AI 조치 제안';
  root.appendChild(proposalHeading);

  if (data.proposals.length === 0) {
    addLine('제안', supportedActions.length === 0
      ? '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상).'
      : 'AI가 이 기록에 맞는 조치를 제안하지 않았습니다.');
  } else {
    data.proposals.forEach(proposal => {
      addLine(`제안 조치 ${proposal.action}`, proposal.reason);
      addLine('제안 근거 ID', proposal.evidenceIds.join(', '));
      addLine('실행 조건', '사람 확인이 필요하며 아직 실행되지 않았습니다.');
    });
  }

  addLine('실행 상태', '실행되지 않았습니다(executed: false).');
  addLine('안내', 'AI 설명과 제안만으로 보안 조치는 실행되지 않습니다.');

  return root;
},

    renderAction({
      status = 'idle',
      event = null,
      actionId = null,
      target = null,
      receipt = null,
      observation = null,
      message = null,
      confirmationExpiresAt = null,
      error = null
    } = {}) {
      const root = document.createElement('section');

      const addLine = (label, value) => {
        if (value === null || value === undefined || value === '') return;

        const p = document.createElement('p');
        p.textContent = `${label}: ${String(value)}`;
        root.appendChild(p);
      };

      const heading = document.createElement('h3');
      heading.textContent = '보안 조치 요청 상태와 실제 결과';
      root.appendChild(heading);

      const statusLabels = {
        idle: '아직 미실행(idle)',
        loading: '조치 준비 또는 결과 조회 중(loading)',
        prepared: '준비됨·미실행(prepared)',
        executing: '서버에 전달 중(executing) · 결과 미확인',
        pending: '서버 접수·처리 중(pending) · ACK는 효과 확인이 아닙니다.',
        denied: '연동 시스템 거절(denied)',
        failed: '연동 시스템 실패(failed)',
        unknown: '결과 불명(unknown) · 효과 없음이나 성공으로 판단하지 마세요.',
        expired: '확인 기한 지남(expired) · 다시 준비해야 합니다.',
        error: '요청이 처리되지 않았습니다(error)'
      };

      const currentStatus =
        typeof status === 'string' ? status : 'unknown';

      if (
        currentStatus === 'succeeded' &&
        observation?.effectApplied === true
      ) {
        addLine('상태', '효과 확인(succeeded)');
        addLine('관측 시각', observation.observedAt);
        addLine('effectApplied', 'true');
        addLine('receiptId', receipt?.receiptId);
      } else if (currentStatus === 'succeeded') {
        addLine(
          '상태',
          '결과 불명(unknown) · 실제 효과를 확인하지 못했습니다.'
        );
        addLine('안내', '연동 시스템 결과만 재조회하세요.');
      } else {
        addLine(
          '상태',
          statusLabels[currentStatus] || `확인 불가(${currentStatus})`
        );
      }

      if (currentStatus === 'prepared') {
        addLine('확인 기한', confirmationExpiresAt);
        addLine('실행 상태', '준비만 완료됐으며 아직 실행되지 않았습니다.');
      }

      if (currentStatus === 'executing') {
        addLine('처리 상태', '서버 전달 중이며 결과는 아직 확인되지 않았습니다.');
      }

      if (currentStatus === 'pending') {
        addLine('처리 상태', '서버가 요청을 접수했습니다. 실제 효과는 아직 확인되지 않았습니다.');
      }

      if (currentStatus === 'unknown') {
        addLine('안내', '효과 없음으로 단정하지 말고 연동 시스템 결과만 재조회하세요.');
      }

      if (currentStatus === 'expired') {
        addLine('안내', '확인 기한이 지났으므로 조치를 다시 준비해야 합니다.');
      }

      if (currentStatus === 'error') {
        addLine('오류 코드', error?.code);
        addLine('오류 안내', error?.message);
        addLine('오류 메시지', message);
      } else if (
        currentStatus === 'denied' ||
        currentStatus === 'failed'
      ) {
        addLine('처리 메시지', message);
      } else if (message) {
        addLine('안내', message);
      }

      if (event?.id) {
        addLine('사건 ID', event.id);
      }

      const evidenceIds = Array.isArray(event?.evidence)
        ? event.evidence
            .map(item => item?.id)
            .filter(id => typeof id === 'string' && id.length > 0)
        : [];

      if (evidenceIds.length > 0) {
        addLine('근거 ID', evidenceIds.join(', '));
      }

      addLine('조치 ID', actionId);
      addLine('실제 대상 ID', target?.id);
      addLine('대상 세대(generation)', target?.generation);
      addLine('요청 ID(requestId)', receipt?.requestId);
      addLine('영수증 ID(receiptId)', receipt?.receiptId);
      addLine('버전(version)', receipt?.version);

      if (event?.id) {
        root.setAttribute('data-student-action-event', String(event.id));
      }

      if (receipt?.requestId) {
        root.setAttribute(
          'data-student-action-request',
          String(receipt.requestId)
        );
      }

      return root;
    },
  };
}
