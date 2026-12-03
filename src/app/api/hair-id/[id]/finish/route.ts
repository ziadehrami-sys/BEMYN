import { finalizeDiagnosis, ownedSession, progressFor } from '@/lib/diagnosis';
import { bad, json } from '@/lib/http';
import { getSettings } from '@/lib/settings';

// Locks in the Hair ID. Allowed when the engine is done, or when the customer
// takes the "best estimate" option after the soft cap.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  const body = (await req.json().catch(() => ({}))) as { bestEstimate?: boolean };
  const p = await progressFor(s);
  const settings = await getSettings();
  const allowed = p.done || (body.bestEstimate && settings.soft_cap_questions > 0 && p.answered >= settings.soft_cap_questions);
  if (!allowed) return bad('A few more answers are needed.', 409);
  const done = await finalizeDiagnosis(s);
  return json({ ok: true, status: done.status, hairId: done.hair_id });
}
