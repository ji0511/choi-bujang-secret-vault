export function decide(alert) {
  const count = Number(alert.data?.count ?? 0);
  const level = Number(alert.rule?.level ?? 0);
  const mitre = alert.rule?.mitre ?? [];
  const description = alert.rule?.description ?? '';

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

   if (
    description.includes('이상한 검색') ||
    description.includes('주입처럼 보이는') ||
    description.includes('이름 검색')
  ) {
    return {
      action: 'alert',
      confidence: 0.75,
      reason: '단발성 웹 주입 의심'
    };
  }

  return {
    action: 'record',
    confidence: 0.95,
    reason: '정상 웹 요청'
  };
}