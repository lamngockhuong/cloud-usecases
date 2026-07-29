/**
 * Shared result shape for the six gates.
 *
 * A gate returns findings rather than calling `process.exit` itself, so
 * `run-all.ts` can aggregate warnings across gates and short-circuit on the first
 * HARD failure while still reporting everything it learned.
 */

export interface Finding {
  /** Repo-relative path of the offending file, or a description when not file-scoped. */
  file: string;
  /** Field path within the file, when applicable. */
  field?: string;
  message: string;
}

export interface GateResult {
  gate: string;
  title: string;
  /** Hard failures — these fail the build. */
  errors: Finding[];
  /** Advisory only — reported, never blocking. */
  warnings: Finding[];
  /** One-line summary of what was checked, shown even on success. */
  summary: string;
}

export function ok(gate: string, title: string, summary: string): GateResult {
  return { gate, title, summary, errors: [], warnings: [] };
}

/**
 * Render one finding. Used for BOTH errors and warnings — the finding-location format
 * is the gates' whole UX contract ("every failure names file and field"), so it must
 * have exactly one definition or the two kinds drift apart in the same output block.
 */
function formatFinding({ file, field, message }: Finding, mark = ' '): string {
  const location = field ? `${file} · ${field}` : file;
  return `    ${mark} ${location}\n      ${message}`;
}

/**
 * Print one gate's outcome.
 *
 * Every failure names the offending file, field and value — never a bare stack
 * trace. An author fixing content should not have to read a gate's source to
 * understand what it objected to.
 */
export function reportGate(result: GateResult): void {
  const { gate, title, errors, warnings, summary } = result;
  const mark = errors.length > 0 ? '✗' : warnings.length > 0 ? '!' : '✓';

  console.log(`  ${mark} ${gate} ${title} — ${summary}`);

  for (const warning of warnings) console.log(formatFinding(warning, '⚠'));
  for (const error of errors) console.log(formatFinding(error, '✗'));
}
