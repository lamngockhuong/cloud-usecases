import type { Service } from '@/lib/schema/service';
import type { UseCase } from '@/lib/schema/usecase';
import type { VerificationStatus } from '@/lib/schema/verification';
import type { LoadedServices } from '@/lib/data/load-services';
import type { LoadedUseCases, ResolvedUseCase } from '@/lib/data/load-usecases';
import { isUseCaseIndexable } from '@/lib/data/indexable-pages';

/**
 * Schema-shaped fixtures for the `lib/data` unit tests.
 *
 * NOT named `*.test.ts` on purpose: `pnpm test` globs `lib/**\/*.test.ts`, so a
 * `.test.ts` name here would be collected as a suite with zero tests. Nothing in
 * `app/` imports this, so it never reaches a bundle.
 *
 * One copy, five consumers. Before this existed `makeService` had four
 * near-identical definitions and the `UseCase` literal three, which meant a new
 * required field in `serviceSchema`/`usecaseSchema` had to be fixed in five
 * files — and a partial fix still compiled in some of them.
 *
 * `...overrides` is spread LAST in every builder. Two of the original copies
 * spread it FIRST, so the defaults silently beat what the caller asked for. That
 * was inert only because their narrow `Pick<>` parameters happened not to overlap
 * the defaults; widening one would have started discarding overrides with no
 * failure. Spreading last removes the trap rather than documenting it.
 */

const CITATION = 'https://docs.aws.amazon.com/example';

export function makeService(overrides: Partial<Service> & Pick<Service, 'id'>): Service {
  return {
    provider: 'aws',
    name: overrides.id,
    category: 'storage-object',
    summary: 'A test fixture service.',
    equivalents: [],
    limits: [{ claim: 'A limit', citation: CITATION }],
    pricingModel: { summary: 'Flat rate', citation: CITATION },
    citations: [CITATION],
    ...overrides,
  };
}

export interface MakeUseCaseOptions {
  slug: string;
  status?: VerificationStatus;
  previouslyVerified?: boolean;
  nodes?: UseCase['graph']['nodes'];
  edges?: UseCase['graph']['edges'];
}

/**
 * A `UseCase` whose `verification` block is internally consistent with `status`.
 *
 * That consistency is not cosmetic: `verificationSchema` REQUIRES
 * `verifiedBy`/`verifiedAt`/`verifiedHash` on a verified status and requires
 * `verifiedHash: null` on a draft, so a fixture that ignores the correlation
 * would not survive its own schema.
 */
export function makeUseCase({
  slug,
  status = 'doc-verified',
  previouslyVerified = false,
  nodes,
  edges,
}: MakeUseCaseOptions): UseCase {
  const verified = status !== 'draft';

  return {
    slug,
    provider: 'aws',
    difficulty: 'beginner',
    tags: ['fixture'],
    graph: {
      nodes: nodes ?? [
        { id: 'n1', serviceId: 'aws-s3', position: { x: 0, y: 0 } },
        { id: 'n2', serviceId: 'aws-lambda', position: { x: 1, y: 1 } },
      ],
      edges: edges ?? [
        {
          id: 'e1',
          from: 'n1',
          to: 'n2',
          protocol: 'test protocol',
          payload: 'test payload',
          citation: CITATION,
        },
      ],
    },
    cost: { assumptions: 'test', monthlyEstimateUsd: 1, citation: CITATION },
    iac: null,
    provenance: { generator: null, model: null, generatedAt: null, handAuthored: true },
    verification: {
      status,
      verifiedBy: verified ? 'tester' : null,
      verifiedAt: verified ? '2026-01-01' : null,
      fieldTestedAt: status === 'field-tested' ? '2026-01-01' : null,
      observedCost: status === 'field-tested' ? 10 : null,
      previouslyVerified,
      verifiedHash: verified ? `sha256:${'0'.repeat(64)}` : null,
    },
  };
}

export function makeResolvedUseCase(
  options: MakeUseCaseOptions,
  servicesByNodeId: Map<string, Service> = new Map(),
): ResolvedUseCase {
  return { useCase: makeUseCase(options), servicesByNodeId };
}

export function makeLoadedServices(...services: Service[]): LoadedServices {
  return { byId: new Map(services.map((s) => [s.id, s])), all: services };
}

/** Mirrors `loadUseCases()`, including its derived `indexable` list. */
export function makeLoadedUseCases(...resolved: ResolvedUseCase[]): LoadedUseCases {
  return {
    bySlug: new Map(resolved.map((r) => [r.useCase.slug, r])),
    all: resolved,
    indexable: resolved.filter(isUseCaseIndexable),
  };
}
