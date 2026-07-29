import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { DocsPage, DocsBody, DocsTitle, DocsDescription } from 'fumadocs-ui/page';
import { source } from '@/lib/source';
import { getMDXComponents } from '@/mdx-components';
import { resolveLanguage } from '@/lib/resolve-language';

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

  return {
    title: page.data.title,
    description: page.data.description,
  };
}
