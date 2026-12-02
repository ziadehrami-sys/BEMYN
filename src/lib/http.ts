import 'server-only';
import { headers } from 'next/headers';

export async function clientInfo(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers();
  const fwd = h.get('x-forwarded-for') || '';
  const ip = fwd.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  return { ip, userAgent: (h.get('user-agent') || '').slice(0, 300) };
}

export function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export function bad(message: string, status = 400) {
  return json({ error: message }, status);
}
