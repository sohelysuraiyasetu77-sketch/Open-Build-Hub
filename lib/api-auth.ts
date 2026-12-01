import { createClient, type User } from '@supabase/supabase-js';

export async function authenticateBearer(request: Request): Promise<{ user: User | null; error: 'missing' | 'invalid' | 'configuration' | null }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { user: null, error: 'configuration' };
  const authorization = request.headers.get('authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return { user: null, error: 'missing' };
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.getUser(authorization.slice(7));
  return error || !data.user ? { user: null, error: 'invalid' } : { user: data.user, error: null };
}
