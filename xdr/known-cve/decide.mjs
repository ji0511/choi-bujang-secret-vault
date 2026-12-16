
const PATTERNS = [
  {
    name: 'jndi-remote-lookup',
    test: (alert) => {
      const fields = [
        alert.data?.url,
        alert.data?.useragent
      ].filter(value => typeof value === 'string');

      return fields.some(value =>
        /\$\{\s*jndi\s*:\s*(ldap|ldaps|rmi|dns)\s*:\/\/[^}\s]+\s*\}/i.test(value)
      );
    },
    confidence: 0.98,
    action: 'block'
  },
  {
    name: 'known-vulnerability-scanner',
    test: (alert) => {
      const description = alert.rule?.description ?? '';
      return /알려진 취약점 점검 도구의 식별 흔적/i.test(description);
    },
    confidence: 0.65,
    action: 'alert'
  },
  {
    name: 'ambiguous-known-cve',
    test: (alert) => {
      const description = alert.rule?.description ?? '';
      const mitre = alert.rule?.mitre ?? [];

      return mitre.includes('T1190') &&
        /(CVE-2021-44228|jndi|취약점|점검 도구|조회 구문|라이브러리 이름|조회 형태)/i.test(description);
    },
    confidence: 0.65,
    action: 'alert'
  }
];

export function decide(alert) {
  const matched = PATTERNS.find(pattern => pattern.test(alert));

  if (!matched) {
    return {
      action: 'record',
      confidence: 0.10,
      reason: 'known-cve-no-match'
    };
  }

  return {
    action: matched.confidence >= 0.85
      ? 'block'
      : matched.confidence >= 0.5
        ? 'alert'
        : 'record',
    confidence: matched.confidence,
    reason: matched.name
  };
}
