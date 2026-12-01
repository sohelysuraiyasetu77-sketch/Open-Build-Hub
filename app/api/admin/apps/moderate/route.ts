import { NextResponse } from 'next/server';
import { authenticateBearer } from '@/lib/api-auth';
import { createAdminSupabase } from '@/lib/supabase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function POST(request: Request) {
  const auth = await authenticateBearer(request);
  if (!auth.user) return NextResponse.json({ error: 'Valid sign-in required.' }, { status: 401 });
  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ error: 'Server moderation service is not configured.' }, { status: 503 });
  const { data: profile } = await admin.from('profiles').select('role').eq('id', auth.user.id).maybeSingle();
  if (!profile || !['admin','super_admin'].includes(profile.role)) return NextResponse.json({ error: 'Administrator access required.' }, { status: 403 });
  let body: { appId?: unknown; releaseId?: unknown; action?: unknown; reason?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  if (typeof body.appId !== 'string' || !['publish','suspend','reject'].includes(String(body.action))) return NextResponse.json({ error: 'appId and a valid action are required.' }, { status: 400 });
  const action = body.action as 'publish'|'suspend'|'reject';
  const reason = typeof body.reason === 'string' ? body.reason.slice(0, 1000) : '';
  if (action !== 'suspend' && typeof body.releaseId !== 'string') return NextResponse.json({ error: 'A release ID is required for publish/reject decisions.' }, { status: 400 });
  if (action === 'publish') {
    const { data: release } = await admin.from('app_releases').select('id,status,artifact_kind,scan_status,signature_status').eq('id', body.releaseId).eq('app_id', body.appId).maybeSingle();
    if (!release || release.status !== 'pending_review' || release.artifact_kind !== 'apk' || release.scan_status !== 'clean' || release.signature_status !== 'verified') return NextResponse.json({ error: 'Release cannot be published: it must be pending review, an APK, cryptographically verified, and marked clean by an actual scanner.' }, { status: 409 });
    const { error } = await admin.from('app_releases').update({ status: 'published' }).eq('id', release.id);
    if (error) return NextResponse.json({ error: 'Could not approve release.' }, { status: 503 });
    await admin.from('published_apps').update({ status: 'published', updated_at: new Date().toISOString() }).eq('id', body.appId);
  } else if (action === 'reject') {
    const { error } = await admin.from('app_releases').update({ status: 'suspended' }).eq('id', body.releaseId).eq('app_id', body.appId);
    if (error) return NextResponse.json({ error: 'Could not reject release.' }, { status: 503 });
  } else {
    await admin.from('published_apps').update({ status: 'suspended', updated_at: new Date().toISOString() }).eq('id', body.appId);
    if (typeof body.releaseId === 'string') await admin.from('app_releases').update({ status: 'suspended' }).eq('id', body.releaseId).eq('app_id', body.appId);
  }
  const { error: auditError } = await admin.from('app_moderation_audit').insert({ actor_id: auth.user.id, action, app_id: body.appId, release_id: typeof body.releaseId === 'string' ? body.releaseId : null, details: { reason } });
  if (auditError) return NextResponse.json({ error: 'Moderation action applied but audit logging failed; investigate immediately.' }, { status: 500 });
  return NextResponse.json({ ok: true, action, auditLogged: true });
}
