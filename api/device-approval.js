import {
  getDeviceApproval,
  getDeviceId,
  requireStudent,
} from './_lib/auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireStudent(req, res);
  if (!auth) return;

  const deviceId = getDeviceId(req);
  if (!deviceId) {
    return res.status(400).json({
      error: 'A valid device identifier is required',
    });
  }

  let created = false;
  if (req.method === 'POST') {
    const { data: existing, error: lookupError } = await getDeviceApproval(
      auth.supabase,
      auth.userId,
      deviceId,
    );
    if (lookupError) {
      return res.status(500).json({ error: 'Failed to check device request' });
    }

    if (!existing) {
      const { error: insertError } = await auth.supabase
        .from('device_approvals')
        .insert({
          owner_id: auth.userId,
          device_id: deviceId,
          status: 'pending',
        });

      if (insertError && insertError.code !== '23505') {
        return res.status(500).json({ error: 'Failed to submit device request' });
      }
      created = !insertError;
    }
  }

  const { data, error } = await getDeviceApproval(
    auth.supabase,
    auth.userId,
    deviceId,
  );
  if (error) {
    return res.status(500).json({ error: 'Failed to check device approval' });
  }

  return res.status(created ? 202 : 200).json({
    status: data?.status || 'not_requested',
  });
}
