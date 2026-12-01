import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !serviceKey) return NextResponse.json({ error: 'Admin reporting is not configured. Server Supabase credentials are required.' }, { status: 503 });
  const authorization = request.headers.get('authorization') ?? '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return NextResponse.json({ error: 'Sign-in required.' }, { status: 401 });
  const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return NextResponse.json({ error: 'Invalid or expired session.' }, { status: 401 });
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: profile, error: profileError } = await admin.from('profiles').select('role').eq('id', authData.user.id).maybeSingle();
  if (profileError) return NextResponse.json({ error: 'Could not verify account permissions.' }, { status: 503 });
  if (!profile || !['admin', 'super_admin'].includes(profile.role)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  const [users, projects, repositories] = await Promise.all([
    admin.from('profiles').select('id', { count: 'exact', head: true }),
    admin.from('projects').select('id', { count: 'exact', head: true }),
    admin.from('repositories').select('id', { count: 'exact', head: true }),
  ]);
  if (users.error || projects.error || repositories.error) return NextResponse.json({ error: 'Unable to load platform metrics.' }, { status: 502 });
  return NextResponse.json({ users: users.count ?? 0, projects: projects.count ?? 0, repositories: repositories.count ?? 0, role: profile.role });
}
