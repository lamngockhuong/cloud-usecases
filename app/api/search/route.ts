import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/source';
import { vietnameseTokenizer } from '@/lib/search-tokenizer-vi';

/**
 * Orama search endpoint.
 *
 * This route MUST stay OUTSIDE `app/[lang]/`. Inside it, the i18n middleware
 * treats it as a localized page and search breaks — which is also why `api` is
 * excluded from the matcher in `proxy.ts`.
 *
 * The loader passed in already carries the i18n config, so `createFromSource`
 * builds one index per locale and scopes queries by the client's `locale` param.
 *
 * `localeMap` overrides the per-locale analyzer:
 * - `vi` — custom Unicode tokenizer; the stock English splitter mangles
 *   Vietnamese (see `search-tokenizer-vi.ts`). No stemmer exists for Vietnamese,
 *   and it is not a heavily inflected language, so tokenization is the whole job.
 * - `en` — stock English analyzer, stemming included.
 */
export const { GET } = createFromSource(source, {
  localeMap: {
    vi: { tokenizer: vietnameseTokenizer },
    en: 'english',
  },
});
