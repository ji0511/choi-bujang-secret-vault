import { requireStudent, isUuid } from './_lib/auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const auth = await requireStudent(req, res);
    if (!auth) return;

    const adminUserId = process.env.ADMIN_USER_ID;

    if (!adminUserId || !isUuid(adminUserId)) {
      return res.status(503).json({
        error: '관리자 계정 설정을 확인할 수 없습니다.',
      });
    }

    if (auth.userId !== adminUserId) {
      return res.status(403).json({
        error: '관리자 권한이 없습니다.',
      });
    }

    const db = auth.supabase;

    const [
      pending,
      approved,
      denied,
      backups,
      latestBackup,
      restores,
      latestRestore,
    ] = await Promise.all([
      db.from('device_approvals')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),

      db.from('device_approvals')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'approved'),

      db.from('device_approvals')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'denied'),

      db.from('note_backups')
        .select('original_note_id', { count: 'exact', head: true }),

      db.from('note_backups')
        .select('backed_up_at')
        .order('backed_up_at', { ascending: false })
        .limit(1),

      db.from('restore_audit')
        .select('id', { count: 'exact', head: true }),

      db.from('restore_audit')
        .select('action, created_at')
        .order('created_at', { ascending: false })
        .limit(1),
    ]);

    const results = [
      pending, approved, denied, backups,
      latestBackup, restores, latestRestore,
    ];

    if (results.some(result => result.error)) {
      console.error(
        'Recovery dashboard query failed:',
        results
          .filter(result => result.error)
          .map(result => result.error.message),
      );

      return res.status(500).json({
        error: '대시보드 데이터를 조회하지 못했습니다.',
      });
    }

    return res.status(200).json({
      evidence: {
        deviceApprovals: {
          source: 'device_approvals',
          pending: pending.count ?? 0,
          approved: approved.count ?? 0,
          denied: denied.count ?? 0,
        },
        recovery: {
          source: 'restore_audit',
          count: restores.count ?? 0,
          latest: latestRestore.data?.[0]?.created_at ?? null,
          latestAction: latestRestore.data?.[0]?.action ?? null,
        },
        backups: {
          source: 'note_backups',
          count: backups.count ?? 0,
          latest: latestBackup.data?.[0]?.backed_up_at ?? null,
        },
      },
      unavailable: {
        decisionExecutionHistory: '실제 실행 기록 연결 안 됨',
        detectionEvents: '실제 탐지 이벤트 기록 연결 안 됨',
        accessRevocationHistory: '별도 회수 감사 기록 없음',
      },
    });
  } catch (error) {
    console.error('Recovery dashboard error:', error);

    return res.status(500).json({
      error: '대시보드 처리 중 서버 오류가 발생했습니다.',
    });
  }
}
