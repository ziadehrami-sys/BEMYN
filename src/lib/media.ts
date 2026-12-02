import 'server-only';
import { one, q } from './db';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AUDIO_TYPES = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-m4a', 'audio/aac'];

export function validImage(mime: string) {
  return IMAGE_TYPES.includes(mime.split(';')[0]);
}
export function validAudio(mime: string) {
  return AUDIO_TYPES.includes(mime.split(';')[0]);
}

/** Quick magic-byte check so a renamed file can't pose as an image. */
export function looksLikeImage(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  const jpg = buf[0] === 0xff && buf[1] === 0xd8;
  const png = buf.subarray(0, 4).toString('hex') === '89504e47';
  const webp = buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  return jpg || png || webp;
}

export async function saveMedia(input: {
  sessionId?: string | null;
  kind: 'voice' | 'photo' | 'site';
  slot?: string | null;
  mime: string;
  bytes: Buffer;
  isPrivate: boolean;
  retentionDays?: number | null;
  altEn?: string | null;
  altAr?: string | null;
}): Promise<string> {
  const row = await one<{ id: string }>(
    `INSERT INTO media (session_id, kind, slot, mime, bytes, size, is_private, alt_en, alt_ar, delete_after)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, CASE WHEN $10::int IS NULL THEN NULL ELSE now() + ($10::int || ' days')::interval END)
     RETURNING id`,
    [
      input.sessionId ?? null,
      input.kind,
      input.slot ?? null,
      input.mime.split(';')[0],
      input.bytes,
      input.bytes.length,
      input.isPrivate,
      input.altEn ?? null,
      input.altAr ?? null,
      input.retentionDays ?? null,
    ],
  );
  return row!.id;
}

export async function sessionPhotos(sessionId: string) {
  return q<{ id: string; slot: string; mime: string; bytes: Buffer }>(
    `SELECT id, slot, mime, bytes FROM media WHERE session_id = $1 AND kind = 'photo' ORDER BY created_at ASC`,
    [sessionId],
  );
}
