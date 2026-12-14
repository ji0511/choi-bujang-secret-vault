
import { requireStudent } from './_lib/auth.js';

function isUuid(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await requireStudent(req, res);
  if (!auth) return;

  const adminUserId = process.env.ADMIN_USER_ID;

  if (!adminUserId || !isUuid(adminUserId)) {
    return res.status(503).json({
      error: 'Admin account is not configured',
    });
  }

  if (auth.userId !== adminUserId) {
    return res.status(403).json({
      error: 'Administrator permission required',
    });
  }

  if (req.method === 'GET') {
    const { data, error } = await auth.supabase
      .from('device_approvals')
      .select('id, owner_id, device_id, status')
      .eq('status', 'pending');

    if (error) {
      console.error('[ADMIN DEVICE LIST]', error.message);
      return res.status(500).json({
        error: 'Failed to retrieve pending devices',
      });
    }

    return res.status(200).json({ devices: data });
  }

  const { deviceApprovalId } = req.body ?? {};

  if (!isUuid(deviceApprovalId)) {
    return res.status(400).json({
      error: 'Invalid device approval ID',
    });
  }

  const { data, error } = await auth.supabase
    .from('device_approvals')
    .update({ status: 'approved' })
    .eq('id', deviceApprovalId)
    .eq('status', 'pending')
    .select('id, owner_id, device_id, status')
    .maybeSingle();

  if (error) {
    console.error('[ADMIN DEVICE APPROVE]', error.message);
    return res.status(500).json({
      error: 'Failed to approve device',
    });
  }

  if (!data) {
    return res.status(404).json({
      error: 'Pending device not found',
    });
  }

  return res.status(200).json({
    success: true,
    device: data,
  });
}
