import config from '../../aleph.config.json' with { type: 'json' };
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../../src/verify-login.mjs';
import { SignJWT, jwtVerify } from 'jose';

let verifier;
let dataClient;

const DEVICE_ID_PATTERN = /^[0-9a-f]{16}$/u;

const DEVICE_ISSUER = 'byte-back-device';
const DEVICE_AUDIENCE = 'byte-back-api';
const DEVICE_PROOF_COOKIE = 'byte_back_device_proof';
const DEVICE_PROOF_MAX_AGE_SECONDS = 15 * 60;

function getVerifier() {
  if (!verifier) {
    verifier = createLoginVerifier({
      config,
      supabaseSecretKey: process.env.SUPABASE_SECRET_KEY,
    });
  }

  return verifier;
}

function getDataClient() {
  if (!dataClient) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;

    if (!url || !key) {
      throw new Error('server_configuration_error');
    }

    dataClient = createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    });
  }

  return dataClient;
}

function getDeviceSessionKey() {
  const secret = process.env.DEVICE_SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error('device_session_secret_not_configured');
  }

  return new TextEncoder().encode(secret);
}

export async function requireStudent(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  let identity;

  try {
    identity = await getVerifier()(req.headers.authorization);
  } catch {
    res.status(500).json({
      error: 'Authentication service configuration error',
    });

    return null;
  }

  if (!identity || identity.kind !== 'student') {
    res.status(401).json({
      error: 'Authentication required',
    });

    return null;
  }

  try {
    return {
      userId: identity.userId,
      supabase: getDataClient(),
    };
  } catch {
    res.status(500).json({
      error: 'Server configuration error',
    });

    return null;
  }
}

export function isUuid(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(value);
}

export function isDeviceId(value) {
  return typeof value === 'string'
    && DEVICE_ID_PATTERN.test(value);
}

export async function createDeviceProof(userId, deviceId) {
  if (!isDeviceId(deviceId)) {
    throw new Error('invalid_device_id');
  }

  return new SignJWT({
    deviceId,
    scope: 'device-proof',
  })
    .setProtectedHeader({
      alg: 'HS256',
    })
    .setSubject(userId)
    .setIssuer(DEVICE_ISSUER)
    .setAudience(DEVICE_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(getDeviceSessionKey());
}

function readCookie(req, cookieName) {
  const cookieHeader = req.headers?.cookie;

  if (typeof cookieHeader !== 'string' || !cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const separator = part.indexOf('=');

    if (separator < 0) continue;

    const name = part.slice(0, separator).trim();

    if (name !== cookieName) continue;

    const value = part.slice(separator + 1).trim();

    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  }

  return null;
}

export function setDeviceProofCookie(res, token) {
  if (typeof token !== 'string' || !token) {
    throw new Error('invalid_device_proof');
  }

  res.setHeader(
    'Set-Cookie',
    `${DEVICE_PROOF_COOKIE}=${encodeURIComponent(token)}; Path=/api; Max-Age=${DEVICE_PROOF_MAX_AGE_SECONDS}; HttpOnly; Secure; SameSite=Strict`,
  );
}

export function clearDeviceProofCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${DEVICE_PROOF_COOKIE}=; Path=/api; Max-Age=0; HttpOnly; Secure; SameSite=Strict`,
  );
}

export async function readDeviceProof(req, expectedUserId) {
  const token = readCookie(req, DEVICE_PROOF_COOKIE);

  if (typeof token !== 'string' || !token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(
      token,
      getDeviceSessionKey(),
      {
        issuer: DEVICE_ISSUER,
        audience: DEVICE_AUDIENCE,
        algorithms: ['HS256'],
      },
    );

    if (
      payload.sub !== expectedUserId ||
      payload.scope !== 'device-proof' ||
      !isDeviceId(payload.deviceId)
    ) {
      return null;
    }

    return {
      deviceId: payload.deviceId,
    };
  } catch {
    return null;
  }
}

export async function getDeviceApproval(
  supabase,
  userId,
  deviceId,
) {
  return supabase
    .from('device_approvals')
    .select(`
      id,
      device_id,
      credential_id,
      credential_public_key,
      sign_count,
      transports,
      status
    `)
    .eq('owner_id', userId)
    .eq('device_id', deviceId)
    .maybeSingle();
}

export async function requireApprovedDevice(req, res, auth) {
  const proof = await readDeviceProof(req, auth.userId);

  if (!proof) {
    clearDeviceProofCookie(res);

    res.status(403).json({
      error: 'Device proof is required',
      code: 'device_proof_required',
    });

    return false;
  }

  const { data, error } = await getDeviceApproval(
    auth.supabase,
    auth.userId,
    proof.deviceId,
  );

  if (error) {
    res.status(500).json({
      error: 'Failed to verify device approval',
    });

    return false;
  }

  if (!data) {
    res.status(403).json({
      error: 'Unknown device',
      code: 'device_unknown',
    });

    return false;
  }

  if (!data.credential_id || !data.credential_public_key) {
    res.status(403).json({
      error: 'Device must be registered again',
      code: 'device_reenroll_required',
    });

    return false;
  }

  if (data.status !== 'approved') {
    const denied = data.status === 'denied';

    res.status(403).json({
      error: denied
        ? 'This device was denied'
        : 'This device is not approved',

      code: denied
        ? 'device_denied'
        : 'device_pending',
    });

    return false;
  }

  return true;
}