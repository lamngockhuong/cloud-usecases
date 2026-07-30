import Link from 'next/link';
import { loadServices } from '@/lib/data/load-services';
import { groupServicesByCategory } from '@/lib/data/group-services';
import { categoryLabel } from '@/lib/category-labels';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';
import { ProviderBadge } from '@/components/provider-badge';

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  const { all } = await loadServices();
  const groups = groupServicesByCategory(all);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{copy.services.title}</h1>
      <p className="mt-4 text-fd-muted-foreground">{copy.services.description}</p>

      <div className="mt-10 space-y-10">
        {groups.map((group) => (
          <section key={group.category}>
            <h2 className="text-xl font-semibold">{categoryLabel(lang, group.category)}</h2>
            <ul className="mt-4 space-y-3">
              {group.services.map((service) => (
                <li key={service.id}>
                  <Link
                    href={`/${lang}/services/${service.id}`}
                    className="flex items-center gap-3 rounded-lg border border-fd-border p-4 transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
                  >
                    <ProviderBadge provider={service.provider} />
                    <span className="font-medium">{service.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
