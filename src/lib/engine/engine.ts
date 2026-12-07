// Hair ID engine.
//
// Every dimension of the Hair ID holds a probability distribution. Each piece of
// evidence (voice, photo, answer, micro-test) multiplies that distribution by how
// likely the observation is under each class (Bayes' rule). Evidence from weaker
// sources is "tempered" (raised to a power < 1) so, for example, a photo can never
// push porosity to high confidence on its own.
//
// The next question is the one with the highest expected information gain on the
// dimensions that are still below the confidence threshold, divided by the effort
// it asks of the customer. That is what makes the question list change per person.

import {
  AnswerRecord,
  DIMS,
  DIM_CLASSES,
  Dim,
  Dist,
  EngineState,
  Evidence,
  Question,
  Reliability,
} from './types';

const EPS = 0.01; // floor so one piece of evidence can never zero out a class

export function uniform(dim: Dim): Dist {
  const cls = DIM_CLASSES[dim];
  return Object.fromEntries(cls.map((c) => [c, 1 / cls.length]));
}

export function normalize(dim: Dim, d: Dist): Dist {
  const cls = DIM_CLASSES[dim];
  const total = cls.reduce((s, c) => s + Math.max(0, d[c] ?? 0), 0);
  if (total <= 0) return uniform(dim);
  return Object.fromEntries(cls.map((c) => [c, Math.max(0, d[c] ?? 0) / total]));
}

export function entropy(d: Dist): number {
  let h = 0;
  for (const p of Object.values(d)) if (p > 0) h -= p * Math.log2(p);
  return h;
}

export function argmax(d: Dist): [string, number] {
  let best = '';
  let bp = -1;
  for (const [k, v] of Object.entries(d)) {
    if (v > bp) {
      best = k;
      bp = v;
    }
  }
  return [best, bp];
}

/** Likelihood after tempering by source reliability, with a floor. */
export function tempered(dim: Dim, ev: Pick<Evidence, 'likelihood' | 'reliability'>): Dist {
  const r = Math.min(1, Math.max(0, ev.reliability));
  const out: Dist = {};
  for (const c of DIM_CLASSES[dim]) {
    const l = Math.max(EPS, Math.min(1, ev.likelihood[c] ?? EPS));
    out[c] = Math.pow(l, r);
  }
  return out;
}

export function update(dim: Dim, prior: Dist, ev: Evidence): Dist {
  const t = tempered(dim, ev);
  const post: Dist = {};
  for (const c of DIM_CLASSES[dim]) post[c] = (prior[c] ?? 0) * t[c];
  return normalize(dim, post);
}

export function computeState(evidence: Evidence[], priors?: Partial<Record<Dim, Dist>>): EngineState {
  const posteriors = {} as Record<Dim, Dist>;
  const confidence = {} as Record<Dim, number>;
  const best = {} as Record<Dim, string>;
  const conflicts: Dim[] = [];

  for (const dim of DIMS) {
    let p = priors?.[dim] ? normalize(dim, priors[dim]!) : uniform(dim);
    // When she has said something plainly about this reading, a photo cannot outvote her.
    const said = evidence.some((e) => e.dim === dim && e.confirmed);
    const evs = evidence.filter((e) => e.dim === dim && !(said && (e.source === 'photo' || e.source === 'perfectcorp')));
    for (const e of evs) p = update(dim, p, e);
    posteriors[dim] = p;
    const [b, conf] = argmax(p);
    best[dim] = b;
    confidence[dim] = conf;

    // Conflict = two different sources each fairly sure of a different class.
    const opinions = new Map<string, string>();
    for (const e of evs) {
      const own = normalize(dim, tempered(dim, e));
      const [c, pc] = argmax(own);
      if (pc >= 0.6) {
        const prev = opinions.get(e.source);
        if (!prev) opinions.set(e.source, c);
      }
    }
    if (new Set(opinions.values()).size > 1) conflicts.push(dim);
  }
  return { posteriors, confidence, best, conflicts };
}

/** P(option | class) for one dimension, normalised across the question's options per class. */
export function likelihoodMatrix(q: Question, dim: Dim): Record<string, Dist> | null {
  const informs = q.options.some((o) => o.likelihoods[dim]);
  if (!informs) return null;
  const cls = DIM_CLASSES[dim];
  const raw: Record<string, Dist> = {};
  for (const o of q.options) {
    const w = o.likelihoods[dim];
    raw[o.id] = Object.fromEntries(cls.map((c) => [c, Math.max(EPS, w ? w[c] ?? EPS : 1)]));
  }
  const out: Record<string, Dist> = {};
  for (const o of q.options) out[o.id] = {};
  for (const c of cls) {
    const total = q.options.reduce((s, o) => s + raw[o.id][c], 0);
    for (const o of q.options) out[o.id][c] = raw[o.id][c] / total;
  }
  return out;
}

