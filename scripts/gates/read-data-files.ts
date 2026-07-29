import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Finding } from '@/scripts/gates/gate-result';

/**
 * The single definition of "how a `data/` directory is enumerated and read".
 *
 * This existed as five hand-rolled copies, and they had already diverged on the
 * case that matters most: Gate 1 reported a missing directory as an error while
 * Gates 2, 3, 4 and 6 silently returned clean. Delete `data/usecases/` and four of
 * six gates went green on an empty repo — the worst possible failure for a suite
 * whose entire job is refusing to pass unverified content.
 *
 * One reader, one answer. A missing directory is always a finding.
 *
 * Malformed JSON is reported via `parseError` rather than thrown: Gate 1 turns it
 * into an error, and every other gate skips the file so its own output does not
 * become noise on top of a problem Gate 1 already names.
 */
export type DataKind = 'services' | 'usecases';

export interface DataFile {
  /** Filename, e.g. `aws-s3.json`. */
  entry: string;
  /** Filename without the extension — the service id or use-case slug. */
  slug: string;
  /** Repo-relative path, for findings. */
  relative: string;
  absolute: string;
  /** Raw file contents, kept so callers that rewrite the file need not re-read it. */
  raw: string;
  /** Parsed JSON, or undefined when `parseError` is set. */
  data?: unknown;
  parseError?: string;
}

export interface ReadDataResult {
  files: DataFile[];
  /** Files that parsed cleanly — the common case for gates that only read. */
  parsed: DataFile[];
  /** Set when the directory itself is missing or unreadable. */
  missingDir?: Finding;
}

export async function readDataFiles(
  repoRoot: string,
  kind: DataKind,
): Promise<ReadDataResult> {
  const relativeDir = path.join('data', kind);
  const absoluteDir = path.join(repoRoot, relativeDir);

  let entries: string[];
  try {
    // `.sort()` is not cosmetic: it makes gate output deterministic, so a failing
    // run is reproducible and diffable.
    entries = (await readdir(absoluteDir)).filter((name) => name.endsWith('.json')).sort();
  } catch {
    return {
      files: [],
      parsed: [],
      missingDir: {
        file: relativeDir,
        message: `Directory is missing or unreadable. Expected ${kind} JSON files here.`,
      },
    };
  }

  const files: DataFile[] = [];

  for (const entry of entries) {
    const absolute = path.join(absoluteDir, entry);
    const file: DataFile = {
      entry,
      slug: entry.replace(/\.json$/, ''),
      relative: path.join(relativeDir, entry),
      absolute,
      raw: await readFile(absolute, 'utf8'),
    };

    try {
      file.data = JSON.parse(file.raw);
    } catch (error) {
      file.parseError = error instanceof Error ? error.message : String(error);
    }

    files.push(file);
  }

  return { files, parsed: files.filter((file) => file.parseError === undefined) };
}
