import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { loadUseCases } from '@/lib/data/load-usecases';
import { createFixture, type Fixture } from '@/scripts/gates/fixture';

/**
 * Tests the REAL loader, not a hand-built `LoadedUseCases`.
 *
 * That distinction is the whole point of this file. `/explore` shipped rendering
 * `all` — drafts included — on a URL with no `noindex` that the sitemap
 * advertises. The fix is the derived `indexable` list, and a fixture-constructed
 * `LoadedUseCases` cannot guard it: the fixture computes its own `indexable`, so
 * such a test passes whether or not `loadUseCases` filters anything. Only
 * driving the actual loader over actual files can fail when the filter is
 * removed.
 *
 * Uses `scripts/gates/fixture.ts` (a temp copy of `data/`) rather than adding a
 * draft to the real `data/` — Gate 6 caps drafts at 2x verified and there is
 * exactly 1 verified use case, so a committed draft would break the gate.
 */

const fixtures: Fixture[] = [];

after(async () => {
  await Promise.all(fixtures.map((f) => f.dispose()));
});

async function freshFixture(): Promise<Fixture> {
  const fixture = await createFixture();
  fixtures.push(fixture);
  return fixture;
}

/** `verificationSchema` requires `verifiedHash: null` on a draft, so both move together. */
async function demoteToDraft(fixture: Fixture, slug: string): Promise<void> {
  const useCase = await fixture.useCase(slug);
  useCase.verification = {
    ...(useCase.verification as Record<string, unknown>),
    status: 'draft',
    verifiedHash: null,
  };
  await fixture.writeUseCase(slug, useCase);
}

const GOLDEN_SLUG = 'serverless-image-pipeline';

describe('loadUseCases', () => {
  it('lists the verified fixture use case in both `all` and `indexable`', async () => {
    const fixture = await freshFixture();

    const { all, indexable } = await loadUseCases(fixture.root);

    assert.deepEqual(all.map((r) => r.useCase.slug), [GOLDEN_SLUG]);
    assert.deepEqual(indexable.map((r) => r.useCase.slug), [GOLDEN_SLUG]);
  });

  it('keeps a draft in `all` but omits it from `indexable`', async () => {
    const fixture = await freshFixture();
    await demoteToDraft(fixture, GOLDEN_SLUG);

    const { all, indexable } = await loadUseCases(fixture.root);

    // Still loaded — `/incubator` must be able to list it.
    assert.deepEqual(all.map((r) => r.useCase.slug), [GOLDEN_SLUG]);
    assert.equal(all[0].useCase.verification.status, 'draft');
    // ...but never offered to a surface that publishes.
    assert.deepEqual(indexable, []);
  });
});
