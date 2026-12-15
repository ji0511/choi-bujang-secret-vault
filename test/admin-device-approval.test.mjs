import test from 'node:test';
import assert from 'node:assert/strict';
import { getDeviceStatusTransition } from '../api/admin-device-approval.js';

test('승인: pending에서 approved로 변경', () => {
  assert.deepEqual(getDeviceStatusTransition('approve'), {
    from: 'pending',
    to: 'approved',
  });
});

test('거부: pending에서 denied로 변경', () => {
  assert.deepEqual(getDeviceStatusTransition('deny'), {
    from: 'pending',
    to: 'denied',
  });
});

test('회수: approved에서 denied로 변경', () => {
  assert.deepEqual(getDeviceStatusTransition('revoke'), {
    from: 'approved',
    to: 'denied',
  });
});

test('잘못된 요청은 상태 전환을 반환하지 않음', () => {
  assert.equal(getDeviceStatusTransition('unknown'), null);
});
