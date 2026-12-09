export function decide(alert) {
  const count = Number(alert.data?.count ?? 0);
  const level = Number(alert.rule?.level ?? 0);
  const mitre = alert.rule?.mitre ?? [];

  // 기존 명확한 공격 차단 조건 유지
  if (
    count >= 8 &&
    level >= 10 &&
    mitre.includes('T1190')
  ) {
    return {
      action: 'block',
      confidence: 0.95,
      reason: '반복된 웹 주입 시도'
    };
  }

  // 차단 조건에 해당하지 않는 T1190 경보는 alert
  if (mitre.includes('T1190')) {
    return {
      action: 'alert',
      confidence: 0.75,
      reason: '웹 주입 의심'
    };
  }

  // T1190이 아닌 정상 이벤트는 record
  return {
    action: 'record',
    confidence: 0.95,
    reason: '정상 웹 요청'
  };
}