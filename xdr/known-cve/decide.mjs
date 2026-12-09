export function decide(alert) {
  const mitre = alert.rule?.mitre ?? [];

  const requestFields = [
    alert.data?.url,
    alert.data?.useragent
  ].filter(value => typeof value === 'string');

  const hasExploitPattern = requestFields.some(
    value => value.includes('jndi:') && value.includes('ldap://')
  );

  if (mitre.includes('T1190') && hasExploitPattern) {
    return {
      action: 'block',
      confidence: 0.98,
      reason: '알려진 취약점 악용 형태 확인'
    };
  }

  if (mitre.includes('T1190')) {
    return {
      action: 'alert',
      confidence: 0.75,
      reason: '취약점 관련 의심 흔적 확인'
    };
  }

  return {
    action: 'record',
    confidence: 0.95,
    reason: '정상 이벤트'
  };
}