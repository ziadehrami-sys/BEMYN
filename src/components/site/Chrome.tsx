import Link from 'next/link';
import type { Locale } from '@/lib/i18n';

export function Wordmark({ locale, light = false, height = 34 }: { locale: Locale; light?: boolean; height?: number }) {
  return (
    <Link href={`/${locale}`} className="wordmark" aria-label="bemyn">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={light ? '/brand/logo-milk.png' : '/brand/logo-fig.png'} alt="bemyn" height={height} width={Math.round(height * 2.4)} />
    </Link>
  );
}

export function Header({ locale, t }: { locale: Locale; t: Record<string, string> }) {
  const other = locale === 'en' ? 'ar' : 'en';
  return (
    <>
      <div className="announce">{t['announce.text']}</div>
      <header className="site-header">
        <div className="container bar">
          <nav className="nav nav-left hide-sm" aria-label="Shop">
            <Link href={`/${locale}#haircare`}>{t['nav.haircare']}</Link>
            <Link href={`/${locale}#ritual`}>{t['nav.accessories']}</Link>
            <Link href={`/${locale}/science`}>{t['nav.science']}</Link>
          </nav>
          <Wordmark locale={locale} />
          <nav className="nav nav-right" aria-label="Main">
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
    </>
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
      <div className="container">
        <div className="footer-cols">
          <div>
            <Wordmark locale={locale} light height={44} />
            <p className="footer-tag">{t['brand.tagline']}</p>
            <p className="small">{t['footer.made']}</p>
          </div>
          <div>
            <h4>{t['footer.shop']}</h4>
            <Link href={`/${locale}/hair-id`}>{t['nav.start']}</Link>
            <Link href={`/${locale}#haircare`}>{t['nav.haircare']}</Link>
            <Link href={`/${locale}#ritual`}>{t['nav.accessories']}</Link>
          </div>
          <div>
            <h4>{t['footer.learn']}</h4>
            <Link href={`/${locale}#how`}>{t['nav.how']}</Link>
            <Link href={`/${locale}/science`}>{t['nav.science']}</Link>
            <Link href={`/${locale}/faq`}>{t['nav.faq']}</Link>
          </div>
          <div>
            <h4>{t['footer.help']}</h4>
            {contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}
            {contact.whatsapp && <a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`}>WhatsApp</a>}
            {contact.instagram && <a href={contact.instagram}>Instagram</a>}
            {contact.tiktok && <a href={contact.tiktok}>TikTok</a>}
            <Link href={`/${locale}/privacy`}>{t['footer.privacy']}</Link>
          </div>
        </div>
        <p className="small footer-copy">© {new Date().getFullYear()} bemyn</p>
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
