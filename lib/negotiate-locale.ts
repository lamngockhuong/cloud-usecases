import { i18n, type Language } from '@/lib/i18n';

/**
 * Derived from `i18n.languages` rather than restated. A hardcoded `['vi', 'en']` here
 * typechecked fine as a `Language[]` but silently excluded any third language: adding
 * `'ja'` to `lib/i18n.ts` would route `/ja/*` correctly while a Japanese-preferring
 * visitor hitting `/` was redirected to EN forever.
 */
const SUPPORTED: readonly Language[] = i18n.languages;

/**
 * Locale served to a visitor whose `Accept-Language` matches neither VI nor EN.
 *
 * DECISION (phase-01 step 15, resolving red-team finding #6): **English**.
 *
 * Fumadocs' own middleware falls back to `defaultLanguage`, which is `'vi'` here
 * — but an unmatched visitor is by definition not Vietnamese-preferring, and a
 * Vietnamese reader still gets VI via `Accept-Language` regardless. Phase 7's
 * `hreflang="x-default"` MUST point at EN to stay consistent with this.
 *
 * This is the one behaviour we deliberately override rather than inherit.
 */
export const UNMATCHED_LANGUAGE_FALLBACK: Language = 'en';

interface WeightedTag {
  readonly tag: string;
  readonly quality: number;
}

/** Parse an `Accept-Language` header into tags ordered by descending q-value. */
function parseAcceptLanguage(header: string): WeightedTag[] {
  return header
    .split(',')
    .map((part): WeightedTag | null => {
      const [rawTag, ...params] = part.trim().split(';');
      const tag = rawTag.trim().toLowerCase();
      if (!tag) return null;

      const qParam = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      // An absent q defaults to 1.0 per RFC 9110.
      const quality = qParam ? Number.parseFloat(qParam.slice(2)) : 1;
      if (!Number.isFinite(quality) || quality <= 0) return null;

      return { tag, quality };
    })
    .filter((entry): entry is WeightedTag => entry !== null)
    // Stable sort by quality descending; ties keep header order, which is the
    // client's own stated preference order.
    .sort((a, b) => b.quality - a.quality);
}

/**
 * Choose `vi` or `en` from an `Accept-Language` header.
 *
 * Matches on the primary subtag, so `vi-VN` selects `vi` and `en-GB` selects
 * `en`. A wildcard (`*`) is treated as no preference. Returns
 * {@link UNMATCHED_LANGUAGE_FALLBACK} when nothing matches.
 */
export function negotiateLocale(acceptLanguage: string | null | undefined): Language {
  if (!acceptLanguage) return UNMATCHED_LANGUAGE_FALLBACK;

  for (const { tag } of parseAcceptLanguage(acceptLanguage)) {
    if (tag === '*') break;
    const primary = tag.split('-')[0];
    const matched = SUPPORTED.find((language) => language === primary);
    if (matched) return matched;
  }

  return UNMATCHED_LANGUAGE_FALLBACK;
}
