import Link from 'next/link';
import type { Locale } from '@/lib/i18n';

export function Wordmark({ locale }: { locale: Locale }) {
  return (
    <Link href={`/${locale}`} className="wordmark" aria-label="bemyn">
      <span className="be">be</span>
      <span className="myn">myn</span>
    </Link>
  );
}

export function Header({ locale, t }: { locale: Locale; t: Record<string, string> }) {
  const other = locale === 'en' ? 'ar' : 'en';
  return (
    <header className="site-header">
      <div className="container bar">
        <Wordmark locale={locale} />
        <nav className="nav" aria-label="Main">
          <Link className="hide-sm" href={`/${locale}#how`}>
            {t['nav.how']}
          </Link>
          <Link className="hide-sm" href={`/${locale}/science`}>
            {t['nav.science']}
          </Link>
          <Link className="hide-sm" href={`/${locale}/faq`}>
            {t['nav.faq']}
          </Link>
          <Link className="lang" href={`/${other}`} hrefLang={other} lang={other}>
            {t['nav.switch']}
          </Link>
          <Link className="btn small" href={`/${locale}/hair-id`}>
            {t['nav.start']}
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer({
  locale,
  t,
  contact,
}: {
  locale: Locale;
  t: Record<string, string>;
  contact: { email: string; whatsapp: string; instagram: string; tiktok: string };
}) {
  return (
    <footer className="site-footer">
      <div className="container cols">
        <div>
          <Wordmark locale={locale} />
          <p style={{ marginTop: 12 }}>{t['brand.tagline']}</p>
          <p className="small">{t['footer.made']}</p>
        </div>
        <div>
          <Link href={`/${locale}/science`}>{t['nav.science']}</Link>
          <Link href={`/${locale}/faq`}>{t['nav.faq']}</Link>
          <Link href={`/${locale}/privacy`}>{t['footer.privacy']}</Link>
          {contact.email && <a href={`mailto:${contact.email}`}>{t['footer.contact']}</a>}
          {contact.whatsapp && <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`}>WhatsApp</a>}
          {contact.instagram && <a href={contact.instagram}>Instagram</a>}
          {contact.tiktok && <a href={contact.tiktok}>TikTok</a>}
          <p className="small" style={{ marginTop: 14 }}>
            © {new Date().getFullYear()} bemyn
          </p>
        </div>
      </div>
    </footer>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // JSON.stringify + escaping "<" keeps this safe from breaking out of the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
