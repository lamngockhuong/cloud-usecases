import type { MetadataRoute } from 'next';
import { i18n } from '@/lib/i18n';
import { SITE_ORIGIN } from '@/lib/data/sitemap-entries';

/**
 * `/incubator` is disallowed here AND carries a page-level `noindex`
 * (`app/[lang]/(home)/incubator/page.tsx`). Keep both — this file stops a
 * well-behaved crawler from ever fetching the page; `noindex` stops it from
 * indexing a copy discovered some other way (an inbound link, a stale
 * cache). Dropping either leaves the other as the sole defence.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Derived from `i18n.languages`, not hardcoded `['vi', 'en']` — see
      // `negotiate-locale.ts` for what a hardcoded locale list silently
      // missed once a third language existed.
      disallow: i18n.languages.map((lang) => `/${lang}/incubator`),
    },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
