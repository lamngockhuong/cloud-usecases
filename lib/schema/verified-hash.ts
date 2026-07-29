import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * `verifiedHash` — THE pinned definition. Implemented once, here.
 *
 * sha256 over the concatenation of:
 *   1. `data/usecases/<slug>.json`, with the `verification` object removed and
 *      all object keys sorted recursively
 *   2. `content/docs/vi/<slug>.mdx`, verbatim
 *
 * Both inputs are line-ending normalized (CRLF -> LF) BEFORE hashing.
 *
 * Why each decision:
 *
 * - **`verification` is excluded** because it contains the hash itself. Including
 *   it makes the value unstable by construction.
 * - **Keys are sorted** so that reformatting the JSON, or a tool reordering keys,
 *   does not spuriously invalidate a human's verification.
 * - **CRLF is normalized** because development is on Windows and CI is Linux.
 *   Without it the same content hashes differently in each environment and Gate 4
 *   fails on every file in CI while passing locally — presenting as a broken gate
 *   rather than a line-ending bug. `.gitattributes` handles the repo side; this
 *   handles the read side. Both are required (red-team finding #1).
 * - **VI prose only.** English is a translation; its drift is tracked separately
 *   by Gate 5 as a warning. Invalidating a human's verification because a
 *   translation lagged would punish the wrong thing.
 *
 * CI and app code MUST import this function rather than reimplement it. A second
 * implementation is a second definition, and then Gate 4 disagrees with the app.
 */

/** Normalize CRLF and lone CR to LF. */
export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

/**
 * Recursively sort object keys so serialization is canonical.
 * Arrays keep their order — order is meaningful in `nodes`, `edges`, `citations`.
 */
function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep);

  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      sorted[key] = sortKeysDeep(source[key]);
    }
    return sorted;
  }

  return value;
}

/**
 * Canonical serialization of a use case for hashing: `verification` stripped,
 * keys sorted, no incidental whitespace.
 */
export function canonicalizeUseCase(useCase: Record<string, unknown>): string {
  const withoutVerification: Record<string, unknown> = { ...useCase };
  delete withoutVerification.verification;
  return JSON.stringify(sortKeysDeep(withoutVerification));
}

export interface VerifiedHashInputs {
  /** Raw contents of `data/usecases/<slug>.json`. */
  useCaseJson: string;
  /** Raw contents of `content/docs/vi/<slug>.mdx`. */
  viProse: string;
}

/**
 * Compute the hash from already-read file contents.
 *
 * Kept separate from the filesystem so it can be unit tested directly — notably
 * the CRLF/LF equivalence test, which is the one test this project genuinely
 * cannot do without.
 */
export function computeVerifiedHashFrom({ useCaseJson, viProse }: VerifiedHashInputs): string {
  const parsed = JSON.parse(normalizeLineEndings(useCaseJson)) as Record<string, unknown>;
  const canonicalJson = canonicalizeUseCase(parsed);
  const prose = normalizeLineEndings(viProse);

  const digest = createHash('sha256')
    .update(canonicalJson, 'utf8')
    .update(prose, 'utf8')
    .digest('hex');

  return `sha256:${digest}`;
}

/** Repo-root-relative paths for a use case's two hash inputs. */
export function verifiedHashPaths(slug: string, repoRoot = process.cwd()) {
  return {
    useCasePath: path.join(repoRoot, 'data', 'usecases', `${slug}.json`),
    viProsePath: path.join(repoRoot, 'content', 'docs', 'vi', `${slug}.mdx`),
  };
}

/** Read both inputs from disk and compute the hash. */
export async function computeVerifiedHash(slug: string, repoRoot = process.cwd()): Promise<string> {
  const { useCasePath, viProsePath } = verifiedHashPaths(slug, repoRoot);

  const [useCaseJson, viProse] = await Promise.all([
    readFile(useCasePath, 'utf8'),
    readFile(viProsePath, 'utf8'),
  ]);

  return computeVerifiedHashFrom({ useCaseJson, viProse });
}

/**
 * True when a use case claims verification but its content no longer matches the
 * recorded hash. Drafts are never stale — they claim nothing.
 */
export async function isVerificationStale(slug: string, repoRoot = process.cwd()): Promise<boolean> {
  const { useCasePath } = verifiedHashPaths(slug, repoRoot);
  const raw = await readFile(useCasePath, 'utf8');
  const parsed = JSON.parse(normalizeLineEndings(raw)) as {
    verification?: { status?: string; verifiedHash?: string | null };
  };

  const recorded = parsed.verification?.verifiedHash ?? null;
  if (parsed.verification?.status === 'draft' || recorded === null) return false;

  const actual = await computeVerifiedHash(slug, repoRoot);
  return actual !== recorded;
}
