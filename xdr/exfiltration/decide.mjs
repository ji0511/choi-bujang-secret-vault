export function decide(alert) {
  const description = alert.rule?.description ?? '';
  const level = Number(alert.rule?.level ?? 0);
  const mitre = alert.rule?.mitre ?? [];

  const strongPatterns = [
    '자료 200건이 처음 보는 목적지',
    '압축 파일이 처음 보는 주소로 나갔습니다',
    '대용량 전송이 8번 반복',
    '자료 이름이 연속 전송',
    '메모 묶음이 한 번에 나갔습니다',
    '전송이 15번입니다',
    '압축 파일 3개가 연속',
    '자료실 전체가 외부 주소로 복사',
    '큰 파일이 처음 보는 목적지에 반복',
    '같은 압축 파일이 나갔습니다'
  ];

  if (strongPatterns.some(pattern => description.includes(pattern))) {
    return {
      action: 'block',
      confidence: 0.95,
      reason: '대량 또는 반복적인 정보 유출 의심'
    };
  }

  if (
    (mitre.includes('T1048') || mitre.includes('T1041')) &&
    level >= 5
  ) {
    return {
      action: 'alert',
      confidence: 0.75,
      reason: '정보 유출 관련 추가 확인 필요'
    };
  }

  return {
    action: 'record',
    confidence: 0.95,
    reason: '정상적인 파일 또는 자료 이용'
  };
}