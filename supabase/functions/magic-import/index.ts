const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const GEMINI_MODEL = 'gemini-3.8-flash';
// A 5 MiB file grows to roughly 6.7 MiB when base64-encoded, plus JSON overhead.
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

const json = (payload: unknown, status = 200) => new Response(JSON.stringify(payload), { status, headers: cors });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Use POST for Magic Import.' }, 405);
  const declaredSize = Number(request.headers.get('content-length') || 0);
  if (declaredSize > MAX_BODY_BYTES) return json({ error: 'Reviewer upload is too large. Choose a file no larger than 5 MB.' }, 413);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'Magic Import is not configured yet. Add GEMINI_API_KEY to Supabase function secrets.' }, 503);

  try {
    const { action, input } = await request.json();
    if (!['analyze', 'cards'].includes(action) || !Array.isArray(input) || input.length > 2) {
      return json({ error: 'Invalid Magic Import request.' }, 400);
    }
    const upstream = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey, 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({ model: GEMINI_MODEL, input, store: false }),
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = result?.error?.message || `Gemini returned ${upstream.status}. Check the project key, model access, and quota.`;
      const errorCode = String(result?.error?.status || result?.error?.code || '').toUpperCase();
      if (upstream.status === 429 || /RESOURCE_EXHAUSTED|QUOTA|RATE.?LIMIT/.test(errorCode) || /quota|rate limit|too many requests/i.test(message)) {
        return json({ error: 'Sorry, Magic Import is temporarily unavailable because Gemini has reached its usage limit. Please try again later.' }, 503);
      }
      return json({ error: message }, upstream.status >= 500 ? 502 : 400);
    }
    const output = result.output_text ?? result.steps?.filter((step: any) => step.type === 'model_output')
      .flatMap((step: any) => step.content ?? []).filter((part: any) => part.type === 'text').map((part: any) => part.text).join('\n');
    if (typeof output !== 'string' || !output) return json({ error: 'Gemini returned an empty response. Try a shorter reviewer.' }, 502);
    return json({ output });
  } catch (error) {
    console.error('Magic Import failed:', error instanceof Error ? error.message : 'unknown error');
    return json({ error: 'Magic Import could not process this reviewer. Check your connection and try again.' }, 500);
  }
});
