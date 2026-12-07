// Discovery logic and routine offers (founder brief, 2026-12-07).
// Run: npx tsx scripts/test-discovery.ts
import bank from '../data/question-bank.json';
import { priceBasket } from '../src/lib/bundles';
import { answerToEvidence, computeState, hairIdFromBest, nextQuestion, parseHairId, STAGES } from '../src/lib/engine/engine';
import type { AnswerRecord, Evidence, Question } from '../src/lib/engine/types';
import { recommendRoutine, SKU } from '../src/lib/routine';
import { readStatements, statementEvidence } from '../src/lib/statements';

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const Q = (bank as unknown as Question[]).map((q) => ({ ...q, active: q.active !== false }));
const TH = 0.85;
const opts = { threshold: TH, stages: STAGES.map((s) => s.dims) };

/** Walks the fitting; `pick` chooses an option id per question (default: the first). */
function walk(pick: Record<string, string> = {}, extra: Evidence[] = []) {
  const answers: AnswerRecord[] = [];
  const evidence: Evidence[] = [...extra];
  const asked: string[] = [];
  for (let i = 0; i < 40; i++) {
    const sel = nextQuestion(Q, answers, computeState(evidence), opts, evidence);
    if (!sel) break;
    const q = sel.question;
    const o = pick[q.id] ?? q.options[0].id;
    asked.push(q.id);
    answers.push({ questionId: q.id, optionId: o, at: '' });
    evidence.push(...answerToEvidence(q, o));
  }
  const st = computeState(evidence);
  return { asked, answers, state: st, hairId: hairIdFromBest(st.best) };
}

// ── 1. Chemical treatment: history, then one question about how her hair is now ─────────
for (const [opt, want] of [['all', '2'], ['some', '1'], ['none', '0']] as const) {
  const r = walk({ damage_chemical: 'bleach', damage_after_treatment: opt });
  const i = r.asked.indexOf('damage_chemical');
  const generic = r.asked.slice(i + 2).filter((id) => ['damage_ends', 'damage_heat', 'damage_breakage'].includes(id));
  check(`treatment + "${opt}": follow-up asked right after, damage D${want}, no further general damage question`,
    r.asked[i + 1] === 'damage_after_treatment' && r.state.best.damage === want && generic.length === 0,
    `next=${r.asked[i + 1]} D${r.state.best.damage} later=${generic.join(',') || 'none'}`);
}
// ── 1b. Founder review (2026-12-07): plainer questions ──────────────────────────────
{
  const r = walk({});
  const scalpFirst = r.asked.findIndex((id) => Q.find((q) => q.id === id)!.dimension === 'scalp');
  check('hijab is never the first question: it comes after a scalp question', r.asked[0] !== 'hijab_cover' && r.asked.indexOf('hijab_cover') > scalpFirst, r.asked.slice(0, 4).join(','));
  check('no dry-shampoo question, no water-spray test', !r.asked.includes('scalp_greasy_when') && !r.asked.includes('porosity_spray_test'));
  check('porosity: only the two easy questions remain', Q.filter((q) => q.dimension === 'porosity' && q.active).map((q) => q.id).join(',') === 'porosity_wetting,porosity_drying');
  for (const [pick, follow, colour] of [['keratin,colour', true, true], ['henna', false, false], ['highlights', false, true], ['bleach,keratin', true, true], ['nothing', false, false]] as const) {
    const w = walk({ damage_chemical: pick, damage_after_treatment: 'some' });
    check(`treatments "${pick}" (choose several): follow-up ${follow ? 'asked' : 'not asked'}, hair colour ${colour ? 'asked' : 'not asked'}`,
      w.asked.includes('damage_after_treatment') === follow && w.asked.includes('hair_colour') === colour, w.asked.filter((x) => /chemical|after_t|colour/.test(x)).join(','));
  }
  const withColour = walk({ damage_chemical: 'colour', hair_colour: 'blonde' });
  const noColourQ = walk({ damage_chemical: 'colour' });
  check('hair colour is for our records only: it changes no reading', withColour.hairId === noColourQ.hairId);
  const kb = walk({ damage_chemical: 'bleach,keratin' });
  const b1 = walk({ damage_chemical: 'bleach' });
  check('several treatments count as the strongest one', kb.state.posteriors.damage['2'].toFixed(3) === b1.state.posteriors.damage['2'].toFixed(3));
}
{
  const q = Q.find((x) => x.id === 'damage_chemical')!;
  check('chemical treatment never sets porosity', q.options.every((o) => !o.likelihoods.porosity));
  check('frizz-in-humidity question is off (frizz alone never sets porosity)', Q.find((x) => x.id === 'porosity_humidity')!.active === false);
  const r = walk({ damage_chemical: 'nothing' });
  check('no treatment: no follow-up', !r.asked.includes('damage_after_treatment'));
}

