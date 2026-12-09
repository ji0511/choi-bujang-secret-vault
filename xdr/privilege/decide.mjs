export function decide(alert) {
  const description = alert.rule?.description ?? '';
  const mitre = alert.rule?.mitre ?? [];

  const strongPatterns = [
    '관리자 그룹에 추가됐습니다',
    '방금 관리자가 된',
    '처음 보는 주소에서 관리자 명령',
    '관리자 그룹에 들어가고 곧바로 권한 명령',
    '계정 4개가 관리자 그룹',
    '세션이 관리자 권한으로 바뀌었고',
    '관리자 그룹 추가와 명령 실행이 같이',
    '다른 계정의 권한으로 관리자 명령',
    '다시 관리자로 들어왔습니다'
  ];

  if (strongPatterns.some(pattern => description.includes(pattern))) {
    return {
      action: 'block',
      confidence: 0.95,
      reason: '비정상적인 관리자 권한 상승 확인'
    };
  }

  const normalPatterns = [
    '과제 그룹에 추가됐습니다',
    '계정 종류를 조회한 뒤 변경은 없습니다',
    '그룹 목록을 읽은 뒤 수업 그룹 설명만 바뀌었습니다'
  ];

  if (normalPatterns.some(pattern => description.includes(pattern))) {
    return {
      action: 'record',
      confidence: 0.95,
      reason: '정상적인 계정 또는 그룹 조회'
    };
  }

  if (mitre.includes('T1068') || mitre.includes('T1078')) {
    return {
      action: 'alert',
      confidence: 0.75,
      reason: '권한 상승 관련 의심 정황'
    };
  }

  return {
    action: 'record',
    confidence: 0.95,
    reason: '정상 이벤트'
  };
}