import { one } from '@/lib/db';

// Public site images only (uploaded in Admin → Media). Customer media is never served here.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });
  const m = await one<{ mime: string; bytes: Buffer }>(
    `SELECT mime, bytes FROM media WHERE id = $1 AND kind = 'site' AND is_private = false`,
    [id],
  );
  if (!m) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(m.bytes), {
    headers: { 'content-type': m.mime, 'cache-control': 'public, max-age=31536000, immutable' },
  });
}
