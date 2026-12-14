import assert from 'node:assert/strict';
import test from 'node:test';
import { requireApprovedDevice } from './auth.js';

function response() {
  return {
    statusCode: null,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
  };
}

function supabaseWithStatus(status) {
  return {
    from(table) {
      assert.equal(table, 'device_approvals');
      return {
        select(columns) {
          assert.equal(columns, 'status');
          return this;
        },
        eq() {
          return this;
        },
        async maybeSingle() {
          return { data: status ? { status } : null, error: null };
        },
      };
    },
  };
}

test('approved device passes the server-side gate', async () => {
  const res = response();
  const allowed = await requireApprovedDevice(
    { headers: { 'x-device-id': '0123456789abcdef' } },
    res,
    { userId: 'owner', supabase: supabaseWithStatus('approved') },
  );

  assert.equal(allowed, true);
  assert.equal(res.statusCode, null);
});

for (const [status, code] of [
  ['pending', 'device_pending'],
  ['denied', 'device_denied'],
  [null, 'device_pending'],
]) {
  test(`${status || 'unregistered'} device is rejected by the server-side gate`, async () => {
    const res = response();
    const allowed = await requireApprovedDevice(
      { headers: { 'x-device-id': '0123456789abcdef' } },
      res,
      { userId: 'owner', supabase: supabaseWithStatus(status) },
    );

    assert.equal(allowed, false);
    assert.equal(res.statusCode, 403);
    assert.equal(res.payload.code, code);
  });
}
