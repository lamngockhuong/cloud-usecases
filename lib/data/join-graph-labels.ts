import type { Language } from '@/lib/i18n';
import type { ResolvedUseCase } from '@/lib/data/load-usecases';
import type { Provider } from '@/lib/schema/service';

/**
 * Minimal shape of a docs page needed for the label join. Deliberately not the
 * full fumadocs `Page` type — mirrors `lib/data/indexable-pages.ts`'s
 * `IndexabilityPage` pattern so this module tests without a loader, and
 * `source.getPages(lang)` entries satisfy it as-is.
 */
export interface GraphLabelsPage {
  data: {
    /** Optional: the docs landing page is not a use case (source.config.ts). */
    dataRef?: string;
    /** Node id -> role label. Keys are UNVALIDATED against node ids (source.config.ts:33). */
    graphLabels: Record<string, string>;
    title: string;
  };
}

/**
 * One rendered node, joined and flattened for the client. `serviceId` is kept
 * for the catalog link, but `id` (the graph node id) is the only safe React
 * key — the SAME `serviceId` may legitimately label several nodes
 * (`usecase.ts:23`, e.g. two S3 buckets with different roles).
 */
export interface JoinedGraphNode {
  id: string;
  serviceId: string;
  serviceName: string;
  provider: Provider;
  label: string;
  position: { x: number; y: number };
}

export interface JoinedGraphEdge {
  id: string;
  from: string;
  to: string;
  protocol: string;
  payload: string;
  citation: string;
}

export interface JoinedUseCase {
  slug: string;
  title: string;
  nodes: JoinedGraphNode[];
  edges: JoinedGraphEdge[];
}

/**
 * Join use-case topology (`data/`, language-neutral) with role-label prose
 * (`content/docs/{lang}/*.mdx` frontmatter, per language) into plain,
 * serializable view data for the `/explore` client canvas.
 *
 * Pure over already-loaded data — no filesystem or Fumadocs import here — so
 * it unit-tests without Next. This is also where `servicesByNodeId` (a `Map`,
 * see `load-usecases.ts`) gets flattened into plain arrays: a `Map` cannot
 * cross the server/client boundary, so the conversion happens exactly once,
 * here, rather than in the page component.
 */
export function joinGraphLabels({
  useCases,
  pages,
  lang,
}: {
  useCases: readonly ResolvedUseCase[];
  pages: readonly GraphLabelsPage[];
  lang: Language;
}): JoinedUseCase[] {
  // Indexed once instead of a `pages.find(...)` per use case: `/explore` renders
  // EVERY indexable use case, so the linear scan was the one O(n x m) in this
  // path that grows with the catalog on both axes.
  const pageByDataRef = new Map(
    pages.flatMap((page) => (page.data.dataRef ? [[page.data.dataRef, page] as const] : [])),
  );

  return useCases.map(({ useCase, servicesByNodeId }) => {
    const page = pageByDataRef.get(useCase.slug);

    if (!page) {
      // Degrade, never throw: a use case can land before its localized prose
      // does. The graph still renders, just with service names as labels.
      console.warn(
        `join-graph-labels: no "${lang}" MDX page references dataRef "${useCase.slug}" — ` +
          'labels fall back to service names.',
      );
    }

    const graphLabels = page?.data.graphLabels ?? {};

    const nodes: JoinedGraphNode[] = useCase.graph.nodes.map((node) => {
      const service = servicesByNodeId.get(node.id);
      // `loadUseCases()` already guarantees every node resolves to a catalog
      // service; a miss here means that invariant broke, not a reachable
      // runtime state — fail loudly rather than render a nameless node.
      if (!service) {
        throw new Error(
          `join-graph-labels: node "${node.id}" in "${useCase.slug}" has no resolved service`,
        );
      }

      return {
        id: node.id,
        serviceId: node.serviceId,
        serviceName: service.name,
        provider: service.provider,
        // A `graphLabels` key with no matching node id is simply never read
        // here — that IS "ignored, not thrown".
        label: graphLabels[node.id] ?? service.name,
        position: node.position,
      };
    });

    const edges: JoinedGraphEdge[] = useCase.graph.edges.map((edge) => ({
      id: edge.id,
      from: edge.from,
      to: edge.to,
      protocol: edge.protocol,
      payload: edge.payload,
      citation: edge.citation,
    }));

    return {
      slug: useCase.slug,
      title: page?.data.title ?? useCase.slug,
      nodes,
      edges,
    };
  });
}
