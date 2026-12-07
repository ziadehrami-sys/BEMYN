import Journey from '@/components/site/Journey';
import { getContent } from '@/lib/content';
import { CLASS_LABELS, DIM_LABELS, DIMS, Dim } from '@/lib/engine/types';
import { Locale } from '@/lib/i18n';
import { AGE_GROUPS, Choice, GOALS, HORMONES, SCENTS } from '@/lib/personalize';
import { pageMetadata } from '@/lib/seo';
import { anthropicEnabled } from '@/lib/ai/anthropic';
import { perfectCorpEnabled } from '@/lib/ai/perfectcorp';
import { transcriptionEnabled } from '@/lib/ai/transcribe';
import { getSettings } from '@/lib/settings';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/hair-id', locale);
}

export default async function HairIdPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const [all, settings] = await Promise.all([getContent(locale), getSettings()]);
  const t = Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('journey.') || /^at\.(root|strand|story)_title$/.test(k)));
  const notes = Object.fromEntries(Object.entries(all).filter(([k]) => k.startsWith('lab.c_')).map(([k, v]) => [k.slice(6), v]));
  const ar = locale === 'ar';
  const choices = (list: Choice[]) => list.map((c) => ({ id: c.id, label: ar ? c.ar : c.en }));
  // The Advanced AI Hair Analysis is always offered. Her words are read by the statement rules
  // (and Claude, when its key is set); voice uses the phone's own speech-to-text, or server
  // transcription when set. The photo step is always shown; photos are read for curl pattern
  // only when a photo model is configured (see docs/photo-analysis.md).
  const voice = settings.ai_voice_enabled && transcriptionEnabled();
  const photoModel = settings.ai_photo_enabled && (anthropicEnabled() || (settings.perfectcorp_enabled && perfectCorpEnabled()));
  void photoModel;
  const ai = { photo: true, voice };
  return (
    <Journey
      locale={locale}
      t={t}
      threshold={settings.confidence_threshold}
      ai={ai}
      photoSlots={settings.photo_slots.map((s) => ({
        id: s.id,
        required: s.required,
        title: ar ? s.title_ar : s.title_en,
        guide: ar ? s.guide_ar : s.guide_en,
      }))}
      dimLabels={Object.fromEntries(DIMS.map((d) => [d, DIM_LABELS[d][ar ? 'ar' : 'en']])) as Record<Dim, string>}
      goals={choices(GOALS)}
      scents={choices(SCENTS)}
      hormones={choices(HORMONES)}
      ages={choices(AGE_GROUPS)}
      notes={notes}
      classLabels={Object.fromEntries(
        DIMS.flatMap((d) => Object.entries(CLASS_LABELS[d]).map(([v, l]) => [`${d}:${v}`, ar ? l.ar : l.en])),
      )}
    />
  );
}
