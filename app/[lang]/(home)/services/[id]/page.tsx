import { SurfacePlaceholder } from '@/components/surface-placeholder';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';

/**
 * Service detail surface. Phase 4 renders the real catalog entry here — limits,
 * pricing model, cross-provider equivalents with caveats — read from
 * `data/services/<id>.json` via `lib/data/load-services.ts` (Phase 2).
 *
 * The route exists now so `/services` can link into it without a dead link.
 */
export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang: rawLang, id } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  return (
    <SurfacePlaceholder
      title={id}
      description={copy.services.description}
      phase={4}
      comingInLabel={copy.comingIn}
    />
  );
}
