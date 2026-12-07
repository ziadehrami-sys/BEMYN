// Her routine, decided from her Hair ID, what she told us and her goals.
//
//   Shampoo and conditioner: from the Hair ID mapping (scalp + hijab + damage; texture + thickness + porosity).
//   Hair mask: fine strands (thickness 1), curly hair (C) or a lot of damage (D2).
//   Leave-in: everyone gets one. If she wears hijab and needs no mask, the Hijabi Leave-In takes
//     the leave-in's place, so hijab alone never adds a second leave-in.
//   Hijabi Leave-In as a fifth product: she wears hijab and her routine already has the mask,
//     so her lengths keep the regular leave-in and the hair under her hijab gets its own.
//   Growth Serum: she sees more full-length strands than usual (or a mix), or chose Length or
//     Volume as a goal. It is a cosmetic scalp serum, never presented as treating hair loss.
// Pure: no database. The mapping supplies the shampoo and conditioner SKUs.

import { parseHairId } from './engine/engine';
import type { AnswerRecord } from './engine/types';

export const SKU = { mask: 'MK-01', leaveIn: 'LI-01', hijabi: 'HJ-01', serum: 'GT-01' } as const;

export type Reason = { en: string; ar: string };

export interface RoutineInput {
  hairId: string;
  /** Shampoo and conditioner SKUs from the Hair ID mapping (other kinds are ignored here). */
  mapped: { sku: string; kind: string }[];
  answers?: AnswerRecord[];
  goals?: string[];
}

export interface Routine {
  skus: string[];
  reasons: Record<string, Reason>;
}

export function sheddingSeen(answers: AnswerRecord[] = []): 'full' | 'short' | 'mix' | 'unsure' | null {
  const a = answers.find((x) => x.questionId === 'shed_pattern')?.optionId;
  return a === 'full' || a === 'short' || a === 'mix' || a === 'unsure' ? a : null;
}

export function recommendRoutine(input: RoutineInput): Routine {
  const id = parseHairId(input.hairId);
  const reasons: Record<string, Reason> = {};
  const skus: string[] = [];
  const shampoo = input.mapped.find((m) => m.kind === 'shampoo');
  const conditioner = input.mapped.find((m) => m.kind === 'conditioner');
  if (!id) return { skus: input.mapped.map((m) => m.sku), reasons };

  const hijab = id.hijab === '1';
  const scalp = { O: ['oily', 'الدهنية'], B: ['balanced', 'المتوازنة'], D: ['dry', 'الناشفة'] }[id.scalp] ?? ['', ''];
  const tex = { S: ['straight', 'السبل'], W: ['wavy', 'المموّج'], C: ['curly', 'الكيرلي'] }[id.texture] ?? ['', ''];
  const thick = { '1': ['fine', 'رفيعة'], '2': ['medium', 'متوسطة'], '3': ['thick', 'سميكة'] }[id.thickness] ?? ['', ''];
  const por = id.porosity === '1' ? ['holds water on the surface (low porosity)', 'بيمسك المي عالسطح (مسامية منخفضة)'] : ['soaks up water quickly (medium to high porosity)', 'بيشرب المي بسرعة (مسامية متوسطة لعالية)'];

  if (shampoo) {
    skus.push(shampoo.sku);
    reasons[shampoo.sku] = {
      en: `For your ${scalp[0]} scalp${hijab ? ', and for roots that spend the day under hijab' : ''}${id.damage === '2' ? ', with a repair base for damaged lengths' : ''}.`,
      ar: `لفروتك ${scalp[1]}${hijab ? '، ولجذور بتقضي يومها تحت الحجاب' : ''}${id.damage === '2' ? '، مع أساس ترميم للأطوال المتضررة' : ''}.`,
    };
  }
  if (conditioner) {
    skus.push(conditioner.sku);
    reasons[conditioner.sku] = {
      en: `Weighted for ${tex[0]} hair with ${thick[0]} strands that ${por[0]}.`,
      ar: `موزون لشعرك ${tex[1]} بشعرة ${thick[1]} ${por[1]}.`,
    };
  }

  const maskWhy: Reason[] = [];
  if (id.thickness === '1') maskWhy.push({ en: 'fine strands need strength without weight', ar: 'الشعرة الرفيعة بدها قوة بدون ثقل' });
  if (id.texture === 'C') maskWhy.push({ en: 'curls lose moisture faster along their twists', ar: 'الكيرلي بيخسر الرطوبة أسرع مع لفّاته' });
  if (id.damage === '2') maskWhy.push({ en: 'your lengths need weekly repair', ar: 'أطوالك بدها ترميم أسبوعي' });
  const mask = maskWhy.length > 0;
  if (mask) {
    skus.push(SKU.mask);
    reasons[SKU.mask] = {
      en: `Once a week, because ${maskWhy.map((w) => w.en).join(' and ')}.`,
      ar: `مرة بالأسبوع، لأنّ ${maskWhy.map((w) => w.ar).join(' و')}.`,
    };
  }

  if (!hijab || mask) {
    skus.push(SKU.leaveIn);
    reasons[SKU.leaveIn] = { en: 'A light spray for your lengths between washes.', ar: 'سبراي خفيف لأطوالك بين الغسلات.' };
  }
  if (hijab) {
    skus.push(SKU.hijabi);
    reasons[SKU.hijabi] = mask
      ? { en: 'For the hair under your hijab, alongside the leave-in for your lengths.', ar: 'للشعر اللي تحت الحجاب، مع الليف إن لأطوالك.' }
      : { en: 'Your leave-in, made for hair that spends the day under hijab.', ar: 'الليف إن تبعك، معمول للشعر اللي بيقضي يومه تحت الحجاب.' };
  }

  const shed = sheddingSeen(input.answers);
  const goals = input.goals ?? [];
  const goalHit = goals.filter((g) => g === 'length' || g === 'volume');
  if (shed === 'full' || shed === 'mix' || goalHit.length) {
    skus.push(SKU.serum);
    const why: Reason[] = [];
    if (shed === 'full' || shed === 'mix')
      why.push({ en: 'you are noticing more full-length hairs than usual', ar: 'عم تلاحظي شعرات كاملة الطول أكثر من العادة' });
    if (goalHit.length)
      why.push({ en: `you chose ${goalHit.map((g) => (g === 'length' ? 'Length' : 'Volume')).join(' and ')} as a goal`, ar: `اخترتِ ${goalHit.map((g) => (g === 'length' ? 'الطول' : 'الكثافة والحجم')).join(' و')} كهدف` });
    reasons[SKU.serum] = {
      en: `A light daily scalp serum we add to routines focused on length and fullness, because ${why.map((w) => w.en).join(' and ')}. It is a cosmetic product, not a treatment for hair loss; if shedding is sudden or heavy, please see a doctor.`,
      ar: `سيروم خفيف يومي للفروة منضيفه للروتينات اللي هدفها الطول والكثافة، لأنّك ${why.map((w) => w.ar).join(' و')}. هو منتج تجميلي ومش علاج لتساقط الشعر؛ إذا التساقط مفاجئ أو كثير، راجعي طبيب.`,
    };
  }
  return { skus, reasons };
}
