import { loadUseCases } from '@/lib/data/load-usecases';
import { joinGraphLabels } from '@/lib/data/join-graph-labels';
import { source } from '@/lib/source';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';
import { GraphCanvas } from '@/components/graph-canvas';

/**
 * Interactive architecture graph for every INDEXABLE use case in `data/usecases/`.
 *
 * Server component: loads topology (`data/`) and localized role labels
 * (`content/docs/{lang}/*.mdx` frontmatter) and joins them via
 * `joinGraphLabels`. Only the resulting plain view data crosses into
 * `GraphCanvas` (`'use client'`) — see that module's own comments for why a
 * `Map` cannot make that trip.
 *
 * Uses `indexable`, NOT `all`: this route has no `noindex` and IS listed in the
 * sitemap, so rendering a draft's graph here would publish unverified prose
 * (the MDX title, node role labels, edge payloads) on a crawled URL — invariant
 * #5, which the draft's own `noindex` at `/{lang}/usecases/<slug>` cannot
 * defend, because this is a different URL. Drafts are shown at `/incubator`.
 */
export default async function ExplorePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  const { indexable } = await loadUseCases();
  const pages = source.getPages(lang);
  const useCases = joinGraphLabels({ useCases: indexable, pages, lang });

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{copy.explore.title}</h1>
      <p className="mt-4 text-fd-muted-foreground">{copy.explore.description}</p>

      <div className="mt-10 space-y-16">
        {useCases.map((useCase) => (
          <section key={useCase.slug}>
            <h2 className="text-xl font-semibold">{useCase.title}</h2>
            <div className="mt-4">
              <GraphCanvas nodes={useCase.nodes} edges={useCase.edges} lang={lang} />
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
