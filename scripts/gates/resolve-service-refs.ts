import { suggestClosest } from '@/lib/data/suggest-closest';
import { type GateResult, ok } from '@/scripts/gates/gate-result';
import { readDataFiles } from '@/scripts/gates/read-data-files';

/**
 * Gate 2 — every `serviceId` reference resolves to a real catalog entry.
 *
 * This is what makes it structurally impossible to publish an invented cloud
 * service: a model cannot reference `aws-magic-resizer` because there is no catalog
 * file to point at.
 *
 * Reads raw JSON rather than going through the loaders, deliberately. The loaders
 * throw on the FIRST unresolved reference; a gate must report every one, and must
 * still work when Gate 1 has already found a schema problem elsewhere.
 */
interface RawService {
  id?: unknown;
  equivalents?: { serviceId?: unknown }[];
}

interface RawUseCase {
  graph?: { nodes?: { id?: unknown; serviceId?: unknown }[] };
}

export async function resolveServiceRefs(repoRoot = process.cwd()): Promise<GateResult> {
  const result = ok('Gate 2', 'service refs', 'nothing to resolve');

  const services = await readDataFiles(repoRoot, 'services');
  const useCases = await readDataFiles(repoRoot, 'usecases');

  for (const missing of [services.missingDir, useCases.missingDir]) {
    if (missing) result.errors.push(missing);
  }

  const knownIds = services.parsed
    .map(({ data }) => (data as RawService).id)
    .filter((id): id is string => typeof id === 'string');
  const idSet = new Set(knownIds);

  let references = 0;

  // Graph nodes.
  for (const { relative, data } of useCases.parsed) {
    for (const node of (data as RawUseCase).graph?.nodes ?? []) {
      if (typeof node?.serviceId !== 'string') continue;
      references += 1;
      if (idSet.has(node.serviceId)) continue;

      result.errors.push({
        file: relative,
        field: `graph.nodes[id=${String(node.id)}].serviceId`,
        message: `"${node.serviceId}" is not in the catalog. ${suggestClosest(node.serviceId, knownIds)}`,
      });
    }
  }

  // Cross-provider equivalents point at catalog entries too, so they must resolve —
  // otherwise /compare renders a mapping to a service that does not exist.
  for (const { relative, data } of services.parsed) {
    const equivalents = (data as RawService).equivalents ?? [];

    for (const [index, equivalent] of equivalents.entries()) {
      if (typeof equivalent?.serviceId !== 'string') continue;
      references += 1;
      if (idSet.has(equivalent.serviceId)) continue;

      result.errors.push({
        file: relative,
        field: `equivalents[${index}].serviceId`,
        message: `"${equivalent.serviceId}" is not in the catalog. ${suggestClosest(equivalent.serviceId, knownIds)}`,
      });
    }
  }

  result.summary = `${references} reference(s) across ${idSet.size} catalog entries, ${result.errors.length} unresolved`;
  return result;
}
