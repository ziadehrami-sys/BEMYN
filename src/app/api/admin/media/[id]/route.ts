import { audit } from '@/lib/audit';
import { adminForApi } from '@/lib/auth/session';
import { one } from '@/lib/db';

// Private customer photos and voice notes. Every view is written to the audit log.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await adminForApi('sessions.media');
  if (!admin) return new Response('Forbidden', { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });
  const m = await one<{ mime: string; bytes: Buffer; session_id: string; kind: string; slot: string }>(
    'SELECT mime, bytes, session_id, kind, slot FROM media WHERE id = $1',
    [id],
  );
  if (!m) return new Response('Not found', { status: 404 });
  await audit({ admin, action: 'media.view', entity: 'media', entityId: id, meta: { session_id: m.session_id, kind: m.kind, slot: m.slot } });
  return new Response(new Uint8Array(m.bytes), {
    headers: { 'content-type': m.mime, 'cache-control': 'private, no-store', 'content-disposition': 'inline' },
  });
}
