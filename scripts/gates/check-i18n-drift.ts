import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { type GateResult, ok } from '@/scripts/gates/gate-result';

const run = promisify(execFile);

/**
 * Gate 5 — translation drift. WARN ONLY, never blocking.
 *
 * Vietnamese is the source; English is the translation. When VI is edited and EN is
 * not, EN silently becomes wrong.
 *
 * This never hard-fails, on purpose. Blocking merges on translation lag is how
 * bilingual repos stop getting edits at all: the cost of a small VI fix rises to
 * include a translation pass, so people stop making small fixes. A warning keeps the
 * information visible without taxing every edit.
 *
 * Note this is NOT the `verifiedHash` mechanism — that covers VI prose only,
 * deliberately, so a lagging translation never invalidates a human's verification.
 *
 * PERFORMANCE: one `git log` for the whole tree, not two per file pair. Process spawn
 * dominates everything else here (~150 ms), so the per-pair approach cost ~180 ms per
 * use case — which at 50 use cases would have turned a 0.3 s gate run into ~9 s and
 * quietly destroyed the "fast enough that nobody skips it" property the suite relies
 * on. This version is flat regardless of corpus size.
 */
const CONTENT_DIR = path.posix.join('content', 'docs');

/**
 * Last-commit epoch for every path under `content/docs`, from a single git call.
 *
 * `--name-only` with a `%ct` format emits each commit's timestamp followed by the
 * paths it touched. Walking newest-first, the first time a path appears is its last
 * commit — so `set`-if-absent gives the same answer as one `git log -1` per file.
 */
async function lastCommitEpochs(repoRoot: string): Promise<Map<string, number>> {
  const epochs = new Map<string, number>();

  let stdout: string;
  try {
    ({ stdout } = await run(
      'git',
      ['log', '--format=%ct', '--name-only', '--no-renames', '--', CONTENT_DIR],
      { cwd: repoRoot, maxBuffer: 32 * 1024 * 1024 },
    ));
  } catch {
    // No git history (or no git) — nothing to compare. Not a finding.
    return epochs;
  }

  let current: number | null = null;
  for (const line of stdout.split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '') continue;

    if (/^\d+$/.test(trimmed)) {
      current = Number.parseInt(trimmed, 10);
      continue;
    }

    if (current !== null && !epochs.has(trimmed)) epochs.set(trimmed, current);
  }

  return epochs;
}

async function listMdx(absolute: string): Promise<string[]> {
  try {
    return (await readdir(absolute)).filter((name) => name.endsWith('.mdx')).sort();
  } catch {
    return [];
  }
}

export async function checkI18nDrift(repoRoot = process.cwd()): Promise<GateResult> {
  const result = ok('Gate 5', 'i18n drift', 'no Vietnamese prose found');

  const viEntries = await listMdx(path.join(repoRoot, 'content', 'docs', 'vi'));
  if (viEntries.length === 0) return result;

  // One readdir instead of an `access()` per file.
  const enEntries = new Set(await listMdx(path.join(repoRoot, 'content', 'docs', 'en')));
  const epochs = await lastCommitEpochs(repoRoot);

  let compared = 0;
  let untracked = 0;

  for (const entry of viEntries) {
    const viRelative = path.posix.join(CONTENT_DIR, 'vi', entry);
    const enRelative = path.posix.join(CONTENT_DIR, 'en', entry);

    if (!enEntries.has(entry)) {
      result.warnings.push({
        file: enRelative,
        message: `Missing English translation for ${viRelative}. The page will fall back to Vietnamese.`,
      });
      continue;
    }

    const viEpoch = epochs.get(viRelative);
    const enEpoch = epochs.get(enRelative);

    // Not yet committed — nothing to compare. Common while authoring, and not drift.
    if (viEpoch === undefined || enEpoch === undefined) {
      untracked += 1;
      continue;
    }

    compared += 1;
    if (enEpoch >= viEpoch) continue;

    const days = Math.floor((viEpoch - enEpoch) / 86_400);
    result.warnings.push({
      file: enRelative,
      message:
        `English is ${days} day(s) behind ${viRelative} by last-commit time. ` +
        `Re-read the Vietnamese changes and update the translation.`,
    });
  }

  const untrackedNote = untracked > 0 ? `, ${untracked} not yet committed` : '';
  result.summary = `${compared} pair(s) compared${untrackedNote}, ${result.warnings.length} warning(s)`;
  return result;
}
