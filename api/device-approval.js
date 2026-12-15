import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';

import {
  createDeviceProof,
  getDeviceApproval,
  isDeviceId,
  readDeviceProof,
  requireStudent,
  setDeviceProofCookie,
  clearDeviceProofCookie,
} from './_lib/auth.js';

function getWebAuthnConfig() {
  const rawOrigin = process.env.WEBAUTHN_ORIGIN;

  if (!rawOrigin) {
    throw new Error('WEBAUTHN_ORIGIN is required');
  }

  const parsed = new URL(rawOrigin);

  if (
    parsed.pathname !== '/' ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error('Invalid WebAuthn origin');
  }

  if (
    parsed.protocol !== 'https:' &&
    parsed.hostname !== 'localhost'
  ) {
    throw new Error('WebAuthn requires HTTPS');
  }

  const rpID = process.env.WEBAUTHN_RP_ID || parsed.hostname;

  if (
    parsed.hostname !== rpID &&
    !parsed.hostname.endsWith(`.${rpID}`)
  ) {
    throw new Error('Invalid WebAuthn RP ID');
  }

  return {
    origin: parsed.origin,
    rpID,
  };
}

async function saveChallenge(
  supabase,
  userId,
  purpose,
  challenge,
) {
  const { error: deleteError } = await supabase
    .from('webauthn_challenges')
    .delete()
    .eq('owner_id', userId)
    .eq('purpose', purpose);

  if (deleteError) {
    throw new Error('Failed to clear previous challenge');
  }

  const expiresAt = new Date(
    Date.now() + 2 * 60 * 1000,
  ).toISOString();

  const { error } = await supabase
    .from('webauthn_challenges')
    .insert({
      owner_id: userId,
      purpose,
      challenge,
      expires_at: expiresAt,
    });

  if (error) {
    throw new Error('Failed to save challenge');
  }
}

async function consumeChallenge(
  supabase,
  userId,
  purpose,
) {
  const { data, error } = await supabase.rpc(
    'consume_webauthn_challenge',
    {
      p_owner_id: userId,
      p_purpose: purpose,
    },
  );

  if (error) {
    throw new Error('Failed to consume challenge');
  }

  return typeof data === 'string' ? data : null;
}

async function getRegisteredDevices(supabase, userId) {
  const { data, error } = await supabase
    .from('device_approvals')
    .select(`
      device_id,
      credential_id,
      transports,
      status
    `)
    .eq('owner_id', userId)
    .not('credential_id', 'is', null)
    .not('credential_public_key', 'is', null);

  if (error) {
    throw new Error('Failed to load registered devices');
  }

  return data || [];
}

async function createRegistrationOptions(auth) {
  const { rpID } = getWebAuthnConfig();

  const devices = await getRegisteredDevices(
    auth.supabase,
    auth.userId,
  );

  const options = await generateRegistrationOptions({
    rpName: 'BYTE BACK Secure Vault',
    rpID,

    userID: new TextEncoder().encode(auth.userId),
    userName: auth.userId,
    userDisplayName: 'BYTE BACK Student',

    attestationType: 'none',

    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      residentKey: 'required',
      userVerification: 'required',
    },

    excludeCredentials: devices.map(device => ({
      id: device.credential_id,
      transports: device.transports || [],
    })),

    timeout: 60000,
  });

  await saveChallenge(
    auth.supabase,
    auth.userId,
    'registration',
    options.challenge,
  );

  return options;
}

async function createAuthenticationOptions(auth) {
  const { rpID } = getWebAuthnConfig();

  const devices = await getRegisteredDevices(
    auth.supabase,
    auth.userId,
  );

  if (!devices.length) {
    return {
      mode: 'register',
      options: await createRegistrationOptions(auth),
    };
  }

  // 승인 대기 기기도 본인 인증기를 다시 확인할 수 있다.
  // 실제 자료 API는 requireApprovedDevice()에서 승인 상태를 별도로 검사한다.
  const authenticatableDevices = devices.filter(
    device => ['pending', 'approved'].includes(device.status),
  );

  if (!authenticatableDevices.length) {
    return {
      mode: 'denied',
      status: 'denied',
    };
  }

  const options = await generateAuthenticationOptions({
    rpID,

    allowCredentials: authenticatableDevices.map(device => ({
      id: device.credential_id,
      transports: device.transports || [],
    })),

    userVerification: 'required',
    timeout: 60000,
  });

  await saveChallenge(
    auth.supabase,
    auth.userId,
    'authentication',
    options.challenge,
  );

  return {
    mode: 'authenticate',
    options,
  };
}

