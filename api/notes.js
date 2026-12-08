import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl || !supabaseSecretKey) {
    return res.status(500).json({ error: 'Server configuration error' });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseSecretKey);

    const { data, error } = await supabase
      .from('notes')
      .select('id, title, content, created_at')
      .order('created_at', { ascending: true })
      .limit(4);

    if (error) {
  console.error('Supabase notes query failed:', error.code, error.message);
  return res.status(500).json({ error: 'Failed to load notes' });
}

    return res.status(200).json({ notes: data });
  } catch {
    return res.status(500).json({ error: 'Internal server error' });
  }
}