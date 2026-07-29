import { serviceSchema } from '@/lib/schema/service';
import { usecaseSchema } from '@/lib/schema/usecase';
import { type GateResult, ok } from '@/scripts/gates/gate-result';
import { type DataKind, readDataFiles } from '@/scripts/gates/read-data-files';
import { issueLocation } from '@/lib/data/format-issues';

/**
 * Gate 1 — Zod schema validation on every file in `data/`.
 *
 * Collects ALL errors across ALL files before returning rather than failing fast.
 * An author fixing content wants the whole list in one run; one error per run turns
 * a ten-minute fix into an afternoon.
 *
 * Runs first (with Gate 2) because a schema-invalid file makes every later gate's
 * output noise.
 */
const TARGETS: { kind: DataKind; schema: typeof serviceSchema | typeof usecaseSchema }[] = [
  { kind: 'services', schema: serviceSchema },
  { kind: 'usecases', schema: usecaseSchema },
];

export async function validateSchema(repoRoot = process.cwd()): Promise<GateResult> {
  const result = ok('Gate 1', 'schema', 'no data files found');
  let checked = 0;

  for (const { kind, schema } of TARGETS) {
    const { files, missingDir } = await readDataFiles(repoRoot, kind);
    if (missingDir) {
      result.errors.push(missingDir);
      continue;
    }

    for (const file of files) {
      checked += 1;

      if (file.parseError !== undefined) {
        result.errors.push({ file: file.relative, message: `Invalid JSON: ${file.parseError}` });
        continue;
      }

      const parseResult = schema.safeParse(file.data);
      if (parseResult.success) continue;

      for (const issue of parseResult.error.issues) {
        result.errors.push({
          file: file.relative,
          field: issueLocation(issue),
          message: issue.message,
        });
      }
    }
  }

  result.summary = `${checked} file(s) validated, ${result.errors.length} issue(s)`;
  return result;
}
