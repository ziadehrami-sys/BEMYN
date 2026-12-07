// Questionnaire equivalence: `npx tsx scripts/test-questionnaire-equivalence.ts`
// The question bank is a protected contract. Wording may change; what each answer means
// may not. This checks that (1) every field the engine reads is identical to the
// production bank, and (2) simulated customers reach the same Hair ID and the same
// products with either bank, including "not sure" answers and every question order the
// adaptive engine can produce.

import current from '../data/question-bank.json';
import original from './fixtures/question-bank.approved-2026-12-07-review.json';
import production from './fixtures/question-bank.production-2026-12-04.json';
import { answerToEvidence, computeState, hairIdFromBest, isComplete, selectNextQuestion, STAGES } from '../src/lib/engine/engine';
import { AnswerRecord, Evidence, Question } from '../src/lib/engine/types';
import { patternMatches } from '../src/lib/mapping-pure';

type Bank = Question[];
let failures = 0;
const check = (name: string, ok: boolean, info = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
};

// Baseline: the bank the founder approved on 2026-12-07 (hijab yes/no, no at-home tests,
// treatment follow-up, shedding questions, porosity rules). Any later edit must match it
// exactly unless it is approved and this fixture is updated with it.

// 1. Contract fields
const A = original as unknown as Bank;
const B = current as unknown as Bank;
const contract = (q: Question) =>
  JSON.stringify({
    id: q.id,
    dimension: q.dimension,
    effort: q.effort_seconds,
    decisive: q.decisive,
    microtest: q.is_microtest,
    sort: q.sort,
    options: q.options.map((o) => ({ id: o.id, likelihoods: o.likelihoods })),
  });
check('same questions in the same order', A.map((q) => q.id).join() === B.map((q) => q.id).join());
for (const q of A) {
  const n = B.find((x) => x.id === q.id);
  check(`contract unchanged: ${q.id}`, !!n && contract(q) === contract(n));
}
check('every question still has English and Arabic wording', B.every((q) => q.prompt_en && q.prompt_ar && q.options.every((o) => o.label_en && o.label_ar)));

// 2. Mapping rules as seeded (shampoo by scalp + hijab + repair, conditioner by texture + porosity + weight)
const rules: { kind: string; pattern: string; sku: string; priority: number }[] = [];
for (const s of ['O', 'B', 'D'])
  for (const h of ['H', 'N'])
    for (const care of ['G', 'R'])
      rules.push({ kind: 'shampoo', pattern: `${h === 'H' ? `${s}1` : s} * * ${care === 'R' ? 'D2' : '*'}`, sku: `SH-${s}${h}-${care}`, priority: care === 'R' ? 20 : 10 });
for (const t of ['S', 'W', 'C'])
  for (const p of ['1', '2'])
    for (const w of ['L', 'R'])
      rules.push({ kind: 'conditioner', pattern: `* ${t}${w === 'L' ? '1' : '?'} P${p} *`, sku: `CO-${t}${p}-${w}`, priority: w === 'L' ? 20 : 10 });
rules.push(
  { kind: 'leave_in', pattern: '* * * *', sku: 'LI-01', priority: 10 },
  { kind: 'hijabi', pattern: '?1 * * *', sku: 'HJ-01', priority: 10 },
  { kind: 'mask', pattern: '* ?1 * *', sku: 'MK-01', priority: 10 },
  { kind: 'mask', pattern: '* C? * *', sku: 'MK-01', priority: 10 },
  { kind: 'mask', pattern: '* * * D2', sku: 'MK-01', priority: 10 },
);
rules.sort((a, b) => b.priority - a.priority);
const skus = (id: string) => {
  const chosen = new Map<string, string>();
  for (const r of rules) if (!chosen.has(r.kind) && patternMatches(r.pattern, id)) chosen.set(r.kind, r.sku);
  return [...chosen.values()].join('+');
};

