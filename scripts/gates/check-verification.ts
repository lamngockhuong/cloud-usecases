import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { computeVerifiedHashFrom } from '@/lib/schema/verified-hash';
import { isVerifiedStatus } from '@/lib/schema/verification';
import { type GateResult, ok } from '@/scripts/gates/gate-result';
import { readDataFiles } from '@/scripts/gates/read-data-files';

/**
 * Gate 4 — `verifiedHash` still matches the content.
 *
 * On mismatch this gate REWRITES the file: `status: draft`, `verifiedHash: null`,
 * `previouslyVerified: true`. Auto-demotion rather than a bare failure is
 * deliberate — it leaves the repo in a consistent state and makes the mechanism
 * self-evident the first time it fires. A human verified specific words; those words
 * changed, so the tick no longer applies.
 *
 * `previouslyVerified: true` is what keeps this gate from deadlocking with Gate 6.
 * Without it, fixing a typo on two verified pages could push the draft count past the
 * ratio and make the typo fix itself unmergeable. See red-team finding #3.
 *
 * Recovery is `pnpm gates:fix-hash <slug>` — but only AFTER re-reading the sources.
 * Running it to turn CI green without re-verifying defeats the whole system.
 */
interface RawUseCase {
  verification?: {
    status?: string;
    verifiedHash?: string | null;
  };
}

export interface CheckVerificationOptions {
  /** When false, report the mismatch but do not rewrite the file. CI sets this. */
  autoDemote?: boolean;
  repoRoot?: string;
}

export async function checkVerification(
  options: CheckVerificationOptions = {},
): Promise<GateResult> {
  const { autoDemote = true, repoRoot = process.cwd() } = options;
  const result = ok('Gate 4', 'verification', 'no use cases found');

  const { parsed, missingDir } = await readDataFiles(repoRoot, 'usecases');
  if (missingDir) {
    result.errors.push(missingDir);
    return result;
  }

  let verified = 0;
  let mismatched = 0;

  for (const file of parsed) {
    const verification = (file.data as RawUseCase).verification;
    if (!isVerifiedStatus(verification?.status)) continue;

    verified += 1;
    const recorded = verification?.verifiedHash ?? null;

    // Reuse the raw JSON the reader already gave us rather than re-reading the file,
    // which is why this uses the pure `…From` variant of the hash helper.
    let actual: string;
    try {
      const viProse = await readFile(
        path.join(repoRoot, 'content', 'docs', 'vi', `${file.slug}.mdx`),
        'utf8',
      );
      actual = computeVerifiedHashFrom({ useCaseJson: file.raw, viProse });
    } catch (error) {
      result.errors.push({
        file: file.relative,
        field: 'verification.verifiedHash',
        message:
          `Cannot compute the hash: ${error instanceof Error ? error.message : String(error)}. ` +
          `A verified use case needs Vietnamese prose at content/docs/vi/${file.slug}.mdx.`,
      });
      continue;
    }

    if (recorded === actual) continue;

    mismatched += 1;

    if (autoDemote) {
      const mutated = JSON.parse(file.raw) as { verification: Record<string, unknown> };
      mutated.verification.status = 'draft';
      mutated.verification.verifiedHash = null;
      mutated.verification.previouslyVerified = true;

      await writeFile(file.absolute, `${JSON.stringify(mutated, null, 2)}\n`, 'utf8');
    }

    result.errors.push({
      file: file.relative,
      field: 'verification.verifiedHash',
      message:
        `Content changed after verification, so the "${verification?.status}" tick was dropped` +
        `${autoDemote ? ' and this file has been rewritten to status "draft"' : ''}.\n` +
        `      recorded: ${recorded ?? 'null'}\n` +
        `      actual:   ${actual}\n` +
        `      The hash covers the use-case JSON plus content/docs/vi/${file.slug}.mdx.\n` +
        `      Re-read the cited sources, confirm the claims still hold, then run: pnpm gates:fix-hash ${file.slug}`,
    });
  }

  // Word the summary from what actually happened on disk — claiming a demotion that
  // did not occur (CI runs with --no-demote) would be misreporting.
  const outcome = autoDemote ? 'demoted to draft' : 'stale (not rewritten)';
  result.summary = `${verified} verified use case(s), ${mismatched} ${outcome}`;
  return result;
}
