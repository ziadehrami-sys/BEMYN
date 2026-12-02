import { addEvidence, ownedSession } from '@/lib/diagnosis';
import { analysePhotos } from '@/lib/ai/photos';
import { perfectCorpTexture } from '@/lib/ai/perfectcorp';
import { q } from '@/lib/db';
import { Evidence } from '@/lib/engine/types';
import { bad, clientInfo, json } from '@/lib/http';
import { looksLikeImage, saveMedia, validImage } from '@/lib/media';
import { rateLimit } from '@/lib/ratelimit';
import { getSettings } from '@/lib/settings';

export const maxDuration = 120;

// Form fields are the photo slot ids from settings (front, left, right, scalp).
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  const { ip } = await clientInfo();
  if (!rateLimit(`photos:${ip}`, 10, 60 * 60_000)) return bad('Too many uploads, try again later.', 429);

  const settings = await getSettings();
  const form = await req.formData().catch(() => null);
  if (!form) return bad('Invalid upload');

  const photos: { slot: string; bytes: Buffer; mime: string }[] = [];
  for (const slot of settings.photo_slots) {
    const f = form.get(slot.id);
    if (!(f instanceof File) || f.size === 0) continue;
    if (f.size > 6 * 1024 * 1024) return bad(`Photo "${slot.id}" is too large.`);
    if (!validImage(f.type)) return bad(`Photo "${slot.id}" must be JPEG, PNG or WebP.`);
    const bytes = Buffer.from(await f.arrayBuffer());
    if (!looksLikeImage(bytes)) return bad(`Photo "${slot.id}" is not a valid image.`);
    photos.push({ slot: slot.id, bytes, mime: f.type });
  }
  if (photos.length === 0) return bad('No photos received.');

  // Replace any earlier photos for this session (retakes).
  await q(`DELETE FROM media WHERE session_id = $1 AND kind = 'photo'`, [s.id]);
  for (const p of photos) {
    await saveMedia({
      sessionId: s.id,
      kind: 'photo',
      slot: p.slot,
      mime: p.mime,
      bytes: p.bytes,
      isPrivate: true,
      // Kept for training only with consent; otherwise deleted after the retention window.
      retentionDays: s.consent_training ? null : settings.retention_days,
    });
  }

  const evidence: Evidence[] = [];
  const issues: string[] = [];
  const tasks: Promise<void>[] = [];

  if (settings.ai_photo_enabled) {
    tasks.push(
      analysePhotos(photos)
        .then((r) => {
          if (!r) return;
          evidence.push(...r.evidence);
          const raw = r.raw as { quality?: { slot: string; usable: boolean; issue?: string | null }[] };
          for (const qv of raw.quality ?? []) if (!qv.usable) issues.push(`${qv.slot}: ${qv.issue ?? 'not usable'}`);
          return q(`UPDATE media SET analysis = $2 WHERE session_id = $1 AND kind = 'photo'`, [s.id, JSON.stringify(r.raw)]).then(() => undefined);
        })
        .catch((e) => console.error('[photos] vision analysis failed', e)),
    );
  }
  if (settings.perfectcorp_enabled) {
    const bySlot = (id: string) => photos.find((p) => p.slot === id);
    const ordered = [bySlot('front'), bySlot('right'), bySlot('left')].filter(Boolean) as typeof photos;
    if (ordered.length === 3) {
      tasks.push(
        perfectCorpTexture(ordered)
          .then((r) => {
            if (r) evidence.push(r.evidence);
          })
          .catch((e) => console.error('[photos] Perfect Corp failed', e)),
      );
    }
  }
  await Promise.all(tasks);
  await addEvidence(s.id, evidence);
  await q(`UPDATE diagnosis_sessions SET status = 'questions', updated_at = now() WHERE id = $1`, [s.id]);

  return json({
    ok: true,
    issues,
    understood: evidence.map((e) => ({ dim: e.dim, note: s.locale === 'ar' ? e.note_ar ?? e.note_en : e.note_en })),
  });
}
