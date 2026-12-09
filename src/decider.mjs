export const RULE_IDS = Object.freeze(['device_registered']);

export async function decide(request) {
  if (request.deviceRegistered === false) {
    return {
      schema: 'aleph.decision.v1',
      requestId: request.requestId,
      decision: 'deny',
      reasonCode: 'device_not_registered',
      ruleIds: ['device_registered'],
    };
  }

  return {
    schema: 'aleph.decision.v1',
    requestId: request.requestId,
    decision: 'allow',
    reasonCode: 'device_registered',
    ruleIds: ['device_registered'],
  };
}