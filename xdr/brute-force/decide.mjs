
export function decide(alert) {
  const count = Number(alert.data?.count ?? 0);
  const accounts = alert.data?.accounts
    ? alert.data.accounts.split(',').filter(Boolean)
    : [];
  const mitre = alert.rule?.mitre ?? [];

  if (count >= 15 || accounts.length >= 8) {
    return {
      action: 'block',
      confidence: 0.98,
      reason: '다수 계정 또는 대량 로그인 실패'
    };
  }

  if (mitre.includes('T1110') && count >= 3) {
    return {
      action: 'alert',
      confidence: 0.85,
      reason: '반복 로그인 실패 의심'
    };
  }

  return {
    action: 'record',
    confidence: 0.95,
    reason: '정상 이벤트'
  };
}
