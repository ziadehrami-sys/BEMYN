import { ownedSession, progressFor, startRefine } from '@/lib/diagnosis';
import { bad, json } from '@/lib/http';

/** "Make it even more exact": reopen the readings below 80% for a few more questions. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  const r = await startRefine(s);
  if (!r) return json({ nothing: true });
  return json({ name: (r.profile as { name?: string } | null)?.name ?? null, dims: r.refine?.dims ?? [], progress: await progressFor(r) });
}
