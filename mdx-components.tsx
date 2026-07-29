import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';

/**
 * Components available to every MDX prose file.
 *
 * Phase 4 adds the graph and catalog components here (`<UseCaseGraph />`,
 * `<ServiceCard />`) so prose can embed them without importing per file.
 */
export function getMDXComponents(components?: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    ...components,
  };
}