// ── 2. Shedding: one plain question everyone answers ──────────────────────────────────
{
  const r = walk({});
  check('the yes/no shedding gate is gone; everyone is asked full vs half hairs once, near the end',
    !r.asked.includes('shed_more') && r.asked.filter((x) => x === 'shed_pattern').length === 1 && r.asked.indexOf('shed_pattern') >= r.asked.length - 3, r.asked.slice(-3).join(','));
  const mapped = [{ sku: 'SH-BN-G', kind: 'shampoo' }, { sku: 'CO-W2-L', kind: 'conditioner' }];
  for (const [p, serum] of [['full', true], ['mix', true], ['short', false], ['few', false]] as const) {
    const w = walk({ shed_pattern: p });
    const rt = recommendRoutine({ hairId: w.hairId, mapped, answers: w.answers });
    check(`shedding "${p}": Growth Serum ${serum ? 'added' : 'not added'}`, rt.skus.includes(SKU.serum) === serum);
  }
  const base = walk({ damage_ends: 'healthy', damage_chemical: 'nothing', shed_pattern: 'few' });
  const short = walk({ damage_ends: 'healthy', damage_chemical: 'nothing', shed_pattern: 'short' });
  check('half hairs that snapped lean the routine toward repair', short.state.posteriors.damage['2'] > base.state.posteriors.damage['2'],
    `${base.state.posteriors.damage['2'].toFixed(2)} → ${short.state.posteriors.damage['2'].toFixed(2)}`);
  for (const g of ['length', 'volume']) {
    const rt = recommendRoutine({ hairId: 'B W1 P2 D1', mapped, goals: [g] });
    check(`goal "${g}" adds the Growth Serum, with no medical claim in its reason`,
      rt.skus.includes(SKU.serum) && !/\b(treat|cure|heal|stop|prevent)/i.test(rt.reasons[SKU.serum].en));
  }
}

// ── 3. Clear vs tentative statements ─────────────────────────────────────────────────
{
  const sure = statementEvidence(readStatements('My hair is fine').statements, 'text');
  const r1 = walk({}, sure);
  check('"My hair is fine": fine strands confirmed, no thickness question asked',
    r1.state.best.thickness === '1' && !r1.asked.some((id) => Q.find((q) => q.id === id)!.dimension === 'thickness'), r1.asked.filter((id) => id.startsWith('thick')).join(','));
  const maybe = statementEvidence(readStatements('I think my hair is fine').statements, 'text');
  const r2 = walk({}, maybe);
  check('"I think my hair is fine": tentative, thickness still asked', r2.asked.some((id) => id.startsWith('thickness')));
  const photo: Evidence = { id: 'photo:texture', dim: 'texture', source: 'photo', likelihood: { S: 0.05, W: 0.9, C: 0.05 }, reliability: 1, note_en: '', createdAt: '' };
  const said = statementEvidence(readStatements('My hair is curly').statements, 'voice');
  check('a photo cannot outvote what she said plainly', computeState([photo, ...said]).best.texture === 'C');
  const both = statementEvidence(readStatements('My hair is curly. My hair is straight.').statements, 'voice');
  const r3 = walk({}, both);
  check('two clear statements that disagree: only that detail is asked again', r3.asked.some((id) => id.startsWith('texture')));
}

// ── 3b. How plain, hedged and negated phrasing is read, in English and Arabic ──────────
{
  const cases: [string, string, string, 'confirmed' | 'tentative' | 'negated'][] = [
    ['My hair is fine', 'thickness', '1', 'confirmed'],
    ['I think my hair is fine', 'thickness', '1', 'tentative'],
    ['My hair is curly', 'texture', 'C', 'confirmed'],
    ['maybe my hair is wavy', 'texture', 'W', 'tentative'],
    ['My scalp gets oily fast', 'scalp', 'O', 'confirmed'],
    ["My scalp isn't oily", 'scalp', 'O', 'negated'],
    ['I wear hijab', 'hijab', '1', 'confirmed'],
    ["I don't wear hijab", 'hijab', '0', 'confirmed'],
    ['شعري رفيع', 'thickness', '1', 'confirmed'],
    ['يمكن شعري رفيع', 'thickness', '1', 'tentative'],
    ['شعري كيرلي', 'texture', 'C', 'confirmed'],
    ['بلبس حجاب', 'hijab', '1', 'confirmed'],
    ['ما بلبس حجاب', 'hijab', '0', 'confirmed'],
    ['شعري كيرلي وما بلبس حجاب', 'hijab', '0', 'confirmed'],
    ['مش محجبة', 'hijab', '0', 'confirmed'],
  ];
  for (const [text, dim, cls, want] of cases) {
    const got = readStatements(text).statements.filter((x) => x.dim === dim);
    check(`"${text}" → ${dim} ${cls} ${want}`, got.length === 1 && got[0].cls === cls && got[0].certainty === want, JSON.stringify(got.map((x) => [x.cls, x.certainty])));
  }
  for (const [text, n] of [['I had keratin last year', 1], ['عملت كيراتين', 1], ['I never bleached my hair', 0], ['My hair is fine', 0]] as const)
    check(`"${text}" → ${n ? 'a chemical treatment' : 'no treatment'}`, readStatements(text).treatments.length === n);
}

