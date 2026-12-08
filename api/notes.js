
import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY;

  // 환경변수가 서버에 전달됐는지 확인
  console.error('Supabase env check:', {
    hasUrl: Boolean(supabaseUrl),
    hasSecretKey: Boolean(supabaseSecretKey)
  });

  if (!supabaseUrl || !supabaseSecretKey) {
    return res.status(500).json({
      error: 'Server configuration error'
    });
  }

  try {
    const supabase = createClient(
      supabaseUrl,
      supabaseSecretKey
    );

    const { data, error } = await supabase
      .from('notes')
      .select('id, title, content, created_at')
      .order('created_at', { ascending: true })
      .limit(4);

    if (error) {
      console.error('Supabase notes query failed:', {
        code: error.code,
        message: error.message
      });

      return res.status(500).json({
        error: 'Failed to load notes'
      });
    }

    console.error('Supabase notes query success:', {
      count: data.length
    });

    return res.status(200).json({
      notes: data
    });

  } catch (error) {
    console.error('Supabase API exception:', error.message);

    return res.status(500).json({
      error: 'Internal server error'
    });
  }
}
