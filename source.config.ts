import { defineConfig, defineDocs, frontmatterSchema } from 'fumadocs-mdx/config';
import { z } from 'zod';

/**
 * MDX content configuration.
 *
 * `content/docs/` holds PROSE ONLY, split per language by directory
 * (`content/docs/vi/`, `content/docs/en/`) to match `parser: 'dir'` in lib/i18n.ts.
 *
 * Facts, graph topology, cost and verification state live in `data/` and are
 * language-neutral — editing a graph or a cost table must never create
 * translation debt. The only per-language exception is `graphLabels`: node role
 * labels are prose, so they belong in frontmatter rather than in `data/`.
 */
export const docs = defineDocs({
  dir: 'content/docs',
  docs: {
    schema: frontmatterSchema.extend({
      /**
       * Slug of the use case in `data/usecases/<dataRef>.json` this prose
       * describes.
       *
       * OPTIONAL, and only because the docs root (`content/docs/{lang}/index.mdx`)
       * is a landing page listing the use cases rather than a use case itself.
       * Every other page must set it. Phase 3 enforces the real invariant, which
       * a per-file schema cannot see: a `dataRef` must resolve to a use case in
       * `data/`, and every use case in `data/` must have Vietnamese prose.
       */
      dataRef: z.string().min(1).optional(),
      /**
       * Node id → human role label, e.g. `{ n1: 'Nguồn upload' }`.
       *
       * Keys must match `graph.nodes[].id` in the referenced use-case JSON. Role
       * labels are the one piece of graph information that IS prose, which is why
       * they live here per-language instead of in `data/`.
       */
      graphLabels: z.record(z.string(), z.string()).default({}),
    }),
  },
});

export default defineConfig();
