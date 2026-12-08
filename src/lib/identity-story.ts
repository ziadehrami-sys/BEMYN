// One paragraph per Hair Identity: what her hair is like and what it needs, in words she
// recognises ("yes, that's exactly my hair"). Built from her six readings, so each of the
// 324 Hair IDs reads differently. Cosmetic language only: no diagnosis, no medical claims.
import { parseHairId } from './engine/engine';

type L = { en: string; ar: string };

const SCALP: Record<string, L> = {
  O0: {
    en: 'Your scalp makes oil quickly, so your roots can look flat or greasy by the next day.',
    ar: 'فروتك بتطلّع دهون بسرعة، فجذورك ممكن تصير مسطّحة أو دهنية من تاني يوم.',
  },
  O1: {
    en: 'Your scalp makes oil quickly, and under your hijab warmth and oil build up fast, so your roots can feel heavy or itchy by the evening.',
    ar: 'فروتك بتطلّع دهون بسرعة، وتحت الحجاب الحرارة والدهون بتتجمّع أسرع، فجذورك ممكن تحسّيها ثقيلة أو بتحكّك آخر النهار.',
  },
  B0: {
    en: 'Your scalp is balanced, neither oily nor dry. The job is to keep it that way, with nothing that strips it or coats it.',
    ar: 'فروتك متوازنة، لا دهنية ولا ناشفة. الشغلة إنّا نخلّيها هيك، بدون إشي يقشّطها أو يغلّفها.',
  },
  B1: {
    en: 'Your scalp is balanced, but hours under your hijab still trap warmth and sweat, so it needs a clean that refreshes without drying it out.',
    ar: 'فروتك متوازنة، بس الساعات تحت الحجاب بتحبس الحرارة والعرق، فبدها تنظيف بينعشها بدون ما ينشّفها.',
  },
  D0: {
    en: 'Your scalp runs dry, so it can feel tight or a little flaky, especially after washing.',
    ar: 'فروتك بتميل للنشفان، فممكن تحسّيها مشدودة أو فيها قشرة خفيفة، خصوصاً بعد الغسيل.',
  },
  D1: {
    en: 'Your scalp runs dry, and under your hijab it gets little air, so tightness and small flakes come easily.',
    ar: 'فروتك بتميل للنشفان، وتحت الحجاب ما بتاخد هوا كفاية، فالشدّ والقشرة الخفيفة بيجوا بسهولة.',
  },
};

const STRAND: Record<string, L> = {
  S1: {
    en: 'Your hair is straight and fine, so anything heavy shows straight away: it falls flat and loses its movement.',
    ar: 'شعرك ناعم وشعرته رفيعة، فأي إشي ثقيل بيبيّن فوراً: بينزل مسطّح وبيخسر حركته.',
  },
  S2: {
    en: 'Your hair is straight with medium strands: it wants smoothness and shine without being weighed down.',
    ar: 'شعرك ناعم وشعرته متوسطة: بدّه نعومة ولمعة بدون ما يثقل.',
  },
  S3: {
    en: 'Your hair is straight with thick strands, so it can feel coarse and takes time to soften.',
    ar: 'شعرك ناعم وشعرته سميكة، فممكن تحسّيه خشن وبياخد وقت ليطرى.',
  },
  W1: {
    en: 'Your hair is wavy with fine strands: your waves are there, but heavy products flatten them in minutes.',
    ar: 'شعرك مموّج وشعرته رفيعة: التموّج موجود، بس المنتجات الثقيلة بتسطّحه بدقايق.',
  },
  W2: {
    en: 'Your hair is wavy with medium strands: your waves want definition and frizz control, not weight.',
    ar: 'شعرك مموّج وشعرته متوسطة: التموّج بدّه تحديد وسيطرة على النفشة، مش ثقل.',
  },
  W3: {
    en: 'Your hair is wavy with thick strands: it carries a lot of volume, and frizz shows up quickly when it is thirsty.',
    ar: 'شعرك مموّج وشعرته سميكة: فيه حجم كبير، والنفشة بتطلع بسرعة لما يعطش.',
  },
  C1: {
    en: 'Your curls are fine, so they need lightweight care that tames frizz and keeps them hydrated and defined without pulling them flat.',
    ar: 'شعرك كيرلي وشعرته رفيعة، فبدّه عناية خفيفة بتسيطر على النفشة وبترطّب الكيرلي وبتحدّده بدون ما تسطّحه.',
  },
  C2: {
    en: 'Your curls have medium strands: they want moisture and definition that last from one wash day to the next.',
    ar: 'شعرك كيرلي وشعرته متوسطة: الكيرلي بدّه ترطيب وتحديد بيضلّوا من غسلة للغسلة الجاية.',
  },
  C3: {
    en: 'Your curls are thick and full: they drink moisture and need rich care to stay soft and defined.',
    ar: 'شعرك كيرلي وشعرته سميكة وكثيفة: بيشرب الترطيب وبدّه عناية غنية ليضل طري ومحدّد.',
  },
};

