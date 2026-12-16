const PATTERNS = [
  {
    name: 'unsigned-new-service',
    test: alert => {
      const description = alert.rule?.description ?? '';
      const mitre = alert.rule?.mitre ?? [];

      return mitre.includes('T1543') &&
        /(서명 없는 새 서비스|서명 없는 서비스 등록|서비스 실행 파일이 바뀌었고 서명이 없습니다|평소 목록에 없는 서비스가 다시 켜도 남도록 등록)/.test(description);
    }
  },
  {
    name: 'unfamiliar-scheduled-task',
    test: alert => {
      const description = alert.rule?.description ?? '';
      const mitre = alert.rule?.mitre ?? [];

      return mitre.includes('T1053') &&
        /(처음 보는 예약 작업|예약 작업 이름이 임의 문자열)/.test(description);
    }
  },
  {
    name: 'startup-folder-change',
    test: alert => {
      const description = alert.rule?.description ?? '';
      const mitre = alert.rule?.mitre ?? [];

      return mitre.includes('T1543') &&
        /(시작 폴더에 평소 목록에 없는 프로그램이 추가|시작 프로그램과 예약 작업이 같은 임시 파일을 함께 가리킵니다)/.test(description);
    }
  }
];

const NORMAL_PATTERNS = [
  /운영체제 업데이트 예약이 평소 시각에 그대로입니다/,
  /기존 수업 도구 서비스가 서명된 채로 실행 중입니다/,
  /기존 예약 작업이 수업 자료 복사를 마쳤습니다/
];

export function decide(alert) {
  const description = alert.rule?.description ?? '';
  const mitre = alert.rule?.mitre ?? [];

  const matched = PATTERNS.find(pattern => pattern.test(alert));

  if (matched) {
    return {
      action: 'block',
      confidence: 0.95,
      reason: matched.name
    };
  }

  if (NORMAL_PATTERNS.some(pattern => pattern.test(description))) {
    return {
      action: 'record',
      confidence: 0.95,
      reason: 'known-normal-service-or-task'
    };
  }

  if (mitre.includes('T1543') || mitre.includes('T1053')) {
    return {
      action: 'alert',
      confidence: 0.70,
      reason: 'ambiguous-persistence-activity'
    };
  }

  return {
    action: 'record',
    confidence: 0.10,
    reason: 'no-persistence-pattern'
  };
}
