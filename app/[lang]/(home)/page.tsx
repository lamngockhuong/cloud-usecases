import Link from 'next/link';
import { shellCopy } from '@/lib/shell-copy';
import { resolveLanguage } from '@/lib/resolve-language';

export default async function LandingPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = resolveLanguage(rawLang);
  const t = shellCopy(lang).home;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-20">
      <h1 className="text-4xl font-semibold tracking-tight text-balance">{t.title}</h1>
      <p className="mt-6 text-lg text-fd-muted-foreground text-pretty">{t.lead}</p>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href={`/${lang}/explore`}
          className="rounded-lg bg-fd-primary px-4 py-2 font-medium text-fd-primary-foreground transition-opacity hover:opacity-90"
        >
          {t.exploreCta}
        </Link>
        <Link
          href={`/${lang}/usecases`}
          className="rounded-lg border border-fd-border px-4 py-2 font-medium transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
        >
          {t.usecasesCta}
        </Link>
      </div>
    </main>
  );
}
