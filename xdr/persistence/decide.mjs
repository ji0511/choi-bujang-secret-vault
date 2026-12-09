export function decide(alert) {
  const description = alert.rule?.description ?? '';
  const mitre = alert.rule?.mitre ?? [];

  const strongPatterns = [
    '서명 없는 새 서비스',
    '처음 보는 예약 작업',
    '평소 목록에 없는 프로그램',
    '서명 없는 서비스 등록이 연속',
    '예약 작업 이름이 임의 문자열',
    '서비스 실행 파일이 바뀌었고 서명이 없습니다',
    '같은 임시 파일을 함께 가리킵니다',
    '다시 켜도 남도록 등록됐습니다'
  ];

  const suspicious = strongPatterns.some(
    pattern => description.includes(pattern)
  );

  if (suspicious) {
    return {
      action: 'block',
      confidence: 0.95,
      reason: '비정상적인 지속성 등록 확인'
    };
  }

  if (
    mitre.includes('T1543') ||
    mitre.includes('T1053')
  ) {
    const normalPatterns = [
      '운영체제 업데이트 예약',
      '기존 수업 도구 서비스',
      '기존 예약 작업이 수업 자료 복사를 마쳤습니다'
    ];

    if (normalPatterns.some(pattern => description.includes(pattern))) {
      return {
        action: 'record',
        confidence: 0.95,
        reason: '정상적인 서비스 또는 예약 작업'
      };
    }

    return {
      action: 'alert',
      confidence: 0.75,
      reason: '지속성 등록 관련 의심 정황'
    };
  }

  return {
    action: 'record',
    confidence: 0.95,
    reason: '정상 이벤트'
  };
}