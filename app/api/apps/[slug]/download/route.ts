import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/lib/supabase-admin';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: { slug: string } }) {
  const service = createAdminSupabase();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!service || !url || !anon) return NextResponse.json({ error: 'Secure app delivery is not configured. Server Supabase credentials are required.' }, { status: 503 });
  const slug = params.slug.toLowerCase();
  const releaseId = new URL(request.url).searchParams.get('release');
  if (!releaseId || !/^[0-9a-f-]{36}$/i.test(releaseId)) return NextResponse.json({ error: 'A valid release is required.' }, { status: 400 });
  const { data: app } = await service.from('published_apps').select('id,status').eq('slug', slug).maybeSingle();
  if (!app || app.status !== 'published') return NextResponse.json({ error: 'Published app not found.' }, { status: 404 });
  const { data: release } = await service.from('app_releases').select('id,artifact_path,artifact_kind,status,scan_status,signature_status,file_size').eq('id', releaseId).eq('app_id', app.id).maybeSingle();
  if (!release || release.status !== 'published' || release.artifact_kind !== 'apk' || release.scan_status !== 'clean' || release.signature_status !== 'verified') {
    return NextResponse.json({ error: 'This APK is not approved for direct distribution. Only published, scanned-clean and signature-verified APK releases can be downloaded.' }, { status: 403 });
  }
  const { data: signed, error } = await service.storage.from('app-artifacts').createSignedUrl(release.artifact_path, 60, { download: `${slug}-${releaseId.slice(0, 8)}.apk` });
  if (error || !signed) return NextResponse.json({ error: 'Could not create a secure download link.' }, { status: 502 });
  await service.from('app_download_events').insert({ app_id: app.id, release_id: release.id });
  return NextResponse.redirect(signed.signedUrl, 302);
}
