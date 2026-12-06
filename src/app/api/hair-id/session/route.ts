import { cookies } from 'next/headers';
import { z } from 'zod';
import { one } from '@/lib/db';
import { SESSION_COOKIE } from '@/lib/diagnosis';
import { bad, clientInfo, json } from '@/lib/http';
import { rateLimit } from '@/lib/ratelimit';

const Body = z.object({
  locale: z.enum(['en', 'ar']),
  path: z.enum(['ai', 'quiz']),
  consentAnalysis: z.literal(true),
  consentTraining: z.boolean().default(false),
  utm: z.record(z.string(), z.string().max(200)).optional(),
});

export async function POST(req: Request) {
  const { ip, userAgent } = await clientInfo();
  if (!rateLimit(`session:${ip}`, 20, 60 * 60_000)) return bad('Too many attempts, try again later.', 429);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad('Please accept the analysis consent to continue.');
  const b = parsed.data;
  const row = await one<{ id: string }>(
    `INSERT INTO diagnosis_sessions (locale, path, consent_analysis, consent_training, utm, user_agent, status)
     VALUES ($1,$2,true,$3,$4,$5,'inputs') RETURNING id`,
    [b.locale, b.path, b.consentTraining, b.utm ? JSON.stringify(b.utm) : null, userAgent],
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, row!.id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return json({ id: row!.id });
}
