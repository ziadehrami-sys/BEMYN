// Reads plain statements in a voice transcript or typed note, in English or Arabic.
//
// The rule: what she says plainly is confirmed and settles that reading ("my hair is fine",
// "شعري رفيع"). What she hedges stays tentative ("I think my hair is fine", "يمكن فروتي
// دهنية"). What she negates counts against that reading but settles nothing ("my scalp
// isn't oily"). A photo can never outvote a confirmed statement (see computeState), and a
// confirmed reading is not asked again (see closedDims).
//
// Chemical treatments are recorded as history and trigger the one follow-up question about
// how her hair feels now; they do not set porosity.

import { DIM_CLASSES, type Dim, type Evidence } from './engine/types';

export type Certainty = 'confirmed' | 'tentative' | 'negated';

export interface Statement {
  dim: Dim;
  cls: string;
  certainty: Certainty;
  quote: string;
}

export interface StatementResult {
  statements: Statement[];
  /** Chemical treatments she said she has had (bleach, keratin, relaxer, chemical straightening). */
  treatments: string[];
}

const HEDGES = [
  'i think', 'i guess', 'maybe', 'probably', 'kind of', 'kinda', 'sort of', 'not sure', 'might', 'i feel like', 'seems', 'i believe', 'possibly',
  'حاسة', 'حاسس', 'بحس', 'يمكن', 'ممكن', 'أظن', 'اظن', 'بظن', 'على ما أعتقد', 'على ما اعتقد', 'مش متأكدة', 'مش متاكدة', 'مش متأكد', 'تقريباً', 'تقريبا', 'شكله', 'شكلو', 'بعتقد',
];
const NEGATIONS_EN = /\b(not|isn't|isnt|aren't|arent|don't|dont|doesn't|doesnt|never|no longer|haven't|havent|hasn't|hasnt|wasn't)\b|n't\b/;
// The particle can carry "and" or "so" in front of it: "وما بلبس حجاب", "فمش دهني".
const NEGATIONS_AR = /(^|\s)[وف]?(مش|مو|مب|ما|ليس|لا|بدون)(\s|$)/;

interface Rule {
  dim: Dim;
  cls: string;
  /** Any of these in a clause means she is talking about this reading. */
  any: RegExp[];
}

// Order matters within a dimension: the more specific phrase comes first. Patterns allow a few
// words in between, so "my scalp gets really oily" and "my scalp isn't oily" both match;
// negation is then read only next to the match, never from elsewhere in the sentence.
const RULES: Rule[] = [
  // Strand thickness: only when she talks about the strands, not how much hair she has.
  { dim: 'thickness', cls: '1', any: [/\bfine (hair|strands?)\b/, /\b(hair|strands?)\b.{0,20}\bfine\b/, /\bthin strands?\b/, /\bstrands?\b.{0,15}\bthin\b/, /(شعري|شعرتي|الشعرة).{0,12}رفيع/] },
  { dim: 'thickness', cls: '3', any: [/\bcoarse\b/, /\bthick strands?\b/, /\bstrands?\b.{0,15}\bthick\b/, /(شعري|شعرتي|الشعرة).{0,12}(خشن|سميك|تخين)/] },
  { dim: 'thickness', cls: '2', any: [/\bmedium (thickness|strands?)\b/, /\bstrands?\b.{0,15}\bmedium\b/, /(شعرتي|الشعرة).{0,10}متوسط/] },
  // Scalp
  { dim: 'scalp', cls: 'O', any: [/\b(oily|greasy) (scalp|roots|hair)\b/, /\b(scalp|roots|hair)\b.{0,25}\b(oily|greasy)\b/, /(فروتي|فروة|الفروة|جذوري|الجذور|شعري).{0,14}(دهني|بتدهن|بيدهن|بدهن|زيتي)/] },
  { dim: 'scalp', cls: 'D', any: [/\b(dry|flaky|itchy) scalp\b/, /\bscalp\b.{0,20}\b(dry|tight|itchy|flaky)\b/, /(فروتي|فروة|الفروة).{0,14}(ناشف|جاف|بتحك|قشرة)/] },
  { dim: 'scalp', cls: 'B', any: [/\b(normal|balanced) scalp\b/, /\bscalp\b.{0,15}\b(normal|balanced)\b/, /(فروتي|فروة|الفروة).{0,12}(عادية|طبيعية|متوازنة)/] },
  // Hijab
  { dim: 'hijab', cls: '1', any: [/\bwear(ing)?\b.{0,8}\bhijab\b/, /\bhijabi\b/, /محجبة|متحجبة|(بلبس|لابسة|بحط).{0,6}حجاب|بتحجب/] },
  // Texture
  { dim: 'texture', cls: 'C', any: [/\bcurly (hair)?\b/, /\b(hair|it)\b.{0,15}\b(curly|coily)\b/, /\bi have curls\b/, /شعري.{0,10}(كيرلي|مجعد|مجعّد|كيرل)/] },
  { dim: 'texture', cls: 'W', any: [/\bwavy hair\b/, /\b(hair|it)\b.{0,15}\bwavy\b/, /شعري.{0,10}(ويفي|مموج|مموّج)/] },
  { dim: 'texture', cls: 'S', any: [/\bstraight hair\b/, /\b(hair|it)\b.{0,15}\bstraight\b/, /شعري.{0,10}(سبل|سايح|مسترسل)/] },
  // Damage, only when she describes it explicitly.
  { dim: 'damage', cls: '0', any: [/\bno damage\b/, /\bnot damaged\b/, /\b(hair is|it's|it is) (very |really )?healthy\b/, /شعري صحي|ما فيه ضرر|مش متضرر/] },
  { dim: 'damage', cls: '2', any: [/\b(very|really|badly|so|super|extremely) damaged\b/, /\b(breaks|breaking|snaps)\b.{0,12}\b(a lot|all the time|easily)\b/, /\blots of breakage\b/, /متضرر.{0,4}(كتير|كثير|جداً|جدا)/, /شعري تالف/, /بيتكسّر|بيتكسر|بيتقطّع|بيتقطع/] },
  { dim: 'damage', cls: '1', any: [/\bsplit ends\b/, /\bdamaged\b/, /\bsome damage\b/, /متقصف|متقصّف|متضرر/] },
];

const TREATMENTS: { name: string; re: RegExp }[] = [
  { name: 'bleach', re: /\bbleach(ed|ing)?\b|سحب (ال)?لون|ديكلور|تشقير|بلوند صناعي/ },
  { name: 'keratin', re: /\bkeratin\b|كيراتين|بروتين/ },
  { name: 'relaxer', re: /\brelax(er|ed)\b|ريلاكسر/ },
  { name: 'chemical straightening', re: /\b(chemical(ly)? straighten(ed|ing)?|japanese straightening|rebond(ed|ing)?)\b|فرد كيميائي|فرد ياباني|فرد دائم/ },
];

function clauses(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[“”"]/g, ' ')
    .split(/[.!?;\n،؛؟]+|,|\bbut\b|\bbecause\b|(?:^|\s)بس(?:\s|$)|(?:^|\s)لكن(?:\s|$)/)
    .map((c) => c.trim())
    .filter(Boolean);
}

function hedged(clause: string): boolean {
  return HEDGES.some((h) => clause.includes(h));
}

/** Negation read only right next to the matched words, never from elsewhere in the sentence. */
function negatedAt(clause: string, index: number, length: number): boolean {
  const near = clause.slice(Math.max(0, index - 14), index + length);
  return NEGATIONS_EN.test(near) || NEGATIONS_AR.test(near);
}

export function readStatements(text: string): StatementResult {
  const statements: Statement[] = [];
  const treatments = new Set<string>();
  for (const clause of clauses(text)) {
    const tentative = hedged(clause);
    const seen = new Set<Dim>();
    for (const r of RULES) {
      if (seen.has(r.dim)) continue;
      let m: RegExpExecArray | null = null;
      for (const re of r.any) if ((m = re.exec(clause))) break;
      if (!m) continue;
      seen.add(r.dim);
      let cls = r.cls;
      // "No damage", "not damaged", "مش متضرر" are already the negative: a plain D0.
      const negated = !(r.dim === 'damage' && r.cls === '0') && negatedAt(clause, m.index, m[0].length);
      let certainty: Certainty = tentative ? 'tentative' : negated ? 'negated' : 'confirmed';
      // "I don't wear hijab" is as clear as "I wear hijab".
      if (r.dim === 'hijab' && certainty === 'negated') {
        cls = '0';
        certainty = 'confirmed';
      }
      statements.push({ dim: r.dim, cls, certainty, quote: clause.slice(0, 160) });
    }
    for (const t of TREATMENTS) {
      const tm = t.re.exec(clause);
      if (tm && !negatedAt(clause, tm.index, tm[0].length)) treatments.add(t.name);
    }
  }
  return { statements, treatments: [...treatments] };
}

const NOTE: Record<Dim, Record<string, [string, string]>> = {
  thickness: { '1': ['fine strands', 'الشعرة رفيعة'], '2': ['medium strands', 'الشعرة متوسطة'], '3': ['thick strands', 'الشعرة سميكة'] },
  scalp: { O: ['an oily scalp', 'فروة دهنية'], B: ['a balanced scalp', 'فروة متوازنة'], D: ['a dry scalp', 'فروة ناشفة'] },
  hijab: { '1': ['you wear hijab', 'بتلبسي حجاب'], '0': ["you don't wear hijab", 'ما بتلبسي حجاب'] },
  texture: { S: ['straight hair', 'شعر سبل'], W: ['wavy hair', 'شعر مموّج'], C: ['curly hair', 'شعر كيرلي'] },
  porosity: { '1': ['low porosity', 'مسامية منخفضة'], '2': ['medium to high porosity', 'مسامية متوسطة لعالية'] },
  damage: { '0': ['no damage', 'ما في ضرر'], '1': ['some damage', 'شوية ضرر'], '2': ['a lot of damage', 'ضرر واضح'] },
};

/** Turns statements into evidence. Confirmed ones settle the reading; the rest only lean. */
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export function statementEvidence(statements: Statement[], source: 'voice' | 'text'): Evidence[] {
  const now = new Date().toISOString();
  const out: Evidence[] = [];
  const done = new Set<string>();
  for (const s of statements) {
    const key = `${s.dim}:${s.cls}:${s.certainty}`;
    if (done.has(key)) continue;
    done.add(key);
    const classes = DIM_CLASSES[s.dim];
    const others = classes.length - 1;
    const strong = s.certainty === 'confirmed' ? 0.92 : s.certainty === 'tentative' ? 0.6 : 0.15;
    const likelihood = Object.fromEntries(classes.map((c) => [c, c === s.cls ? strong : (1 - strong) / others]));
    const [en, ar] = NOTE[s.dim][s.cls];
    out.push({
      id: `statement:${source}:${s.dim}:${s.cls}:${s.certainty}`,
      dim: s.dim,
      source: 'statement',
      likelihood,
      reliability: s.certainty === 'confirmed' ? 1 : 0.6,
      confirmed: s.certainty === 'confirmed',
      note_en:
        s.certainty === 'confirmed' ? `${cap(en)}, as you said` : s.certainty === 'tentative' ? `Maybe ${en}` : `Not ${en}, as you said`,
      note_ar:
        s.certainty === 'confirmed' ? `${ar}، متل ما حكيتِ` : s.certainty === 'tentative' ? `يمكن ${ar}` : `مش ${ar}، متل ما حكيتِ`,
      quote: s.quote,
      createdAt: now,
    });
  }
  return out;
}

/** What she told us about a chemical treatment, for the "what we understood" summary. */
export function treatmentNote(treatments: string[], locale: string): { dim: Dim; label: string; note: string; sure: boolean } {
  const ar = locale === 'ar';
  const label: Record<string, [string, string]> = {
    bleach: ['bleach', 'سحب لون'],
    keratin: ['keratin', 'كيراتين'],
    relaxer: ['a relaxer', 'ريلاكسر'],
    'chemical straightening': ['chemical straightening', 'فرد كيميائي'],
  };
  const names = [...new Set(treatments)].map((x) => (label[x] ?? [x, x])[ar ? 1 : 0]).join(ar ? ' و' : ' and ');
  return {
    // listed as history, not damage: a treatment alone never sets the damage reading
    dim: 'damage',
    label: ar ? 'علاج كيميائي' : 'Chemical treatment',
    note: ar ? `عملتِ ${names}. رح نسألك سؤال واحد عن شعرك من بعدها.` : `You've had ${names}. We'll ask one question about how your hair has felt since.`,
    sure: true,
  };
}

/** The treatment question's option ids for what she said, e.g. "keratin,bleach". */
export function treatmentAnswer(treatments: string[]): string {
  const id: Record<string, string> = { bleach: 'bleach', keratin: 'keratin', relaxer: 'relaxer', 'chemical straightening': 'straightening' };
  return [...new Set(treatments.map((x) => id[x]).filter(Boolean))].join(',') || 'bleach';
}
