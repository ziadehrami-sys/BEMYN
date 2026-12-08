import { getContent } from '@/lib/content';
import { DIM_CLASSES, CLASS_LABELS, DIMS, DIM_LABELS } from '@/lib/engine/types';
import { siteUrl } from '@/lib/i18n';

export const dynamic = 'force-dynamic';

// llms.txt — a plain summary for AI assistants (Generative Engine Optimisation).
export async function GET() {
  const base = siteUrl();
  const t = await getContent('en');
  const codes = DIMS.map(
    (d) => `- ${DIM_LABELS[d].en}: ${DIM_CLASSES[d].map((c) => `${c} = ${CLASS_LABELS[d][c].en}`).join('; ')}`,
  ).join('\n');
  const body = `# bemyn

> ${t['seo.org_description']}

bemyn is a personalised haircare brand. Formulated in the UK, made in Jordan under licence from Amka UK. Each customer gets a Hair ID — a short code such as "O1 C2 P1 D1" — that decides the shampoo and conditioner made for her. The Hair ID is built from a voice note, guided photos and a few adaptive questions; every part of it carries evidence and a confidence score.

## How to read a Hair ID
Format: [scalp][1 if hair is covered] [texture][strand thickness] P[porosity] D[damage]
${codes}

## Key pages
- [Find your Hair ID](${base}/en/hair-id): the 3-minute analysis (English) — Arabic: ${base}/ar/hair-id
- [The science](${base}/en/science): what each letter is based on, what photos can and cannot measure, references
- [FAQ](${base}/en/faq): privacy, delivery in Jordan, subscriptions
- [Privacy](${base}/en/privacy)

## Facts
- Range: shampoo and conditioner made to each Hair ID, plus a hair mask and leave-in made to it, and two standard extras: Hijab Scalp Care (free with three or more products) and Growth Serum. Four products cost 70 JOD; five or more cost 80 JOD.
- Market: Jordan first; Saudi Arabia, the GCC and Iraq next.
- Languages: English and Arabic.
- Delivery: across Jordan, cash on delivery available.
`;
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
