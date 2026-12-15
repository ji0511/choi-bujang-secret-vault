import { requireStudent } from './_lib/auth.js';

function isUuid(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function getDeviceStatusTransition(action) {
  const transitions = {
    approve: { from: 'pending', to: 'approved' },
    deny: { from: 'pending', to: 'denied' },
    revoke: { from: 'approved', to: 'denied' },
  };

  return transitions[action] || null;
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (!['GET', 'POST'].includes(req.method)) {
    return res.status(405).json({
      error: '허용되지 않은 요청입니다.',
    });
  }

  try {
    const auth = await requireStudent(req, res);

    if (!auth) return;

    const adminUserId = process.env.ADMIN_USER_ID;

    if (!adminUserId || !isUuid(adminUserId)) {
      return res.status(503).json({
        error: '관리자 계정 설정이 올바르지 않습니다.',
      });
    }

    if (auth.userId !== adminUserId) {
      return res.status(403).json({
        error: '관리자 권한이 없습니다.',
      });
    }

    if (req.method === 'GET' && req.query?.action === 'check') {
      return res.status(200).json({
        isAdmin: true,
      });
    }

    if (req.method === 'GET') {
      const { data, error } = await auth.supabase
        .from('device_approvals')
        .select(`
          id,
          owner_id,
          device_id,
          status
        `)
        .in('status', ['pending', 'approved']);

      if (error) throw error;

      return res.status(200).json({
        devices: data || [],
      });
    }

    const {
      deviceApprovalId,
      action = 'approve',
    } = req.body || {};

    if (!isUuid(deviceApprovalId)) {
      return res.status(400).json({
        error: '올바른 기기 승인 ID가 아닙니다.',
      });
    }

    if (!['approve', 'deny', 'revoke'].includes(action)) {
      return res.status(400).json({
        error: '올바르지 않은 처리 요청입니다.',
      });
    }

    const transition = getDeviceStatusTransition(action);
    const targetStatus = transition.to;
    const expectedStatus = transition.from;

    let updateQuery = auth.supabase
      .from('device_approvals')
      .update({
        status: targetStatus,
      })
      .eq('id', deviceApprovalId)
      .eq('status', expectedStatus);

    if (action === 'approve') {
      updateQuery = updateQuery
        .not('credential_id', 'is', null)
        .not('credential_public_key', 'is', null);
    }

    const { data, error } = await updateQuery
      .select('id, owner_id, device_id, status')
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(409).json({
        error: action === 'revoke'
          ? '승인된 기기가 아니거나 이미 회수된 기기입니다.'
          : '인증 정보가 없거나 승인 대기 중인 기기가 아닙니다.',
        code: action === 'revoke'
          ? 'device_not_active'
          : 'device_registration_incomplete',
      });
    }

    return res.status(200).json({
      success: true,
      device: data,
    });
  } catch (error) {
    console.error('Admin device approval error:', error);

    return res.status(500).json({
      error: '기기 승인 처리 중 서버 오류가 발생했습니다.',
    });
  }
}