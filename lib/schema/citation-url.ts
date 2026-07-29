import { z } from 'zod';
import allowlist from '@/config/citation-allowlist.json';

/**
 * Hosts a citation may point at, from the single shared config file.
 *
 * Phase 3's Gate 3 reads the SAME file, so the schema and the CI gate can never
 * disagree about what counts as an official source.
 */
export const ALLOWED_CITATION_HOSTS: readonly string[] = allowlist.hosts;

/** True when `url` is https and its host is on the allowlist. */
export function isAllowedCitation(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:') return false;

  // Exact host match only — no suffix matching. `docs.aws.amazon.com.evil.test`
  // must not pass because it ends with an allowed string.
  return ALLOWED_CITATION_HOSTS.includes(parsed.hostname);
}

/**
 * A citation URL: `https://`, on an official vendor domain.
 *
 * Defined ONCE and referenced from every field that carries a factual claim.
 * Two reasons that matters:
 *
 * 1. Security — it is the anti-link-farm control. Without it a later outside PR
 *    could inject attacker-controlled links into content the site presents as
 *    authoritative.
 * 2. Anti-hallucination — a fabricated domain fails offline, with no network
 *    call, before the link-checker even runs.
 *
 * Uses Zod 4's top-level `z.url()`. The chained `z.string().url()` form is
 * deprecated in Zod 4 and would emit a deprecation warning on nearly every field
 * in this schema, since almost every field carries a citation.
 */
export const citationUrlSchema = z.url().superRefine((value, ctx) => {
  if (isAllowedCitation(value)) return;

  // `superRefine` rather than `refine` because Zod 4's `refine` takes a static
  // message, and naming the offending URL is the difference between a fixable
  // error and a puzzle.
  ctx.addIssue({
    code: 'custom',
    message:
      `Citation must be https:// on an official vendor domain. Got "${value}". ` +
      `Allowed hosts: ${ALLOWED_CITATION_HOSTS.join(', ')}. ` +
      `If this is a legitimate new vendor doc host, add it to config/citation-allowlist.json in the same PR.`,
  });
});

export type CitationUrl = z.infer<typeof citationUrlSchema>;
