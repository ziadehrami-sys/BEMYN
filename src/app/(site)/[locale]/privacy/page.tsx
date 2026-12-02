import { getContent } from '@/lib/content';
import { Locale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  return pageMetadata('/privacy', locale);
}

export default async function Privacy({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale;
  const t = await getContent(locale);
  return (
    <section className="section">
      <div className="container narrow prose">
        <h1>{t['privacy.title']}</h1>
        {t['privacy.body'].split(/\n\n+/).map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </section>
  );
}
