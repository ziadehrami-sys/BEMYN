import 'server-only';
import { q } from './db';
import type { Reliability } from './engine/types';

export interface PhotoSlot {
  id: string;
  required: boolean;
  title_en: string;
  title_ar: string;
  guide_en: string;
  guide_ar: string;
}

export interface Settings {
  confidence_threshold: number;
  /** 0 = no cap. When > 0, a "continue with best estimate" button appears after this many questions. */
  soft_cap_questions: number;
  retention_days: number;
  delivery_fee_jod: number;
  free_delivery_over_jod: number;
  referral_discount_pct: number;
  subscription_discount_pct: number;
  subscription_interval_weeks: number;
  payment_providers: string[];
  ai_voice_enabled: boolean;
  ai_photo_enabled: boolean;
  perfectcorp_enabled: boolean;
  source_reliability: Reliability;
  photo_slots: PhotoSlot[];
  cities: string[];
  contact_whatsapp: string;
  contact_email: string;
  instagram_url: string;
  tiktok_url: string;
}

export const DEFAULT_SETTINGS: Settings = {
  confidence_threshold: 0.95,
  soft_cap_questions: 0,
  retention_days: 90,
  delivery_fee_jod: 0,
  free_delivery_over_jod: 0,
  referral_discount_pct: 10,
  subscription_discount_pct: 10,
  subscription_interval_weeks: 8,
  payment_providers: ['cod'],
  ai_voice_enabled: true,
  ai_photo_enabled: true,
  perfectcorp_enabled: true,
  source_reliability: {
    voice: { scalp: 0.7, hijab: 0.95, texture: 0.7, thickness: 0.35, porosity: 0.3, damage: 0.8 },
    text: { scalp: 0.7, hijab: 0.95, texture: 0.7, thickness: 0.35, porosity: 0.3, damage: 0.8 },
    keywords: { scalp: 0.45, hijab: 0.8, texture: 0.5, thickness: 0.2, porosity: 0.2, damage: 0.55 },
    photo: { scalp: 0.6, hijab: 0, texture: 0.85, thickness: 0.3, porosity: 0.15, damage: 0.6 },
    perfectcorp: { texture: 0.9 },
    answer: {},
    microtest: {},
  },
  photo_slots: [
    {
      id: 'front',
      required: true,
      title_en: 'Front',
      title_ar: 'من قدّام',
      guide_en: 'Hair down, natural light, phone at eye level. Your face can be cropped out.',
      guide_ar: 'الشعر منزّل، ضو طبيعي، الموبايل بمستوى العين. ممكن تقصّي وجهك من الصورة.',
    },
    {
      id: 'left',
      required: true,
      title_en: 'Left side',
      title_ar: 'الجنب الشمال',
      guide_en: 'Turn 45° to your right so we see the left side from root to tip.',
      guide_ar: 'لفّي ٤٥ درجة لليمين عشان يبيّن الجنب الشمال من الجذور للأطراف.',
    },
    {
      id: 'right',
      required: true,
      title_en: 'Right side',
      title_ar: 'الجنب اليمين',
      guide_en: 'Turn 45° to your left so we see the right side from root to tip.',
      guide_ar: 'لفّي ٤٥ درجة للشمال عشان يبيّن الجنب اليمين من الجذور للأطراف.',
    },
    {
      id: 'scalp',
      required: false,
      title_en: 'Scalp close-up (optional)',
      title_ar: 'الفروة عن قرب (اختياري)',
      guide_en: 'Part your hair in the middle and take a close photo of the parting, the day after washing.',
      guide_ar: 'افرقي شعرك بالنص وصوّري الفرق عن قرب، تاني يوم بعد الغسيل.',
    },
  ],
  cities: ['Amman', 'Zarqa', 'Irbid', 'Aqaba', 'Salt', 'Madaba', 'Jerash', 'Ajloun', 'Mafraq', 'Karak', 'Tafilah', "Ma'an"],
  contact_whatsapp: '',
  contact_email: 'hello@bemyn.com',
  instagram_url: '',
  tiktok_url: '',
};

let cache: { at: number; value: Settings } | null = null;

export async function getSettings(): Promise<Settings> {
  if (cache && Date.now() - cache.at < 15_000) return cache.value;
  const rows = await q<{ key: string; value: unknown }>('SELECT key, value FROM settings');
  const merged = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const r of rows) merged[r.key] = r.value;
  cache = { at: Date.now(), value: merged as unknown as Settings };
  return cache.value;
}

export function clearSettingsCache() {
  cache = null;
}
