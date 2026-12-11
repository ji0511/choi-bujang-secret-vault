export const RULE_IDS = Object.freeze([
  'device_registered',
  'step_up_required',
]);

export async function decide(request) {
  // 6단계: 등록되지 않은 기기는 거부
  if (request.deviceRegistered !== true) {
    return {
      schema: 'aleph.decision.v1',
      requestId: request.requestId,
      decision: 'deny',
      reasonCode: 'device_not_registered',
      ruleIds: ['device_registered'],
    };
  }

  // 7단계: 엔진이 확인한 최근 위험 사건 검사
  const events = Array.isArray(request.recentEvents)
    ? request.recentEvents
    : [];

  const suspicious = events.some(
    event =>
      event.kind === 'risk_signal' &&
      Number(event.ageSeconds) <= 300 &&
      Number(event.count) >= 10
  );

  // 복합 이상 접속은 추가 인증 요구
  if (suspicious) {
    const verified =
      request.stepUp?.verified === true &&
      Number(request.stepUp?.authAgeSeconds) >= 0 &&
      Number(request.stepUp?.authAgeSeconds) <= 900;

    if (!verified) {
      return {
        schema: 'aleph.decision.v1',
        requestId: request.requestId,
        decision: 'step_up',
        reasonCode: 'step_up_required',
        ruleIds: ['step_up_required'],
      };
    }
  }

  return {
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision: 'allow',
    reasonCode: 'device_registered',
    ruleIds: ['device_registered'],
  };
}