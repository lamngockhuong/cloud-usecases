import type { Metadata } from 'next';
import { SurfacePlaceholder } from '@/components/surface-placeholder';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';

/**
 * `noindex` from the very first commit.
 *
 * This surface lists unverified drafts, and keeping drafts out of the search
 * index is the project's sole defence against a domain-wide scaled-content-abuse
 * penalty (architecture invariant #5). Setting it now means the protection cannot
 * be forgotten later, when Phase 5 starts routing real drafts here.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default async function IncubatorPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  return (
    <SurfacePlaceholder
      title={copy.incubator.title}
      description={copy.incubator.description}
      phase={5}
      comingInLabel={copy.comingIn}
    />
  );
}
