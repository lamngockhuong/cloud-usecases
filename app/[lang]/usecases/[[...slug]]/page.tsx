import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { DocsPage, DocsBody, DocsTitle, DocsDescription } from 'fumadocs-ui/page';
import { source } from '@/lib/source';
import { getMDXComponents } from '@/mdx-components';
import { resolveLanguage } from '@/lib/resolve-language';
import { loadUseCases } from '@/lib/data/load-usecases';
import { resolveIndexability } from '@/lib/data/indexable-pages';
import { buildAlternateLanguages, SITE_ORIGIN } from '@/lib/data/sitemap-entries';

interface PageParams {
  slug?: string[];
  lang: string;
}

export default async function UseCaseDocPage(props: { params: Promise<PageParams> }) {
  const { slug, lang: rawLang } = await props.params;
  const lang = resolveLanguage(rawLang);
  const page = source.getPage(slug, lang);
  if (!page) notFound();

  const MDX = page.data.body;

  return (
    <DocsPage toc={page.data.toc}>
      <DocsTitle>{page.data.title}</DocsTitle>
      <DocsDescription>{page.data.description}</DocsDescription>
      <DocsBody>
        <MDX components={getMDXComponents()} />
      </DocsBody>
    </DocsPage>
  );
}

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata(props: {
  params: Promise<PageParams>;
}): Promise<Metadata> {
  const { slug, lang: rawLang } = await props.params;
  const page = source.getPage(slug, resolveLanguage(rawLang));
  if (!page) notFound();

  // Invariant #5: a draft use case must never reach a search engine. The page
  // itself is still reachable by URL (that's what `/incubator` links to) —
  // `noindex` is about the index, not about access. See `indexable-pages.ts`.
  const { bySlug } = await loadUseCases();
  const { indexable } = resolveIndexability(page, bySlug);

  // Requirement 5: `hreflang="x-default"` -> EN, matching the unmatched-
  // `Accept-Language` fallback in `negotiate-locale.ts`. Built by the same
  // helper `app/sitemap.ts` uses, so a page's own `<head>` and the sitemap
  // never disagree about this page's alternates.
  const path = slug && slug.length > 0 ? `usecases/${slug.join('/')}` : 'usecases';

  return {
    title: page.data.title,
    description: page.data.description,
    alternates: { languages: buildAlternateLanguages(SITE_ORIGIN, path) },
    ...(indexable ? {} : { robots: { index: false, follow: false } }),
  };
}
