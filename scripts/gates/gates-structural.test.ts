import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { validateSchema } from '@/scripts/gates/validate-schema';
import { resolveServiceRefs } from '@/scripts/gates/resolve-service-refs';
import { checkVerification } from '@/scripts/gates/check-verification';
import { checkDraftRatio } from '@/scripts/gates/check-draft-ratio';
import { fixtureTracker, GOLDEN_SLUG } from '@/scripts/gates/test-fixture-helper';

/**
 * Gates 1 and 2 — the structural gates.
 *
 * "A gate never observed failing is a gate you cannot trust." Each test breaks the
 * fixture one specific way and asserts the gate objects with a message that names the
 * problem. Runs against a temp COPY, so real `data/` is never mutated.
 */
const { fresh, disposeAll } = fixtureTracker();
after(disposeAll);

describe('Gate 1 — schema', () => {
  it('passes on the unmodified fixture', async () => {
    const fixture = await fresh();
    const result = await validateSchema(fixture.root);
    assert.deepEqual(result.errors, [], 'clean fixture must produce no errors');
  });

  it('rejects a category outside the closed enum', async () => {
    const fixture = await fresh();
    const service = await fixture.service('aws-s3');
    service.category = 'objectStorage';
    await fixture.writeService('aws-s3', service);

    const result = await validateSchema(fixture.root);
    assert.ok(
      result.errors.some((e) => e.field === 'category'),
      `expected a category error, got: ${JSON.stringify(result.errors)}`,
    );
  });

  it('rejects a caveat too short to state a real difference', async () => {
    const fixture = await fresh();
    const service = await fixture.service('aws-s3');
    (service.equivalents as { caveat: string }[])[0].caveat = 'similar but different';
    await fixture.writeService('aws-s3', service);

    const result = await validateSchema(fixture.root);
    assert.ok(result.errors.some((e) => e.field?.endsWith('caveat')));
  });

  it('rejects a use case whose verified status carries no hash', async () => {
    const fixture = await fresh();
    const useCase = await fixture.useCase(GOLDEN_SLUG);
    (useCase.verification as Record<string, unknown>).verifiedHash = null;
    await fixture.writeUseCase(GOLDEN_SLUG, useCase);

    const result = await validateSchema(fixture.root);
    assert.ok(result.errors.some((e) => e.field === 'verification.verifiedHash'));
  });

  it('rejects an edge endpoint that names no declared node', async () => {
    const fixture = await fresh();
    const useCase = await fixture.useCase(GOLDEN_SLUG);
    (useCase.graph as { edges: { to: string }[] }).edges[0].to = 'n99';
    await fixture.writeUseCase(GOLDEN_SLUG, useCase);

    const result = await validateSchema(fixture.root);
    assert.ok(result.errors.some((e) => /unknown node "n99"/.test(e.message)));
  });

  it('reports every error across all files, not just the first', async () => {
    const fixture = await fresh();
    const s3 = await fixture.service('aws-s3');
    s3.category = 'nope';
    delete s3.name;
    await fixture.writeService('aws-s3', s3);

    const lambda = await fixture.service('aws-lambda');
    lambda.provider = 'ibm';
    await fixture.writeService('aws-lambda', lambda);

    const result = await validateSchema(fixture.root);
    const files = new Set(result.errors.map((e) => e.file));
    assert.ok(result.errors.length >= 3, 'must aggregate rather than fail fast');
    assert.equal(files.size, 2, 'must report errors from both files in one run');
  });
});

describe('missing data directory — every gate must agree', () => {
  /**
   * The five gates each hand-rolled their own directory read and DISAGREED: Gate 1
   * reported a missing directory while Gates 2, 3, 4 and 6 returned clean. Deleting
   * data/usecases/ left four of six gates green on an empty repo — the worst possible
   * failure for a suite whose job is refusing to pass unverified content.
   */
  it('reports an error rather than passing clean when data/usecases is gone', async () => {
    const fixture = await fresh();
    await rm(path.join(fixture.root, 'data', 'usecases'), { recursive: true, force: true });

    const [gate1, gate2, gate4, gate6] = await Promise.all([
      validateSchema(fixture.root),
      resolveServiceRefs(fixture.root),
      checkVerification({ repoRoot: fixture.root }),
      checkDraftRatio(fixture.root),
    ]);

    for (const [name, result] of [
      ['Gate 1', gate1],
      ['Gate 2', gate2],
      ['Gate 4', gate4],
      ['Gate 6', gate6],
    ] as const) {
      assert.ok(
        result.errors.some((e) => /Directory is missing/.test(e.message)),
        `${name} must report the missing directory, got: ${JSON.stringify(result.errors)}`,
      );
    }
  });
});

describe('Gate 2 — service refs', () => {
  it('passes on the unmodified fixture', async () => {
    const fixture = await fresh();
    const result = await resolveServiceRefs(fixture.root);
    assert.deepEqual(result.errors, []);
  });

  it('fails on an unresolvable serviceId and suggests the closest real id', async () => {
    const fixture = await fresh();
    const useCase = await fixture.useCase(GOLDEN_SLUG);
    (useCase.graph as { nodes: { serviceId: string }[] }).nodes[0].serviceId = 'aws-s3-bucket';
    await fixture.writeUseCase(GOLDEN_SLUG, useCase);

    const result = await resolveServiceRefs(fixture.root);
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0].message, /aws-s3-bucket/);
    assert.match(result.errors[0].message, /Did you mean "aws-s3"\?/);
  });

  it('fails on an unresolvable equivalent', async () => {
    const fixture = await fresh();
    const service = await fixture.service('aws-s3');
    (service.equivalents as { serviceId: string }[])[0].serviceId = 'gcp-nonexistent';
    await fixture.writeService('aws-s3', service);

    const result = await resolveServiceRefs(fixture.root);
    assert.ok(result.errors.some((e) => e.message.includes('gcp-nonexistent')));
  });
});
