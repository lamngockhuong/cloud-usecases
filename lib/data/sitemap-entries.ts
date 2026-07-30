import { i18n, type Language } from '@/lib/i18n';
import { UNMATCHED_LANGUAGE_FALLBACK } from '@/lib/negotiate-locale';
import type { LoadedUseCases } from '@/lib/data/load-usecases';
import type { LoadedServices } from '@/lib/data/load-services';

/**
 * Production origin. Also `metadataBase` (`app/[lang]/layout.tsx`) and the
 * `sitemap:` line in `robots.txt` — one constant so the three can never quietly
 * disagree on the deploy target (README's "Deployment" section).
 */
export const SITE_ORIGIN = 'https://cloud.khuong.dev';

/** Locale-relative paths whose alternates every entry needs — see {@link buildAlternateLanguages}. */
type LanguageAlternates = Record<Language | 'x-default', string>;

/**
 * `app/sitemap.ts`'s entry shape, kept local rather than imported from `next`
 * so this module has no Next dependency at import time — it is unit-tested
 * directly (`pnpm test` collects `lib/**\/*.test.ts`, nothing under `app/`).
 * Structurally compatible with `MetadataRoute.Sitemap`'s element type.
 */
export interface SitemapEntry {
  url: string;
  alternates: {
    languages: LanguageAlternates;
  };
}

function localizedUrl(baseUrl: string, lang: Language, path: string): string {
  const suffix = path ? `/${path}` : '';
  return `${baseUrl}/${lang}${suffix}`;
}

/**
 * Every language variant of one locale-relative `path`, plus `x-default`.
 *
 * `x-default` always resolves to {@link UNMATCHED_LANGUAGE_FALLBACK} (EN) —
 * this is the hard constraint README's Phase 7 section names: the crawler
 * fallback must agree with `negotiate-locale.ts`'s runtime fallback for a
 * visitor whose `Accept-Language` matches neither locale. Pointing it at VI
 * would tell crawlers one thing while the server does another.
 *
 * Shared by `buildSitemapEntries` below and by the use-case pages'
 * `generateMetadata` (`app/[lang]/usecases/[[...slug]]/page.tsx`), so the
 * sitemap and a page's own `<head>` never state a different rule for the same
 * URL.
 */
export function buildAlternateLanguages(baseUrl: string, path: string): LanguageAlternates {
  const languages = Object.fromEntries(
    i18n.languages.map((lang) => [lang, localizedUrl(baseUrl, lang, path)]),
  ) as Record<Language, string>;

  return { ...languages, 'x-default': localizedUrl(baseUrl, UNMATCHED_LANGUAGE_FALLBACK, path) };
}

function entriesForPath(baseUrl: string, path: string): SitemapEntry[] {
  const alternates = { languages: buildAlternateLanguages(baseUrl, path) };
  return i18n.languages.map((lang) => ({
    url: localizedUrl(baseUrl, lang, path),
    alternates,
  }));
}

/**
 * Locale-relative paths needing no per-item data: the home page, the docs
 * landing page (`content/docs/{lang}/index.mdx`, served at `usecases` with no
 * slug), and the Track A static surfaces. `/incubator` is deliberately absent
 * — requirement 2, and see the module doc below for why.
 */
const STATIC_PATHS = ['', 'usecases', 'services', 'compare', 'explore'] as const;

export interface BuildSitemapEntriesParams {
  baseUrl: string;
  useCases: LoadedUseCases;
  services: LoadedServices;
}

/**
 * Pure entry-list builder for `app/sitemap.ts` — no Next import, so it is
 * testable without a Next runtime.
 *
 * Omits every draft use case and `/incubator` entirely: a sitemap is an
 * invitation to crawl, and listing a draft here while its page says `noindex`
 * is a contradictory signal — worse than omitting it, per README invariant #5.
 *
 * The omission comes from `loadUseCases()`'s derived `indexable` list, which is
 * built on the same `isUseCaseIndexable` predicate every other publication
 * decision uses — never a second definition of "indexable".
 */
export function buildSitemapEntries({
  baseUrl,
  useCases,
  services,
}: BuildSitemapEntriesParams): SitemapEntry[] {
  const paths = [
    ...STATIC_PATHS,
    ...services.all.map((service) => `services/${service.id}`),
    ...useCases.indexable.map((resolved) => `usecases/${resolved.useCase.slug}`),
  ];

  return paths.flatMap((path) => entriesForPath(baseUrl, path));
}
