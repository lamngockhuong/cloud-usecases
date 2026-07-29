import { notFound } from 'next/navigation';
import { i18n, type Language } from '@/lib/i18n';

/**
 * Narrow a raw `[lang]` route segment to a known {@link Language}.
 *
 * Next 16's generated route validators type `params` as `{ lang: string }` — a
 * page cannot declare the narrower union directly without failing type check. So
 * routes accept `string` and funnel through here, which both satisfies the
 * compiler and gives a real runtime guard.
 *
 * Lives apart from `lib/i18n.ts` on purpose: that module is imported by
 * `proxy.ts` in the middleware runtime, where `next/navigation` has no business.
 */
export function resolveLanguage(lang: string): Language {
  if ((i18n.languages as readonly string[]).includes(lang)) {
    return lang as Language;
  }

  notFound();
}
