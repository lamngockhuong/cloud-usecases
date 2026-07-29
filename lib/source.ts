import { loader } from 'fumadocs-core/source';
import { docs } from '@/.source/server';
import { i18n } from '@/lib/i18n';

/**
 * Fumadocs page source for the use-case docs subtree.
 *
 * `baseUrl` is `/usecases` — combined with the i18n config the loader resolves
 * pages to `/{lang}/usecases/**`. Passing `i18n` here is what makes
 * `source.getPage(slug, lang)` locale-aware.
 */
export const source = loader({
  i18n,
  baseUrl: '/usecases',
  source: docs.toFumadocsSource(),
});
