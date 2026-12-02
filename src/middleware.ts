import { NextRequest, NextResponse } from 'next/server';

const LOCALES = ['en', 'ar'];

// Adds the locale prefix (/ → /en or /ar) and keeps admin/api/static paths untouched.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split('/')[1];
  if (LOCALES.includes(first)) return NextResponse.next();

  const cookie = req.cookies.get('bm_locale')?.value;
  const accept = req.headers.get('accept-language') || '';
  const locale = cookie && LOCALES.includes(cookie) ? cookie : /^ar\b/i.test(accept.trim()) ? 'ar' : 'en';
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: ['/((?!api|admin|_next|favicon.ico|icon.svg|robots.txt|sitemap.xml|llms.txt|.*\\..*).*)'],
};
