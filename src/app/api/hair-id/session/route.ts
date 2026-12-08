import { cookies } from 'next/headers';
import { z } from 'zod';
import { one } from '@/lib/db';
import { addEvidence, chosenReadings, ownedIds, SESSION_COOKIE, withOwned } from '@/lib/diagnosis';
import { bad, clientInfo, json } from '@/lib/http';
import { rateLimit } from '@/lib/ratelimit';

const Body = z.object({
  locale: z.enum(['en', 'ar']),
  path: z.enum(['ai', 'quiz', 'quick']),
  // Quick order: the six readings she set herself
  readings: z
    .object({
      scalp: z.enum(['O', 'B', 'D']),
      hijab: z.enum(['0', '1']),
      texture: z.enum(['S', 'W', 'C']),
      thickness: z.enum(['1', '2', '3']),
      porosity: z.enum(['1', '2']),
      damage: z.enum(['0', '1', '2']),
    })
    .optional(),
  consentAnalysis: z.literal(true),
  consentTraining: z.boolean().default(false),
  utm: z.record(z.string(), z.string().max(200)).optional(),
  // her first name from the hello step, so a fitting she comes back to can greet her
  name: z.string().trim().max(18).optional(),
});

export async function POST(req: Request) {
  const { ip, userAgent } = await clientInfo();
  if (!rateLimit(`session:${ip}`, 20, 60 * 60_000)) return bad('Too many attempts, try again later.', 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad('Please accept the analysis consent to continue.');
  const b = parsed.data;
  const row = await one<{ id: string }>(
    `INSERT INTO diagnosis_sessions (locale, path, consent_analysis, consent_training, utm, user_agent, status, profile)
     VALUES ($1,$2,true,$3,$4,$5,'inputs', CASE WHEN $6::text <> '' THEN jsonb_build_object('name', $6::text) ELSE '{}'::jsonb END) RETURNING id`,
    [b.locale, b.path, b.consentTraining, b.utm ? JSON.stringify(b.utm) : null, userAgent, b.name ?? ''],
  );
  if (b.path === 'quick') {
    if (!b.readings) return bad('Please choose all six readings.');
    await addEvidence(row!.id, chosenReadings(b.readings));
  }
  const jar = await cookies();
  jar.set(SESSION_COOKIE, withOwned(jar.get(SESSION_COOKIE)?.value, row!.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return json({ id: row!.id });
}

/**
 * The fitting she was in the middle of, if any (e.g. she switched language or reopened the
 * page). The journey offers to continue it instead of starting over.
 */
export async function GET() {
  const jar = await cookies();
  const ids = ownedIds(jar.get(SESSION_COOKIE)?.value);
  if (!ids.length) return json({ resume: null });
  const row = await one<{ id: string; name: string | null; answered: number; path: string }>(
    `SELECT id, profile->>'name' AS name, jsonb_array_length(answers) AS answered, path
       FROM diagnosis_sessions
      WHERE id = ANY($1::uuid[]) AND status IN ('inputs', 'questions') AND hair_id IS NULL
        AND updated_at > now() - interval '2 days'
      ORDER BY updated_at DESC LIMIT 1`,
    [ids],
  );
  return json({ resume: row && row.answered > 0 ? { id: row.id, name: row.name, answered: Number(row.answered) } : null });
}
