import { isIndexable, type VerificationStatus } from '@/lib/schema/verification';
import type { ResolvedUseCase } from '@/lib/data/load-usecases';

/**
 * The single source both `generateMetadata` (use-case pages) and the search
 * route consume to decide whether a page reaches readers indexed. Phase 05's
 * sitemap consumes it too — every place that needs "is this page allowed into
 * Google/the search box" imports from here rather than re-deriving it.
 */

/**
 * Minimal shape of a page needed to resolve indexability. Deliberately not the
 * full fumadocs `Page` type: this module is decoupled from the loader so tests
 * can build fixtures without one, and both `source.getPage(...)` results and
 * `source.getPages(...)` entries already satisfy this shape as-is.
 */
export interface IndexabilityPage {
  data: {
    /** See `source.config.ts` — optional because the docs landing page is not a use case. */
    dataRef?: string;
  };
}

export interface IndexabilityResult {
  indexable: boolean;
  /** `null` when the page has no `dataRef` (not a use-case page at all). */
  status: VerificationStatus | null;
}

/**
 * Decide whether a docs page may reach the search index / a search engine.
 *
 * Three cases, in order:
 * - no `dataRef` -> not a use case (e.g. the docs landing page) -> indexable.
 *   `dataRef` is optional by design (`source.config.ts:22`); defaulting the
 *   other way would `noindex` the docs landing page, which is not a loophole.
 * - `dataRef` resolves -> defer entirely to `isIndexable(status)`. Never
 *   hand-roll this check — see `verification.ts:17` for what broke when Gates
 *   4 and 6 each did.
 * - `dataRef` does NOT resolve -> fail closed. An unresolvable reference means
 *   the page's verification state is unknown, and unknown must never default
 *   to publishable.
 */
export function resolveIndexability(
  page: IndexabilityPage,
  useCasesBySlug: ReadonlyMap<string, ResolvedUseCase>,
): IndexabilityResult {
  const { dataRef } = page.data;
  if (dataRef === undefined) {
    return { indexable: true, status: null };
  }

  const resolved = useCasesBySlug.get(dataRef);
  if (!resolved) {
    return { indexable: false, status: null };
  }

  const { status } = resolved.useCase.verification;
  return { indexable: isUseCaseIndexable(resolved), status };
}

/**
 * The slug-level primitive {@link resolveIndexability} is built on.
 *
 * Callers holding a `ResolvedUseCase` already — `loadUseCases()`'s own derived
 * `indexable` list, `listDraftUseCases` below — use this directly. Only callers
 * holding a docs PAGE (whose `dataRef` may be absent or dangling, and which
 * therefore need the two guard branches above) go through
 * `resolveIndexability`. Before this existed the sitemap synthesised a fake
 * `{ data: { dataRef: slug } }` page to reach a use case it was already
 * holding, which read as a guard but could not fail.
 */
export function isUseCaseIndexable(resolved: ResolvedUseCase): boolean {
  return isIndexable(resolved.useCase.verification.status);
}

/** A draft use case, flagged with whether it was ever verified before. */
export interface DraftUseCases {
  /** Never carried a `doc-verified`/`field-tested` status. */
  neverVerified: ResolvedUseCase[];
  /**
   * Verified once, then demoted by Gate 4 because the content changed after
   * verification (`verification.previouslyVerified`). Needs re-verifying, not
   * first-time review — `/incubator` must not conflate the two.
   */
  demoted: ResolvedUseCase[];
}

/**
 * Split every use case into the two kinds of draft `/incubator` must show
 * apart, dropping anything already indexable.
 *
 * Built on `isIndexable`, never re-derived — same reasoning as
 * `resolveIndexability` above.
 */
export function listDraftUseCases(useCases: readonly ResolvedUseCase[]): DraftUseCases {
  const neverVerified: ResolvedUseCase[] = [];
  const demoted: ResolvedUseCase[] = [];

  for (const resolved of useCases) {
    if (isUseCaseIndexable(resolved)) continue;

    (resolved.useCase.verification.previouslyVerified ? demoted : neverVerified).push(resolved);
  }

  return { neverVerified, demoted };
}
