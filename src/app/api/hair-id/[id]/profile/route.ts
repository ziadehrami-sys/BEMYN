import { z } from 'zod';
import { q } from '@/lib/db';
import { effectiveHairId, ownedSession } from '@/lib/diagnosis';
import { routineSkus } from '@/lib/mapping';
import { bad, json } from '@/lib/http';
import { AGE_GROUPS, GOALS, HORMONES, SCENTS } from '@/lib/personalize';

const Body = z.object({
  name: z.string().trim().min(1).max(24),
  age: z.enum(AGE_GROUPS.map((a) => a.id) as [string, ...string[]]).optional(),
  goals: z.array(z.enum(GOALS.map((g) => g.id) as [string, ...string[]])).max(5).default([]),
  // scents are no longer offered; older clients may still send one
  scent: z.enum(SCENTS.map((s) => s.id) as [string, ...string[]]).optional(),
  hormones: z.array(z.enum(HORMONES.map((h) => h.id) as [string, ...string[]])).max(6).default([]),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await ownedSession(id);
  if (!s) return bad('Session not found', 404);
  if (!s.hair_id) return bad('Hair ID not ready yet', 409);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad('Please check your answers.');
  const { hormones, ...rest } = parsed.data;
  // Health answers are stored apart from the public profile and only shown to the formulation team.
  const profile = { ...rest, sensitive: hormones.length ? { hormones } : undefined };
  // Her goals can add to the routine (Length or Volume add the Growth Serum), so recalculate it.
  const skus = await routineSkus(effectiveHairId(s) ?? s.hair_id, s.answers, rest.goals ?? []);
  await q(
    `UPDATE diagnosis_sessions SET profile = $2, recommended_skus = $3, status = CASE WHEN customer_id IS NULL THEN 'verify' ELSE 'completed' END,
            updated_at = now() WHERE id = $1`,
    [s.id, JSON.stringify(profile), skus],
  );
  return json({ ok: true, verified: !!s.customer_id });
}
