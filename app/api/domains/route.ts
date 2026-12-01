import { NextResponse } from 'next/server';
import { authenticateBearer } from '@/lib/api-auth';
import { createAdminSupabase } from '@/lib/supabase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const validHostname = (host: string) => host.length <= 253 && host.includes('.') && !host.endsWith('.') && host.split('.').every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(part));

export async function GET(request: Request) {
  const auth = await authenticateBearer(request);
  if (!auth.user) return NextResponse.json({ error: auth.error === 'configuration' ? 'Authentication is not configured.' : 'Valid sign-in required.' }, { status: auth.error === 'configuration' ? 503 : 401 });
  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ error: 'Server domain service is not configured.' }, { status: 503 });
  const appId = new URL(request.url).searchParams.get('appId');
  const query = admin.from('app_domains').select('id,app_id,hostname,status,dns_verified_at,https_verified_at,created_at').eq('owner_id', auth.user.id).order('created_at', { ascending: false });
  const { data, error } = appId ? await query.eq('app_id', appId) : await query;
  if (error) return NextResponse.json({ error: 'Could not load domain records. Apply migration 0004 after review.' }, { status: 503 });
  return NextResponse.json({ domains: data });
}

export async function POST(request: Request) {
  const auth = await authenticateBearer(request);
  if (!auth.user) return NextResponse.json({ error: auth.error === 'configuration' ? 'Authentication is not configured.' : 'Valid sign-in required.' }, { status: auth.error === 'configuration' ? 503 : 401 });
  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ error: 'Server domain service is not configured.' }, { status: 503 });
  let body: { appId?: unknown; hostname?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 }); }
  if (typeof body.appId !== 'string' || typeof body.hostname !== 'string') return NextResponse.json({ error: 'appId and hostname are required.' }, { status: 400 });
  const hostname = body.hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!validHostname(hostname) || hostname === 'localhost' || hostname.endsWith('.localhost')) return NextResponse.json({ error: 'Enter a public DNS hostname you own.' }, { status: 400 });
  const { data: app } = await admin.from('published_apps').select('id').eq('id', body.appId).eq('owner_id', auth.user.id).maybeSingle();
  if (!app) return NextResponse.json({ error: 'App not found or not owned by this account.' }, { status: 404 });
  const verificationToken = crypto.randomUUID();
  const { data, error } = await admin.from('app_domains').insert({ app_id: app.id, owner_id: auth.user.id, hostname, verification_token: verificationToken }).select('id,app_id,hostname,status').single();
  if (error) return NextResponse.json({ error: 'Could not register domain. It may already be registered or migration 0004 is missing.' }, { status: 409 });
  return NextResponse.json({ domain: data, dnsInstructions: { cnameTarget: process.env.APP_DOMAIN_TARGET ?? null, txtName: `_openbuild-verify.${hostname}`, txtValue: verificationToken }, note: 'Domain remains inactive until DNS ownership and HTTPS are both verified.' }, { status: 201 });
}
