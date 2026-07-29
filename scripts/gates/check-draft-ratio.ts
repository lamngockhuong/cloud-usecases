import { isVerifiedStatus } from '@/lib/schema/verification';
import { type GateResult, ok } from '@/scripts/gates/gate-result';
import { readDataFiles } from '@/scripts/gates/read-data-files';
import policy from '@/config/content-policy.json';

/**
 * Gate 6 — `draft <= 2 x verified`.
 *
 * A social mechanism implemented as code. The human verifier is the bottleneck, and
 * this is what stops the AI pipeline outrunning them and burying the site in
 * unverified pages. It only works if the ratio is respected rather than raised, which
 * is why it reads a committed config file — changing it shows up as a reviewable diff,
 * never an env var or a flag.
 *
 * CRITICAL: only **never-verified** drafts count toward the numerator.
 *
 * Drafts flagged `previouslyVerified: true` were auto-demoted by Gate 4 because their
 * content changed — they are edits in flight, not backlog. Counting them would create
 * a deadlock: fix a typo on two verified pages, Gate 4 demotes both, the ratio trips,
 * and the typo fix itself becomes unmergeable. The brake would fire on exactly the
 * behaviour it should encourage. See red-team finding #3.
 */
interface RawUseCase {
  verification?: {
    status?: string;
    previouslyVerified?: boolean;
  };
}

export async function checkDraftRatio(repoRoot = process.cwd()): Promise<GateResult> {
  const result = ok('Gate 6', 'draft ratio', 'no use cases found');

  const { parsed, missingDir } = await readDataFiles(repoRoot, 'usecases');
  if (missingDir) {
    result.errors.push(missingDir);
    return result;
  }

  const neverVerifiedDrafts: string[] = [];
  const awaitingReverification: string[] = [];
  let verifiedCount = 0;

  for (const { relative, data } of parsed) {
    const verification = (data as RawUseCase).verification;
    const status = verification?.status;

    if (isVerifiedStatus(status)) {
      verifiedCount += 1;
      continue;
    }

    if (status !== 'draft') continue;

    if (verification?.previouslyVerified === true) awaitingReverification.push(relative);
    else neverVerifiedDrafts.push(relative);
  }

  const ratio = policy.maxDraftToVerifiedRatio;
  const allowed = ratio * verifiedCount;

  // Warn, never block, on edits in flight.
  for (const file of awaitingReverification) {
    result.warnings.push({
      file,
      message:
        'Auto-demoted by Gate 4 and awaiting re-verification. Excluded from the ratio ' +
        '(these are edits in flight, not backlog), so it never blocks a merge.',
    });
  }

  if (neverVerifiedDrafts.length > allowed) {
    const excess = neverVerifiedDrafts.length - allowed;
    const needed = Math.ceil(excess / ratio);

    result.errors.push({
      file: 'data/usecases/',
      field: `maxDraftToVerifiedRatio=${ratio}`,
      message:
        `${neverVerifiedDrafts.length} never-verified draft(s) against ${verifiedCount} verified — ` +
        `the limit is ${allowed}.\n` +
        `      Verify ${needed} more use case(s) to unblock, or remove ${excess} draft(s).\n` +
        `      Drafts counted: ${neverVerifiedDrafts.join(', ')}\n` +
        `      Raising maxDraftToVerifiedRatio in config/content-policy.json would also pass — ` +
        `but that number IS the brake, and this failure is it working.`,
    });
  }

  result.summary =
    `${verifiedCount} verified, ${neverVerifiedDrafts.length}/${allowed} never-verified draft(s)` +
    (awaitingReverification.length > 0
      ? `, ${awaitingReverification.length} awaiting re-verification (excluded)`
      : '');
  return result;
}
