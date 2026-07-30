import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isUseCaseIndexable, listDraftUseCases, resolveIndexability } from '@/lib/data/indexable-pages';
import { makeResolvedUseCase } from '@/lib/data/test-fixtures';
import type { ResolvedUseCase } from '@/lib/data/load-usecases';
import type { VerificationStatus } from '@/lib/schema/verification';

/**
 * `resolveIndexability` and `listDraftUseCases` are the join Gate 4/6 never
 * had to make: page -> `dataRef` -> use case -> verification status. Every
 * branch gets a test because a wrong default here is exactly the
 * scaled-content-abuse exposure the README warns about — see `phase-04`.
 */

/** Status-first adapter over the shared fixture — keeps these tests reading status-first. */
function fakeResolvedUseCase(
  status: VerificationStatus,
  opts: { slug?: string; previouslyVerified?: boolean } = {},
): ResolvedUseCase {
  return makeResolvedUseCase({
    slug: opts.slug ?? 'fake-usecase',
    status,
    previouslyVerified: opts.previouslyVerified ?? false,
  });
}

describe('resolveIndexability', () => {
  it('treats a page with no dataRef as indexable (docs landing page)', () => {
    const result = resolveIndexability({ data: {} }, new Map());
    assert.deepEqual(result, { indexable: true, status: null });
  });

  it('treats a draft use case as not indexable', () => {
    const bySlug = new Map([['demo', fakeResolvedUseCase('draft')]]);
    const result = resolveIndexability({ data: { dataRef: 'demo' } }, bySlug);
    assert.deepEqual(result, { indexable: false, status: 'draft' });
  });

  it('treats a doc-verified use case as indexable', () => {
    const bySlug = new Map([['demo', fakeResolvedUseCase('doc-verified')]]);
    const result = resolveIndexability({ data: { dataRef: 'demo' } }, bySlug);
    assert.deepEqual(result, { indexable: true, status: 'doc-verified' });
  });

  it('treats a field-tested use case as indexable', () => {
    const bySlug = new Map([['demo', fakeResolvedUseCase('field-tested')]]);
    const result = resolveIndexability({ data: { dataRef: 'demo' } }, bySlug);
    assert.deepEqual(result, { indexable: true, status: 'field-tested' });
  });

  it('fails closed when dataRef does not resolve to any use case', () => {
    const result = resolveIndexability({ data: { dataRef: 'missing' } }, new Map());
    assert.deepEqual(result, { indexable: false, status: null });
  });

  it('treats a demoted (previouslyVerified) draft as not indexable', () => {
    const bySlug = new Map([['demo', fakeResolvedUseCase('draft', { previouslyVerified: true })]]);
    const result = resolveIndexability({ data: { dataRef: 'demo' } }, bySlug);
    assert.deepEqual(result, { indexable: false, status: 'draft' });
  });
});

