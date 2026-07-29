import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Committed cache of last-good citation checks.
 *
 * Why it is committed rather than CI-only: steady-state PR runs then probe almost
 * nothing, which keeps the gate fast enough that nobody is tempted to skip it, and
 * keeps the project from hammering vendor docs on every push. The monthly rot-check
 * ignores it entirely — that run exists precisely to ask whether the world changed.
 */
export interface CacheEntry {
  status: number;
  checkedAt: string;
}

export type LinkCache = Record<string, CacheEntry>;

export const CACHE_PATH = path.join('.cache', 'link-check.json');

export async function loadLinkCache(repoRoot: string): Promise<LinkCache> {
  try {
    return JSON.parse(await readFile(path.join(repoRoot, CACHE_PATH), 'utf8')) as LinkCache;
  } catch {
    // A missing or corrupt cache is not an error — it just means everything gets
    // probed this run.
    return {};
  }
}

export async function saveLinkCache(repoRoot: string, cache: LinkCache): Promise<void> {
  const absolute = path.join(repoRoot, CACHE_PATH);
  await mkdir(path.dirname(absolute), { recursive: true });
  // Sorted keys and a trailing newline keep the committed file diff-friendly.
  const sorted = Object.fromEntries(Object.entries(cache).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(absolute, `${JSON.stringify(sorted, null, 2)}\n`, 'utf8');
}

/** Only a cached 200 within the window counts as fresh. */
export function isCacheFresh(
  entry: CacheEntry | undefined,
  maxAgeDays: number,
  now: number,
): boolean {
  if (!entry || entry.status !== 200) return false;
  const age = now - new Date(entry.checkedAt).getTime();
  return Number.isFinite(age) && age >= 0 && age < maxAgeDays * 24 * 60 * 60 * 1000;
}
