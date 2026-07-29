import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import type { Language } from '@/lib/i18n';

/** Nav labels, per language. Prose belongs per-locale, never in `data/`. */
const NAV = {
  vi: {
    tagline: 'Thư viện Use-Case Cloud',
    explore: 'Khám phá',
    usecases: 'Use case',
    services: 'Dịch vụ',
    compare: 'So sánh',
  },
  en: {
    tagline: 'Cloud Use-Case Library',
    explore: 'Explore',
    usecases: 'Use cases',
    services: 'Services',
    compare: 'Compare',
  },
} as const satisfies Record<Language, Record<string, string>>;

/**
 * Layout configuration shared by the hand-built shell (`HomeLayout`) and the
 * Fumadocs docs subtree (`DocsLayout`).
 *
 * Defined once so the two surfaces cannot drift into different navigation — the
 * "no visual seam" requirement is mostly this plus the shared `@theme` tokens in
 * `app/globals.css`.
 *
 * `/incubator` is deliberately absent from the nav: drafts are `noindex` and not
 * part of the browsing path. It is reachable by direct link only.
 */
export function baseOptions(lang: Language): BaseLayoutProps {
  const t = NAV[lang];

  return {
    nav: {
      title: (
        <>
          <span aria-hidden className="text-brand-600 dark:text-brand-400">
            ☁
          </span>
          <span className="font-semibold">{t.tagline}</span>
        </>
      ),
      url: `/${lang}`,
    },
    links: [
      { text: t.explore, url: `/${lang}/explore` },
      { text: t.usecases, url: `/${lang}/usecases` },
      { text: t.services, url: `/${lang}/services` },
      { text: t.compare, url: `/${lang}/compare` },
    ],
  };
}
