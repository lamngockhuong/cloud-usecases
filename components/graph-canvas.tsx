'use client';

import { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react';
// xyflow ships its own stylesheet; Tailwind 4 does not scan node_modules, so
// without this import the canvas renders completely unstyled (same class of
// fix as the `@source` line in app/globals.css for Fumadocs).
import '@xyflow/react/dist/style.css';
import { providerColorVar } from '@/lib/provider-color';
import type { Language } from '@/lib/i18n';
import { shellCopy } from '@/lib/shell-copy';
import type { JoinedGraphEdge, JoinedGraphNode } from '@/lib/data/join-graph-labels';
import { GraphNodeCard, type GraphConnection } from '@/components/graph-node-card';

type GraphFlowNode = Node<{ joined: JoinedGraphNode }, 'graphNode'>;

/**
 * Custom node renderer: role label, service name, and a provider-coloured
 * border. The colour reads `--color-provider-${provider}` at RUNTIME via
 * inline `style` — the same technique `ProviderBadge` uses, and for the same
 * reason: a template-built class name (`border-provider-${provider}`) is
 * invisible to Tailwind's scanner and would render every node uncoloured.
 *
 * `w-graph-node-w` / `rounded-graph-node` are the tokens phase 01 reserved for
 * this graph in `app/globals.css`.
 */
function GraphNodeRenderer({ data }: NodeProps<GraphFlowNode>) {
  const { joined } = data;
  return (
    <div
      className="w-graph-node-w rounded-graph-node border-2 bg-fd-background px-3 py-2 text-sm shadow-sm"
      style={{ borderColor: providerColorVar(joined.provider) }}
    >
      <Handle type="target" position={Position.Left} />
      <p className="font-medium">{joined.label}</p>
      <p className="mt-0.5 text-xs text-fd-muted-foreground">{joined.serviceName}</p>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

// Module-level constant: xyflow warns (and re-mounts every node type) if
// `nodeTypes` is a new object identity on every render.
const nodeTypes = { graphNode: GraphNodeRenderer };

/**
 * Renders one use case's architecture as an interactive graph. Receives only
 * plain, already-joined view data — no Fumadocs page, no `Map`, no data
 * lookups here.
 */
export function GraphCanvas({
  nodes: joinedNodes,
  edges: joinedEdges,
  lang,
}: {
  nodes: JoinedGraphNode[];
  edges: JoinedGraphEdge[];
  lang: Language;
}) {
  const copy = shellCopy(lang);

  const initialNodes = useMemo<GraphFlowNode[]>(
    () =>
      joinedNodes.map((joined) => ({
        id: joined.id,
        type: 'graphNode',
        position: joined.position,
        data: { joined },
      })),
    [joinedNodes],
  );

  const initialEdges = useMemo<Edge[]>(
    () =>
      joinedEdges.map((joined) => ({
        id: joined.id,
        source: joined.from,
        target: joined.to,
        label: joined.protocol,
      })),
    [joinedEdges],
  );

  // `useNodesState`/`useEdgesState` (not a plain memoized array) is required
  // here, not a style choice: React Flow's own selection handling (both mouse
  // click AND keyboard Enter/Space) works by computing a "selection changed"
  // diff and calling `onNodesChange` with it — a `nodes` prop with no
  // `onNodesChange` has nowhere to write that diff back to, so clicking a
  // node would silently never mark it selected. These two hooks wire that
  // round trip for free.
  const [nodes, , onNodesChange] = useNodesState(initialNodes);
  const [edges, , onEdgesChange] = useEdgesState(initialEdges);

  // `nodes[].selected` is now live (see the `useNodesState` comment above) for
  // BOTH a mouse click and a keyboard selection (Enter/Space on a focused,
  // Tab-reached node) — xyflow drives the same selection state for either
  // input, so reading it here is what keeps the detail card reachable from
  // the keyboard (requirement 6).
  const selectedId = useMemo(() => nodes.find((node) => node.selected)?.id ?? null, [nodes]);
  const selectedNode = joinedNodes.find((node) => node.id === selectedId) ?? null;

  // Edges touching the selected node, keyed by NODE id on both ends — never
  // `serviceId`, which the same node-card would get wrong if two nodes on the
  // graph share one service (usecase.ts:23).
  const connections: GraphConnection[] = selectedNode
    ? joinedEdges.flatMap((edge): GraphConnection[] => {
        if (edge.from === selectedNode.id) {
          const otherNode = joinedNodes.find((node) => node.id === edge.to);
          return otherNode ? [{ edge, direction: 'out', otherNode }] : [];
        }
        if (edge.to === selectedNode.id) {
          const otherNode = joinedNodes.find((node) => node.id === edge.from);
          return otherNode ? [{ edge, direction: 'in', otherNode }] : [];
        }
        return [];
      })
    : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      {/* Explicit height (requirement 10) — ReactFlow measures its container
          rather than sizing itself, so with no height it collapses to zero. */}
      <div className="h-[32rem] w-full rounded-lg border border-fd-border">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          fitView
          // Plain mouse-wheel scrolls the PAGE, instead of the canvas
          // swallowing the gesture to zoom. Pinch-to-zoom (zoomOnPinch,
          // default true) and button/keyboard zoom via <Controls> still
          // work — only the "wheel while hovering the canvas" capture is
          // disabled, the same "don't trap the user's scroll" concern
          // requirement 6 raises for touch, applied to wheel input too.
          zoomOnScroll={false}
          panOnScroll={false}
          aria-label={copy.explore.graphLabel}
        >
          <Background />
          <Controls />
        </ReactFlow>
      </div>

      {selectedNode ? (
        <GraphNodeCard node={selectedNode} connections={connections} lang={lang} />
      ) : (
        <aside className="rounded-lg border border-dashed border-fd-border p-6 text-sm text-fd-muted-foreground">
          {copy.explore.selectNode}
        </aside>
      )}
    </div>
  );
}
