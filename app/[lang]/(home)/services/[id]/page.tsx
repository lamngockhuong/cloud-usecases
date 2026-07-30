import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { loadServices } from '@/lib/data/load-services';
import { categoryLabel } from '@/lib/category-labels';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';
import { CitationLink } from '@/components/citation-link';
import { ServiceLimits } from '@/components/service-limits';
import { ServiceEquivalents, type ResolvedEquivalent } from '@/components/service-equivalents';
import { ProviderBadge } from '@/components/provider-badge';

/**
 * Service detail surface. Reads `data/services/<id>.json` via
 * `lib/data/load-services.ts` and renders name, provider, category, summary,
 * every cited limit, the pricing model, and each cross-provider equivalent
 * with its mandatory caveat.
 */
export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang: rawLang, id } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  // `id` is attacker-controlled. The only lookup is this in-memory Map, built
  // from schema-validated files — never build a filesystem path from `id`
  // directly (see `serviceIdSchema`'s path-traversal note).
  const { byId } = await loadServices();
  const service = byId.get(id);
  if (!service) notFound();

  const equivalents: ResolvedEquivalent[] = service.equivalents.map((equivalent) => {
    const target = byId.get(equivalent.serviceId);
    // `loadServices()` already verifies every equivalent resolves; a miss here
    // means that invariant broke, not a normal runtime state.
    if (!target) {
      throw new Error(`Equivalent "${equivalent.serviceId}" not found for "${service.id}"`);
    }
    return { target: { id: target.id, name: target.name }, caveat: equivalent.caveat, citation: equivalent.citation };
  });

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <div className="flex items-center gap-3">
        <ProviderBadge provider={service.provider} />
        <span className="text-sm text-fd-muted-foreground">{categoryLabel(lang, service.category)}</span>
      </div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{service.name}</h1>
      <p className="mt-4 text-fd-muted-foreground">{service.summary}</p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">{copy.services.limits}</h2>
        <ServiceLimits limits={service.limits} lang={lang} />
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">{copy.services.pricing}</h2>
        <p className="mt-4">{service.pricingModel.summary}</p>
        <div className="mt-2">
          <CitationLink href={service.pricingModel.citation} lang={lang} />
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">{copy.services.equivalents}</h2>
        <ServiceEquivalents equivalents={equivalents} lang={lang} />
      </section>
    </main>
  );
}

/** Every id in the catalog, for both languages — prerenders every detail page. */
export async function generateStaticParams() {
  const { all } = await loadServices();
  return all.map((service) => ({ id: service.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const { byId } = await loadServices();
  const service = byId.get(id);
  if (!service) return {};

  return {
    title: service.name,
    description: service.summary,
  };
}
