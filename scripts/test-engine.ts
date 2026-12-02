// Engine checks + simulation: `npm run test:engine`
// Simulates customers with a known "true" Hair ID who answer truthfully (sampling an
// option from each question's likelihoods) and reports accuracy and questions asked.

import bank from '../data/question-bank.json';
import {
  answerToEvidence,
  computeState,
  hairIdFromBest,
  identityCount,
  isComplete,
  likelihoodMatrix,
  parseHairId,
  selectNextQuestion,
} from '../src/lib/engine/engine';
import { AnswerRecord, DIMS, DIM_CLASSES, Dim, Evidence, Question } from '../src/lib/engine/types';

const questions = (bank as unknown as Question[]).map((q) => ({ ...q, active: true }));
let failures = 0;
function check(name: string, ok: boolean, info = '') {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
}

// 1. Code format
check('identity count is 324', identityCount() === 324, String(identityCount()));
const sample = { scalp: 'O', hijab: '1', texture: 'C', thickness: '2', porosity: '1', damage: '1' } as Record<Dim, string>;
check('hair id format', hairIdFromBest(sample) === 'O1 C2 P1 D1', hairIdFromBest(sample));
check('hair id without hijab', hairIdFromBest({ ...sample, hijab: '0' }) === 'O C2 P1 D1');
check('parse round-trip', JSON.stringify(parseHairId('O1 C2 P1 D1')) === JSON.stringify(sample));
check('parse D0', parseHairId('B W3 P2 D0')?.damage === '0');

// 2. Hijab answer alone clears the threshold
{
  const q = questions.find((x) => x.id === 'hijab_cover')!;
  for (const opt of ['daily', 'sometimes', 'no']) {
    const s = computeState(answerToEvidence(q, opt));
    check(`hijab "${opt}" ≥ 0.95`, s.confidence.hijab >= 0.95, s.confidence.hijab.toFixed(3));
  }
}

// 3. Photo evidence on porosity is capped by reliability
{
  const ev: Evidence = {
    id: 'p', dim: 'porosity', source: 'photo', likelihood: { '1': 0.02, '2': 0.98 }, reliability: 0.15,
    note_en: 'photo', createdAt: '',
  };
  const s = computeState([ev]);
  check('photo cannot settle porosity', s.confidence.porosity < 0.75, s.confidence.porosity.toFixed(3));
}

// 4. Conflict detection
{
  const a: Evidence = { id: 'a', dim: 'scalp', source: 'voice', likelihood: { O: 0.05, B: 0.15, D: 0.9 }, reliability: 0.7, note_en: '', createdAt: '' };
  const b: Evidence = { id: 'b', dim: 'scalp', source: 'photo', likelihood: { O: 0.9, B: 0.15, D: 0.05 }, reliability: 0.6, note_en: '', createdAt: '' };
  const s = computeState([a, b]);
  check('conflict flagged on scalp', s.conflicts.includes('scalp'));
  const sel = selectNextQuestion(questions, [], s, { threshold: 0.95 });
  check('a scalp question is asked to resolve it', !!sel && sel.targets.includes('scalp'), sel?.question.id);
}

// 5. Likelihood matrices are proper distributions per class
for (const q of questions) {
  for (const d of DIMS) {
    const m = likelihoodMatrix(q, d);
    if (!m) continue;
    for (const c of DIM_CLASSES[d]) {
      const sum = q.options.reduce((s, o) => s + m[o.id][c], 0);
      if (Math.abs(sum - 1) > 1e-9) check(`matrix ${q.id}/${d}/${c} sums to 1`, false, String(sum));
    }
  }
}

// 6. Simulation
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}
const rand = rng(42);
function sampleOption(q: Question, truth: Record<Dim, string>): string {
  // P(option) ∝ Π over informed dims of P(option | true class)
  const weights = q.options.map((o) => {
    let w = 1;
    for (const d of DIMS) {
      const m = likelihoodMatrix(q, d);
      if (m && o.likelihoods[d]) w *= m[o.id][truth[d]];
    }
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < q.options.length; i++) {
    r -= weights[i];
    if (r <= 0) return q.options[i].id;
  }
  return q.options[q.options.length - 1].id;
}

function simulate(n: number, threshold: number, withPhotoTexture: boolean) {
  let correctDims = 0;
  let correctIds = 0;
  let totalQ = 0;
  let completed = 0;
  let maxQ = 0;
  const perDim: Record<string, number> = {};
  const perDimConfident: Record<string, [number, number]> = {};
  for (let i = 0; i < n; i++) {
    const truth = Object.fromEntries(
      DIMS.map((d) => [d, DIM_CLASSES[d][Math.floor(rand() * DIM_CLASSES[d].length)]]),
    ) as Record<Dim, string>;
    const evidence: Evidence[] = [];
    if (withPhotoTexture) {
      // A photo that reads texture correctly 85% of the time.
      const right = rand() < 0.85;
      const seen = right ? truth.texture : DIM_CLASSES.texture.find((c) => c !== truth.texture)!;
      const lik = Object.fromEntries(DIM_CLASSES.texture.map((c) => [c, c === seen ? 0.85 : 0.08]));
      evidence.push({ id: 'ph', dim: 'texture', source: 'photo', likelihood: lik, reliability: 0.85, note_en: '', createdAt: '' });
    }
    const answers: AnswerRecord[] = [];
    let state = computeState(evidence);
    for (let k = 0; k < 40; k++) {
      const sel = selectNextQuestion(questions, answers, state, { threshold });
      if (!sel) break;
      const opt = sampleOption(sel.question, truth);
      answers.push({ questionId: sel.question.id, optionId: opt, at: '' });
      evidence.push(...answerToEvidence(sel.question, opt));
      state = computeState(evidence);
    }
    if (isComplete(state, threshold)) completed++;
    totalQ += answers.length;
    maxQ = Math.max(maxQ, answers.length);
    let all = true;
    for (const d of DIMS) {
      const ok = state.best[d] === truth[d];
      if (ok) correctDims++;
      else all = false;
      perDim[d] = (perDim[d] ?? 0) + (ok ? 1 : 0);
      const pc = perDimConfident[d] ?? [0, 0];
      if (state.confidence[d] >= threshold) perDimConfident[d] = [pc[0] + 1, pc[1] + (ok ? 1 : 0)];
      else perDimConfident[d] = pc;
    }
    if (all) correctIds++;
  }
  console.log(
    '    per dimension: ' +
      DIMS.map((d) => {
        const [c, ok] = perDimConfident[d] ?? [0, 0];
        return `${d} ${((perDim[d] / n) * 100).toFixed(0)}% (reached ${((c / n) * 100).toFixed(0)}%, ` +
          `accuracy when reached ${c ? ((ok / c) * 100).toFixed(0) : '-'}%)`;
      }).join(' · '),
  );
  console.log(
    `  threshold ${threshold} photo=${withPhotoTexture}: avg questions ${(totalQ / n).toFixed(1)} (max ${maxQ}), ` +
      `reached threshold ${((completed / n) * 100).toFixed(0)}%, ` +
      `dimension accuracy ${((correctDims / (n * DIMS.length)) * 100).toFixed(1)}%, full-ID accuracy ${((correctIds / n) * 100).toFixed(1)}%`,
  );
}

console.log('\nSimulation (truthful customers, uniform random Hair IDs):');
simulate(2000, 0.95, false);
simulate(2000, 0.95, true);
simulate(2000, 0.85, true);

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
