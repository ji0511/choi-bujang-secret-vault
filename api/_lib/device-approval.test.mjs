import assert from 'node:assert/strict';
import test from 'node:test';

process.env.DEVICE_SESSION_SECRET =
  'unit-test-only-secret-not-for-production-123456789';

const {
  createDeviceProof,
  requireApprovedDevice,
} = await import('./auth.js');

function createResponse() {
  return {
    statusCode: null,
    payload: null,
    headers: {},

    setHeader(name, value) {
      this.headers[name] = value;
    },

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

function createSupabase(status) {
  return {
    from(table) {
      assert.equal(table, 'device_approvals');

      const query = {
        select() {
          return this;
        },

        eq() {
          return this;
        },

        async maybeSingle() {
          return {
            data: status
              ? {
                  status,
                  credential_id: 'test-credential-id',
                  credential_public_key: 'test-public-key',
                }
              : null,

            error: null,
          };
        },
      };

      return query;
    },
  };
}

const userId = 'test-user';
const deviceId = '0123456789abcdef';

test('missing device proof is rejected', async () => {
  const res = createResponse();

  const result = await requireApprovedDevice(
    { headers: {} },
    res,
    {
      userId,
      supabase: createSupabase('approved'),
    },
  );

  assert.equal(result, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.payload.code, 'device_proof_required');
});

test('approved device with valid proof is allowed', async () => {
  const proof = await createDeviceProof(
    userId,
    deviceId,
  );

  const res = createResponse();

  const result = await requireApprovedDevice(
    {
      headers: {
        cookie: `byte_back_device_proof=${proof}`,
      },
    },
    res,
    {
      userId,
      supabase: createSupabase('approved'),
    },
  );

  assert.equal(result, true);
  assert.equal(res.statusCode, null);
});

test('pending device is rejected', async () => {
  const proof = await createDeviceProof(
    userId,
    deviceId,
  );

  const res = createResponse();

  const result = await requireApprovedDevice(
    {
      headers: {
        cookie: `byte_back_device_proof=${proof}`,
      },
    },
    res,
    {
      userId,
      supabase: createSupabase('pending'),
    },
  );

  assert.equal(result, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.payload.code, 'device_pending');
});

test('denied device is rejected', async () => {
  const proof = await createDeviceProof(
    userId,
    deviceId,
  );

  const res = createResponse();

  const result = await requireApprovedDevice(
    {
      headers: {
        cookie: `byte_back_device_proof=${proof}`,
      },
    },
    res,
    {
      userId,
      supabase: createSupabase('denied'),
    },
  );

  assert.equal(result, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.payload.code, 'device_denied');
});