import { ownedSession, progressFor, type SessionRow } from '@/lib/diagnosis';
import { one } from '@/lib/db';
import { bad, json } from '@/lib/http';

// ?locale=ar|en switches the fitting's language, so she can change language halfway through
// and carry on with the same answers.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  const locale = new URL(req.url).searchParams.get('locale');
  if ((locale === 'en' || locale === 'ar') && locale !== s.locale) {
    s = (await one<SessionRow>('UPDATE diagnosis_sessions SET locale = $2, updated_at = now() WHERE id = $1 RETURNING *', [s.id, locale])) ?? s;
  }
  return json(await progressFor(s));
}