const POROSITY: Record<string, L> = {
  '1': {
    en: 'Your hair is slow to take in water, so products can sit on top and feel heavy. Light formulas that actually sink in work better for you.',
    ar: 'شعرك بطيء بشرب المي، فالمنتجات ممكن تضل على السطح وتحسّيها ثقيلة. التركيبات الخفيفة اللي بتنشرب فعلاً بتشتغل معك أحسن.',
  },
  '2': {
    en: 'Your hair drinks water fast and loses it just as fast, so it can dry rough or frizzy. It needs care that seals the moisture in.',
    ar: 'شعرك بيشرب المي بسرعة وبيخسرها بنفس السرعة، فممكن ينشف خشن أو منفوش. بدّه عناية بتسكّر على الرطوبة جوّا.',
  },
};

const DAMAGE: Record<string, L> = {
  '0': { en: 'Your lengths are in good shape, so the aim is to keep them that way.', ar: 'أطوالك بحالة منيحة، فالهدف إنّا نحافظ عليها هيك.' },
  '1': {
    en: 'Your ends show some wear, so a little repair keeps them smooth and stops it spreading up the lengths.',
    ar: 'أطرافك فيها تعب خفيف، فشوية ترميم بيخلّوها ناعمة وبيمنعوا التعب يطلع على الأطوال.',
  },
  '2': {
    en: 'Your hair has been through a lot, so repair comes first: bringing strength and smoothness back along the lengths.',
    ar: 'شعرك مرّ بكثير، فالترميم أول إشي: نرجّع القوة والنعومة على طول الشعرة.',
  },
};

/** Her heat habit, in her own terms, when it matters. */
function heatLine(answers: { questionId: string; optionId: string }[]): L | null {
  const often = answers.find((a) => a.questionId === 'damage_heat')?.optionId;
  if (often === 'daily' || often === 'most')
    return {
      en: `You style with heat ${often === 'daily' ? 'every day' : 'most days'}, which is part of why your lengths need that extra care.`,
      ar: `بتستعملي الحرارة ${often === 'daily' ? 'كل يوم' : 'أغلب الأيام'}، وهاد جزء من سبب إنّ أطوالك بدها هالعناية الإضافية.`,
    };
  return null;
}

/** When her roots and her lengths want opposite things, say so: it is the "that's me" moment. */
function tension(scalp: string, texture: string, thickness: string, porosity: string, damage: string): L | null {
  const thirsty = texture === 'C' || porosity === '2' || damage === '2';
  if (scalp === 'O' && thirsty)
    return {
      en: 'Your roots want a lighter clean while your lengths want more moisture, so your shampoo and your conditioner each do a different job.',
      ar: 'جذورك بدها تنظيف أخف وأطوالك بدها ترطيب أكثر، فالشامبو والبلسم كل واحد إله شغلة مختلفة.',
    };
  if (scalp === 'D' && damage !== '2' && (thickness === '1' || porosity === '1'))
    return {
      en: 'Your scalp wants comfort while your strands want to stay light, so nothing rich goes near your lengths.',
      ar: 'فروتك بدها راحة وشعرتك بدها تضل خفيفة، فما في إشي غني بيقرب على أطوالك.',
    };
  return null;
}

/**
 * The paragraphs shown with her Hair Identity: an opening, her scalp, her strands, how her
 * hair holds water, her lengths, any tension between them, and a reassuring close.
 */
export function identityStory(
  hairId: string,
  locale: 'en' | 'ar',
  name?: string | null,
  answers: { questionId: string; optionId: string }[] = [],
): string[] {
  const p = parseHairId(hairId);
  if (!p) return [];
  const k = locale;
  const first = name?.trim();
  const open: L = first
    ? { en: `${first}, here is what your Hair Identity says.`, ar: `${first}، هاي هويّة شعرك وشو بتحكي عنه.` }
    : { en: 'Here is what your Hair Identity says.', ar: 'هاي هويّة شعرك وشو بتحكي عنه.' };
  const scalp = SCALP[`${p.scalp}${p.hijab === '1' ? '1' : '0'}`];
  const strand = STRAND[`${p.texture}${p.thickness}`];
  const t = tension(p.scalp, p.texture, p.thickness, p.porosity, p.damage);
  const simple = !t && p.damage === '0' && p.scalp === 'B';
  const close: L = simple
    ? {
        en: 'Your hair is in a good place. Your formula keeps it there, made for exactly this, with your name on the bottle.',
        ar: 'شعرك بمكان منيح. تركيبتك بتخلّيه هيك، معمولة لهاد بالزبط، واسمك على القنينة.',
      }
    : {
        en: 'Sounds like a lot to balance? That is exactly why your formula is made for you: one routine that looks after all of it together, with your name on the bottle.',
        ar: 'بتحسّي إنها أشياء كثير لازم تتوازن؟ عشان هيك تركيبتك معمولة إلك: روتين واحد بيهتم بكل هاد مع بعض، واسمك على القنينة.',
      };
  return [
    open[k],
    [scalp[k], strand[k]].join(' '),
    [POROSITY[p.porosity][k], DAMAGE[p.damage][k], heatLine(answers)?.[k], t?.[k]].filter(Boolean).join(' '),
    close[k],
  ];
}
