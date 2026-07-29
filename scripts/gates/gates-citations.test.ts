import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { checkCitations } from '@/scripts/gates/check-citations';
import { isSoftNotFound } from '@/scripts/gates/probe-url';
import { fixtureTracker, GOLDEN_SLUG } from '@/scripts/gates/test-fixture-helper';

const { fresh, disposeAll } = fixtureTracker();
after(disposeAll);

/** Replace the first edge citation, which is the cheapest way to inject a bad URL. */
async function withCitation(url: string) {
  const fixture = await fresh();
  const useCase = await fixture.useCase(GOLDEN_SLUG);
  (useCase.graph as { edges: { citation: string }[] }).edges[0].citation = url;
  await fixture.writeUseCase(GOLDEN_SLUG, useCase);
  return fixture;
}

describe('Gate 3 — citations (offline allowlist)', () => {
  it('passes on the unmodified fixture', async () => {
    const fixture = await fresh();
    const result = await checkCitations({ repoRoot: fixture.root, offlineOnly: true });
    assert.deepEqual(result.errors, []);
  });

  it('rejects an off-allowlist URL with no network access', async () => {
    const fixture = await withCitation('https://example.com/fake');
    const result = await checkCitations({ repoRoot: fixture.root, offlineOnly: true });
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0].message, /official vendor domain/);
  });

  it('rejects a lookalike host that merely ends with an allowed domain', async () => {
    const fixture = await withCitation('https://docs.aws.amazon.com.evil.test/fake');
    const result = await checkCitations({ repoRoot: fixture.root, offlineOnly: true });
    assert.equal(result.errors.length, 1, 'suffix matching must not count as a match');
  });

  it('rejects http:// even on an allowed host', async () => {
    const fixture = await withCitation(
      'http://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html',
    );
    const result = await checkCitations({ repoRoot: fixture.root, offlineOnly: true });
    assert.equal(result.errors.length, 1);
  });
});

describe('Gate 3 — citations (network)', () => {
  /**
   * Seeds the link cache so only the ONE injected bad URL is actually probed. Without
   * this each test re-probed all 30 real vendor URLs to reach its assertion.
   */
  async function withCitationCached(url: string) {
    const fixture = await fresh();
    await fixture.seedLinkCache();
    const useCase = await fixture.useCase(GOLDEN_SLUG);
    (useCase.graph as { edges: { citation: string }[] }).edges[0].citation = url;
    await fixture.writeUseCase(GOLDEN_SLUG, useCase);
    return fixture;
  }

  it('hard-fails a dead vendor URL that returns an honest 404', async () => {
    // GCP and Azure return real 404s for unknown pages.
    const fixture = await withCitationCached(
      'https://docs.cloud.google.com/storage/docs/invented-page-xyz',
    );
    const result = await checkCitations({ repoRoot: fixture.root });
    assert.ok(
      result.errors.some((e) => /HTTP 40\d/.test(e.message)),
      `expected a 4xx hard failure, got: ${JSON.stringify(result.errors)}`,
    );
  });

  it('skips re-probing URLs whose cached check is still fresh', async () => {
    const fixture = await fresh();
    await fixture.seedLinkCache();

    const result = await checkCitations({ repoRoot: fixture.root });
    assert.deepEqual(result.errors, []);
    assert.match(result.summary, /30 cached, 0 probed/);
  });

  /**
   * The original design assumed a hallucinated URL 404s. `docs.aws.amazon.com` does not — it
   * returns 200 from the section index. AWS is the most-cited host in this project, so
   * without soft-404 detection the gate would accept invented AWS citations.
   */
  it('hard-fails an invented docs.aws.amazon.com page despite its HTTP 200', async () => {
    const fixture = await withCitationCached(
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/this-page-does-not-exist-xyz.html',
    );
    const result = await checkCitations({ repoRoot: fixture.root });
    assert.ok(
      result.errors.some((e) => /soft 404/.test(e.message)),
      `expected a soft-404 hard failure, got: ${JSON.stringify(result.errors)}`,
    );
  });
});

describe('isSoftNotFound', () => {
  it('flags a redirect up to an ancestor directory', () => {
    assert.equal(
      isSoftNotFound(
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/invented.html',
        'https://docs.aws.amazon.com/AmazonS3/latest/userguide/',
      ),
      true,
    );
  });

  it('flags a redirect to the site root', () => {
    assert.equal(
      isSoftNotFound('https://aws.amazon.com/s3/deep/page/', 'https://aws.amazon.com/'),
      true,
    );
  });

  it('does not flag a host-only change that keeps the path', () => {
    assert.equal(
      isSoftNotFound(
        'https://cloud.google.com/storage/docs/consistency',
        'https://docs.cloud.google.com/storage/docs/consistency',
      ),
      false,
    );
  });

  it('does not flag a trailing-slash or case difference', () => {
    assert.equal(isSoftNotFound('https://a.test/x/y', 'https://a.test/x/y/'), false);
    assert.equal(isSoftNotFound('https://a.test/X/Y', 'https://a.test/x/y'), false);
  });

  it('does not flag a redirect deeper into the tree', () => {
    assert.equal(isSoftNotFound('https://a.test/docs', 'https://a.test/docs/latest/intro'), false);
  });
});
