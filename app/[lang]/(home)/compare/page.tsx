import Link from 'next/link';
import { loadServices } from '@/lib/data/load-services';
import { buildCompareMatrix } from '@/lib/data/build-compare-matrix';
import { PROVIDERS } from '@/lib/schema/service';
import { categoryLabel } from '@/lib/category-labels';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';
import { ProviderBadge } from '@/components/provider-badge';
import { CitationLink } from '@/components/citation-link';

/**
 * Cross-provider compare matrix: rows are capability categories, columns are
 * providers. `buildCompareMatrix` (lib/data/build-compare-matrix.ts) owns all
 * the selection, grouping and equivalent-symmetry logic — this page only
 * renders what it returns (plan constraint 1, `pnpm test` doesn't collect
 * anything under `app/`).
 */
export default async function ComparePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  const { all } = await loadServices();
  const rows = buildCompareMatrix(all);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{copy.compare.title}</h1>
      <p className="mt-4 text-fd-muted-foreground">{copy.compare.description}</p>

      {/* Requirement 9: the table scrolls inside its own container, never the page body. */}
      <div className="mt-10 overflow-x-auto rounded-lg border border-fd-border">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <caption className="border-b border-fd-border p-4 text-left text-fd-muted-foreground">
            {copy.compare.tableCaption}
          </caption>
          <thead>
            <tr className="border-b border-fd-border">
              <th scope="col" className="p-4 text-left font-semibold">
                {copy.compare.capabilityColumn}
              </th>
              {PROVIDERS.map((provider) => (
                <th key={provider} scope="col" className="p-4 text-left font-semibold">
                  <ProviderBadge provider={provider} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.category} className="border-b border-fd-border last:border-b-0">
                <th scope="row" className="p-4 text-left align-top font-medium">
                  {categoryLabel(lang, row.category)}
                </th>
                {PROVIDERS.map((provider) => {
                  const cell = row.cells[provider];
                  return (
                    <td key={provider} className="p-4 align-top">
                      {cell.length === 0 ? (
                        <span className="text-fd-muted-foreground italic">{copy.compare.notCatalogued}</span>
                      ) : (
                        <ul className="space-y-4">
                          {cell.map((service) => (
                            <li key={service.id}>
                              <Link
                                href={`/${lang}/services/${service.id}`}
                                className="font-medium text-fd-primary hover:underline"
                              >
                                {service.name}
                              </Link>
                              {service.equivalents.length > 0 && (
                                <ul className="mt-2 space-y-2">
                                  {service.equivalents.map((equivalent) => (
                                    <li
                                      key={equivalent.serviceId}
                                      className="rounded-md border border-fd-border p-2 text-xs"
                                    >
                                      <p>
                                        <span className="font-medium">{copy.compare.differences}: </span>
                                        {equivalent.caveat}
                                      </p>
                                      <div className="mt-1">
                                        <CitationLink href={equivalent.citation} lang={lang} />
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
