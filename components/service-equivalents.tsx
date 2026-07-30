import Link from 'next/link';
import { CitationLink } from '@/components/citation-link';
import { shellCopy } from '@/lib/shell-copy';
import type { Language } from '@/lib/i18n';

/**
 * One cross-provider equivalent, already resolved to its target service by the
 * page (this component takes plain props, no data loading of its own — the
 * page is the one place that knows about `byId`).
 */
export interface ResolvedEquivalent {
  target: { id: string; name: string };
  caveat: string;
  citation: string;
}

/**
 * Renders a service's cross-provider equivalents, each with its mandatory
 * caveat and citation. An equivalent with no stated difference would be a
 * falsehood (`equivalentSchema` enforces this at the data layer); this
 * component just makes sure the caveat is never rendered without its citation.
 */
export function ServiceEquivalents({
  equivalents,
  lang,
}: {
  equivalents: ResolvedEquivalent[];
  lang: Language;
}) {
  const copy = shellCopy(lang).services;

  if (equivalents.length === 0) {
    return <p className="mt-4 text-fd-muted-foreground">{copy.noEquivalents}</p>;
  }

  return (
    <ul className="mt-4 space-y-4">
      {equivalents.map((equivalent) => (
        <li key={equivalent.target.id} className="rounded-lg border border-fd-border p-4">
          <Link
            href={`/${lang}/services/${equivalent.target.id}`}
            className="font-medium text-fd-primary hover:underline"
          >
            {equivalent.target.name}
          </Link>
          <p className="mt-2 text-sm">
            <span className="font-medium">{copy.caveat}: </span>
            {equivalent.caveat}
          </p>
          <div className="mt-2">
            <CitationLink href={equivalent.citation} lang={lang} />
          </div>
        </li>
      ))}
    </ul>
  );
}
