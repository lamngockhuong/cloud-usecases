/**
 * Re-verify a use case, or refresh the recorded hash of an already-verified one.
 *
 *   pnpm gates:fix-hash                          # refresh every verified use case
 *   pnpm gates:fix-hash serverless-image-pipeline
 *
 * This is a DELIBERATE act, not an automatic repair. Gate 4 demotes a page to `draft`
 * when its content changed after verification; running this says "I have re-read the
 * vendor documentation and the claims still hold". Running it to make CI green without
 * re-reading defeats the entire verification system.
 *
 * Naming a slug explicitly is what expresses that intent, and it is the ONLY way to
 * promote a demoted page back. A bare run refreshes verified pages and refuses to
 * touch drafts — otherwise `pnpm gates:fix-hash` would silently re-verify everything
 * Gate 4 had just demoted, which is precisely the bypass this script warns against.
 */
import { writeFile } from 'node:fs/promises';
import { computeVerifiedHash } from '@/lib/schema/verified-hash';
import { isVerifiedStatus } from '@/lib/schema/verification';
import { readDataFiles } from '@/scripts/gates/read-data-files';

interface Verification extends Record<string, unknown> {
  status?: string;
  verifiedHash?: string | null;
  verifiedAt?: string | null;
  previouslyVerified?: boolean;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

async function main(): Promise<void> {
  const requested = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
  const explicit = requested.length > 0;

  const { parsed, missingDir } = await readDataFiles(process.cwd(), 'usecases');
  if (missingDir) {
    console.error(`${missingDir.file}: ${missingDir.message}`);
    process.exitCode = 1;
    return;
  }

  const targets = explicit ? parsed.filter((file) => requested.includes(file.slug)) : parsed;

  for (const slug of requested) {
    if (!targets.some((file) => file.slug === slug)) {
      console.error(`- ${slug}: no such use case in data/usecases/`);
      process.exitCode = 1;
    }
  }

  if (targets.length === 0) {
    console.log('Nothing to do.');
    return;
  }

  for (const file of targets) {
    const parsedFile = JSON.parse(file.raw) as { verification: Verification };
    const verification = parsedFile.verification;
    const status = verification.status;
    const wasVerified = isVerifiedStatus(status);

    // A never-verified draft has no verification to restore. Refusing here is the
    // point: "fix the hash" is meaningless for content nobody has checked.
    if (!wasVerified && verification.previouslyVerified !== true) {
      console.log(`- ${file.slug}: never-verified draft, nothing to re-verify (verify it first)`);
      continue;
    }

    // A demoted page can only be promoted when the slug was named explicitly.
    if (!wasVerified && !explicit) {
      console.log(
        `- ${file.slug}: demoted by Gate 4 and awaiting re-verification. ` +
          `Re-read its sources, then run: pnpm gates:fix-hash ${file.slug}`,
      );
      continue;
    }

    const hash = await computeVerifiedHash(file.slug);
    const previous = verification.verifiedHash ?? null;

    if (wasVerified && previous === hash) {
      console.log(`- ${file.slug}: already current (${hash.slice(0, 21)}…)`);
      continue;
    }

    verification.verifiedHash = hash;

    let note = '';
    if (!wasVerified) {
      // Restore to the baseline verified state. `field-tested` is deliberately NOT
      // restored automatically: it asserts a real deployment with an observed cost,
      // and re-reading documentation does not re-establish that.
      verification.status = 'doc-verified';
      verification.previouslyVerified = false;
      verification.verifiedAt = today();
      note = ' [re-verified → doc-verified; re-set field-tested by hand if it applied]';
    }

    // Two-space JSON with a trailing LF, matching how these files are hand-written.
    await writeFile(file.absolute, `${JSON.stringify(parsedFile, null, 2)}\n`, 'utf8');
    console.log(`- ${file.slug}: ${previous ?? 'null'} -> ${hash}${note}`);
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
