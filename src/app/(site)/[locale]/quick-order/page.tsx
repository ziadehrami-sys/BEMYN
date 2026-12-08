import IdentityLab from '@/components/site/IdentityLab';
import LabScenes from '@/components/site/LabScenes';
import { getContent } from '@/lib/content';
import { Locale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

// Quick order: for the woman who already knows her hair. She sets her six readings and gets
// her Hair Identity and routine straight away. The full fitting stays one tap away.
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  return pageMetadata('/quick-order', locale, { title: `${t['nav.quick']} · bemyn`, description: t['lab.lab_body'] });
}

export default async function QuickOrder({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  return (
    <div className="lab lab--page" data-locale={locale}>
      <IdentityLab locale={locale} t={t} asPage />
      <LabScenes locale={locale} ghost={t['lab.fx_name_ph']} />
    </div>
  );
}
