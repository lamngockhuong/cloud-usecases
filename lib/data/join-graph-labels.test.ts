import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { joinGraphLabels, type GraphLabelsPage } from '@/lib/data/join-graph-labels';
import { makeService } from '@/lib/data/test-fixtures';
import type { ResolvedUseCase } from '@/lib/data/load-usecases';
import type { Service } from '@/lib/schema/service';
import type { UseCase, GraphNode, GraphEdge } from '@/lib/schema/usecase';

/**
 * `joinGraphLabels` is the whole reason `/explore` is testable without Next —
 * see plan constraint 1 (only `lib/**` is collected by `pnpm test`) — so every
 * label-resolution edge case lives here rather than in a rendered page.
 */

function makeNode(overrides: Pick<GraphNode, 'id' | 'serviceId'> & { x?: number; y?: number }): GraphNode {
  return {
    id: overrides.id,
    serviceId: overrides.serviceId,
    position: { x: overrides.x ?? 0, y: overrides.y ?? 0 },
  };
}

function makeEdge(overrides: Pick<GraphEdge, 'id' | 'from' | 'to'>): GraphEdge {
  return {
    ...overrides,
    protocol: 'Test protocol',
    payload: 'Test payload',
    citation: 'https://docs.aws.amazon.com/example',
  };
}

function makeUseCase(overrides: Pick<UseCase, 'slug'> & { nodes: GraphNode[]; edges: GraphEdge[] }): UseCase {
  return {
    slug: overrides.slug,
    provider: 'aws',
    difficulty: 'beginner',
    tags: ['test'],
    graph: { nodes: overrides.nodes, edges: overrides.edges },
    cost: { assumptions: 'test assumptions', monthlyEstimateUsd: 1, citation: 'https://docs.aws.amazon.com/example' },
    iac: null,
    provenance: { generator: null, model: null, generatedAt: null, handAuthored: true },
    verification: {
      status: 'doc-verified',
      verifiedBy: 'test',
      verifiedAt: '2026-01-01',
      fieldTestedAt: null,
      observedCost: null,
      previouslyVerified: false,
      verifiedHash: `sha256:${'a'.repeat(64)}`,
    },
  };
}

function makePage(overrides: { dataRef?: string; title?: string; graphLabels?: Record<string, string> }): GraphLabelsPage {
  return {
    data: {
      dataRef: overrides.dataRef,
      title: overrides.title ?? 'Test title',
      graphLabels: overrides.graphLabels ?? {},
    },
  };
}

