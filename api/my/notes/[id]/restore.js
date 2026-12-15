import {
  isUuid,
  requireApprovedDevice,
  requireStudent,
} from '../../../_lib/auth.js';

const TARGET_NOTE_ID = 'a67ba445-6f83-4a18-8211-94db28b34aba';
const TARGET_OWNER_ID = '2f71322b-c66c-4c4a-882f-190eb4f66539';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');

    return res.status(405).json({
      error: 'Method not allowed',
    });
  }

  const auth = await requireStudent(req, res);

  if (!auth) return;

  if (!await requireApprovedDevice(req, res, auth)) {
    return;
  }

  const id = req.query?.id;

  if (!isUuid(id) || id !== TARGET_NOTE_ID) {
    return res.status(404).json({
      error: 'Restore target not found',
    });
  }

  // This restore endpoint is intentionally restricted to the designated
  // test account B and its one documented virtual note.
  if (auth.userId !== TARGET_OWNER_ID) {
    return res.status(403).json({
      error: 'Only test account B may restore this note',
    });
  }

  const { data, error } = await auth.supabase.rpc(
    'restore_test_account_b_note',
    {
      p_note_id: TARGET_NOTE_ID,
      p_requester_id: auth.userId,
    },
  );

  if (error) {
    // Do not expose database details or backup contents to the caller.
    return res.status(409).json({
      error: 'Restore validation failed',
    });
  }

  return res.status(200).json({
    restored: true,
    service: 'notes',
    route: 'POST /api/my/notes/:id/restore',
    id: data.id,
    owner_id: data.owner_id,
    content_sha256: data.content_sha256,
    audit_preserved: true,
  });
}