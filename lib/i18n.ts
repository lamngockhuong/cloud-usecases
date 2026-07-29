import { defineI18n } from 'fumadocs-core/i18n';

/**
 * Bilingual configuration. Vietnamese is the source language; English is the
 * translation.
 *
 * `parser: 'dir'` selects the `content/docs/{lang}/` directory layout over the
 * default `page.{locale}.mdx` suffix form. Directory layout is required here: it
 * keeps prose physically separated per language, which makes the Phase 3 i18n
 * drift check a two-path git timestamp comparison rather than a filename parse.
 *
 * `hideLocale` is left at its default (`'never'`) on purpose — see
 * phase-01 "URL strategy". Explicit `/vi/` and `/en/` prefixes keep hreflang
 * unambiguous (no page reachable at two paths), leave `/` free for a real
 * language-neutral redirect, and mean adding a third language never forces a
 * URL migration.
 */
export const i18n = defineI18n({
  defaultLanguage: 'vi',
  languages: ['vi', 'en'],
  parser: 'dir',
});

export type Language = (typeof i18n)['languages'][number];
