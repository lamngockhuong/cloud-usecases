/**
 * "Did you mean …?" suggestions for unresolved ids.
 *
 * Pure string utilities. They lived in `load-services.ts` only because that is where
 * they were first needed — Gate 2 then had to reach into a loader for them, which is
 * a dependency edge with no reason behind it.
 */

/** Levenshtein distance. */
export function editDistance(a: string, b: string): number {
  const cols = b.length + 1;
  let previous = Array.from({ length: cols }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j < cols; j += 1) {
      const substitutionCost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + substitutionCost);
    }
    previous = current;
  }

  return previous[cols - 1];
}

/**
 * Suggest the closest existing id.
 *
 * An invented `aws-s3-bucket` should point the author straight at `aws-s3` — the
 * difference between a useful failure and a puzzling one.
 */
export function suggestClosest(unknownId: string, candidates: readonly string[]): string {
  if (candidates.length === 0) return 'The catalog is empty.';

  const ranked = candidates
    .map((candidate) => ({ candidate, distance: editDistance(unknownId, candidate) }))
    .sort((a, b) => a.distance - b.distance);

  const best = ranked[0];
  // Beyond roughly half the id length, "closest" stops being a suggestion.
  if (best.distance > Math.max(3, Math.ceil(unknownId.length / 2))) {
    return `Known ids: ${candidates.join(', ')}`;
  }

  return `Did you mean "${best.candidate}"?`;
}
