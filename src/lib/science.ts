import type { Dim } from './engine/types';

// Where each Hair ID reading comes from. Shared by /science and the homepage.
export const SIGNAL_SOURCES: Record<Dim, { en: string; ar: string }> = {
  scalp: { en: 'Voice · photo (partly) · day-after-wash question · tissue blot test', ar: 'الصوت · الصورة (جزئياً) · سؤال تاني يوم بعد الغسيل · اختبار المحرمة' },
  hijab: { en: 'Only what you tell us, by voice or one direct question. Never guessed from a photo.', ar: 'بس من اللي بتحكيه، بالصوت أو بسؤال مباشر واحد. عمرنا ما بنخمّنه من صورة.' },
  texture: { en: 'Photos · hair-type model · voice · air-dry question · single-strand test', ar: 'الصور · نموذج نوع الشعر · الصوت · سؤال النشفان الطبيعي · اختبار الشعرة' },
  thickness: { en: 'Finger-roll test · sewing-thread comparison · how rich products feel', ar: 'اختبار فرك الشعرة · مقارنة بخيط الخياطة · تفاعل الشعر مع المنتجات الثقيلة' },
  porosity: { en: 'Wetting, drying and water-mist questions', ar: 'أسئلة التبلّل والنشفان ورشّ المي' },
  damage: { en: 'Photos of the ends · voice · colour and heat history', ar: 'صور الأطراف · الصوت · تاريخ الصبغة والحرارة' },
};

export const STAGE_DIMS: { key: 'root' | 'strand' | 'story'; dims: Dim[] }[] = [
  { key: 'root', dims: ['scalp', 'hijab'] },
  { key: 'strand', dims: ['texture', 'thickness', 'porosity'] },
  { key: 'story', dims: ['damage'] },
];
