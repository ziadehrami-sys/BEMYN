import 'server-only';
import { z } from 'zod';
import { askJson, anthropicEnabled } from './anthropic';
import { readStatements, statementEvidence } from '../statements';
import { keywordEvidence } from './heuristics';
import { RUBRIC } from './rubric';
import { DIM_CLASSES, DIMS, Dim, Evidence } from '../engine/types';

// Reads a voice transcript or typed note and turns it into evidence per dimension.

const DimOut = z
  .object({
    distribution: z.record(z.string(), z.number()),
    quote: z.string().optional().nullable(),
    reason_en: z.string(),
    reason_ar: z.string().optional().nullable(),
  })
  .nullable();

const NoteOut = z.object({
  language: z.string().optional(),
  summary_en: z.string().optional(),
  summary_ar: z.string().optional(),
  concerns: z.array(z.string()).optional(),
  name: z.string().optional().nullable(),
  dimensions: z.object({
    scalp: DimOut.optional(),
    hijab: DimOut.optional(),
    texture: DimOut.optional(),
    thickness: DimOut.optional(),
    porosity: DimOut.optional(),
    damage: DimOut.optional(),
  }),
});

export type NoteSummary = { summary_en?: string; summary_ar?: string; concerns?: string[]; name?: string | null };

const SYSTEM = `You are bemyn's hair intake analyst. A woman described her hair in a voice note or a typed note,
in Arabic (Jordanian, Iraqi, Gulf or other dialects), English, or a mix. Extract ONLY what she actually said.

For each dimension, return null unless she gave real information about it. Never guess from tone, name or culture.
When she did say something, return a probability distribution over the classes and quote her exact words.

Dimensions and classes:
- scalp: O (oily), B (balanced), D (dry). Rubric: ${RUBRIC.scalp.cues}
- hijab: 1 (wears hijab), 0 (does not). Only if she says so.
- texture: S (straight), W (wavy), C (curly or coily). Rubric: ${RUBRIC.texture.cues}
- thickness: 1 (fine), 2 (medium), 3 (thick) — single-strand width, NOT how much hair she has.
- porosity: 1 (low), 2 (medium to high) — how hair takes in and holds water. Never infer porosity from chemical treatment or frizz alone.
- damage: 0 (none), 1 (low to medium), 2 (medium to severe). Rubric: ${RUBRIC.damage.cues}
  Treatment history alone is not damage: only use damage when she describes how her hair feels or looks now.

Rules:
- Distributions must reflect how specific she was. Vague statements stay close to uniform.
- "My hair is dry" is about lengths (damage/porosity), not the scalp, unless she says scalp/roots/فروة.
- Thick hair in everyday speech often means a lot of hair (density); only use it for thickness if she talks about the strands.
Return JSON only:
{"language":"ar|en|mixed","summary_en":"one sentence","summary_ar":"جملة وحدة","concerns":["frizz",...],"name":null,
 "dimensions":{"scalp":{"distribution":{"O":0.7,"B":0.2,"D":0.1},"quote":"...","reason_en":"...","reason_ar":"..."}|null, ...}}`;

export async function analyseNote(
  text: string,
  source: 'voice' | 'text',
): Promise<{ evidence: Evidence[]; summary: NoteSummary | null; treatments: string[] }> {
  const clean = text.trim().slice(0, 6000);
  if (!clean) return { evidence: [], summary: null, treatments: [] };
  // What she says plainly is read by our own rules first and always wins for that reading;
  // the language model (or the keyword fallback) only fills in what she did not say plainly.
  const { statements, treatments } = readStatements(clean);
  const said = statementEvidence(statements, source);
  const saidDims = new Set(said.map((e) => e.dim));
  const merge = (other: Evidence[]) => [...said, ...other.filter((e) => !saidDims.has(e.dim))];
  if (!anthropicEnabled()) return { evidence: merge(keywordEvidence(clean)), summary: null, treatments };

  try {
    const raw = await askJson(SYSTEM, [{ type: 'text', text: `Customer note:\n"""${clean}"""` }]);
    const parsed = NoteOut.parse(raw);
    const now = new Date().toISOString();
    const evidence: Evidence[] = [];
    for (const dim of DIMS) {
      const d = parsed.dimensions[dim as Dim];
      if (!d) continue;
      const lik = sanitize(dim, d.distribution);
      if (!lik) continue;
      evidence.push({
        id: `${source}:${dim}`,
        dim,
        source,
        likelihood: lik,
        reliability: 0.7,
        note_en: d.reason_en,
        note_ar: d.reason_ar ?? undefined,
        quote: d.quote ?? undefined,
        createdAt: now,
      });
    }
    return {
      evidence: merge(evidence),
      treatments,
      summary: {
        summary_en: parsed.summary_en,
        summary_ar: parsed.summary_ar,
        concerns: parsed.concerns,
        name: parsed.name ?? null,
      },
    };
  } catch (e) {
    console.error('[notes] AI analysis failed, using keywords', e);
    return { evidence: merge(keywordEvidence(clean)), summary: null, treatments };
  }
}

export function sanitize(dim: Dim, d: Record<string, number>): Record<string, number> | null {
  const out: Record<string, number> = {};
  let total = 0;
  for (const c of DIM_CLASSES[dim]) {
    const v = Number(d[c]);
    out[c] = Number.isFinite(v) && v > 0 ? v : 0.01;
    total += out[c];
  }
  if (total <= 0) return null;
  for (const c of DIM_CLASSES[dim]) out[c] = out[c] / total;
  return out;
}
