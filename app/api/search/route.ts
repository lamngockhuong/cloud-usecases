import { createFromSource } from 'fumadocs-core/search/server';
import { source } from '@/lib/source';
import { vietnameseTokenizer } from '@/lib/search-tokenizer-vi';
import { loadUseCases } from '@/lib/data/load-usecases';
import { resolveIndexability } from '@/lib/data/indexable-pages';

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
 *
 * Invariant #5, half two: `generateMetadata` keeps a draft page out of a search
 * ENGINE's index; this keeps it out of THIS SITE's own search box. Both are
 * required — a draft reachable from `/incubator` but still findable by typing
 * its title into `/search` would still leak into whatever crawls that endpoint.
 *
 * `createFromSource`'s public API (`fumadocs-core@16.13.0`, verified in
 * `node_modules/fumadocs-core/dist/search/server.js`) has no page-filter or
 * exclude option — `buildIndex` must return an index entry for every page
 * `loader.getPages()` yields, it cannot skip one. So filtering happens one
 * layer down: `indexableSource` is a `Proxy` around the real `source` that
 * forwards everything EXCEPT `getPages`, which drops non-indexable pages
 * before `createFromSource` ever sees them. `getPageTree`/`_i18n`/etc. pass
 * through untouched, which is what `buildBreadcrumbs` and the i18n branch need.
 *
 * The status join (`loadUseCases()`) is async but `getPages()` must return
 * synchronously — `createFromSource` calls it with no `await`. So the join
 * runs once, memoized, and `indexableSource` is built from the result: we use
 * the function-loader form (`createFromSource(getIndexableSource, ...)`) and
 * cache the resulting promise, so every call returns the SAME object.
 * `createFromSource` keys its rebuild-or-reuse decision on loader identity via
 * a `WeakMap` (see the same file) — a fresh object per request would look like
 * a "different loader" every time and force a full reindex on every search.
 */
async function buildIndexableSource(): Promise<typeof source> {
  const { bySlug } = await loadUseCases();

  // Hoisted out of the trap so the property yields the SAME function reference
  // on every read, rather than allocating one per access.
  const getPages = (language?: string) =>
    source.getPages(language).filter((page) => resolveIndexability(page, bySlug).indexable);

  return new Proxy(source, {
    get(target, prop, receiver) {
      return prop === 'getPages' ? getPages : Reflect.get(target, prop, receiver);
    },
  });
}

let indexableSourcePromise: Promise<typeof source> | undefined;

function getIndexableSource(): Promise<typeof source> {
  // Assignment precedes the first `await` inside `buildIndexableSource`, so
  // concurrent callers share one in-flight build (single-flight).
  //
  // The `.catch` clears the slot before rethrowing: without it a single failure
  // — a malformed `data/usecases/*.json` while editing — would be cached as a
  // REJECTED promise and replayed to every later request, leaving search broken
  // until the dev server restarts even after the file is fixed.
  indexableSourcePromise ??= buildIndexableSource().catch((error: unknown) => {
    indexableSourcePromise = undefined;
    throw error;
  });

  return indexableSourcePromise;
}

export const { GET } = createFromSource(getIndexableSource, {
  localeMap: {
    vi: { tokenizer: vietnameseTokenizer },
    en: 'english',
  },
});
