import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const apiKey = process.env.AI_API_KEY;
  const baseUrl = process.env.AI_BASE_URL;
  const model = process.env.AI_MODEL;
  if (!apiKey || !baseUrl || !model) {
    return NextResponse.json({ error: 'AI is not configured. Add AI_BASE_URL, AI_API_KEY and AI_MODEL on the server to enable generation.' }, { status: 503 });
  }

  let idea: unknown;
  try { ({ idea } = await request.json()); } catch { return NextResponse.json({ error: 'Request must contain valid JSON.' }, { status: 400 }); }
  if (typeof idea !== 'string' || idea.trim().length < 10 || idea.length > 5000) {
    return NextResponse.json({ error: 'Describe your project in 10–5000 characters.' }, { status: 400 });
  }

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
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
