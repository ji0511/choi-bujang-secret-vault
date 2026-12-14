
import { randomUUID } from 'node:crypto';
import {
  isUuid,
  requireApprovedDevice,
  requireStudent,
} from './_lib/auth.js';

export default async function handler(req, res) {
  const auth = await requireStudent(req, res);
  if (!auth) return;
  if (!await requireApprovedDevice(req, res, auth)) return;

  if (req.method === 'GET') {
    const { data, error } = await auth.supabase
      .from('notes')
      .select('id, title, content')
      .eq('owner_id', auth.userId)
      .eq('resource_type', 'student_note')
      .order('created_at', { ascending: true });

    if (error) {
      return res.status(500).json({ error: 'Failed to load notes' });
    }

    return res.status(200).json({
      notes: data.map(note => ({
        id: note.id,
        title: note.title,
        body: note.content,
      })),
    });
  }

  if (req.method === 'POST') {
    const { id, title, body } = req.body ?? {};

    if (
      (id !== undefined && !isUuid(id)) ||
      typeof title !== 'string' || !title.trim() ||
      typeof body !== 'string' || !body.trim()
    ) {
      return res.status(400).json({ error: 'Invalid note data' });
    }

    const { data, error } = await auth.supabase
      .from('notes')
      .insert({
        id: id ?? randomUUID(),
        owner_id: auth.userId,
        resource_type: 'student_note',
        title: title.trim(),
        content: body.trim(),
      })
      .select('id')
      .single();

    if (error) {
      return res.status(500).json({ error: 'Failed to create note' });
    }

    return res.status(201).json({ id: data.id });
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Method not allowed' });
}