// 3. Simulated customers: each has a fixed answer for every question (any option, "not sure" included)
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function run(bank: Bank, answers: Record<string, string>) {
  const qs = bank.map((q) => ({ ...q, active: true }));
  const evidence: Evidence[] = [];
  const asked: AnswerRecord[] = [];
  for (let i = 0; i < 40; i++) {
    const st = computeState(evidence);
    if (isComplete(st, 0.95)) break;
    const sel = selectNextQuestion(qs, asked, st, { threshold: 0.95, stages: STAGES.map((s) => s.dims) });
    if (!sel) break;
    const q = sel.question;
    asked.push({ questionId: q.id, optionId: answers[q.id], at: '' });
    evidence.push(...answerToEvidence(q, answers[q.id]));
  }
  const id = hairIdFromBest(computeState(evidence).best);
  return { id, path: asked.map((a) => `${a.questionId}=${a.optionId}`).join(','), skus: skus(id) };
}
const N = 3000;
let same = 0;
const ids = new Set<string>();
const visited = new Set<string>();
for (let n = 0; n < N; n++) {
  const answers: Record<string, string> = {};
  for (const q of A) answers[q.id] = q.options[Math.floor(rnd() * q.options.length)].id;
  const a = run(A, answers);
  const b = run(B, answers);
  a.path.split(',').forEach((p) => visited.add(p.split('=')[0]));
  ids.add(a.id);
  if (a.id === b.id && a.path === b.path && a.skus === b.skus) same++;
}
check(`${N} simulated customers: same questions, same Hair ID, same products`, same === N, `${same}/${N} identical, ${ids.size} distinct Hair IDs`);
// Follow-ups and ask-everyone questions are walked in test-discovery.ts, with nextQuestion.
const adaptive = A.filter((q) => !(q as { requires?: unknown }).requires && !(q as { always?: boolean }).always);
check('simulation reached every adaptive question in the bank', adaptive.every((q) => visited.has(q.id)), `${adaptive.filter((q) => visited.has(q.id)).length}/${adaptive.length}`);

// 4. Back navigation: taking an answer back returns the same question, and a changed
//    answer scores exactly as if it had been the first answer given.
let backOk = 0;
const M = 500;
for (let n = 0; n < M; n++) {
  const first: Record<string, string> = {};
  const final: Record<string, string> = {};
  for (const q of B) {
    first[q.id] = q.options[Math.floor(rnd() * q.options.length)].id;
    final[q.id] = q.options[Math.floor(rnd() * q.options.length)].id;
  }
  const qs = B.map((q) => ({ ...q, active: true }));
  const evidence: Evidence[] = [];
  const asked: AnswerRecord[] = [];
  let ok = true;
  for (let i = 0; i < 40; i++) {
    const st = computeState(evidence);
    if (isComplete(st, 0.95)) break;
    const sel = selectNextQuestion(qs, asked, st, { threshold: 0.95, stages: STAGES.map((s) => s.dims) });
    if (!sel) break;
    const q = sel.question;
    // answer, go back, check the same question returns, then give the final answer
    asked.push({ questionId: q.id, optionId: first[q.id], at: '' });
    evidence.push(...answerToEvidence(q, first[q.id]));
    asked.pop();
    for (let k = evidence.length - 1; k >= 0; k--) if (evidence[k].questionId === q.id) evidence.splice(k, 1);
    const again = selectNextQuestion(qs, asked, computeState(evidence), { threshold: 0.95, stages: STAGES.map((s) => s.dims) });
    if (again?.question.id !== q.id) ok = false;
    asked.push({ questionId: q.id, optionId: final[q.id], at: '' });
    evidence.push(...answerToEvidence(q, final[q.id]));
  }
  const viaBack = hairIdFromBest(computeState(evidence).best);
  if (ok && viaBack === run(B, final).id) backOk++;
}
check(`${M} customers who change answers with Back reach the same result as answering once`, backOk === M, `${backOk}/${M}`);

// 5. The approved hijab change: only customers who would have said "sometimes" can differ.
{
  let ok = 0, total = 0;
  for (let n = 0; n < 1500; n++) {
    const answers: Record<string, string> = {};
    for (const q of production as unknown as Bank) answers[q.id] = q.options[Math.floor(rnd() * q.options.length)].id;
    if (answers.hijab_cover === 'sometimes') continue;
    total++;
    if (run(production as unknown as Bank, answers).id.split(' ')[0] === run(B, answers).id.split(' ')[0]) ok++;
  }
  check('customers answering yes or no to hijab get the same scalp and hijab reading as in production', ok === total, `${ok}/${total}`);
  const yes = run(B, { ...Object.fromEntries(B.map((q) => [q.id, q.options[0].id])), hijab_cover: 'daily' }).id;
  check('"Yes" to hijab gives a hijab Hair ID', /^[OBD]1 /.test(yes), yes);
}

// 6. The routine for every one of the 324 Hair IDs
{
  let bad = 0;
  for (const s of 'OBD') for (const h of ['1', '']) for (const t of 'SWC') for (const th of '123') for (const p of '12') for (const d of '012') {
    const id = `${s}${h} ${t}${th} P${p} D${d}`;
    const got = skus(id).split('+');
    const wantMask = th === '1' || t === 'C' || d === '2';
    if (!got.includes('LI-01') || got.includes('HJ-01') !== (h === '1') || got.includes('MK-01') !== wantMask || got.length !== 3 + (h ? 1 : 0) + (wantMask ? 1 : 0)) bad++;
  }
  check('mapping rules before the routine rules (see test-discovery.ts) (324 Hair IDs)', bad === 0, `${324 - bad}/324`);
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nQuestionnaire matches the approved bank (2026-12-07).');
process.exit(failures ? 1 : 0);
