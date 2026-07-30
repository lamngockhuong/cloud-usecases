import { CitationLink } from '@/components/citation-link';
import type { Service } from '@/lib/schema/service';
import type { Language } from '@/lib/i18n';

/**
 * Renders every cited limit for a service. Purely presentational — plain
 * props, no data loading — so the page owns fetching `service.limits` and this
 * component owns only layout and the citation affordance.
 */
export function ServiceLimits({ limits, lang }: { limits: Service['limits']; lang: Language }) {
  return (
    <ul className="mt-4 space-y-4">
      {limits.map((limit) => (
        <li key={limit.claim} className="rounded-lg border border-fd-border p-4">
          <p>{limit.claim}</p>
          <div className="mt-2">
            <CitationLink href={limit.citation} lang={lang} />
          </div>
        </li>
      ))}
    </ul>
  );
}
