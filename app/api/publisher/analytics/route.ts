import { NextResponse } from 'next/server';
import { authenticateBearer } from '@/lib/api-auth';
import { createAdminSupabase } from '@/lib/supabase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) {
  const auth = await authenticateBearer(request);
  if (!auth.user) return NextResponse.json({ error: 'Valid sign-in required.' }, { status: 401 });
  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ error: 'Analytics service is not configured.' }, { status: 503 });
  const { data: apps } = await admin.from('published_apps').select('id').eq('owner_id', auth.user.id);
  const ids = (apps ?? []).map((app) => app.id);
  if (!ids.length) return NextResponse.json({ total: 0, daily: [], byRelease: [] });
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const { data, error } = await admin.from('app_download_events').select('app_id,release_id,created_at').in('app_id', ids).gte('created_at', since).order('created_at', { ascending: false }).limit(10000);
  if (error) return NextResponse.json({ error: 'Could not read download analytics.' }, { status: 503 });
  const events = data ?? [];
  const dailyMap = new Map<string, number>(); const releaseMap = new Map<string, number>();
  for (const event of events) { const day = event.created_at.slice(0, 10); dailyMap.set(day, (dailyMap.get(day) ?? 0) + 1); releaseMap.set(event.release_id, (releaseMap.get(event.release_id) ?? 0) + 1); }
  return NextResponse.json({ total: events.length, daily: [...dailyMap].map(([date, count]) => ({ date, count })), byRelease: [...releaseMap].map(([releaseId, count]) => ({ releaseId, count })) });
}
