import { addEvidence, getSession, ownedSession, recordAnswer } from '@/lib/diagnosis';
import { analyseNote } from '@/lib/ai/notes';
import { treatmentAnswer, treatmentNote } from '@/lib/statements';
import { transcribe, transcriptionEnabled } from '@/lib/ai/transcribe';
import { q } from '@/lib/db';
import { bad, clientInfo, json } from '@/lib/http';
import { saveMedia, validAudio } from '@/lib/media';
import { rateLimit } from '@/lib/ratelimit';
import { getSettings } from '@/lib/settings';

export const maxDuration = 120;

// Accepts either an audio file ("audio") or a typed note ("note").
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  const { ip } = await clientInfo();
  if (!rateLimit(`voice:${ip}`, 15, 60 * 60_000)) return bad('Too many uploads, try again later.', 429);

  const settings = await getSettings();
  const form = await req.formData().catch(() => null);
  if (!form) return bad('Invalid upload');
  const audio = form.get('audio');
  const typed = String(form.get('note') ?? '').trim();

  let transcript = typed;
  let source: 'voice' | 'text' = 'text';
  let transcribeError = false;

  if (audio instanceof File && audio.size > 0) {
    if (audio.size > 8 * 1024 * 1024) return bad('Voice note is too long.');
    if (!validAudio(audio.type)) return bad('Unsupported audio format.');
    const bytes = Buffer.from(await audio.arrayBuffer());
    await saveMedia({
      sessionId: s.id,
      kind: 'voice',
      slot: 'note',
      mime: audio.type,
      bytes,
      isPrivate: true,
      retentionDays: settings.retention_days,
    });
    if (settings.ai_voice_enabled && transcriptionEnabled()) {
      try {
        transcript = await transcribe(bytes, audio.type);
        source = 'voice';
      } catch (e) {
        console.error('[voice] transcription failed', e);
        transcribeError = true;
      }
    } else transcribeError = true;
  }

  if (!transcript) {
    return json({ ok: true, transcript: '', understood: [], needsTyping: transcribeError });
  }

  const { evidence, summary, treatments } = await analyseNote(transcript, source);
  await addEvidence(s.id, evidence);
  // A chemical treatment she mentioned counts as her answer to the treatment question, so the
  // one follow-up ("after that treatment…") is asked next and the general question is not repeated.
  if (treatments.length && !s.answers.some((a) => a.questionId === 'damage_chemical')) {
    const fresh = await getSession(s.id);
    if (fresh) await recordAnswer(fresh, 'damage_chemical', treatmentAnswer(treatments)).catch(() => null);
  }
  await q(
    `UPDATE diagnosis_sessions SET transcript = $2, voice_summary = $3, updated_at = now() WHERE id = $1`,
    [s.id, transcript.slice(0, 6000), summary ? JSON.stringify(summary) : null],
  );
  if (summary?.name && !s.profile?.name) {
    await q(`UPDATE diagnosis_sessions SET profile = profile || jsonb_build_object('name', $2::text) WHERE id = $1`, [s.id, summary.name]);
  }
  return json({
    ok: true,
    transcript,
    understood: [
      ...evidence.map((e) => ({
        dim: e.dim,
        note: s.locale === 'ar' ? e.note_ar ?? e.note_en : e.note_en,
        sure: e.confirmed === true,
      })),
      ...(treatments.length ? [treatmentNote(treatments, s.locale)] : []),
    ],
    treatments,
  });
}
