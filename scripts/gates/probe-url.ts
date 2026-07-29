/**
 * HTTP probing and soft-404 detection for the citation gate.
 *
 * Split out of `check-citations.ts` so that file stays about POLICY (what counts as a
 * failure) while this one handles MECHANICS (how a URL is fetched and judged real).
 */

export interface ProbeOutcome {
  /** HTTP status, or null for a transport failure (DNS, timeout, reset). */
  status: number | null;
  /** Final URL after redirects, used for soft-404 and off-allowlist detection. */
  finalUrl?: string;
  error?: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Detect a SOFT 404 — a nonexistent page answered with HTTP 200.
 *
 * This closes a real hole in the original design's reasoning. It assumed "a hallucinated URL
 * almost always 404s", but that is FALSE for the most-cited host in this project.
 * Measured 2026-07-29:
 *
 *   docs.aws.amazon.com/.../userguide/invented-page.html -> 200, landing on
 *                                     docs.aws.amazon.com/.../userguide/
 *   docs.cloud.google.com/storage/docs/invented-page     -> 404 (honest)
 *   learn.microsoft.com/.../blobs/invented-page          -> 404 (honest)
 *   aws.amazon.com/s3/invented-page/                     -> 404 (honest)
 *
 * AWS docs quietly redirect an unknown page up to its section index and return 200, so
 * a status-only check would wave through invented AWS citations — precisely what this
 * gate exists to prevent.
 *
 * The signal: the final URL's path is a strict ANCESTOR of the requested path. The
 * specific page was dropped and we landed on a parent. A legitimate redirect (host
 * change, trailing slash, case, or deeper into the tree) is not flagged.
 */
export function isSoftNotFound(requestedUrl: string, finalUrl: string): boolean {
  let requested: URL;
  let final: URL;
  try {
    requested = new URL(requestedUrl);
    final = new URL(finalUrl);
  } catch {
    return false;
  }

  const normalize = (pathname: string) => pathname.replace(/\/+$/, '').toLowerCase();
  const requestedPath = normalize(requested.pathname);
  const finalPath = normalize(final.pathname);

  if (requestedPath === finalPath) return false;

  // Landed on the site root from a deep link.
  if (finalPath === '' && requestedPath !== '') return true;

  // Landed on an ancestor directory of what was asked for.
  return requestedPath.startsWith(`${finalPath}/`);
}

/**
 * HEAD, falling back to GET when HEAD is explicitly unsupported (some vendor CDNs
 * reject it).
 *
 * Retries with exponential backoff on 5xx and transport errors ONLY. Retrying a 404
 * just burns time — it will not become a 200.
 */
export async function probeUrl(
  url: string,
  retries: number,
  timeoutMs: number,
): Promise<ProbeOutcome> {
  let last: ProbeOutcome = { status: null, error: 'not attempted' };

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    if (attempt > 0) await sleep(2 ** attempt * 250);

    for (const method of ['HEAD', 'GET'] as const) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(url, {
          method,
          redirect: 'follow',
          signal: controller.signal,
          // Several vendor docs sites reject requests without a browser-ish UA.
          headers: { 'user-agent': 'Mozilla/5.0 (compatible; cloud-usecase-link-check)' },
        });

        last = { status: response.status, finalUrl: response.url };

        if (method === 'HEAD' && (response.status === 405 || response.status === 501)) continue;
        if (response.status < 500) return last;
        break;
      } catch (error) {
        last = { status: null, error: error instanceof Error ? error.message : String(error) };
        break;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  return last;
}
