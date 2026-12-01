import { NextResponse } from 'next/server';
import { resolveCname, resolveTxt } from 'node:dns/promises';
import { isIP } from 'node:net';
import { authenticateBearer } from '@/lib/api-auth';
import { createAdminSupabase } from '@/lib/supabase-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const isPublicAddress = (ip: string) => {
  if (isIP(ip) === 4) { const [a,b] = ip.split('.').map(Number); return !(a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224); }
  const lower = ip.toLowerCase(); return lower !== '::1' && lower !== '::' && !lower.startsWith('fc') && !lower.startsWith('fd') && !lower.startsWith('fe80:') && !lower.startsWith('::ffff:127.') && !lower.startsWith('::ffff:10.');
};

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const auth = await authenticateBearer(request);
  if (!auth.user) return NextResponse.json({ error: auth.error === 'configuration' ? 'Authentication is not configured.' : 'Valid sign-in required.' }, { status: auth.error === 'configuration' ? 503 : 401 });
  const admin = createAdminSupabase();
  if (!admin) return NextResponse.json({ error: 'Server domain verification is not configured.' }, { status: 503 });
  const { data: row } = await admin.from('app_domains').select('id,hostname,verification_token,status').eq('id', params.id).eq('owner_id', auth.user.id).maybeSingle();
  if (!row) return NextResponse.json({ error: 'Domain not found.' }, { status: 404 });
  const expectedTarget = process.env.APP_DOMAIN_TARGET?.toLowerCase().replace(/\.$/, '');
  if (!expectedTarget) return NextResponse.json({ error: 'APP_DOMAIN_TARGET is not configured; no domain can be activated.' }, { status: 503 });
  let txtVerified = false;
  let cnameVerified = false;
  let httpsVerified = false;
  try {
    const records = await resolveTxt(`_openbuild-verify.${row.hostname}`);
    txtVerified = records.some((parts) => parts.join('') === row.verification_token);
  } catch { /* DNS record not published */ }
  try {
    const records = await resolveCname(row.hostname);
    cnameVerified = records.some((record) => record.toLowerCase().replace(/\.$/, '') === expectedTarget);
  } catch { /* no CNAME */ }
  if (txtVerified && cnameVerified) {
    try {
      const response = await fetch(`https://${row.hostname}/.well-known/openbuild-domain-check`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(5000) });
      const resolved = await import('node:dns/promises').then(async (dns) => {
        const answers = await Promise.allSettled([dns.resolve4(row.hostname), dns.resolve6(row.hostname)]);
        return answers.flatMap((answer) => answer.status === 'fulfilled' ? answer.value : []);
      });
      // Reject private/loopback resolutions. HTTPS must respond on the configured host with a valid TLS chain.
      httpsVerified = response.ok && resolved.length > 0 && resolved.every(isPublicAddress) && response.url.startsWith(`https://${row.hostname}/`);
    } catch { httpsVerified = false; }
  }
  const status = httpsVerified ? 'active' : txtVerified && cnameVerified ? 'dns_verified' : 'pending';
  const now = new Date().toISOString();
  const { error } = await admin.from('app_domains').update({ status, dns_verified_at: txtVerified && cnameVerified ? now : null, https_verified_at: httpsVerified ? now : null, updated_at: now }).eq('id', row.id).eq('owner_id', auth.user.id);
  if (error) return NextResponse.json({ error: 'Could not persist domain verification result.' }, { status: 503 });
  return NextResponse.json({ status, checks: { ownershipTxt: txtVerified, cname: cnameVerified, https: httpsVerified }, active: status === 'active', note: status === 'active' ? 'DNS and HTTPS checks passed.' : 'Domain is not active. Public requests remain disabled.' });
}
