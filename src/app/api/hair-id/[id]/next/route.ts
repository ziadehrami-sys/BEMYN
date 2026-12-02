import { ownedSession, progressFor } from '@/lib/diagnosis';
import { bad, json } from '@/lib/http';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  return json(await progressFor(s));
}
