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
for (const [opt, want] of [['all', '2'], ['some', '12'], ['none', '12']] as const) {
  const r = walk({ damage_chemical: 'bleach', damage_after_treatment: opt });
  const i = r.asked.indexOf('damage_chemical');
  const generic = r.asked.slice(i + 2).filter((id) => ['damage_ends', 'damage_heat', 'damage_breakage'].includes(id));
  check(`treatment + "${opt}": follow-up asked right after, damage ${want === '12' ? 'medium or severe' : 'severe'}, no further general damage question`,
    r.asked[i + 1] === 'damage_after_treatment' && want.includes(r.state.best.damage) && generic.length === 0,
    `next=${r.asked[i + 1]} D${r.state.best.damage} later=${generic.join(',') || 'none'}`);
}
{
  // Founder rule: harsh chemicals are never "no damage"; "yes" means severe damage and high porosity.
  for (const opt of ['all', 'some', 'none'])
    for (const ends of ['healthy', 'some', 'thin']) {
      const r = walk({ damage_chemical: 'bleach', damage_after_treatment: opt, damage_ends: ends, porosity_wetting: 'resists', porosity_drying: 'slow' });
      if (r.state.best.damage === '0') check(`bleach + "${opt}" + ends "${ends}" is never D0`, false);
    }
  check('bleach, relaxer, straightening or keratin + "no": still at least medium damage', ['bleach', 'relaxer', 'straightening', 'keratin'].every((c) => walk({ damage_chemical: c, damage_after_treatment: 'none', damage_ends: 'healthy' }).state.best.damage !== '0'));
  const yes = walk({ damage_chemical: 'straightening', damage_after_treatment: 'all', porosity_wetting: 'resists', porosity_drying: 'slow' });
  check('"Yeah, I agree" after a harsh chemical: severe damage and high porosity, even against low-porosity answers', yes.state.best.damage === '2' && yes.state.best.porosity === '2', `D${yes.state.best.damage} P${yes.state.best.porosity}`);
  const henna = walk({ damage_chemical: 'henna', damage_ends: 'healthy', damage_breakage: 'no' });
  check('henna alone is not treated as harsh', henna.state.best.damage === '0' && !henna.asked.includes('damage_after_treatment'));
}

{
  const r = walk({});
  check('everyone is asked which heat tools she uses', r.asked.includes('heat_tools'));
  check('"I don\'t use heat": no how-often question', !walk({ heat_tools: 'nothing' }).asked.includes('damage_heat'));
  const daily = walk({ heat_tools: 'straightener,dryer', damage_heat: 'daily', damage_chemical: 'nothing', damage_ends: 'healthy' });
  const none = walk({ heat_tools: 'nothing', damage_chemical: 'nothing', damage_ends: 'healthy' });
  check('straightener + dryer: asked how often; daily heat raises the damage reading',
    daily.asked.includes('damage_heat') && daily.state.posteriors.damage['0'] < none.state.posteriors.damage['0'],
    `${none.state.posteriors.damage['0'].toFixed(2)} → ${daily.state.posteriors.damage['0'].toFixed(2)}`);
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
  const sq = Q.find((x) => x.id === 'shed_pattern')!;
  const lr = (o: string) => { const l = answerToEvidence(sq, o)[0].likelihood; return l['2'] / l['0']; };
  check('half hairs that snapped lean the routine toward repair', lr('short') > 1 && lr('short') > lr('few') * 5, `${lr('few').toFixed(2)} → ${lr('short').toFixed(2)}`);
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
      rt.skus.includes(SKU.leaveIn) &&
      new Set(rt.skus).size === rt.skus.length;
    if (!ok) bad++;
    n++;
  }
  check('324 Hair IDs: mask for fine/curly/D2; leave-in always; hijab scalp care with hijab; no duplicates', bad === 0, `${n - bad}/${n}`);
}

// ── 5. Routine offers, from results through cart ───────────────────────────────────
{
  const P: Record<string, [string, number]> = {
    'SH-BN-G': ['shampoo', 23], 'CO-W2-L': ['conditioner', 23], [SKU.mask]: ['mask', 26], [SKU.leaveIn]: ['leave_in', 17], [SKU.hijabi]: ['other', 17], [SKU.serum]: ['serum', 29],
  };
  const basket = (skus: string[], qty: Record<string, number> = {}) => priceBasket(skus.map((s) => ({ sku: s, kind: P[s][0], price: P[s][1], qty: qty[s] ?? 1 })));
  const four = ['SH-BN-G', 'CO-W2-L', SKU.mask, SKU.leaveIn];
  const cases: [string, ReturnType<typeof basket>, number, string | null][] = [
    ['4 products', basket(four), 70, 'routine4'],
    ['4 products + hijab scalp care (free gift)', basket([...four, SKU.hijabi]), 70, 'routine4'],
    ['5 products: the full haircare journey', basket([...four, SKU.serum]), 80, 'routine5'],
    ['5 products + hijab scalp care (free gift)', basket([...four, SKU.serum, SKU.hijabi]), 80, 'routine5'],
    ['3 products: catalog prices', basket(['SH-BN-G', 'CO-W2-L', SKU.leaveIn]), 63, null],
    ['3 products + hijab scalp care: catalog prices, the scalp care free', basket(['SH-BN-G', 'CO-W2-L', SKU.leaveIn, SKU.hijabi]), 63, null],
    ['2 products + hijab scalp care: no gift below 3', basket(['SH-BN-G', 'CO-W2-L', SKU.hijabi]), 63, null],
    ['shampoo and conditioner only', basket(['SH-BN-G', 'CO-W2-L']), 46, null],
    ['two shampoos in a 4-product routine: one in the offer, one at catalog price', basket(four, { 'SH-BN-G': 2 }), 93, 'routine4'],
  ];
  const up = basket(['SH-BN-G', 'CO-W2-L', SKU.leaveIn, SKU.hijabi]).upsell;
  check('with 3 products she is offered one more for 70 JOD in total', up?.total === 70, JSON.stringify(up));
  check('hijab scalp care is the gift with 3 or more products', basket(['SH-BN-G', 'CO-W2-L', SKU.leaveIn, SKU.hijabi]).gift?.sku === SKU.hijabi && !basket(['SH-BN-G', SKU.hijabi]).gift);
  for (const [name, r, total, id] of cases) check(`offer: ${name} = ${total} JOD`, r.total === total && (r.bundle?.id ?? null) === id, `${r.total} JOD, ${r.bundle?.id ?? 'no offer'}`);
}

console.log(failures ? `\n${failures} check(s) failed.` : '\nDiscovery logic and routine offers: all checks passed.');
process.exit(failures ? 1 : 0);