describe('listDraftUseCases', () => {
  it('separates never-verified drafts from demoted ones, and drops indexable use cases', () => {
    const neverVerified = fakeResolvedUseCase('draft', { slug: 'never-verified-one' });
    const demoted = fakeResolvedUseCase('draft', { slug: 'demoted-one', previouslyVerified: true });
    const verified = fakeResolvedUseCase('doc-verified', { slug: 'verified-one' });

    const result = listDraftUseCases([neverVerified, demoted, verified]);

    assert.deepEqual(
      result.neverVerified.map((r) => r.useCase.slug),
      ['never-verified-one'],
    );
    assert.deepEqual(
      result.demoted.map((r) => r.useCase.slug),
      ['demoted-one'],
    );
  });

  it('returns empty lists when there are no drafts', () => {
    const verified = fakeResolvedUseCase('field-tested', { slug: 'verified-one' });
    const result = listDraftUseCases([verified]);

    assert.deepEqual(result, { neverVerified: [], demoted: [] });
  });

  it('filters out both doc-verified and field-tested use cases, keeping only drafts', () => {
    // Mix of verified statuses and drafts to ensure ALL verified statuses are filtered
    const neverVerified = fakeResolvedUseCase('draft', { slug: 'draft-1' });
    const docVerified = fakeResolvedUseCase('doc-verified', { slug: 'doc-verified-1' });
    const fieldTested = fakeResolvedUseCase('field-tested', { slug: 'field-tested-1' });
    const demoted = fakeResolvedUseCase('draft', { slug: 'draft-demoted', previouslyVerified: true });

    const result = listDraftUseCases([neverVerified, docVerified, fieldTested, demoted]);

    assert.deepEqual(
      result.neverVerified.map((r) => r.useCase.slug),
      ['draft-1'],
    );
    assert.deepEqual(
      result.demoted.map((r) => r.useCase.slug),
      ['draft-demoted'],
    );
  });

  it('handles multiple neverVerified and demoted drafts correctly, maintaining their separation', () => {
    const neverVerified1 = fakeResolvedUseCase('draft', { slug: 'never-1' });
    const neverVerified2 = fakeResolvedUseCase('draft', { slug: 'never-2' });
    const demoted1 = fakeResolvedUseCase('draft', { slug: 'demoted-1', previouslyVerified: true });
    const demoted2 = fakeResolvedUseCase('draft', { slug: 'demoted-2', previouslyVerified: true });
    const verified = fakeResolvedUseCase('doc-verified', { slug: 'verified-1' });

    const result = listDraftUseCases([neverVerified1, demoted1, neverVerified2, verified, demoted2]);

    assert.deepEqual(
      result.neverVerified.map((r) => r.useCase.slug).sort(),
      ['never-1', 'never-2'],
    );
    assert.deepEqual(
      result.demoted.map((r) => r.useCase.slug).sort(),
      ['demoted-1', 'demoted-2'],
    );
  });

  it('returns empty array when given empty input', () => {
    const result = listDraftUseCases([]);
    assert.deepEqual(result, { neverVerified: [], demoted: [] });
  });

  it('never confuses a demoted draft with a never-verified one based on previouslyVerified flag', () => {
    // This test verifies the logic: (previouslyVerified ? demoted : neverVerified)
    // Cannot be backwards or omit the flag check
    const demoted = fakeResolvedUseCase('draft', { slug: 'with-flag', previouslyVerified: true });
    const neverVerified = fakeResolvedUseCase('draft', { slug: 'without-flag', previouslyVerified: false });

    const result = listDraftUseCases([demoted, neverVerified]);

    // Demoted (previouslyVerified=true) must be in demoted, not neverVerified
    assert.ok(result.demoted.some((r) => r.useCase.slug === 'with-flag'));
    assert.ok(!result.neverVerified.some((r) => r.useCase.slug === 'with-flag'));

    // Never-verified (previouslyVerified=false) must be in neverVerified, not demoted
    assert.ok(result.neverVerified.some((r) => r.useCase.slug === 'without-flag'));
    assert.ok(!result.demoted.some((r) => r.useCase.slug === 'without-flag'));
  });
});

describe('isUseCaseIndexable', () => {
  /**
   * The predicate behind the derived `indexable` list on `LoadedUseCases`.
   *
   * This covers the PREDICATE only. That the real `loadUseCases()` actually
   * applies it lives in `load-usecases.test.ts`, against a real temp fixture —
   * a fixture-built `LoadedUseCases` computes its own `indexable`, so it would
   * pass whether or not the loader filters, which is no guard at all.
   */
  it('admits verified statuses and rejects drafts', () => {
    for (const status of ['doc-verified', 'field-tested'] as const) {
      assert.equal(isUseCaseIndexable(makeResolvedUseCase({ slug: 'x', status })), true, status);
    }
    assert.equal(isUseCaseIndexable(makeResolvedUseCase({ slug: 'x', status: 'draft' })), false);
  });

  it('rejects a demoted draft, which was verified once', () => {
    const demoted = makeResolvedUseCase({ slug: 'x', status: 'draft', previouslyVerified: true });
    assert.equal(isUseCaseIndexable(demoted), false);
  });
});
