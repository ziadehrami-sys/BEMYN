import 'server-only';
import { cookies } from 'next/headers';
import { one, q } from './db';
import { getSettings, Settings } from './settings';
import {
  answerToEvidence,
  applyReliability,
  computeState,
  hairIdFromBest,
  isComplete,
  nextQuestion,
  STAGES,
} from './engine/engine';
import { AnswerRecord, DIMS, Dim, EngineState, Evidence, Question } from './engine/types';
import { routineSkus } from './mapping';

export const SESSION_COOKIE = 'bm_sid';

export interface SessionRow {
  id: string;
  customer_id: string | null;
  locale: string;
  status: string;
  path: 'ai' | 'quiz';
  consent_analysis: boolean;
  consent_training: boolean;
  evidence: Evidence[];
  answers: AnswerRecord[];
  hair_id: string | null;
  final_hair_id: string | null;
  needs_review: boolean;
  review_reasons: string[];
  transcript: string | null;
  voice_summary: unknown;
  profile: Record<string, unknown>;
  recommended_skus: string[];
  confidence: Record<Dim, number> | null;
  conflicts: Dim[];
  created_at: string;
}

export interface PublicQuestion {
  id: string;
  dimension: Dim;
  prompt: string;
  help: string | null;
  is_microtest: boolean;
  multi?: boolean;
  options: { id: string; label: string }[];
}

export async function loadQuestions(): Promise<Question[]> {
  return q<Question>('SELECT * FROM questions WHERE active ORDER BY sort ASC');
}

export async function getSession(id: string): Promise<SessionRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return one<SessionRow>('SELECT * FROM diagnosis_sessions WHERE id = $1', [id]);
}

/**
 * The fittings this browser started, newest last. A browser can have several open (a second
 * tab, a language switch, starting again), and each keeps working: starting a new one must
 * never lock her out of the one she is still answering.
 */
export function ownedIds(cookieValue: string | undefined): string[] {
  return (cookieValue ?? '').split('.').filter((x) => /^[0-9a-f-]{36}$/i.test(x));
}
export function withOwned(cookieValue: string | undefined, id: string): string {
  return [...ownedIds(cookieValue).filter((x) => x !== id), id].slice(-5).join('.');
}

/** The session the current browser owns (cookie), checked against the id it asks for. */
export async function ownedSession(id: string): Promise<SessionRow | null> {
  const jar = await cookies();
  if (!ownedIds(jar.get(SESSION_COOKIE)?.value).includes(id)) return null;
  return getSession(id);
}

export function stateFor(evidence: Evidence[], settings: Settings): EngineState {
  return computeState(applyReliability(evidence, settings.source_reliability));
}

export function toPublic(qn: Question, locale: string): PublicQuestion {
  const ar = locale === 'ar';
  return {
    id: qn.id,
    dimension: qn.dimension,
    prompt: ar ? qn.prompt_ar : qn.prompt_en,
    help: (ar ? qn.help_ar : qn.help_en) ?? null,
    is_microtest: qn.is_microtest,
    multi: qn.multi === true,
    options: qn.options.map((o) => ({ id: o.id, label: ar ? o.label_ar : o.label_en })),
  };
}

export interface Progress {
  done: boolean;
  question: PublicQuestion | null;
  confidence: Record<Dim, number>;
  answered: number;
  canBestEstimate: boolean;
  hairId: string;
  best: Record<Dim, string>;
}

export async function progressFor(s: SessionRow): Promise<Progress> {
  const settings = await getSettings();
  const state = stateFor(s.evidence, settings);
  const questions = await loadQuestions();
  const sel = nextQuestion(questions, s.answers, state, { threshold: settings.confidence_threshold, stages: STAGES.map((x) => x.dims) }, s.evidence);
  const cap = settings.soft_cap_questions;
  return {
    done: !sel,
    question: sel ? toPublic(sel.question, s.locale) : null,
    confidence: state.confidence,
    answered: s.answers.length,
    canBestEstimate: cap > 0 && s.answers.length >= cap,
    hairId: hairIdFromBest(state.best),
    best: state.best,
  };
}

