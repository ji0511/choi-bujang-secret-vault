import config from '../../aleph.config.json' with { type: 'json' };
import { createClient } from '@supabase/supabase-js';
import { createLoginVerifier } from '../../src/verify-login.mjs';

let verifier;
let dataClient;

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
    if (!url || !key) throw new Error('server_configuration_error');
    dataClient = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
  }
  return dataClient;
}

export async function requireStudent(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  let identity;
  try {
    identity = await getVerifier()(req.headers.authorization);
  } catch {
    res.status(500).json({ error: 'Authentication service configuration error' });
    return null;
  }
  if (!identity || identity.kind !== 'student') {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  try {
    return { userId: identity.userId, supabase: getDataClient() };
  } catch {
    res.status(500).json({ error: 'Server configuration error' });
    return null;
  }
}

export function isUuid(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(value);
}
