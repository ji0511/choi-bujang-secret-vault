import { randomUUID } from 'node:crypto';
import { isUuid, requireStudent } from './_lib/auth.js';

export default async function handler(req, res) {
  const auth = await requireStudent(req, res);
  if (!auth) return;

  if (req.method === 'GET') {
    const { data, error } = await auth.supabase
      .from('notes')
      .select('id, title, content')
      .eq('owner_id', auth.userId)
      .order('created_at', { ascending: true });
    if (error) return res.status(500).json({ error: 'Failed to load notes' });
    return res.status(200).json({ notes: data.map(note => ({
      id: note.id, title: note.title, body: note.content,
    })) });
  }

  if (req.method === 'POST') {
    const { id, title, body } = req.body ?? {};
    if ((id !== undefined && !isUuid(id)) || typeof title !== 'string' || !title.trim()
        || typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ error: 'id must be a UUID when supplied; title and body are required' });
    }
    const noteId = id ?? randomUUID();
    const { data, error } = await auth.supabase
      .from('notes')
      .insert({ id: noteId, owner_id: auth.userId, title: title.trim(), content: body.trim() })
      .select('id')
      .single();
   if (error) {
  console.error('NOTE_CREATE_ERROR:', error);
  return res.status(500).json({ error: 'Failed to create note' });
}
    return res.status(201).json({ id: data.id });
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'Method not allowed' });
}
