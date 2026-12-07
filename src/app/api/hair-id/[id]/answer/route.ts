import { z } from 'zod';
import { ownedSession, progressFor, recordAnswer } from '@/lib/diagnosis';
import { bad, json } from '@/lib/http';

const Body = z.object({ questionId: z.string().min(1).max(80), optionId: z.string().min(1).max(200) });

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad('Invalid answer');
  try {
    const updated = await recordAnswer(s, parsed.data.questionId, parsed.data.optionId);
    return json(await progressFor(updated));
  } catch {
    return bad('Invalid answer');
  }
}
