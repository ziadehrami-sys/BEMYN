import { ownedSession, progressFor, undoLastAnswer } from '@/lib/diagnosis';
import { bad, json } from '@/lib/http';

// Back button in the fitting: removes her latest answer and returns the question again,
// with the option she had chosen so it can be shown as selected.
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  // while refining, she can step back through the new questions only
  const refining = s.refine && s.answers.length > s.refine.start;
  if (!refining && (s.status === 'completed' || s.customer_id)) return bad('This Hair ID is already complete', 409);
  const { row, previous } = await undoLastAnswer(s);
  return json({ ...(await progressFor(row)), previous: previous ? { questionId: previous.questionId, optionId: previous.optionId } : null });
}