/** Expected reduction of entropy (bits) on one dimension if this question is asked. */
export function expectedGain(q: Question, dim: Dim, post: Dist): number {
  const m = likelihoodMatrix(q, dim);
  if (!m) return 0;
  const h0 = entropy(post);
  let expected = 0;
  for (const o of q.options) {
    let po = 0;
    const joint: Dist = {};
    for (const c of DIM_CLASSES[dim]) {
      joint[c] = (post[c] ?? 0) * m[o.id][c];
      po += joint[c];
    }
    if (po <= 0) continue;
    const cond = normalize(dim, joint);
    expected += po * entropy(cond);
  }
  return Math.max(0, h0 - expected);
}

export interface SelectOptions {
  threshold: number; // e.g. 0.95
  minGainBits?: number; // stop if no question is worth asking
  /** Ask in this order (e.g. Root → Strand → Story); a later stage starts when the earlier one is settled or exhausted. */
  stages?: Dim[][];
}

/** The journey's three stages. */
export const STAGES: { id: 'root' | 'strand' | 'story'; dims: Dim[] }[] = [
  { id: 'root', dims: ['scalp', 'hijab'] },
  { id: 'strand', dims: ['texture', 'thickness', 'porosity'] },
  { id: 'story', dims: ['damage'] },
];

export interface Selection {
  question: Question;
  score: number;
  gain: number;
  targets: Dim[];
}

export function selectNextQuestion(
  questions: Question[],
  answered: AnswerRecord[],
  state: EngineState,
  opts: SelectOptions,
): Selection | null {
  const open = DIMS.filter((d) => state.confidence[d] < opts.threshold);
  if (open.length === 0) return null;

  // When two sources disagree on a dimension, settle that first with a decisive question.
  const conflicted = open.filter((d) => state.conflicts.includes(d));
  if (conflicted.length) {
    const pick = pickBest(questions, answered, state, conflicted, opts.minGainBits ?? 0.02, true);
    if (pick) return pick;
  }
  if (opts.stages) {
    for (const stage of opts.stages) {
      const dims = open.filter((d) => stage.includes(d));
      if (!dims.length) continue;
      const pick = pickBest(questions, answered, state, dims, opts.minGainBits ?? 0.02, false);
      if (pick) return pick;
    }
  }
  return pickBest(questions, answered, state, open, opts.minGainBits ?? 0.02, false);
}

/**
 * Readings she has settled herself: a clear statement (unless two clear statements disagree),
 * or a follow-up answer marked `settles`. No more general questions are asked about them.
 */
export function closedDims(questions: Question[], answered: AnswerRecord[], evidence: Evidence[] = []): Set<Dim> {
  const closed = new Set<Dim>();
  for (const d of DIMS) {
    const said = evidence.filter((e) => e.dim === d && e.confirmed);
    const classes = new Set(said.map((e) => argmax(normalize(d, e.likelihood))[0]));
    if (classes.size === 1) closed.add(d);
  }
  const byId = new Map(questions.map((q) => [q.id, q]));
  for (const a of answered) {
    const q = byId.get(a.questionId);
    if (q?.settles) closed.add(q.dimension);
  }
  return closed;
}

/**
 * The next question to ask, in this order:
 *   1. a follow-up whose condition was just met ("after that treatment…"),
 *   2. the adaptive questions, for readings that are still open,
 *   3. questions everyone answers once (e.g. shedding), then their follow-ups.
 * Returns null when the fitting is complete.
 */
export function nextQuestion(
  questions: Question[],
  answered: AnswerRecord[],
  state: EngineState,
  opts: SelectOptions,
  evidence: Evidence[] = [],
): Selection | null {
  const asked = new Set(answered.map((a) => a.questionId));
  const chosen = new Map(answered.map((a) => [a.questionId, a.optionId.split(',')]));
  const closed = closedDims(questions, answered, evidence);
  const dimOf = new Map(questions.map((q) => [q.id, q.dimension]));
  // "after": e.g. hijab only once her scalp has been asked about or is already settled
  const afterOk = (q: Question) =>
    !q.after ||
    closed.has(q.after) ||
    state.confidence[q.after] >= opts.threshold ||
    answered.some((a) => dimOf.get(a.questionId) === q.after);
  const eligible = (q: Question) =>
    q.active &&
    !asked.has(q.id) &&
    afterOk(q) &&
    (!q.requires || (chosen.get(q.requires.questionId) ?? []).some((o) => q.requires!.optionIds.includes(o)));
  const first = (list: Question[]) => list.sort((a, b) => a.sort - b.sort)[0];
  const as = (q: Question): Selection => ({ question: q, score: Number.POSITIVE_INFINITY, gain: 0, targets: [q.dimension] });

  const follow = first(questions.filter((q) => q.requires && eligible(q)));
  if (follow) return as(follow);

  const view: EngineState = { ...state, confidence: { ...state.confidence } };
  for (const d of closed) view.confidence[d] = 1;
  const core = questions.filter((q) => !q.requires && !q.always && eligible(q));
  if (!isComplete(view, opts.threshold)) {
    const sel = selectNextQuestion(core, answered, view, opts);
    if (sel) return sel;
  }
  const always = first(questions.filter((q) => q.always && eligible(q)));
  return always ? as(always) : null;
}

