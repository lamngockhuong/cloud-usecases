import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { usecaseSchema, type UseCase } from '@/lib/schema/usecase';
import type { Service } from '@/lib/schema/service';
import { loadServices, type LoadedServices } from '@/lib/data/load-services';
import { suggestClosest } from '@/lib/data/suggest-closest';
import { formatZodIssues } from '@/lib/data/format-issues';
import { isUseCaseIndexable } from '@/lib/data/indexable-pages';

const USECASES_DIR = ['data', 'usecases'] as const;

/** A use case with each node's `serviceId` already resolved to its catalog entry. */
export interface ResolvedUseCase {
  useCase: UseCase;
  /** node id -> the catalogued service that node represents. */
  servicesByNodeId: Map<string, Service>;
}

export interface LoadedUseCases {
  bySlug: Map<string, ResolvedUseCase>;
  /**
   * EVERY use case, drafts included. Only surfaces that deliberately show
   * unverified content may use this — `/incubator` is the one that must.
   */
  all: ResolvedUseCase[];
  /**
   * The subset allowed to reach readers indexed, per architecture invariant #5.
   *
   * Derived here rather than left to each consumer because the alternative was
   * tried and failed: with only `all` available, every surface had to REMEMBER
   * to filter, and `/explore` — added in the same change set that wired the
   * predicate everywhere else — did not. It rendered draft titles, node role
   * labels and edge payloads at `/{lang}/explore`, a URL listed in the sitemap
   * and carrying no `noindex`. A draft's own `noindex` cannot help there,
   * because the content is on a different URL.
   *
   * Naming the two sets at the boundary makes the safe one the one a new
   * surface reaches for, and makes choosing the unsafe one a visible decision.
   */
  indexable: ResolvedUseCase[];
}

/**
 * Read and validate every use case, resolving graph node `serviceId` references
 * against the catalog.
 *
 * That resolution is the anti-hallucination mechanism made real: a node pointing
 * at a service that does not exist fails here, naming the file, the node and the
 * closest real id. Gate 2 runs the same check in CI.
 */
export async function loadUseCases(
  repoRoot = process.cwd(),
  /** Pass an already-loaded catalog to avoid re-reading and re-validating all of it. */
  services?: LoadedServices,
): Promise<LoadedUseCases> {
  const { byId: servicesById } = services ?? (await loadServices(repoRoot));
  const dir = path.join(repoRoot, ...USECASES_DIR);

  let entries: string[];
  try {
    entries = (await readdir(dir)).filter((name) => name.endsWith('.json')).sort();
  } catch (cause) {
    throw new Error(`Cannot read use cases at ${dir}`, { cause });
  }

  const bySlug = new Map<string, ResolvedUseCase>();
  const all: ResolvedUseCase[] = [];
  const indexable: ResolvedUseCase[] = [];

  for (const entry of entries) {
    const relative = path.join(...USECASES_DIR, entry);
    const raw = await readFile(path.join(dir, entry), 'utf8');

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch (cause) {
      throw new Error(`${relative}: invalid JSON`, { cause });
    }

    const result = usecaseSchema.safeParse(parsedJson);
    if (!result.success) {
      throw new Error(`${relative}: schema validation failed\n${formatZodIssues(result.error.issues)}`);
    }

    const useCase = result.data;

    const expectedFile = `${useCase.slug}.json`;
    if (entry !== expectedFile) {
      throw new Error(
        `${relative}: filename must match slug — expected "${expectedFile}" for slug "${useCase.slug}"`,
      );
    }

    if (bySlug.has(useCase.slug)) {
      throw new Error(`Duplicate use case slug "${useCase.slug}" in ${relative}`);
    }

    // Cross-file resolution. Deliberately not in the Zod schema: the schema
    // validates one file in isolation and has no access to the catalog.
    const servicesByNodeId = new Map<string, Service>();
    for (const node of useCase.graph.nodes) {
      const service = servicesById.get(node.serviceId);
      if (!service) {
        throw new Error(
          `${relative}: node "${node.id}" references serviceId "${node.serviceId}", ` +
            `which does not exist in the catalog. ${suggestClosest(node.serviceId, [...servicesById.keys()])}`,
        );
      }
      servicesByNodeId.set(node.id, service);
    }

    // A use case labelled `provider: aws` whose graph is mostly GCP nodes is
    // mislabelled, and `/explore` would file it under the wrong provider.
    const foreignNodes = useCase.graph.nodes.filter(
      (node) => servicesByNodeId.get(node.id)?.provider !== useCase.provider,
    );
    if (foreignNodes.length > useCase.graph.nodes.length / 2) {
      throw new Error(
        `${relative}: declared provider "${useCase.provider}" but ${foreignNodes.length} of ` +
          `${useCase.graph.nodes.length} nodes belong to another provider. Check the provider field.`,
      );
    }

    const resolved: ResolvedUseCase = { useCase, servicesByNodeId };
    bySlug.set(useCase.slug, resolved);
    all.push(resolved);
    if (isUseCaseIndexable(resolved)) indexable.push(resolved);
  }

  return { bySlug, all, indexable };
}
