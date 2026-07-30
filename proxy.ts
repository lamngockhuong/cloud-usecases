import { createI18nMiddleware } from 'fumadocs-core/i18n/middleware';
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server';
import { i18n, type Language } from '@/lib/i18n';
import { negotiateLocale } from '@/lib/negotiate-locale';

/**
 * Fumadocs' i18n middleware, wrapped to override one behaviour.
 *
 * The filename is `proxy.ts`, NOT `middleware.ts` — that is the current
 * Fumadocs/Next convention, and getting it wrong produces silent 404s on every
 * locale path rather than an error. Must live at the project ROOT.
 *
 * Why the wrapper: for a path carrying no locale prefix, Fumadocs negotiates
 * `Accept-Language` and falls back to `defaultLanguage` (`'vi'`). We want an
 * unmatched visitor to land on EN instead — see `negotiate-locale.ts` for the
 * reasoning and the Phase 7 `x-default` obligation it creates. Locale-prefixed
 * paths are passed straight through to the upstream middleware so we inherit its
 * behaviour (and future fixes) for everything else.
 */
const fumadocsMiddleware = createI18nMiddleware(i18n);

function hasLocalePrefix(pathname: string): boolean {
  const [, first] = pathname.split('/');
  return (i18n.languages as readonly Language[]).includes(first as Language);
}

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!hasLocalePrefix(request.nextUrl.pathname)) {
    const locale = negotiateLocale(request.headers.get('accept-language'));
    const target = new URL(request.nextUrl);
    // Join carefully: pathname always starts with '/', and '/' itself must not
    // become '/en/'.
    target.pathname = `/${locale}${request.nextUrl.pathname === '/' ? '' : request.nextUrl.pathname}`;
    return NextResponse.redirect(target);
  }

  // `event` is forwarded because `NextProxy` declares it, even though the
  // upstream i18n middleware ignores it.
  return fumadocsMiddleware(request, event);
}

export const config = {
  // `api` is excluded so app/api/search/route.ts is never treated as a
  // localized page — inside the locale rewrite it breaks Orama search.
  // `sitemap.xml`/`robots.txt` (phase 05, `app/sitemap.ts` + `app/robots.ts`)
  // need the same exclusion: both live at the un-prefixed `app/` root, and
  // without it this middleware 307s them to `/en/sitemap.xml` — a path that
  // does not exist — 404ing both in production.
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)'],
};