function pickBest(
  questions: Question[],
  answered: AnswerRecord[],
  state: EngineState,
  open: Dim[],
  minGain: number,
  conflictMode: boolean,
): Selection | null {
  const askedIds = new Set(answered.map((a) => a.questionId));
  let best: Selection | null = null;
  for (const q of questions) {
    if (!q.active || askedIds.has(q.id) || q.requires || q.always) continue;
    let gain = 0;
    const targets: Dim[] = [];
    for (const d of open) {
      const g = expectedGain(q, d, state.posteriors[d]);
      if (g <= 0) continue;
      // Dimensions with conflicting sources get priority, and decisive questions win them.
      const conflictBoost = state.conflicts.includes(d) ? (q.decisive ? 2 : 1.3) : 1;
      gain += g * conflictBoost;
      targets.push(d);
    }
    if (gain < minGain) continue;
    const decisiveBoost = conflictMode && q.decisive ? 1.5 : 1;
    const score = (gain * decisiveBoost) / Math.sqrt(Math.max(2, q.effort_seconds)) + q.sort * -1e-6;
    if (!best || score > best.score) best = { question: q, score, gain, targets };
  }
  return best;
}

/** For a multi-choice answer ("colour,bleach"), the option that says most about damage counts. */
export function strongestOption(q: Question, optionId: string): string {
  const ids = optionId.split(',').filter(Boolean);
  if (ids.length <= 1) return optionId;
  const score = (id: string) => {
    const l = q.options.find((o) => o.id === id)?.likelihoods[q.dimension] as Record<string, number> | undefined;
    if (!l) return -Infinity;
    const vals = Object.values(l);
    const last = l[Object.keys(l).sort().at(-1)!] ?? 0;
    return last / Math.max(1e-6, vals.reduce((a, b) => a + b, 0));
  };
  return ids.reduce((best, id) => (score(id) > score(best) ? id : best), ids[0]);
}

export function answerToEvidence(q: Question, answer: string): Evidence[] {
  if (q.data_only) return [];
  const optionId = strongestOption(q, answer);
  const opt = q.options.find((o) => o.id === optionId);
  if (!opt) throw new Error(`Unknown option ${optionId} for question ${q.id}`);
  const out: Evidence[] = [];
  const now = new Date().toISOString();
  for (const dim of DIMS) {
    const m = likelihoodMatrix(q, dim);
    if (!m || !opt.likelihoods[dim]) continue;
    out.push({
      id: `${q.id}:${optionId}:${dim}`,
      dim,
      source: q.is_microtest ? 'microtest' : 'answer',
      likelihood: m[optionId],
      reliability: 1,
      note_en: `You answered "${opt.label_en}" to "${q.prompt_en}"`,
      note_ar: `جوابك "${opt.label_ar}" على سؤال "${q.prompt_ar}"`,
      questionId: q.id,
      optionId,
      createdAt: now,
    });
  }
  // Answers that set a reading outright: counted as a plain statement, so it settles that
  // reading and is not asked again.
  for (const [dim, cls] of Object.entries(opt.sets ?? {}) as [Dim, string][]) {
    const likelihood = Object.fromEntries(DIM_CLASSES[dim].map((c) => [c, c === cls ? 1 : 1e-6]));
    out.push({
      id: `${q.id}:${optionId}:${dim}:sets`,
      dim,
      source: 'answer',
      likelihood,
      reliability: 1,
      confirmed: true,
      note_en: `You answered "${opt.label_en}" to "${q.prompt_en}"`,
      note_ar: `جوابك "${opt.label_ar}" على سؤال "${q.prompt_ar}"`,
      questionId: q.id,
      optionId,
      createdAt: now,
    });
  }
  return out;
}

/** Applies per-source reliability from settings (admin-editable). */
export function applyReliability(evs: Evidence[], rel: Reliability): Evidence[] {
  return evs.map((e) => {
    const r = rel[e.source]?.[e.dim];
    const base = typeof r === 'number' ? r : e.reliability;
    return { ...e, reliability: base * (e.weight ?? 1) };
  });
}

/** "O1 C2 P1 D1" — hijab adds 1 to the scalp letter, no digit when hair is uncovered. */
export function hairIdFromBest(best: Record<Dim, string>): string {
  const scalp = best.scalp + (best.hijab === '1' ? '1' : '');
  const tex = best.texture + best.thickness;
  return `${scalp} ${tex} P${best.porosity} D${best.damage}`;
}

export function parseHairId(id: string): Record<Dim, string> | null {
  const m = /^([OBD])(1?)\s+([SWC])([123])\s+P([12])\s+D([012])$/.exec(id.trim());
  if (!m) return null;
  return {
    scalp: m[1],
    hijab: m[2] === '1' ? '1' : '0',
    texture: m[3],
    thickness: m[4],
    porosity: m[5],
    damage: m[6],
  };
}

export function isComplete(state: EngineState, threshold: number): boolean {
  return DIMS.every((d) => state.confidence[d] >= threshold);
}

/** Total number of distinct Hair IDs the code can express. */
export function identityCount(): number {
  return DIMS.reduce((n, d) => n * DIM_CLASSES[d].length, 1);
}
