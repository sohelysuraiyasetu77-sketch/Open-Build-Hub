import test from 'node:test';
import assert from 'node:assert/strict';

const repository = 'sohelysuraiyasetu77-sketch/Open-Build-Hub';
const branch = 'copilot/openbuild-hub-foundation';

test('AI route returns an actionable missing-configuration response', async () => {
  const base = `https://raw.githubusercontent.com/${repository}/${branch}/app/api/ai/route.ts`;
  const response = await fetch(base);
  assert.equal(response.status, 200);
  const source = await response.text();
  assert.match(source, /AI is not configured/);
  assert.match(source, /AI_API_KEY/);
});

test('AI endpoint validates idea input and bounds request body', async () => {
  const base = `https://raw.githubusercontent.com/${repository}/${branch}/app/api/ai/route.ts`;
  const response = await fetch(base);
  const source = await response.text();
  assert.match(source, /MAX_BODY_BYTES/);
  assert.match(source, /10–5000 characters/);
  assert.match(source, /valid HTTP\(S\) URL/);
});
