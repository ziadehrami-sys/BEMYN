// Personalisation choices (from "Your Formula Finder — Questionnaire v3").
// These shape the formula and the bottle but are not part of the Hair ID code.

export interface Choice {
  id: string;
  en: string;
  ar: string;
}

export const AGE_GROUPS: Choice[] = [
  { id: 'u20', en: 'Under 20', ar: 'أقل من ٢٠' },
  { id: '20s', en: '20–29', ar: '٢٠–٢٩' },
  { id: '30s', en: '30–39', ar: '٣٠–٣٩' },
  { id: '40s', en: '40–49', ar: '٤٠–٤٩' },
  { id: '50p', en: '50+', ar: '٥٠+' },
];

export const GOALS: Choice[] = [
  { id: 'frizz', en: 'Tame frizz', ar: 'تخفيف النفشة' },
  { id: 'curls', en: 'Define curls', ar: 'تحديد الكيرلي' },
  { id: 'split_ends', en: 'Fix split ends', ar: 'علاج التقصّف' },
  { id: 'hydrate', en: 'Hydrate', ar: 'ترطيب' },
  { id: 'length', en: 'Length', ar: 'طول' },
  { id: 'nourish', en: 'Nourish', ar: 'تغذية' },
  { id: 'shine', en: 'Shine', ar: 'لمعان' },
  { id: 'scalp', en: 'Scalp care', ar: 'العناية بالفروة' },
  { id: 'strength', en: 'Strengthen', ar: 'تقوية' },
  { id: 'smooth', en: 'Smooth', ar: 'نعومة' },
  { id: 'volume', en: 'Volume', ar: 'كثافة وحجم' },
  { id: 'breakage', en: 'Less breakage', ar: 'تقليل التكسّر' },
];

export const SCENTS: Choice[] = [
  { id: 'citrus', en: 'Uplifting & citrusy', ar: 'منعشة وحمضية' },
  { id: 'floral', en: 'Calming & floral', ar: 'هادية وزهرية' },
  { id: 'woody', en: 'Earthy & woody', ar: 'خشبية دافية' },
  { id: 'fresh', en: 'Fresh & clean', ar: 'نظيفة ومنعشة' },
  { id: 'none', en: 'Fragrance-free', ar: 'بدون ريحة' },
];

export const HORMONES: Choice[] = [
  { id: 'pregnancy', en: 'Pregnancy', ar: 'حمل' },
  { id: 'postpartum', en: 'Postpartum (last 12 months)', ar: 'بعد الولادة (آخر ١٢ شهر)' },
  { id: 'menopause', en: 'Menopause or perimenopause', ar: 'سن اليأس أو ما قبله' },
  { id: 'contraception', en: 'Birth control or hormone therapy', ar: 'حبوب منع حمل أو علاج هرموني' },
  { id: 'thyroid', en: 'Thyroid or other hormonal condition', ar: 'غدة درقية أو حالة هرمونية ثانية' },
];

export function label(list: Choice[], id: string | undefined, locale: string): string {
  const c = list.find((x) => x.id === id);
  return c ? (locale === 'ar' ? c.ar : c.en) : '';
}
