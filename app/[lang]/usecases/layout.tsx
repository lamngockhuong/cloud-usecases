import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { source } from '@/lib/source';
import { baseOptions } from '@/lib/layout-shared';
import { resolveLanguage } from '@/lib/resolve-language';

/**
 * Fumadocs chrome for `/{lang}/usecases/**` — sidebar, search, page tree.
 *
 * `source.pageTree[lang]` is the locale-specific tree; passing the wrong one
 * silently renders the other language's sidebar.
 */
export default async function DocsSubtreeLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);

  return (
    <DocsLayout {...baseOptions(lang)} tree={source.pageTree[lang]}>
      {children}
    </DocsLayout>
  );
}
