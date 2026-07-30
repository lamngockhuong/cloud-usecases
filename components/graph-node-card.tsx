import Link from 'next/link';
import type { Language } from '@/lib/i18n';
import { shellCopy } from '@/lib/shell-copy';
import { ProviderBadge } from '@/components/provider-badge';
import { CitationLink } from '@/components/citation-link';
import type { JoinedGraphEdge, JoinedGraphNode } from '@/lib/data/join-graph-labels';

/** One edge touching the selected node, with the node at its OTHER end already resolved. */
export interface GraphConnection {
  edge: JoinedGraphEdge;
  direction: 'in' | 'out';
  otherNode: JoinedGraphNode;
}

/**
 * Detail panel for whichever node is selected on the `/explore` canvas — the
 * service behind the node, a link into the catalog, and every edge touching
 * it with its mandatory citation (requirement 5: protocol, payload AND
 * citation must all be reachable, not just the protocol shown on the edge).
 *
 * Plain view props only (no fumadocs/loader types) so it renders the same
 * whether its parent is server- or client-rendered.
 */
export function GraphNodeCard({
  node,
  connections,
  lang,
}: {
  node: JoinedGraphNode;
  connections: GraphConnection[];
  lang: Language;
}) {
  const copy = shellCopy(lang);

  return (
    <aside className="rounded-lg border border-fd-border p-6" aria-live="polite">
      <div className="flex items-center gap-3">
        <ProviderBadge provider={node.provider} />
        <span className="text-sm text-fd-muted-foreground">{node.serviceName}</span>
      </div>
      <h2 className="mt-2 text-xl font-semibold">{node.label}</h2>
      <p className="mt-1 text-xs uppercase tracking-wide text-fd-muted-foreground">{copy.explore.role}</p>

      <Link
        href={`/${lang}/services/${node.serviceId}`}
        className="mt-4 inline-block text-sm font-medium text-fd-primary underline decoration-dotted underline-offset-2 hover:decoration-solid"
      >
        {copy.explore.viewInCatalog}
      </Link>

      <section className="mt-6">
        <h3 className="text-sm font-semibold">{copy.explore.connections}</h3>
        {connections.length > 0 && (
          <ul className="mt-3 space-y-4">
            {connections.map(({ edge, direction, otherNode }) => (
              <li key={edge.id} className="rounded-md border border-fd-border p-3 text-sm">
                <p className="font-medium">
                  {direction === 'out' ? '→' : '←'} {otherNode.label}
                </p>
                <p className="mt-1 text-fd-muted-foreground">
                  {copy.explore.protocol}: {edge.protocol}
                </p>
                <p className="mt-1 text-fd-muted-foreground">
                  {copy.explore.payload}: {edge.payload}
                </p>
                <div className="mt-2">
                  <CitationLink href={edge.citation} lang={lang} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
