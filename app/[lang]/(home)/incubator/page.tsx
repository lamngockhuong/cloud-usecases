import type { Metadata } from 'next';
import Link from 'next/link';
import { source } from '@/lib/source';
import { loadUseCases, type ResolvedUseCase } from '@/lib/data/load-usecases';
import { listDraftUseCases, type DraftUseCases } from '@/lib/data/indexable-pages';
import type { Language } from '@/lib/i18n';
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

/**
 * A draft's docs page may not exist yet in every language — Vietnamese is the
 * source language and English prose can lag it (`source.config.ts`). Falling
 * back to the slug keeps the row rendering instead of throwing; the link
 * itself is built from the slug directly, not from the (possibly missing) page.
 */
function draftTitle(slug: string, lang: Language): string {
  return source.getPage([slug], lang)?.data.title ?? slug;
}

function DraftList({
  drafts,
  lang,
  providerLabel,
}: {
  drafts: ResolvedUseCase[];
  lang: Language;
  providerLabel: string;
}) {
  return (
    <ul className="mt-4 space-y-3">
      {drafts.map(({ useCase }) => (
        <li
          key={useCase.slug}
          className="rounded-lg border border-fd-border px-4 py-3"
        >
          <Link
            href={`/${lang}/usecases/${useCase.slug}`}
            className="font-medium underline-offset-4 hover:underline"
          >
            {draftTitle(useCase.slug, lang)}
          </Link>
          <p className="mt-1 text-sm text-fd-muted-foreground">
            {providerLabel}: {useCase.provider}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default async function IncubatorPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const copy = shellCopy(lang);

  const { all } = await loadUseCases();
  const drafts: DraftUseCases = listDraftUseCases(all);
  const isEmpty = drafts.neverVerified.length === 0 && drafts.demoted.length === 0;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">{copy.incubator.title}</h1>
      <p className="mt-4 text-fd-muted-foreground">{copy.incubator.description}</p>

      {isEmpty ? (
        <p className="mt-8 text-fd-muted-foreground">{copy.incubator.empty}</p>
      ) : (
        <>
          {drafts.neverVerified.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">{copy.incubator.neverVerified}</h2>
              <DraftList drafts={drafts.neverVerified} lang={lang} providerLabel={copy.common.provider} />
            </section>
          )}

          {drafts.demoted.length > 0 && (
            <section className="mt-8">
              <h2 className="text-lg font-semibold">{copy.incubator.demoted}</h2>
              <p className="mt-1 text-sm text-fd-muted-foreground">{copy.incubator.demotedNote}</p>
              <DraftList drafts={drafts.demoted} lang={lang} providerLabel={copy.common.provider} />
            </section>
          )}
        </>
      )}
    </main>
  );
}