async function verifyDeviceRegistration(
  req,
  res,
  auth,
) {
  const { response, deviceId } = req.body ?? {};

  if (!isDeviceId(deviceId) || !response) {
    return res.status(400).json({
      error: 'Invalid registration data',
    });
  }

  const expectedChallenge = await consumeChallenge(
    auth.supabase,
    auth.userId,
    'registration',
  );

  if (!expectedChallenge) {
    return res.status(400).json({
      error: 'Registration challenge expired',
    });
  }

  const { origin, rpID } = getWebAuthnConfig();

  let verification;

  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    });
  } catch (error) {
    console.error('[DEVICE REGISTRATION VERIFICATION]', {
      message: error instanceof Error
        ? error.message
        : String(error),
    });

    return res.status(400).json({
      error: 'Device registration verification failed',
    });
  }

  if (!verification.verified || !verification.registrationInfo) {
    return res.status(403).json({
      error: 'Device registration was not verified',
    });
  }

  const credential = verification.registrationInfo.credential;

  const credentialPublicKey = Buffer
    .from(credential.publicKey)
    .toString('base64url');

  const { data: existing, error: lookupError } =
    await getDeviceApproval(
      auth.supabase,
      auth.userId,
      deviceId,
    );

  if (lookupError) {
    console.error('[DEVICE REGISTRATION LOOKUP]', {
      message: lookupError.message,
    });

    return res.status(500).json({
      error: 'Failed to check existing device',
    });
  }

  const registrationData = {
    credential_id: credential.id,
    credential_public_key: credentialPublicKey,
    sign_count: credential.counter,
    transports: credential.transports || [],
    status: 'pending',
  };

  if (existing) {
    // 이미 인증 정보가 등록된 기기는 중복 등록하지 않는다.
    if (
      existing.credential_id &&
      existing.credential_public_key
    ) {
      return res.status(409).json({
        error: 'This device ID already exists',
      });
    }

    // 인증 정보가 누락된 기존 행에 등록 정보를 복구한다.
    const { data: updated, error: updateError } =
      await auth.supabase
        .from('device_approvals')
        .update(registrationData)
        .eq('id', existing.id)
        .eq('owner_id', auth.userId)
        .eq('device_id', deviceId)
        .select('id')
        .maybeSingle();

    if (updateError || !updated) {
      console.error('[DEVICE REGISTRATION REPAIR]', {
        message: updateError?.message,
      });

      return res.status(500).json({
        error: 'Failed to restore device registration',
      });
    }
  } else {
    const { error: insertError } = await auth.supabase
      .from('device_approvals')
      .insert({
        owner_id: auth.userId,
        device_id: deviceId,
        ...registrationData,
      });

    if (insertError) {
      console.error('[DEVICE REGISTRATION INSERT]', {
        message: insertError.message,
        code: insertError.code,
      });

      return res.status(500).json({
        error: 'Failed to submit device approval request',
      });
    }
  }

  const deviceProof = await createDeviceProof(
    auth.userId,
    deviceId,
  );

  setDeviceProofCookie(res, deviceProof);

  return res.status(202).json({
    verified: true,
    status: 'pending',
  });
}

