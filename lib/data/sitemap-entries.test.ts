import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildSitemapEntries, SITE_ORIGIN } from '@/lib/data/sitemap-entries';
import {
  makeLoadedServices,
  makeLoadedUseCases,
  makeResolvedUseCase,
  makeService,
} from '@/lib/data/test-fixtures';

/**
 * Requirement 9 / the plan's highest-named risk: a wrong default here would
 * silently undo invariant #5 (drafts never reach the search index). Every
 * assertion below is chosen to fail loudly if that regresses — proven by
 * temporarily dropping the filter and watching "never lists the draft use case"
 * fail.
 *
 * Fixtures are in-memory (constraint 2 in `plan.md`: never add draft use cases
 * to `data/` for testing — Gate 6 caps drafts at 2x verified and there is
 * exactly 1 verified use case today).
 */

const DRAFT_SLUG = 'draft-only-usecase';
const DOC_VERIFIED_SLUG = 'doc-verified-usecase';
const FIELD_TESTED_SLUG = 'field-tested-usecase';

const useCases = makeLoadedUseCases(
  makeResolvedUseCase({ slug: DRAFT_SLUG, status: 'draft' }),
  makeResolvedUseCase({ slug: DOC_VERIFIED_SLUG, status: 'doc-verified' }),
  makeResolvedUseCase({ slug: FIELD_TESTED_SLUG, status: 'field-tested' }),
);
const services = makeLoadedServices(makeService({ id: 'aws-s3' }), makeService({ id: 'aws-lambda' }));

describe('buildSitemapEntries', () => {
  const entries = buildSitemapEntries({ baseUrl: SITE_ORIGIN, useCases, services });

  it('produces absolute URLs everywhere', () => {
    assert.ok(entries.length > 0);
    for (const entry of entries) {
      assert.ok(entry.url.startsWith(SITE_ORIGIN), `expected absolute URL, got "${entry.url}"`);
      for (const url of Object.values(entry.alternates.languages)) {
        assert.ok(url.startsWith(SITE_ORIGIN), `expected absolute alternate URL, got "${url}"`);
      }
    }
  });

  it('never lists the draft use case', () => {
    for (const entry of entries) {
      assert.ok(!entry.url.includes(DRAFT_SLUG), `draft slug leaked into "${entry.url}"`);
      for (const url of Object.values(entry.alternates.languages)) {
        assert.ok(!url.includes(DRAFT_SLUG), `draft slug leaked into alternate "${url}"`);
      }
    }
  });

  it('never lists /incubator', () => {
    for (const entry of entries) {
      assert.ok(!entry.url.includes('incubator'), `/incubator leaked into "${entry.url}"`);
    }
  });

  it('includes a field-tested case alongside a doc-verified one', () => {
    assert.ok(entries.some((e) => e.url.includes(DOC_VERIFIED_SLUG)));
    assert.ok(entries.some((e) => e.url.includes(FIELD_TESTED_SLUG)));
  });

  it('lists both locales for every logical page', () => {
    const bySlug = entries.filter((e) => e.url.includes(DOC_VERIFIED_SLUG));
    assert.deepEqual(
      bySlug.map((e) => e.url).sort(),
      [`${SITE_ORIGIN}/en/usecases/${DOC_VERIFIED_SLUG}`, `${SITE_ORIGIN}/vi/usecases/${DOC_VERIFIED_SLUG}`],
    );
  });

  /**
   * x-default must resolve to EN, matching `UNMATCHED_LANGUAGE_FALLBACK` in
   * `negotiate-locale.ts` — a crawler and the server must agree on the fallback
   * for a visitor whose `Accept-Language` matches neither locale. Asserting
   * `!== vi` as well as `=== en` is what makes a swapped constant fail rather
   * than pass on a technicality.
   */
  it('sets x-default to the EN URL, never the VI one, for every entry', () => {
    for (const entry of entries) {
      const { en, vi, 'x-default': xDefault } = entry.alternates.languages;
      assert.equal(xDefault, en);
      assert.notEqual(xDefault, vi);
    }
  });

  it('includes the static Track A surfaces and the docs landing page, both locales', () => {
    const expectedPaths = ['', 'usecases', 'services', 'services/aws-s3', 'services/aws-lambda', 'compare', 'explore'];
    for (const path of expectedPaths) {
      const suffix = path ? `/${path}` : '';
      assert.ok(
        entries.some((e) => e.url === `${SITE_ORIGIN}/vi${suffix}`),
        `missing vi entry for "${path}"`,
      );
      assert.ok(
        entries.some((e) => e.url === `${SITE_ORIGIN}/en${suffix}`),
        `missing en entry for "${path}"`,
      );
    }
  });

  /**
   * Both locale entries of one path must advertise the SAME alternates — that is
   * what tells a crawler they are translations of each other rather than two
   * unrelated pages.
   */
  it('gives both locale entries of a path identical alternates', () => {
    const [vi, en] = entries
      .filter((e) => e.url.endsWith('/services'))
      .sort((a, b) => a.url.localeCompare(b.url));

    assert.ok(vi && en, 'expected a vi and an en entry for /services');
    assert.deepEqual(en.alternates, vi.alternates);
  });
});
