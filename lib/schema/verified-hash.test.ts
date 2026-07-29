import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canonicalizeUseCase,
  computeVerifiedHashFrom,
  normalizeLineEndings,
} from '@/lib/schema/verified-hash';

/**
 * `computeVerifiedHash` is the one pure function the entire verification system
 * trusts. Gate 4 demotes pages based on it; the index and the sitemap follow from
 * that. So it gets real tests even though the project deliberately keeps its unit
 * test surface small — the CI gates are the test suite for content.
 */

const USE_CASE = JSON.stringify({
  slug: 'demo',
  provider: 'aws',
  graph: { nodes: [{ id: 'n1' }], edges: [] },
  verification: {
    status: 'doc-verified',
    verifiedHash: 'sha256:0000000000000000000000000000000000000000000000000000000000000000',
  },
});

const PROSE = '# Title\n\nLine one\nLine two\n';

describe('normalizeLineEndings', () => {
  it('converts CRLF to LF', () => {
    assert.equal(normalizeLineEndings('a\r\nb'), 'a\nb');
  });

  it('converts a lone CR to LF', () => {
    assert.equal(normalizeLineEndings('a\rb'), 'a\nb');
  });

  it('leaves LF untouched', () => {
    assert.equal(normalizeLineEndings('a\nb'), 'a\nb');
  });
});

describe('computeVerifiedHashFrom', () => {
  /**
   * THE test. Development happens on Windows, CI on Linux. Without line-ending
   * normalization the same content hashes differently in each environment, and
   * Gate 4 fails on every use case in CI while passing locally — which presents as
   * a broken gate rather than a line-ending bug. See red-team finding #1.
   */
  it('produces an identical hash for CRLF and LF content', () => {
    const lf = computeVerifiedHashFrom({ useCaseJson: USE_CASE, viProse: PROSE });
    const crlf = computeVerifiedHashFrom({
      useCaseJson: USE_CASE.replace(/\n/g, '\r\n'),
      viProse: PROSE.replace(/\n/g, '\r\n'),
    });

    assert.equal(crlf, lf, 'CRLF and LF content must hash identically');
  });

  it('returns a sha256: prefixed 64-char lowercase hex digest', () => {
    const hash = computeVerifiedHashFrom({ useCaseJson: USE_CASE, viProse: PROSE });
    assert.match(hash, /^sha256:[0-9a-f]{64}$/);
  });

  it('ignores the verification block, so writing the hash back does not change it', () => {
    const withDifferentVerification = JSON.stringify({
      ...(JSON.parse(USE_CASE) as Record<string, unknown>),
      verification: { status: 'draft', verifiedHash: null, previouslyVerified: true },
    });

    assert.equal(
      computeVerifiedHashFrom({ useCaseJson: withDifferentVerification, viProse: PROSE }),
      computeVerifiedHashFrom({ useCaseJson: USE_CASE, viProse: PROSE }),
    );
  });

  it('ignores JSON key order, so reformatting does not invalidate verification', () => {
    const reordered = JSON.stringify({
      verification: { status: 'draft', verifiedHash: null },
      graph: { edges: [], nodes: [{ id: 'n1' }] },
      provider: 'aws',
      slug: 'demo',
    });

    assert.equal(
      computeVerifiedHashFrom({ useCaseJson: reordered, viProse: PROSE }),
      computeVerifiedHashFrom({ useCaseJson: USE_CASE, viProse: PROSE }),
    );
  });

  it('changes when a single character of the VI prose changes', () => {
    const before = computeVerifiedHashFrom({ useCaseJson: USE_CASE, viProse: PROSE });
    const after = computeVerifiedHashFrom({ useCaseJson: USE_CASE, viProse: `${PROSE}x` });

    assert.notEqual(after, before);
  });

  it('changes when a substantive field of the use case changes', () => {
    const before = computeVerifiedHashFrom({ useCaseJson: USE_CASE, viProse: PROSE });
    const mutated = JSON.stringify({
      ...(JSON.parse(USE_CASE) as Record<string, unknown>),
      provider: 'gcp',
    });

    assert.notEqual(computeVerifiedHashFrom({ useCaseJson: mutated, viProse: PROSE }), before);
  });

  it('preserves array order, because node and edge order is meaningful', () => {
    const oneOrder = JSON.stringify({ graph: { nodes: [{ id: 'a' }, { id: 'b' }] } });
    const otherOrder = JSON.stringify({ graph: { nodes: [{ id: 'b' }, { id: 'a' }] } });

    assert.notEqual(
      canonicalizeUseCase(JSON.parse(oneOrder) as Record<string, unknown>),
      canonicalizeUseCase(JSON.parse(otherOrder) as Record<string, unknown>),
    );
  });
});
