import { ALLOWED_CITATION_HOSTS, isAllowedCitation } from '@/lib/schema/citation-url';
import { type CitationRef, collectCitations, groupByUrl } from '@/scripts/gates/collect-citations';
import { type GateResult, ok } from '@/scripts/gates/gate-result';
import { isCacheFresh, loadLinkCache, saveLinkCache } from '@/scripts/gates/link-cache';
import { probePool } from '@/scripts/gates/probe-pool';
import { isSoftNotFound, probeUrl } from '@/scripts/gates/probe-url';
import policy from '@/config/content-policy.json';

/**
 * Gate 3 — citation allowlist plus reachability.
 *
 * The highest-leverage gate in the project and nearly free. It catches invented
 * citations now, and vendor doc rot months later — the failure that would otherwise
 * erode reader trust silently.
 *
 * Three checks, in order of cost:
 *
 * 1. **Allowlist** — offline, HARD fail. Catches invented domains, and is the
 *    anti-link-farm security control.
 * 2. **Status** — persistent 4xx is a HARD fail. 5xx, timeout and DNS only WARN.
 * 3. **Soft 404** — HTTP 200 that redirected up to an ancestor path is a HARD fail.
 *    Required because `docs.aws.amazon.com` returns 200 for pages that do not exist.
 *
 * The warn/fail split in (2) is deliberate and load-bearing: if a vendor having a bad
 * afternoon can block every merge, people learn to ignore red builds and the gate
 * stops protecting anything.
 *
 * Mechanics live in `probe-url.ts`, `probe-pool.ts` and `link-cache.ts`; this file is
 * policy.
 *
 * CACHE INVARIANT: only a clean 200 is ever written to the cache (see the single
 * `cache[url] = …` below, reached after every failure branch has `continue`d). A
 * cached hit therefore skips re-checking safely. Do not "tidy" this by caching
 * outcomes earlier — that would turn a soft-404 into a cached pass.
 */
export interface CheckCitationsOptions {
  /** Bypass the cache entirely. The monthly rot-check sets this. */
  ignoreCache?: boolean;
  /** Allowlist only, no network. Fast local loop, and works offline. */
  offlineOnly?: boolean;
  repoRoot?: string;
}

export async function checkCitations(options: CheckCitationsOptions = {}): Promise<GateResult> {
  const { ignoreCache = false, offlineOnly = false, repoRoot = process.cwd() } = options;
  const result = ok('Gate 3', 'citations', 'no citations found');

  const byUrl = groupByUrl(await collectCitations(repoRoot));

  /** Every citing site is a separate finding — each one has to be fixed. */
  const failEverySource = (sources: readonly CitationRef[], message: string) => {
    for (const source of sources) {
      result.errors.push({ file: source.file, field: source.field, message });
    }
  };

  /** Advisory: attribute to the first citing site, or the URL if somehow none. */
  const warnOnce = (sources: readonly CitationRef[], url: string, message: string) => {
    result.warnings.push({ file: sources[0]?.file ?? url, field: sources[0]?.field, message });
  };

  // --- 1. Allowlist. Offline, hard fail. ---
  const allowed: string[] = [];
  for (const [url, sources] of byUrl) {
    if (isAllowedCitation(url)) {
      allowed.push(url);
      continue;
    }

    failEverySource(
      sources,
      `"${url}" is not an https:// URL on an official vendor domain. ` +
        `Allowed hosts: ${ALLOWED_CITATION_HOSTS.join(', ')}.`,
    );
  }

  if (offlineOnly) {
    result.summary = `${byUrl.size} distinct URL(s), allowlist only (network skipped), ${result.errors.length} rejected`;
    return result;
  }

  // --- 2 & 3. Reachability and soft-404. ---
  const { cacheMaxAgeDays, retries, timeoutMs } = policy.linkCheck;
  const cache = ignoreCache ? {} : await loadLinkCache(repoRoot);
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const toProbe = allowed.filter((url) => !isCacheFresh(cache[url], cacheMaxAgeDays, now));
  const fromCache = allowed.length - toProbe.length;

  const outcomes = await probePool(toProbe, (url) => probeUrl(url, retries, timeoutMs));

  // Iterate `toProbe` rather than the results map so reporting order is deterministic,
  // independent of which probe finished first.
  for (const url of toProbe) {
    const outcome = outcomes.get(url);
    const sources = byUrl.get(url) ?? [];

    if (!outcome || outcome.status === null) {
      // Transport failure — the vendor's bad day or ours, not evidence the citation
      // is wrong.
      warnOnce(
        sources,
        url,
        `Could not reach "${url}" (${outcome?.error ?? 'unknown transport error'}). Not blocking.`,
      );
      continue;
    }

    if (outcome.status >= 400 && outcome.status < 500) {
      failEverySource(
        sources,
        `"${url}" returned HTTP ${outcome.status} after ${retries} retries.\n` +
          `      Either the citation was never real, or the vendor moved the page. ` +
          `Find the new URL for this claim — do not just delete the citation.`,
      );
      continue;
    }

    if (outcome.status >= 500) {
      warnOnce(sources, url, `"${url}" returned HTTP ${outcome.status} (vendor-side). Not blocking.`);
      continue;
    }

    // Soft 404: 200, but we landed on an ancestor because the page does not exist.
    if (outcome.finalUrl && isSoftNotFound(url, outcome.finalUrl)) {
      failEverySource(
        sources,
        `"${url}" returned HTTP ${outcome.status} but redirected up to "${outcome.finalUrl}" — ` +
          `the specific page does not exist (a soft 404).\n` +
          `      docs.aws.amazon.com does this instead of returning 404, so a status check alone would have accepted it.\n` +
          `      Find the real page for this claim, or drop the claim.`,
      );
      continue;
    }

    // A vendor URL redirecting off the allowlist deserves a look — it could be a
    // parked or hijacked domain.
    if (outcome.finalUrl && !isAllowedCitation(outcome.finalUrl)) {
      warnOnce(
        sources,
        url,
        `"${url}" redirected off-allowlist to "${outcome.finalUrl}". Verify it still points at vendor documentation.`,
      );
    }

    cache[url] = { status: outcome.status, checkedAt: nowIso };
  }

  if (!ignoreCache) await saveLinkCache(repoRoot, cache);

  result.summary =
    `${byUrl.size} distinct URL(s): ${fromCache} cached, ${toProbe.length} probed, ` +
    `${result.errors.length} hard failure(s), ${result.warnings.length} warning(s)`;
  return result;
}
