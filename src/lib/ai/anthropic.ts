import 'server-only';

type Block =
  | { type: 'text'; text: string }
  | { type: 'image'; source: { type: 'base64'; media_type: string; data: string } };

/** Our own key wins; otherwise Replit's built-in Anthropic integration (its key and its proxy address). */
function anthropicKey(): string | undefined {
  return process.env.ANTHROPIC_API_KEY || process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;
}
function anthropicUrl(): string {
  const base = process.env.ANTHROPIC_API_KEY ? '' : process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || '';
  return (base || 'https://api.anthropic.com').replace(/\/+$/, '') + '/v1/messages';
}

export function anthropicEnabled(): boolean {
  return !!anthropicKey();
}

/** Calls the Messages API and returns the parsed JSON object the model was asked for. */
export async function askJson<T = unknown>(system: string, content: Block[], maxTokens = 1500): Promise<T> {
  const key = anthropicKey();
  if (!key) throw new Error('No Anthropic key set');
  const call = (model: string) =>
    fetch(anthropicUrl(), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({ model, max_tokens: maxTokens, temperature: 0, system, messages: [{ role: 'user', content }] }),
      signal: AbortSignal.timeout(60_000),
    });
  let res = await call(process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5');
  // A proxy (such as Replit's) may not offer the newest model yet: try a widely available one once.
  if (!res.ok && (res.status === 400 || res.status === 404) && /model/i.test(await res.clone().text())) {
    res = await call('claude-sonnet-4-5');
  }
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (data.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
  return extractJson<T>(text);
}

export function extractJson<T>(text: string): T {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Model did not return JSON');
  return JSON.parse(text.slice(start, end + 1)) as T;
}
