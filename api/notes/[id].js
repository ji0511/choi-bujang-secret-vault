
import {
  isUuid,
  requireApprovedDevice,
  requireStudent,
} from '../_lib/auth.js';

export default async function handler(req, res) {
  const auth = await requireStudent(req, res);
  if (!auth) return;
  if (!await requireApprovedDevice(req, res, auth)) return;

  const id = req.query?.id;

  if (!isUuid(id)) {
    return res.status(400).json({
      error: 'A valid note UUID is required',
    });
  }

  if (req.method === 'GET') {
    const { data, error } = await auth.supabase
      .from('notes')
      .select('id, title, content')
      .eq('id', id)
      .eq('owner_id', auth.userId)
      .eq('resource_type', 'student_note')
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: 'Failed to load note' });
    }

    if (!data) {
      return res.status(404).json({ error: 'Note not found' });
    }

    return res.status(200).json({
      id: data.id,
      title: data.title,
      body: data.content,
    });
  }

  if (req.method === 'PUT') {
    const { title, body } = req.body ?? {};

    if (
      typeof title !== 'string' || !title.trim() ||
      typeof body !== 'string' || !body.trim()
    ) {
      return res.status(400).json({
        error: 'title and body are required',
      });
    }

    const { data, error } = await auth.supabase
      .from('notes')
      .update({
        title: title.trim(),
        content: body.trim(),
      })
      .eq('id', id)
      .eq('owner_id', auth.userId)
      .eq('resource_type', 'student_note')
      .select('id, title, content')
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: 'Failed to update note' });
    }

    if (!data) {
      return res.status(404).json({ error: 'Note not found' });
    }

    return res.status(200).json({
      id: data.id,
      title: data.title,
      body: data.content,
    });
  }

  if (req.method === 'DELETE') {
    const { data, error } = await auth.supabase
      .from('notes')
      .delete()
      .eq('id', id)
      .eq('owner_id', auth.userId)
      .eq('resource_type', 'student_note')
      .select('id')
      .maybeSingle();

    if (error) {
      return res.status(500).json({ error: 'Failed to delete note' });
    }

    if (!data) {
      return res.status(404).json({ error: 'Note not found' });
    }

    return res.status(200).json({ id: data.id });
  }

  res.setHeader('Allow', 'GET, PUT, DELETE');
  return res.status(405).json({ error: 'Method not allowed' });
}