export async function addEvidence(sessionId: string, evs: Evidence[]): Promise<void> {
  if (!evs.length) return;
  // Replace evidence with the same id (e.g. a re-recorded voice note), keep the rest.
  await q(
    `UPDATE diagnosis_sessions
        SET evidence = (
              SELECT COALESCE(jsonb_agg(e), '[]'::jsonb)
                FROM jsonb_array_elements(evidence) e
               WHERE NOT (e->>'id' = ANY($2::text[]))
            ) || $3::jsonb,
            updated_at = now()
      WHERE id = $1`,
    [sessionId, evs.map((e) => e.id), JSON.stringify(evs)],
  );
}

export async function recordAnswer(s: SessionRow, questionId: string, optionId: string): Promise<SessionRow> {
  const questions = await loadQuestions();
  const qn = questions.find((x) => x.id === questionId);
  if (!qn) throw new Error('Unknown question');
  // A multi-choice answer is "a,b"; "nothing"-style options stand alone.
  const ids = [...new Set(optionId.split(',').filter(Boolean))];
  if (!ids.length || (ids.length > 1 && !qn.multi) || ids.some((x) => !qn.options.some((o) => o.id === x))) throw new Error('Unknown option');
  if (ids.length > 1 && ids.includes('nothing')) ids.splice(ids.indexOf('nothing'), 1);
  optionId = ids.join(',');
  const evs = answerToEvidence(qn, optionId);
  const answers = [...s.answers.filter((a) => a.questionId !== questionId), { questionId, optionId, at: new Date().toISOString() }];
  const evidence = [...s.evidence.filter((e) => e.questionId !== questionId), ...evs];
  const row = await one<SessionRow>(
    `UPDATE diagnosis_sessions SET answers = $2, evidence = $3, status = 'questions', updated_at = now()
      WHERE id = $1 RETURNING *`,
    [s.id, JSON.stringify(answers), JSON.stringify(evidence)],
  );
  return row!;
}

/**
 * Takes back the most recent answer so she can change it. The answer and the evidence it
 * produced are removed, which returns the engine to exactly the state it was in before,
 * so the same question comes back and a new answer is scored as if it were the first.
 */
export async function undoLastAnswer(s: SessionRow): Promise<{ row: SessionRow; previous: AnswerRecord | null }> {
  if (!s.answers.length) return { row: s, previous: null };
  const previous = s.answers[s.answers.length - 1];
  const answers = s.answers.slice(0, -1);
  const evidence = s.evidence.filter((e) => e.questionId !== previous.questionId);
  const row = await one<SessionRow>(
    `UPDATE diagnosis_sessions SET answers = $2, evidence = $3, status = 'questions', hair_id = NULL, updated_at = now()
      WHERE id = $1 RETURNING *`,
    [s.id, JSON.stringify(answers), JSON.stringify(evidence)],
  );
  return { row: row!, previous };
}

/** Locks in the Hair ID, picks SKUs and flags anything the team should double-check. */
export async function finalizeDiagnosis(s: SessionRow): Promise<SessionRow> {
  const settings = await getSettings();
  const state = stateFor(s.evidence, settings);
  const hairId = hairIdFromBest(state.best);
  const reasons: string[] = [];
  for (const d of DIMS) {
    if (state.confidence[d] < settings.confidence_threshold) reasons.push(`low_confidence:${d}:${state.confidence[d].toFixed(2)}`);
  }
  for (const d of state.conflicts) reasons.push(`conflict:${d}`);
  const skus = await routineSkus(hairId, s.answers, (s.profile as { goals?: string[] } | null)?.goals ?? []);
  if (skus.length === 0) reasons.push('no_sku_mapping');
  const row = await one<SessionRow>(
    `UPDATE diagnosis_sessions
        SET hair_id = $2, posteriors = $3, confidence = $4, conflicts = $5,
            needs_review = $6, review_reasons = $7, recommended_skus = $8,
            status = CASE WHEN status IN ('verify','completed') THEN status ELSE 'personalize' END,
            updated_at = now()
      WHERE id = $1 RETURNING *`,
    [
      s.id,
      hairId,
      JSON.stringify(state.posteriors),
      JSON.stringify(state.confidence),
      JSON.stringify(state.conflicts),
      reasons.length > 0,
      JSON.stringify(reasons),
      skus,
    ],
  );
  return row!;
}

export function effectiveHairId(s: Pick<SessionRow, 'final_hair_id' | 'hair_id'>): string | null {
  return s.final_hair_id || s.hair_id;
}
