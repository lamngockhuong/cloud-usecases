import { readDataFiles } from '@/scripts/gates/read-data-files';

/** One citation URL plus where it came from, so a failure can name the field. */
export interface CitationRef {
  url: string;
  file: string;
  field: string;
}

interface RawService {
  citations?: unknown[];
  limits?: { citation?: unknown }[];
  equivalents?: { citation?: unknown }[];
  pricingModel?: { citation?: unknown };
}

interface RawUseCase {
  graph?: { edges?: { citation?: unknown }[] };
  cost?: { citation?: unknown };
  iac?: { citation?: unknown } | null;
}

function push(into: CitationRef[], url: unknown, file: string, field: string): void {
  if (typeof url === 'string' && url.length > 0) into.push({ url, file, field });
}

/**
 * Every citation URL in `data/`, with its origin.
 *
 * THE definition of which fields carry citations. Gate 3, the monthly rot-check and
 * `pnpm check-data` all call this, so they cannot disagree about what needs a source.
 *
 * Adding a cited field means editing this one function — and that is enforced by
 * there being no second traversal to forget. (There briefly was one, in
 * `check-data.ts`, and it had already drifted: it omitted `iac.citation`.)
 */
export async function collectCitations(repoRoot = process.cwd()): Promise<CitationRef[]> {
  const refs: CitationRef[] = [];

  const services = await readDataFiles(repoRoot, 'services');
  for (const { relative, data } of services.parsed) {
    const service = data as RawService;

    (service.citations ?? []).forEach((url, index) =>
      push(refs, url, relative, `citations[${index}]`),
    );
    (service.limits ?? []).forEach((limit, index) =>
      push(refs, limit?.citation, relative, `limits[${index}].citation`),
    );
    (service.equivalents ?? []).forEach((equivalent, index) =>
      push(refs, equivalent?.citation, relative, `equivalents[${index}].citation`),
    );
    push(refs, service.pricingModel?.citation, relative, 'pricingModel.citation');
  }

  const useCases = await readDataFiles(repoRoot, 'usecases');
  for (const { relative, data } of useCases.parsed) {
    const useCase = data as RawUseCase;

    (useCase.graph?.edges ?? []).forEach((edge, index) =>
      push(refs, edge?.citation, relative, `graph.edges[${index}].citation`),
    );
    push(refs, useCase.cost?.citation, relative, 'cost.citation');
    push(refs, useCase.iac?.citation, relative, 'iac.citation');
  }

  return refs;
}

/** Group refs by URL so each distinct URL is fetched once. */
export function groupByUrl(refs: CitationRef[]): Map<string, CitationRef[]> {
  const byUrl = new Map<string, CitationRef[]>();
  for (const ref of refs) {
    const existing = byUrl.get(ref.url);
    if (existing) existing.push(ref);
    else byUrl.set(ref.url, [ref]);
  }
  return byUrl;
}
