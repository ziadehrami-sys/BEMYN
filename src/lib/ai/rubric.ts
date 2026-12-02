// The evidence rubric the vision and language models are held to, and the
// references behind it. Shown on /science and in the admin so the team can see
// exactly what every letter of a Hair ID is based on.

import type { Dim } from '../engine/types';

export const RUBRIC: Record<Dim, { cues: string; photo: string; limits: string }> = {
  scalp: {
    cues:
      'O: roots look shiny, clumped or flat close to the scalp; yellowish, greasy flakes. ' +
      'D: dull or tight-looking scalp, small white dry flakes, no shine at the roots. ' +
      'B: neither oily nor dry signs.',
    photo: 'Partly visible. Depends heavily on how many days since the last wash, so photo evidence is weighted down.',
    limits: 'Confirmed with the day-after-wash question and the tissue blot test (a home version of clinical blotting).',
  },
  hijab: {
    cues: 'Only from what the customer says or answers. Never inferred from appearance.',
    photo: 'Not used.',
    limits: 'One direct question.',
  },
  texture: {
    cues:
      'S: hangs straight, no bend from root to tip. W: loose S-shaped bends or waves. ' +
      'C: defined curls, spirals or tight coils (coily is included in C).',
    photo: 'Well visible when hair is dry and unstyled. Straightened or blow-dried hair hides the natural pattern.',
    limits: 'If hair is styled in the photo, the air-dry question or the single-strand test settles it.',
  },
  thickness: {
    cues: 'Width of a single strand (fine / medium / thick). Not the same as density (how much hair).',
    photo: 'A phone photo cannot resolve a single strand width without a dermatoscope lens; photo evidence is weak.',
    limits: 'Settled with the finger-roll test and the sewing-thread comparison.',
  },
  porosity: {
    cues: 'How fast hair takes in and loses water. 1 = low to medium, 2 = medium to high.',
    photo: 'Not measurable from a photo. Heavy frizz plus bleach damage is only a weak hint.',
    limits: 'Settled with wetting, drying and water-mist questions.',
  },
  damage: {
    cues:
      '0: smooth, even ends, consistent colour. 1: some split or rough ends, mild frizz, faded colour. ' +
      '2: see-through or broken ends, heavy frizz, brassy or bleached lengths, short broken hairs.',
    photo: 'Ends and colour damage are visible in good light. Chemical history is not, so we also ask.',
    limits: 'Combined with chemical-treatment and heat-styling answers.',
  },
};

export const REFERENCES: { label: string; url?: string }[] = [
  {
    label:
      'De la Mettrie R, et al. Shape variability and classification of human hair: a worldwide approach. Human Biology, 2007.',
  },
  { label: 'Robbins CR. Chemical and Physical Behavior of Human Hair, 5th ed. Springer, 2012.' },
  {
    label:
      'Artificial intelligence-based prescription of personalized scalp cosmetics improved the scalp condition: efficacy results from 100 participants. J Dermatolog Treat, 2024.',
    url: 'https://pubmed.ncbi.nlm.nih.gov/38616301/',
  },
  {
    label:
      'A novel automated approach to rapid and precise in vivo measurement of hair morphometrics using a smartphone. Skin Res Technol, 2021;27(6):1128–1134.',
    url: 'https://open.library.ubc.ca/cIRcle/collections/42591/items/1.0402433',
  },
  {
    label: 'Scalp Diagnostic System With Label-Free Segmentation and Training-Free Image Translation (ScalpVision), 2024.',
    url: 'https://arxiv.org/abs/2406.17254',
  },
  { label: 'Perfect Corp. AI Hair Type Detection API documentation.', url: 'https://docs.perfectcorp.com/reference/ai_hair_type_detection' },
];
