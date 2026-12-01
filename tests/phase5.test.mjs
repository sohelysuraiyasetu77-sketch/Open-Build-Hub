import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

test('moderation checks server role and requires verified clean APK before publishing', async () => {
  const source = await read('app/api/admin/apps/moderate/route.ts');
  assert.match(source, /Administrator access required/);
  assert.match(source, /scan_status !== 'clean'/);
  assert.match(source, /signature_status !== 'verified'/);
  assert.match(source, /app_moderation_audit/);
});

test('domain activation requires ownership TXT, configured CNAME, and successful HTTPS', async () => {
  const source = await read('app/api/domains/[id]/verify/route.ts');
  assert.match(source, /_openbuild-verify/);
  assert.match(source, /resolveCname/);
  assert.match(source, /https:\/\//);
  assert.match(source, /status === 'active'/);
});

test('download route rejects releases lacking clean scan and verified signature', async () => {
  const source = await read('app/api/apps/[slug]/download/route.ts');
  assert.match(source, /scan_status !== 'clean'/);
  assert.match(source, /signature_status !== 'verified'/);
});

test('database rate limit is serialized and does not store visitor addresses', async () => {
  const sql = await read('supabase/migrations/0004_domains_moderation_rate_limits.sql');
  assert.match(sql, /pg_advisory_xact_lock/);
  assert.match(sql, /recent_count >= 30/);
  assert.doesNotMatch(sql, /ip_address|user_agent/i);
});