// ── 4. Routine rules on all 324 Hair IDs ────────────────────────────────────────────
{
  let bad = 0;
  let n = 0;
  for (const s of 'OBD') for (const h of ['1', '']) for (const t of 'SWC') for (const th of '123') for (const p of '12') for (const d of '012') {
    const id = `${s}${h} ${t}${th} P${p} D${d}`;
    const x = parseHairId(id)!;
    const rt = recommendRoutine({ hairId: id, mapped: [{ sku: 'SH-X', kind: 'shampoo' }, { sku: 'CO-X', kind: 'conditioner' }] });
    const mask = x.thickness === '1' || x.texture === 'C' || x.damage === '2';
    const hijab = h === '1';
    const ok =
      rt.skus.includes(SKU.mask) === mask &&
      rt.skus.includes(SKU.hijabi) === hijab &&
      rt.skus.includes(SKU.leaveIn) === (!hijab || mask) &&
      new Set(rt.skus).size === rt.skus.length;
    if (!ok) bad++;
    n++;
  }
  check('324 Hair IDs: mask for fine/curly/D2; one leave-in unless hijab + full routine; no duplicates', bad === 0, `${n - bad}/${n}`);
}

// ── 5. Routine offers, from results through cart ───────────────────────────────────
{
  const P: Record<string, [string, number]> = {
    'SH-BN-G': ['shampoo', 23], 'CO-W2-L': ['conditioner', 23], [SKU.mask]: ['mask', 26], [SKU.leaveIn]: ['leave_in', 17], [SKU.hijabi]: ['other', 17], [SKU.serum]: ['serum', 29],
  };
  const basket = (skus: string[], qty: Record<string, number> = {}) => priceBasket(skus.map((s) => ({ sku: s, kind: P[s][0], price: P[s][1], qty: qty[s] ?? 1 })));
  const four = ['SH-BN-G', 'CO-W2-L', SKU.mask, SKU.leaveIn];
  const five = [...four, SKU.hijabi];
  const cases: [string, ReturnType<typeof basket>, number, string | null][] = [
    ['4-product routine', basket(four), 70, 'routine4'],
    ['5-product routine with Hijabi Leave-In', basket(five), 80, 'routine5'],
    ['hijab, no mask (Hijabi Leave-In is her leave-in): catalog price', basket(['SH-BN-G', 'CO-W2-L', SKU.hijabi]), 63, null],
    ['4 with the Hijabi Leave-In as her leave-in', basket(['SH-BN-G', 'CO-W2-L', SKU.mask, SKU.hijabi]), 70, 'routine4'],
    ['4-product routine + Growth Serum at catalog price', basket([...four, SKU.serum]), 99, 'routine4'],
    ['5-product routine + Growth Serum', basket([...five, SKU.serum]), 109, 'routine5'],
    ['mask removed from the routine: back to catalog prices', basket(['SH-BN-G', 'CO-W2-L', SKU.leaveIn]), 63, null],
    ['leave-in removed from the 5: still the 4-product offer', basket(['SH-BN-G', 'CO-W2-L', SKU.mask, SKU.hijabi]), 70, 'routine4'],
    ['two shampoos in a 4-product routine: one in the offer, one at catalog price', basket(four, { 'SH-BN-G': 2 }), 93, 'routine4'],
    ['shampoo and conditioner only', basket(['SH-BN-G', 'CO-W2-L']), 46, null],
  ];
  for (const [name, r, total, id] of cases) check(`offer: ${name} = ${total} JOD`, r.total === total && (r.bundle?.id ?? null) === id, `${r.total} JOD, ${r.bundle?.id ?? 'no offer'}`);
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nDiscovery logic and routine offers: all checks passed.');
process.exit(failures ? 1 : 0);