describe('joinGraphLabels', () => {
  it('resolves a node label from graphLabels when present', () => {
    const useCase = makeUseCase({
      slug: 'demo',
      nodes: [makeNode({ id: 'n1', serviceId: 'aws-s3' }), makeNode({ id: 'n2', serviceId: 'aws-lambda' })],
      edges: [makeEdge({ id: 'e1', from: 'n1', to: 'n2' })],
    });
    const servicesByNodeId = new Map<string, Service>([
      ['n1', makeService({ id: 'aws-s3', provider: 'aws', name: 'S3' })],
      ['n2', makeService({ id: 'aws-lambda', provider: 'aws', name: 'Lambda' })],
    ]);
    const resolved: ResolvedUseCase = { useCase, servicesByNodeId };
    const page = makePage({ dataRef: 'demo', title: 'Demo', graphLabels: { n1: 'Upload bucket' } });

    const [joined] = joinGraphLabels({ useCases: [resolved], pages: [page], lang: 'en' });

    assert.equal(joined?.title, 'Demo');
    assert.equal(joined?.nodes.find((n) => n.id === 'n1')?.label, 'Upload bucket');
  });

  it('falls back to the service name when a node has no graphLabels entry', () => {
    const useCase = makeUseCase({
      slug: 'demo',
      nodes: [makeNode({ id: 'n1', serviceId: 'aws-s3' }), makeNode({ id: 'n2', serviceId: 'aws-lambda' })],
      edges: [makeEdge({ id: 'e1', from: 'n1', to: 'n2' })],
    });
    const servicesByNodeId = new Map<string, Service>([
      ['n1', makeService({ id: 'aws-s3', provider: 'aws', name: 'S3' })],
      ['n2', makeService({ id: 'aws-lambda', provider: 'aws', name: 'Lambda' })],
    ]);
    const resolved: ResolvedUseCase = { useCase, servicesByNodeId };
    // graphLabels only names n1 — n2 has no entry at all.
    const page = makePage({ dataRef: 'demo', graphLabels: { n1: 'Upload bucket' } });

    const [joined] = joinGraphLabels({ useCases: [resolved], pages: [page], lang: 'en' });

    assert.equal(joined?.nodes.find((n) => n.id === 'n2')?.label, 'Lambda');
  });

  it('ignores a graphLabels key that matches no node, without throwing', () => {
    const useCase = makeUseCase({
      slug: 'demo',
      nodes: [makeNode({ id: 'n1', serviceId: 'aws-s3' }), makeNode({ id: 'n2', serviceId: 'aws-lambda' })],
      edges: [makeEdge({ id: 'e1', from: 'n1', to: 'n2' })],
    });
    const servicesByNodeId = new Map<string, Service>([
      ['n1', makeService({ id: 'aws-s3', provider: 'aws', name: 'S3' })],
      ['n2', makeService({ id: 'aws-lambda', provider: 'aws', name: 'Lambda' })],
    ]);
    const resolved: ResolvedUseCase = { useCase, servicesByNodeId };
    // "n99" is a typo/stale key — source.config.ts cannot validate it against
    // real node ids (source.config.ts:33).
    const page = makePage({ dataRef: 'demo', graphLabels: { n1: 'Upload bucket', n99: 'Orphan label' } });

    assert.doesNotThrow(() => joinGraphLabels({ useCases: [resolved], pages: [page], lang: 'en' }));
    const [joined] = joinGraphLabels({ useCases: [resolved], pages: [page], lang: 'en' });
    assert.equal(joined?.nodes.length, 2);
  });

  it('keys nodes by node id, not serviceId, when the same service backs two nodes', () => {
    // Two S3 buckets with different roles — usecase.ts:23's documented shape.
    const useCase = makeUseCase({
      slug: 'demo',
      nodes: [
        makeNode({ id: 'n1', serviceId: 'aws-s3' }),
        makeNode({ id: 'n2', serviceId: 'aws-lambda' }),
        makeNode({ id: 'n3', serviceId: 'aws-s3' }),
      ],
      edges: [makeEdge({ id: 'e1', from: 'n1', to: 'n2' }), makeEdge({ id: 'e2', from: 'n2', to: 'n3' })],
    });
    const servicesByNodeId = new Map<string, Service>([
      ['n1', makeService({ id: 'aws-s3', provider: 'aws', name: 'S3' })],
      ['n2', makeService({ id: 'aws-lambda', provider: 'aws', name: 'Lambda' })],
      ['n3', makeService({ id: 'aws-s3', provider: 'aws', name: 'S3' })],
    ]);
    const resolved: ResolvedUseCase = { useCase, servicesByNodeId };
    const page = makePage({
      dataRef: 'demo',
      graphLabels: { n1: 'Upload bucket', n3: 'Derivatives bucket' },
    });

    const [joined] = joinGraphLabels({ useCases: [resolved], pages: [page], lang: 'en' });

    assert.equal(joined?.nodes.length, 3);
    assert.equal(joined?.nodes.find((n) => n.id === 'n1')?.label, 'Upload bucket');
    assert.equal(joined?.nodes.find((n) => n.id === 'n3')?.label, 'Derivatives bucket');
    // Same serviceId, distinct node ids and distinct labels — a serviceId key
    // would have collapsed these into one.
    assert.equal(joined?.nodes.find((n) => n.id === 'n1')?.serviceId, 'aws-s3');
    assert.equal(joined?.nodes.find((n) => n.id === 'n3')?.serviceId, 'aws-s3');
  });

  it('degrades to the service name for every node when no MDX page matches the locale', () => {
    const useCase = makeUseCase({
      slug: 'demo',
      nodes: [makeNode({ id: 'n1', serviceId: 'aws-s3' }), makeNode({ id: 'n2', serviceId: 'aws-lambda' })],
      edges: [makeEdge({ id: 'e1', from: 'n1', to: 'n2' })],
    });
    const servicesByNodeId = new Map<string, Service>([
      ['n1', makeService({ id: 'aws-s3', provider: 'aws', name: 'S3' })],
      ['n2', makeService({ id: 'aws-lambda', provider: 'aws', name: 'Lambda' })],
    ]);
    const resolved: ResolvedUseCase = { useCase, servicesByNodeId };

    // No page at all references this slug for this locale.
    const [joined] = joinGraphLabels({ useCases: [resolved], pages: [], lang: 'vi' });

    assert.equal(joined?.title, 'demo');
    assert.equal(joined?.nodes.find((n) => n.id === 'n1')?.label, 'S3');
    assert.equal(joined?.nodes.find((n) => n.id === 'n2')?.label, 'Lambda');
  });
});
