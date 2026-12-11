
export const RULE_IDS = Object.freeze([
  'device_registered',
  'step_up_required',
  'student_note_owner',
  'teacher_notice_read_only',
]);

export async function decide(request) {
  const response = (decision, reasonCode, ruleIds) => ({
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision,
    reasonCode,
    ruleIds,
  });

  // 6단계: 등록 기기 확인
  if (request.deviceRegistered !== true) {
    return response('deny', 'device_not_registered', [
      'device_registered',
    ]);
  }

  // 7단계: 복합 이상 접속 추가 확인
  const events = Array.isArray(request.recentEvents)
    ? request.recentEvents
    : [];

  const suspicious = events.some(event =>
    event.kind === 'risk_signal' &&
    Number(event.ageSeconds) <= 300 &&
    Number(event.count) >= 10
  );

  if (suspicious) {
    const verified =
      request.stepUp?.verified === true &&
      Number(request.stepUp?.authAgeSeconds) >= 0 &&
      Number(request.stepUp?.authAgeSeconds) <= 900;

    if (!verified) {
      return response('step_up', 'step_up_required', [
        'step_up_required',
      ]);
    }
  }

  // 8단계: 서비스와 정확한 경로 확인
  const route = request.route;
  const method = request.method;
  const service = request.service;

  // 학생 메모: 단일 자원 경로만 허용
  if (
    service === 'notes' &&
    route === 'GET /notes/:id' &&
    method === 'GET'
  ) {
    return response('allow', 'device_registered', [
      'student_note_owner',
    ]);
  }

  if (
    service === 'notes' &&
    ['PUT', 'DELETE'].includes(method) &&
    (route === 'PUT /notes/:id' ||
      route === 'DELETE /notes/:id')
  ) {
    return response('allow', 'device_registered', [
      'student_note_owner',
    ]);
  }

  // 강사 공지: 읽기만 허용
  if (
    service === 'notices' &&
    method === 'GET' &&
    ['GET /notices', 'GET /notices/:id'].includes(route)
  ) {
    return response('allow', 'device_registered', [
      'teacher_notice_read_only',
    ]);
  }

  // 공지 쓰기 및 그 밖의 알 수 없는 경로 거부
 return {
  schema: 'aleph.decision.v1',
  requestId: request.requestId,
  decision: 'deny',
  reasonCode: 'device_not_registered',
  ruleIds: ['student_note_owner'],
};
}
