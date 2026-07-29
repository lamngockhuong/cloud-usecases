import { validateSchema } from '@/scripts/gates/validate-schema';
import { resolveServiceRefs } from '@/scripts/gates/resolve-service-refs';
import { checkCitations } from '@/scripts/gates/check-citations';
import { checkVerification } from '@/scripts/gates/check-verification';
import { checkI18nDrift } from '@/scripts/gates/check-i18n-drift';
import { checkDraftRatio } from '@/scripts/gates/check-draft-ratio';
import { type GateResult, reportGate } from '@/scripts/gates/gate-result';

/**
 * Gate orchestrator. Used by `pnpm gates` locally and by CI.
 *
 * Flags:
 *   --offline      allowlist only, no network (fast local loop)
 *   --no-cache     ignore the link-check cache (the monthly rot-check uses this)
 *   --rot-check    only gates 3 and 4, cache bypassed
 *   --no-demote    report hash mismatches without rewriting files
 *
 * Order matters. Gates 1 and 2 run first because a schema-invalid or
 * unresolved-reference file makes every later gate's output noise. The run
 * short-circuits after the structural gates so an author fixes the shape of the data
 * before being told about its citations.
 */
interface Options {
  offline: boolean;
  noCache: boolean;
  rotCheck: boolean;
  autoDemote: boolean;
}

function parseArgs(argv: string[]): Options {
  return {
    offline: argv.includes('--offline'),
    noCache: argv.includes('--no-cache') || argv.includes('--rot-check'),
    rotCheck: argv.includes('--rot-check'),
    autoDemote: !argv.includes('--no-demote'),
  };
}

function summarize(results: GateResult[]): { errors: number; warnings: number } {
  return results.reduce(
    (totals, result) => ({
      errors: totals.errors + result.errors.length,
      warnings: totals.warnings + result.warnings.length,
    }),
    { errors: 0, warnings: 0 },
  );
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const started = Date.now();
  const results: GateResult[] = [];

  const mode = options.rotCheck ? 'rot-check (gates 3 & 4)' : options.offline ? 'offline' : 'full';
  console.log(`\n⚒ Content truth gates — ${mode}\n`);

  if (options.rotCheck) {
    // The monthly sweep: has the outside world changed under us?
    results.push(await checkCitations({ ignoreCache: true }));
    results.push(await checkVerification({ autoDemote: options.autoDemote }));
  } else {
    // Structural gates first — everything downstream reads their output as noise if
    // the data does not even have the right shape. They touch disjoint inputs and
    // neither writes, so they run concurrently.
    const structural = await Promise.all([validateSchema(), resolveServiceRefs()]);
    results.push(...structural);

    const structuralErrors = summarize(structural).errors;
    if (structuralErrors > 0) {
      structural.forEach(reportGate);
      console.log(
        `\n✗ ${structuralErrors} structural error(s). Fix the shape of the data first — ` +
          `the remaining gates would only add noise.\n`,
      );
      process.exitCode = 1;
      return;
    }

    // Gates 3 and 5 are independent of everything else. Gate 4 may REWRITE
    // data/usecases/*.json on auto-demote and Gate 6 reads the `previouslyVerified`
    // flag that rewrite sets, so 4 must finish before 6 — but that chain can still
    // overlap 3 and 5.
    const verificationChain = async () => {
      const gate4 = await checkVerification({ autoDemote: options.autoDemote });
      const gate6 = await checkDraftRatio();
      return [gate4, gate6];
    };

    const [citations, drift, chain] = await Promise.all([
      checkCitations({ ignoreCache: options.noCache, offlineOnly: options.offline }),
      checkI18nDrift(),
      verificationChain(),
    ]);

    // Pushed in gate order rather than completion order so the report reads 3,4,5,6.
    results.push(citations, chain[0], drift, chain[1]);
  }

  results.forEach(reportGate);

  const { errors, warnings } = summarize(results);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);

  console.log('');
  if (errors > 0) {
    console.log(`✗ ${errors} error(s), ${warnings} warning(s) in ${seconds}s\n`);
    process.exitCode = 1;
    return;
  }

  console.log(`✓ all gates passed — ${warnings} warning(s) in ${seconds}s\n`);
}

main().catch((error: unknown) => {
  console.error('\nGate runner crashed:');
  console.error(error);
  process.exitCode = 1;
});
