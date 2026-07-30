import type { MetadataRoute } from 'next';
import { loadServices } from '@/lib/data/load-services';
import { loadUseCases } from '@/lib/data/load-usecases';
import { buildSitemapEntries, SITE_ORIGIN } from '@/lib/data/sitemap-entries';

/**
 * Lives at `app/` root, not `app/[lang]/` — same reasoning README already
 * states for `app/api/search/route.ts`: nested under `[lang]` it would
 * resolve as a localized page instead of the sitemap route.
 *
 * Thin wrapper only. Every selection/URL decision lives in
 * `lib/data/sitemap-entries.ts`, which is unit-tested directly since nothing
 * under `app/` is collected by `pnpm test`.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const services = await loadServices();
  const useCases = await loadUseCases(process.cwd(), services);

  return buildSitemapEntries({ baseUrl: SITE_ORIGIN, useCases, services });
}
