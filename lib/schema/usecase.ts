import { z } from 'zod';
import { citationUrlSchema } from '@/lib/schema/citation-url';
import { providerSchema, serviceIdSchema } from '@/lib/schema/service';
import { provenanceSchema } from '@/lib/schema/provenance';
import { verificationSchema } from '@/lib/schema/verification';

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export const difficultySchema = z.enum(DIFFICULTIES);

/** Slug: kebab-case. Also a filesystem and URL segment, so it is constrained. */
export const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Slug must be kebab-case, e.g. "serverless-image-pipeline"');

/**
 * A graph node — one instance of a catalogued service in this architecture.
 *
 * `serviceId` must resolve in the catalog. That constraint is the single most
 * important anti-hallucination mechanism in the project: a model cannot invent
 * "aws-magic-resizer" because there is no catalog entry to point at, and the
 * reference is checked at load time and again by Gate 2.
 *
 * The SAME `serviceId` may appear on several nodes — two S3 buckets with different
 * roles is a normal and instructive shape. Node ids are what must be unique.
 *
 * No label here: role labels are prose and live in the per-language MDX
 * frontmatter as `graphLabels`, keyed by node id.
 */
export const graphNodeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'Node id must be lowercase alphanumeric/hyphen, e.g. "n1"'),
  serviceId: serviceIdSchema,
  position: z.object({ x: z.number(), y: z.number() }),
});

/**
 * A graph edge — a real integration between two nodes.
 *
 * `citation` is mandatory. "S3 can trigger Lambda directly" is a factual
 * integration claim, and exactly the kind of thing a model states confidently and
 * wrongly. Citing edges as well as services closes the largest remaining
 * hallucination surface.
 */
export const graphEdgeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, 'Edge id must be lowercase alphanumeric/hyphen, e.g. "e1"'),
  from: z.string().min(1),
  to: z.string().min(1),
  /** Transport or mechanism, e.g. "S3 Event Notification". */
  protocol: z.string().min(1),
  /** What actually travels, e.g. "s3:ObjectCreated:Put". */
  payload: z.string().min(1),
  citation: citationUrlSchema,
});

export const costSchema = z.object({
  /** The assumptions the estimate rests on. Without these the number is noise. */
  assumptions: z.string().min(1),
  monthlyEstimateUsd: z.number().nonnegative(),
  citation: citationUrlSchema,
});

export const usecaseSchema = z
  .object({
    slug: slugSchema,
    provider: providerSchema,
    difficulty: difficultySchema,
    tags: z.array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)).min(1),
    graph: z.object({
      nodes: z.array(graphNodeSchema).min(2, 'A graph with fewer than two nodes is not an architecture'),
      edges: z.array(graphEdgeSchema).min(1),
    }),
    cost: costSchema,
    /** Optional IaC. Contributions welcome as plain PRs; never required. */
    iac: z
      .object({
        terraform: z.string().min(1).nullable().default(null),
        citation: citationUrlSchema.nullable().default(null),
      })
      .nullable()
      .default(null),
    provenance: provenanceSchema,
    verification: verificationSchema,
  })
  .superRefine((value, ctx) => {
    const { nodes, edges } = value.graph;

    // Node ids unique — duplicates make edge endpoints ambiguous.
    const nodeIds = new Set<string>();
    for (const [index, node] of nodes.entries()) {
      if (nodeIds.has(node.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['graph', 'nodes', index, 'id'],
          message: `Duplicate node id "${node.id}"`,
        });
      }
      nodeIds.add(node.id);
    }

    // Edge ids unique.
    const edgeIds = new Set<string>();
    for (const [index, edge] of edges.entries()) {
      if (edgeIds.has(edge.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['graph', 'edges', index, 'id'],
          message: `Duplicate edge id "${edge.id}"`,
        });
      }
      edgeIds.add(edge.id);
    }

    // Referential integrity: every endpoint must be a declared node. Cross-FILE
    // serviceId resolution is deliberately NOT here — it needs the catalog, so it
    // lives in load-usecases.ts and Gate 2.
    for (const [index, edge] of edges.entries()) {
      for (const end of ['from', 'to'] as const) {
        if (!nodeIds.has(edge[end])) {
          ctx.addIssue({
            code: 'custom',
            path: ['graph', 'edges', index, end],
            message: `Edge "${edge.id}" ${end} references unknown node "${edge[end]}". Declared nodes: ${[...nodeIds].join(', ')}`,
          });
        }
      }
    }

    // A self-loop is almost always a modelling mistake, and S3 -> Lambda -> same
    // bucket is a documented infinite-invocation trap.
    for (const [index, edge] of edges.entries()) {
      if (edge.from === edge.to) {
        ctx.addIssue({
          code: 'custom',
          path: ['graph', 'edges', index],
          message: `Edge "${edge.id}" connects node "${edge.from}" to itself`,
        });
      }
    }

    // Every node must be connected. An orphan node renders as a floating box with
    // no explanation, which reads as a rendering bug.
    const connected = new Set(edges.flatMap((edge) => [edge.from, edge.to]));
    for (const [index, node] of nodes.entries()) {
      if (!connected.has(node.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['graph', 'nodes', index, 'id'],
          message: `Node "${node.id}" has no edges — it would render as a floating box with no role`,
        });
      }
    }
  });

export type UseCase = z.infer<typeof usecaseSchema>;
export type GraphNode = z.infer<typeof graphNodeSchema>;
export type GraphEdge = z.infer<typeof graphEdgeSchema>;
