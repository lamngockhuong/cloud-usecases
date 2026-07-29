/**
 * Bounded-concurrency URL probing.
 *
 * Sequential probing made the citation gate purely additive: 30 URLs summed to ~15 s,
 * and at a few hundred citations it would reach minutes — slow enough that people
 * start skipping the gate, which is the one outcome its design cannot survive.
 *
 * Bounds are deliberately modest rather than maximal. Measured over the real 30-URL
 * set: sequential 15.1 s, global 6 / per-host 2 gives 5.8 s, and raising to 8/3 bought
 * nothing (5.8 s) because the critical path is pinned by a single slow host. So 6/2 is
 * already at the useful floor, and going higher would only add load on vendor docs for
 * no gain.
 *
 * The per-host cap matters more than the global one: `probeUrl` retries with
 * exponential backoff, and without a per-host limit a set of URLs sharing one host
 * would turn that polite backoff into a burst against a server already struggling.
 */
export const GLOBAL_CONCURRENCY = 6;
export const PER_HOST_CONCURRENCY = 2;

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

/**
 * Run `task` over `urls` with both a global and a per-host concurrency cap.
 *
 * Results come back keyed by URL rather than positionally, so callers cannot
 * accidentally rely on completion order — which is nondeterministic here by design.
 */
export async function probePool<T>(
  urls: readonly string[],
  task: (url: string) => Promise<T>,
  globalLimit = GLOBAL_CONCURRENCY,
  perHostLimit = PER_HOST_CONCURRENCY,
): Promise<Map<string, T>> {
  const results = new Map<string, T>();
  const pending = [...urls];
  const inFlightPerHost = new Map<string, number>();

  async function worker(): Promise<void> {
    for (;;) {
      // Take the first URL whose host has capacity. Scanning rather than shifting
      // blindly is what enforces the per-host cap without deadlocking: a saturated
      // host is skipped over, not waited on.
      const index = pending.findIndex(
        (url) => (inFlightPerHost.get(hostOf(url)) ?? 0) < perHostLimit,
      );

      if (index === -1) {
        // Either nothing left, or every remaining URL is host-saturated. If work is
        // still in flight, yield and re-check; otherwise we are done.
        if (pending.length === 0) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
        continue;
      }

      const [url] = pending.splice(index, 1);
      const host = hostOf(url);
      inFlightPerHost.set(host, (inFlightPerHost.get(host) ?? 0) + 1);

      try {
        results.set(url, await task(url));
      } finally {
        inFlightPerHost.set(host, (inFlightPerHost.get(host) ?? 1) - 1);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(globalLimit, Math.max(urls.length, 1)) }, worker),
  );

  return results;
}
