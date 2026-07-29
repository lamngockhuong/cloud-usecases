import type { z } from 'zod';

/**
 * Where in a file an issue occurred, e.g. `equivalents.0.caveat`.
 *
 * Defined once because two consumers need it in different shapes: `formatZodIssues`
 * joins issues into one message for a thrown loader error, while Gate 1 needs one
 * `Finding` per issue. Both must name the location identically or the same problem
 * reads differently depending on which path surfaced it.
 */
export function issueLocation(issue: z.core.$ZodIssue): string {
  return issue.path.length > 0 ? issue.path.join('.') : '(root)';
}

/**
 * Render Zod issues as `field · message` lines.
 *
 * Every failure message must name the offending field and value — never a bare
 * stack trace. An author fixing content should not have to read a schema to
 * understand what went wrong.
 */
export function formatZodIssues(issues: readonly z.core.$ZodIssue[]): string {
  return issues.map((issue) => `  · ${issueLocation(issue)}: ${issue.message}`).join('\n');
}
