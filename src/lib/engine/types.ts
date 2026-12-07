// Core types for the Hair ID engine. Pure TypeScript, no framework imports,
// so the engine can be unit-tested with `npm run test:engine`.

export type Dim = 'scalp' | 'hijab' | 'texture' | 'thickness' | 'porosity' | 'damage';

export const DIMS: Dim[] = ['scalp', 'hijab', 'texture', 'thickness', 'porosity', 'damage'];

/** Classes per dimension, in the order they appear in the Hair ID code. */
export const DIM_CLASSES: Record<Dim, string[]> = {
  scalp: ['O', 'B', 'D'], // Oily · Balanced · Dry
  hijab: ['1', '0'], // 1 = wears hijab, 0 = does not
  texture: ['S', 'W', 'C'], // Straight · Wavy · Curly (coily is folded into C)
  thickness: ['1', '2', '3'], // Fine · Medium · Thick
  porosity: ['1', '2'], // Low · Medium to high
  damage: ['0', '1', '2'], // None · Low–medium · Medium–severe
};

export const CLASS_LABELS: Record<Dim, Record<string, { en: string; ar: string }>> = {
  scalp: {
    O: { en: 'Oily scalp', ar: 'فروة دهنية' },
    B: { en: 'Balanced scalp', ar: 'فروة متوازنة' },
    D: { en: 'Dry scalp', ar: 'فروة جافة' },
  },
  hijab: {
    '1': { en: 'Wears hijab', ar: 'بتلبس حجاب' },
    '0': { en: 'No hijab', ar: 'بدون حجاب' },
  },
  texture: {
    S: { en: 'Straight', ar: 'ناعم مسترسل' },
    W: { en: 'Wavy', ar: 'مموّج' },
    C: { en: 'Curly', ar: 'كيرلي' },
  },
  thickness: {
    '1': { en: 'Fine strands', ar: 'شعرة رفيعة' },
    '2': { en: 'Medium strands', ar: 'شعرة متوسطة' },
    '3': { en: 'Thick strands', ar: 'شعرة سميكة' },
  },
  porosity: {
    '1': { en: 'Low porosity', ar: 'مسامية منخفضة' },
    '2': { en: 'Medium to high porosity', ar: 'مسامية متوسطة لعالية' },
  },
  damage: {
    '0': { en: 'No visible damage', ar: 'بدون تلف واضح' },
    '1': { en: 'Low to medium damage', ar: 'تلف خفيف إلى متوسط' },
    '2': { en: 'Medium to severe damage', ar: 'تلف متوسط إلى شديد' },
  },
};

export const DIM_LABELS: Record<Dim, { en: string; ar: string }> = {
  scalp: { en: 'Scalp', ar: 'فروة الرأس' },
  hijab: { en: 'Hijab', ar: 'الحجاب' },
  texture: { en: 'Texture', ar: 'شكل الشعر' },
  thickness: { en: 'Strand thickness', ar: 'سماكة الشعرة' },
  porosity: { en: 'Porosity', ar: 'المسامية' },
  damage: { en: 'Damage', ar: 'التلف' },
};

/** A probability distribution over a dimension's classes. */
export type Dist = Record<string, number>;

export type EvidenceSource =
  | 'voice' // spoken note, transcribed then read by the language model
  | 'text' // typed note, read by the language model
  | 'keywords' // keyword fallback when no AI key is configured
  | 'statement' // something she said plainly, read by bemyn's own rules (statements.ts)
  | 'photo' // vision model reading the guided photos against the rubric
  | 'perfectcorp' // Perfect Corp hair-type API
  | 'answer' // answered question
  | 'microtest'; // guided at-home test

export interface Evidence {
  id: string;
  dim: Dim;
  source: EvidenceSource;
  /** P(observation | class). Need not sum to 1. */
  likelihood: Dist;
  /** 0..1 — how much this source is trusted for this dimension (tempering exponent). */
  reliability: number;
  /** Extra multiplier on reliability, e.g. 0.5 for texture when hair is styled in the photos. */
  weight?: number;
  /** Human-readable reason, shown to the customer and in the admin. */
  note_en: string;
  note_ar?: string;
  /** Exact words from the voice note / transcript, when relevant. */
  quote?: string;
  questionId?: string;
  optionId?: string;
  /** She said this plainly ("my hair is fine"), so the reading is settled and not asked again. */
  confirmed?: boolean;
  createdAt: string;
}

export interface QuestionOption {
  id: string;
  label_en: string;
  label_ar: string;
  /**
   * For each dimension the option informs: how likely is a customer of each class
   * to pick this option. Normalised across options per class at runtime, so admins
   * can type intuitive weights.
   */
  likelihoods: Partial<Record<Dim, Dist>>;
  /** This answer sets a reading outright (e.g. "yes" after bleach → high porosity). */
  sets?: Partial<Record<Dim, string>>;
}

export interface Question {
  id: string;
  dimension: Dim;
  prompt_en: string;
  prompt_ar: string;
  help_en?: string | null;
  help_ar?: string | null;
  effort_seconds: number;
  decisive: boolean;
  is_microtest: boolean;
  active: boolean;
  sort: number;
  options: QuestionOption[];
  /** Ask only after this answer, and straight after it (a follow-up). */
  requires?: { questionId: string; optionIds: string[] } | null;
  /** Asked once of everyone near the end, even when every reading is already settled. */
  always?: boolean;
  /** Once answered, its reading is settled: no further general questions on that dimension. */
  settles?: boolean;
  /** Several options may be chosen; the answer is stored as "a,b". The strongest one counts. */
  multi?: boolean;
  /** Not asked until this reading has been asked about (or is already settled). */
  after?: Dim | null;
  /** Asked for our records only: changes no reading. */
  data_only?: boolean;
}

export interface AnswerRecord {
  questionId: string;
  optionId: string;
  at: string;
}

export interface EngineState {
  posteriors: Record<Dim, Dist>;
  confidence: Record<Dim, number>;
  best: Record<Dim, string>;
  conflicts: Dim[];
}

export type Reliability = Partial<Record<EvidenceSource, Partial<Record<Dim, number>>>>;
