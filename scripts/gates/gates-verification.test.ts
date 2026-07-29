import assert from 'node:assert/strict';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { after, describe, it } from 'node:test';
import { checkVerification } from '@/scripts/gates/check-verification';
import { checkI18nDrift } from '@/scripts/gates/check-i18n-drift';
import { checkDraftRatio } from '@/scripts/gates/check-draft-ratio';
import { fixtureTracker, GOLDEN_SLUG } from '@/scripts/gates/test-fixture-helper';
import type { Fixture } from '@/scripts/gates/fixture';

const run = promisify(execFile);
const { fresh, disposeAll } = fixtureTracker();
after(disposeAll);

describe('Gate 4 — verification', () => {
  it('passes when content is untouched', async () => {
    const fixture = await fresh();
    const result = await checkVerification({ repoRoot: fixture.root });
    assert.deepEqual(result.errors, []);
  });

  it('demotes to draft when the VI prose changes, setting previouslyVerified', async () => {
    const fixture = await fresh();
    await fixture.appendViProse(GOLDEN_SLUG, '\nAn edit that invalidates verification.\n');

    const result = await checkVerification({ repoRoot: fixture.root });
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0].message, /tick was dropped/);
    assert.match(result.errors[0].message, /gates:fix-hash/);

    const after_ = (await fixture.useCase(GOLDEN_SLUG)).verification as Record<string, unknown>;
    assert.equal(after_.status, 'draft');
    assert.equal(after_.verifiedHash, null);
    assert.equal(after_.previouslyVerified, true);
  });

  it('also fires when the use-case JSON changes, not only the prose', async () => {
    const fixture = await fresh();
    const useCase = await fixture.useCase(GOLDEN_SLUG);
    (useCase.cost as { monthlyEstimateUsd: number }).monthlyEstimateUsd = 99;
    await fixture.writeUseCase(GOLDEN_SLUG, useCase);

    const result = await checkVerification({ repoRoot: fixture.root });
    assert.equal(result.errors.length, 1);
  });

  it('leaves the file alone with autoDemote false but still reports', async () => {
    const fixture = await fresh();
    await fixture.appendViProse(GOLDEN_SLUG, '\nedit\n');

    const result = await checkVerification({ repoRoot: fixture.root, autoDemote: false });
    assert.equal(result.errors.length, 1);

    const after_ = (await fixture.useCase(GOLDEN_SLUG)).verification as Record<string, unknown>;
    assert.equal(after_.status, 'doc-verified', 'must not rewrite when autoDemote is false');
  });
});

describe('Gate 6 — draft ratio', () => {
  async function addDraft(fixture: Fixture, slug: string, previouslyVerified: boolean) {
    const useCase = await fixture.useCase(GOLDEN_SLUG);
    useCase.slug = slug;
    useCase.verification = {
      status: 'draft',
      verifiedBy: null,
      verifiedAt: null,
      fieldTestedAt: null,
      observedCost: null,
      previouslyVerified,
      verifiedHash: null,
    };
    await fixture.writeUseCase(slug, useCase);
  }

  it('passes at exactly the limit (2 drafts to 1 verified)', async () => {
    const fixture = await fresh();
    await addDraft(fixture, 'draft-one', false);
    await addDraft(fixture, 'draft-two', false);

    const result = await checkDraftRatio(fixture.root);
    assert.deepEqual(result.errors, [], '2 drafts against 1 verified is exactly the limit');
  });

  it('fails at 3 drafts against 1 verified, stating how many need verifying', async () => {
    const fixture = await fresh();
    await addDraft(fixture, 'draft-one', false);
    await addDraft(fixture, 'draft-two', false);
    await addDraft(fixture, 'draft-three', false);

    const result = await checkDraftRatio(fixture.root);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0].message, /3 never-verified draft\(s\) against 1 verified/);
    assert.match(result.errors[0].message, /Verify 1 more use case/);
  });

  /**
   * The Gate 4 / Gate 6 deadlock. Editing prose on verified pages demotes them (Gate 4);
   * if those demotions counted toward the ratio, a typo fix would be unmergeable.
   */
  it('does NOT fail when every verified page was auto-demoted by Gate 4', async () => {
    const fixture = await fresh();

    // A second verified use case, sharing the golden content.
    const second = await fixture.useCase(GOLDEN_SLUG);
    second.slug = 'second-verified';
    await fixture.writeUseCase('second-verified', second);
    await cp(
      path.join(fixture.root, 'content', 'docs', 'vi', `${GOLDEN_SLUG}.mdx`),
      path.join(fixture.root, 'content', 'docs', 'vi', 'second-verified.mdx'),
    );

    // Edit both, so Gate 4 demotes both.
    await fixture.appendViProse(GOLDEN_SLUG, '\ntypo fix\n');
    await writeFile(
      path.join(fixture.root, 'content', 'docs', 'vi', 'second-verified.mdx'),
      '\ntypo fix\n',
      { flag: 'a' },
    );

    const gate4 = await checkVerification({ repoRoot: fixture.root });
    assert.equal(gate4.errors.length, 2, 'both verified pages should be demoted');

    const gate6 = await checkDraftRatio(fixture.root);
    assert.deepEqual(
      gate6.errors,
      [],
      'auto-demoted drafts must not block — this is the Gate 4 / Gate 6 deadlock',
    );
    assert.equal(gate6.warnings.length, 2, 'they should warn instead');
  });
});

describe('Gate 5 — i18n drift', () => {
  /** Needs real git history, so it runs in a scratch repo with controlled commit dates. */
  it('warns when EN is older than VI, and never hard-fails', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'cloud-i18n-'));
    try {
      await cp(path.join(process.cwd(), 'content'), path.join(root, 'content'), {
        recursive: true,
      });

      const at = (date: string) => ({
        cwd: root,
        env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
      });

      await run('git', ['init', '-q'], { cwd: root });
      await run('git', ['config', 'user.email', 'test@example.test'], { cwd: root });
      await run('git', ['config', 'user.name', 'Gate Test'], { cwd: root });
      await run('git', ['add', '-A'], { cwd: root });
      await run('git', ['commit', '-q', '-m', 'both languages'], at('2026-01-01T00:00:00Z'));

      // Edit VI only, committed ten days later.
      await writeFile(path.join(root, 'content', 'docs', 'vi', `${GOLDEN_SLUG}.mdx`), 'edit\n', {
        flag: 'a',
      });
      await run('git', ['add', '-A'], { cwd: root });
      await run('git', ['commit', '-q', '-m', 'vi only'], at('2026-01-11T00:00:00Z'));

      const result = await checkI18nDrift(root);
      assert.deepEqual(result.errors, [], 'drift must never hard-fail');
      assert.ok(
        result.warnings.some(
          (w) => w.file.endsWith(`en/${GOLDEN_SLUG}.mdx`) && /10 day/.test(w.message),
        ),
        `expected a 10-day drift warning, got: ${JSON.stringify(result.warnings)}`,
      );

      // A missing EN file warns rather than failing.
      await rm(path.join(root, 'content', 'docs', 'en', `${GOLDEN_SLUG}.mdx`));
      const missing = await checkI18nDrift(root);
      assert.deepEqual(missing.errors, []);
      assert.ok(missing.warnings.some((w) => /Missing English translation/.test(w.message)));
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
