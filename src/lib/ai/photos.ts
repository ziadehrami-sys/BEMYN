import 'server-only';
import { z } from 'zod';
import { anthropicEnabled, askJson } from './anthropic';
import { sanitize } from './notes';
import { RUBRIC } from './rubric';
import { DIMS, Dim, Evidence } from '../engine/types';

/** The only reading a phone photo is allowed to inform. */
export const PHOTO_DIMS: Dim[] = ['texture'];

// Reads the guided photos against the rubric. The model must describe the
// visible cue behind every reading, which is what the customer and the admin see.

const DimOut = z
  .object({
    distribution: z.record(z.string(), z.number()),
    cues_en: z.string(),
    cues_ar: z.string().optional().nullable(),
  })
  .nullable();

const PhotoOut = z.object({
  quality: z.array(z.object({ slot: z.string(), usable: z.boolean(), issue: z.string().optional().nullable() })).optional(),
  hair_styled: z.boolean().optional(),
  hair_wet: z.boolean().optional(),
  dimensions: z.object({
    scalp: DimOut.optional(),
    texture: DimOut.optional(),
    thickness: DimOut.optional(),
    porosity: DimOut.optional(),
    damage: DimOut.optional(),
  }),
});

const SYSTEM = `You are bemyn's hair photo analyst. You see guided photos of one woman's hair (front, sides, optional scalp close-up).
Ignore faces and identity completely. Read only what is VISIBLE and return null for anything you cannot see clearly.

Rubric (classes and visible cues):
- scalp O/B/D: ${RUBRIC.scalp.cues} Note: ${RUBRIC.scalp.photo}
- texture S/W/C: ${RUBRIC.texture.cues} Note: ${RUBRIC.texture.photo}
- thickness 1/2/3: ${RUBRIC.thickness.cues} Note: ${RUBRIC.thickness.photo}
- porosity 1/2: ${RUBRIC.porosity.cues} Note: ${RUBRIC.porosity.photo}
- damage 0/1/2: ${RUBRIC.damage.cues} Note: ${RUBRIC.damage.photo}
Never assess hijab.

Rules:
- If the hair looks straightened, blow-dried, curled with tools, tied up or wet, say so and keep texture close to uniform.
- Distributions must be honest: only put >0.8 on a class when the cue is clear in at least one photo.
- cues_en / cues_ar: name the exact visible cue and which photo (e.g. "Front: defined S-waves from mid-length").
Return JSON only:
{"quality":[{"slot":"front","usable":true,"issue":null}],"hair_styled":false,"hair_wet":false,
 "dimensions":{"scalp":null|{"distribution":{"O":..,"B":..,"D":..},"cues_en":"...","cues_ar":"..."},"texture":...,"thickness":...,"porosity":...,"damage":...}}`;

export async function analysePhotos(
  photos: { slot: string; bytes: Buffer; mime: string }[],
): Promise<{ evidence: Evidence[]; raw: unknown } | null> {
  if (!anthropicEnabled() || photos.length === 0) return null;
  const content: Parameters<typeof askJson>[1] = [];
  for (const p of photos.slice(0, 5)) {
    content.push({ type: 'text', text: `Photo: ${p.slot}` });
    content.push({ type: 'image', source: { type: 'base64', media_type: p.mime, data: p.bytes.toString('base64') } });
  }
  content.push({ type: 'text', text: 'Analyse these photos with the rubric and return the JSON.' });

  const raw = await askJson(SYSTEM, content, 1800);
  const parsed = PhotoOut.parse(raw);
  const now = new Date().toISOString();
  const evidence: Evidence[] = [];
  const styled = parsed.hair_styled || parsed.hair_wet;
  for (const dim of DIMS) {
    // Ordinary phone photos can support curl pattern only. Strand thickness, scalp oil, porosity
    // and damage have no validated method for this kind of photo (see docs/photo-analysis.md),
    // so the photo never sets them: her answers and her own words do.
    if (!PHOTO_DIMS.includes(dim)) continue;
    const d = parsed.dimensions[dim as Exclude<Dim, 'hijab'>];
    if (!d) continue;
    const lik = sanitize(dim, d.distribution);
    if (!lik) continue;
    evidence.push({
      id: `photo:${dim}`,
      dim,
      source: 'photo',
      likelihood: lik,
      reliability: 0.6,
      // Styled or wet hair hides texture; halve the trust for this set of photos.
      weight: styled && dim === 'texture' ? 0.5 : 1,
      note_en: d.cues_en,
      note_ar: d.cues_ar ?? undefined,
      createdAt: now,
    });
  }
  return { evidence, raw: parsed };
}