async function verifyDeviceAuthentication(
  req,
  res,
  auth,
) {
  const { response } = req.body ?? {};

  if (!response || typeof response.id !== 'string') {
    return res.status(400).json({
      error: 'Invalid authentication response',
    });
  }

  const expectedChallenge = await consumeChallenge(
    auth.supabase,
    auth.userId,
    'authentication',
  );

  if (!expectedChallenge) {
    return res.status(400).json({
      error: 'Authentication challenge expired',
    });
  }

  const { data: device, error: lookupError } =
    await auth.supabase
      .from('device_approvals')
      .select(`
        id,
        owner_id,
        device_id,
        credential_id,
        credential_public_key,
        sign_count,
        transports,
        status
      `)
      .eq('owner_id', auth.userId)
      .eq('credential_id', response.id)
      .maybeSingle();

  if (lookupError) {
    console.error('[DEVICE AUTHENTICATION LOOKUP]', {
      message: lookupError.message,
    });

    return res.status(500).json({
      error: 'Failed to find registered device',
    });
  }

  if (!device || !device.credential_public_key) {
    return res.status(403).json({
      error: 'Unknown device credential',
    });
  }

  if (!['pending', 'approved'].includes(device.status)) {
    return res.status(403).json({
      error: 'Device is not eligible for authentication',
    });
  }

  const { origin, rpID } = getWebAuthnConfig();

  let verification;

  try {
    verification = await verifyAuthenticationResponse({
      response,

      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,

      credential: {
        id: device.credential_id,

        publicKey: new Uint8Array(
          Buffer.from(
            device.credential_public_key,
            'base64url',
          ),
        ),

        counter: Number(device.sign_count || 0),
        transports: device.transports || [],
      },

      requireUserVerification: true,
    });
  } catch (error) {
    console.error('[DEVICE AUTHENTICATION VERIFICATION]', {
      message: error instanceof Error
        ? error.message
        : String(error),
    });

    return res.status(403).json({
      error: 'Device private-key verification failed',
    });
  }

  if (!verification.verified) {
    return res.status(403).json({
      error: 'Device authentication was not verified',
    });
  }

  const { newCounter } = verification.authenticationInfo;

  const { error: updateError } = await auth.supabase
    .from('device_approvals')
    .update({
      sign_count: newCounter,
    })
    .eq('id', device.id);

  if (updateError) {
    console.error('[DEVICE AUTHENTICATION UPDATE]', {
      message: updateError.message,
    });

    return res.status(500).json({
      error: 'Failed to update device counter',
    });
  }

  const deviceProof = await createDeviceProof(
    auth.userId,
    device.device_id,
  );

  setDeviceProofCookie(res, deviceProof);

  return res.status(200).json({
    verified: true,
    status: device.status,
  });
}

async function getDeviceStatus(req, res, auth) {
  const proof = await readDeviceProof(req, auth.userId);

  if (!proof) {
    clearDeviceProofCookie(res);

    return res.status(401).json({
      error: 'Device authentication is required',
      code: 'device_proof_required',
    });
  }

  const { data, error } = await getDeviceApproval(
    auth.supabase,
    auth.userId,
    proof.deviceId,
  );

  if (error) {
    console.error('[DEVICE STATUS LOOKUP]', {
      message: error.message,
    });

    return res.status(500).json({
      error: 'Failed to retrieve device status',
    });
  }

  if (!data) {
    return res.status(404).json({
      error: 'Device not found',
    });
  }

  return res.status(200).json({
    status: data.status,
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');

    return res.status(405).json({
      error: 'Method not allowed',
    });
  }

  let stage = 'student-authentication';
  let action = null;

  try {
    const auth = await requireStudent(req, res);

    if (!auth) return;

    action = req.method === 'GET'
      ? req.query?.action
      : req.body?.action;

    if (req.method === 'GET') {
      if (action === 'begin') {
        stage = 'create-authentication-options';
        const result = await createAuthenticationOptions(auth);
        return res.status(200).json(result);
      }

      if (action === 'register-options') {
        stage = 'create-registration-options';
        const options = await createRegistrationOptions(auth);

        return res.status(200).json({
          mode: 'register',
          options,
        });
      }

      if (action === 'status') {
        stage = 'get-device-status';
        return await getDeviceStatus(req, res, auth);
      }

      return res.status(400).json({
        error: 'Invalid action',
      });
    }

    if (action === 'clear-proof') {
      stage = 'clear-device-proof';
      clearDeviceProofCookie(res);
      return res.status(200).json({ cleared: true });
    }

    if (action === 'verify-registration') {
      stage = 'verify-device-registration';
      return await verifyDeviceRegistration(req, res, auth);
    }

    if (action === 'verify-authentication') {
      stage = 'verify-device-authentication';
      return await verifyDeviceAuthentication(req, res, auth);
    }

    return res.status(400).json({
      error: 'Invalid action',
    });
  } catch (error) {
    console.error('[DEVICE APPROVAL ERROR]', {
      stage,
      method: req.method,
      action,
      name: error instanceof Error
        ? error.name
        : 'UnknownError',
      message: error instanceof Error
        ? error.message
        : String(error),
      stack: error instanceof Error
        ? error.stack
        : undefined,
    });

    return res.status(500).json({
      error: 'Device approval service error',
      stage,
    });
  }
}