import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="atelier nf-page">
      <span className="a-eyebrow">404</span>
      <h1>This page is not here.</h1>
      <p className="r-lede" dir="rtl" lang="ar">
        هاي الصفحة مش موجودة.
      </p>
      <div className="r-actions">
        <Link className="a-btn" href="/en">
          bemyn <span aria-hidden="true">↗</span>
        </Link>
        <Link className="r-link" href="/ar">
          العربية
        </Link>
      </div>
    </div>
  );
}
