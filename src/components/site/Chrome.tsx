import Link from 'next/link';
import type { Locale } from '@/lib/i18n';
import SiteMenu from './SiteMenu';

// The registered lockup: bemyn with LONDON beneath, as on the bottles.
export function Wordmark({ locale, light = false, height = 40, dual = false }: { locale: Locale; light?: boolean; height?: number; dual?: boolean }) {
  const w = Math.round(height * 1.955);
  return (
    <Link href={`/${locale}`} className="wordmark" aria-label="bemyn London">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="wm-main" src={light ? '/brand/logo-milk-london.png' : '/brand/logo-fig-london.png'} alt="bemyn London" height={height} width={w} />
      {dual && (
        // Light version shown while the header sits over the dark homepage hero.
        // eslint-disable-next-line @next/next/no-img-element
        <img className="wm-light" src="/brand/logo-milk-london.png" alt="" aria-hidden="true" height={height} width={w} />
      )}
    </Link>
  );
}

function NavLinks({ locale, t }: { locale: Locale; t: Record<string, string> }) {
  return (
    <>
      <Link href={`/${locale}/range`}>{t['nav.range']}</Link>
      <Link href={`/${locale}/quick-order`}>{t['nav.quick']}</Link>
      <Link href={`/${locale}/thinking`}>{t['nav.thinking']}</Link>
    </>
  );
}

export function Header({ locale, t }: { locale: Locale; t: Record<string, string> }) {
  const other = locale === 'en' ? 'ar' : 'en';
  return (
    <>
      <a className="skip" href="#main">
        {locale === 'ar' ? 'انتقلي للمحتوى' : 'Skip to content'}
      </a>
      <header className="a-header">
        <Wordmark locale={locale} dual />
        <nav className="a-nav" aria-label="Main">
          <NavLinks locale={locale} t={t} />
        </nav>
        <div className="a-header-end">
          <Link className="a-lang a-acct" href={`/${locale}/account`}>
            {t['nav.account']}
          </Link>
          <Link className="a-lang" href={`/${other}`} hrefLang={other} lang={other}>
            {t['nav.switch']}
          </Link>
          <Link className="a-navcta" href={`/${locale}/hair-id`}>
            {t['nav.start']} <span aria-hidden>↗</span>
          </Link>
          <SiteMenu
            label={t['nav.menu']}
            closeLabel={t['nav.close']}
            items={[
              { href: `/${locale}/hair-id`, label: t['nav.start'] },
              { href: `/${locale}/quick-order`, label: t['nav.quick'] },
              { href: `/${locale}/range`, label: t['nav.range'] },
              { href: `/${locale}/thinking`, label: t['nav.thinking'] },
              { href: `/${locale}/science`, label: t['nav.science'] },
              { href: `/${locale}/faq`, label: t['nav.faq'] },
              { href: `/${locale}/account`, label: t['nav.account'] },
            ]}
          />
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
    <footer className="a-footer">
      <div className="a-footer-top">
        <div>
          <Wordmark locale={locale} light height={44} />
          <p className="a-footer-tag">{t['brand.tagline']}</p>
        </div>
        <div className="a-footer-cols">
          <div>
            <h4>{t['footer.shop']}</h4>
            <Link href={`/${locale}/hair-id`}>{t['nav.start']}</Link>
            <Link href={`/${locale}/range`}>{t['nav.range']}</Link>
            <Link href={`/${locale}/account`}>{t['nav.account']}</Link>
          </div>
          <div>
            <h4>{t['footer.learn']}</h4>
            <Link href={`/${locale}#method`}>{t['nav.method']}</Link>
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
      </div>
      <div className="a-footer-base">
        <span>{t['footer.made']}</span>
        <span>© {new Date().getFullYear()} bemyn</span>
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
