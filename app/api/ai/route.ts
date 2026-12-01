import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 12_000;

export async function POST(request: Request) {
  const apiKey = process.env.AI_API_KEY;
  const baseUrl = process.env.AI_BASE_URL;
  const model = process.env.AI_MODEL;
  if (!apiKey || !baseUrl || !model) {
    return NextResponse.json({ error: 'AI is not configured. Set AI_BASE_URL, AI_API_KEY and AI_MODEL on the server to enable planning.' }, { status: 503 });
  }
  let endpoint: URL;
  try {
    endpoint = new URL(baseUrl);
    if (!['https:', 'http:'].includes(endpoint.protocol) || endpoint.username || endpoint.password) throw new Error('Unsupported provider URL');
  } catch {
    return NextResponse.json({ error: 'AI_BASE_URL must be a valid HTTP(S) URL without embedded credentials.' }, { status: 500 });
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return NextResponse.json({ error: 'Could not read request body.' }, { status: 400 });
  }
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return NextResponse.json({ error: 'Request is too large.' }, { status: 413 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ error: 'Request must contain valid JSON.' }, { status: 400 }); }
  const idea = body && typeof body === 'object' && 'idea' in body ? (body as { idea?: unknown }).idea : undefined;
  if (typeof idea !== 'string' || idea.trim().length < 10 || idea.length > 5000) {
    return NextResponse.json({ error: 'Describe your project in 10–5000 characters.' }, { status: 400 });
  }

  try {
    const providerUrl = `${baseUrl.replace(/\/$/, '')}/chat/completions`;
    const response = await fetch(providerUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, temperature: 0.4, messages: [
        { role: 'system', content: 'You are OpenBuild Hub planning assistant. Return a practical MVP specification, not claims that code was built or tested. Include product summary, user flows, suggested stack, data model, milestones, risks and acceptance checks. Be concise and state assumptions.' },
        { role: 'user', content: idea.trim() },
      ] }),
      signal: AbortSignal.timeout(45_000),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) return NextResponse.json({ error: `AI provider returned HTTP ${response.status}. Check server configuration and provider limits.` }, { status: 502 });
    const text = payload?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) return NextResponse.json({ error: 'AI provider returned no usable text.' }, { status: 502 });
    return NextResponse.json({ specification: text });
  } catch {
    return NextResponse.json({ error: 'Could not reach the configured AI provider. Check the URL and server network access.' }, { status: 502 });
  }
}
