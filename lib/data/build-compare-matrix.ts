import { CATEGORIES, type Category } from '@/lib/schema/category';
import { PROVIDERS, type Provider, type Service } from '@/lib/schema/service';

/**
 * Symmetry decision (phase-02 plan, "Key Insights"): declared equivalence is
 * one-directional in the schema — `aws-s3` can list `gcp-cloud-storage` without
 * `gcp-cloud-storage` listing `aws-s3` back — but the underlying fact is mutual.
 * If the matrix only rendered what each service happened to declare, the same
 * pair would show a caveat in one column and nothing in the other, and which
 * column got the caveat would depend on which author wrote it first. That is
 * not a real difference between the services; it is an artefact of authoring
 * order. So this builder treats every declared equivalent as symmetric: a pair
 * renders identically in both columns regardless of which side declared it.
 * When both sides declare their own caveat (as `aws-s3` and
 * `gcp-cloud-storage` both do today), each side's own text is kept — mirroring
 * only fills the gap where the other side stayed silent.
 */

export interface CompareEquivalentView {
  serviceId: string;
  /** Not rendered — this is the sort key, so cells order stably by target name. */
  serviceName: string;
  caveat: string;
  citation: string;
}

export interface CompareCellService {
  id: string;
  name: string;
  equivalents: CompareEquivalentView[];
}

export interface CompareRow {
  category: Category;
  /** One entry per {@link PROVIDERS} member; an empty array means "not catalogued". */
  cells: Record<Provider, CompareCellService[]>;
}

interface EdgeData {
  caveat: string;
  citation: string;
}

/**
 * Declared equivalents as a directed edge map, closed into a symmetric one.
 * Pass 1 records every declared edge as authored. Pass 2 mirrors each edge onto
 * its reverse wherever the other side never declared one — `setEdge` never
 * overwrites an edge that already exists, so a side that spoke for itself keeps
 * its own words.
 */
function buildSymmetricEquivalents(services: Service[]): Map<string, Map<string, EdgeData>> {
  const edges = new Map<string, Map<string, EdgeData>>();

  const setEdge = (from: string, to: string, data: EdgeData) => {
    let targets = edges.get(from);
    if (!targets) {
      targets = new Map();
      edges.set(from, targets);
    }
    if (!targets.has(to)) targets.set(to, data);
  };

  for (const service of services) {
    for (const equivalent of service.equivalents) {
      setEdge(service.id, equivalent.serviceId, {
        caveat: equivalent.caveat,
        citation: equivalent.citation,
      });
    }
  }

  // Both spreads are SNAPSHOTS, not stylistic: `setEdge` inserts into `edges`
  // and into the inner maps while these loops iterate them. Iterating the live
  // structures would walk the mirrored entries this pass is creating. Do not
  // "simplify" the spreads away.
  for (const [from, targets] of [...edges]) {
    for (const [to, data] of [...targets]) {
      setEdge(to, from, data);
    }
  }

  return edges;
}

function resolveEquivalents(
  service: Service,
  edges: Map<string, Map<string, EdgeData>>,
  byId: Map<string, Service>,
): CompareEquivalentView[] {
  const targets = edges.get(service.id);
  if (!targets) return [];

  const resolved: CompareEquivalentView[] = [];
  for (const [targetId, data] of targets) {
    const target = byId.get(targetId);
    // `loadServices()` already proves every declared equivalent resolves against
    // the full catalog; a miss here means that invariant broke, not a normal
    // runtime state — callers must pass the equivalent's target alongside it.
    if (!target) {
      throw new Error(`Equivalent "${targetId}" not found for "${service.id}"`);
    }
    resolved.push({
      serviceId: target.id,
      serviceName: target.name,
      caveat: data.caveat,
      citation: data.citation,
    });
  }

  return resolved.sort((a, b) => a.serviceName.localeCompare(b.serviceName));
}

/**
 * Build the `/compare` matrix: rows are {@link CATEGORIES} in enum order,
 * columns are {@link PROVIDERS}. Fully-empty rows (no catalogued service from
 * any provider) are omitted — see `lib/data/group-services.ts` for the same
 * call on `/services`. A category with a service from only one provider still
 * renders, with the other providers' cells left empty for the page to label.
 */
export function buildCompareMatrix(services: Service[]): CompareRow[] {
  const byId = new Map(services.map((service) => [service.id, service]));
  const edges = buildSymmetricEquivalents(services);

  const byCategory = new Map<Category, Service[]>();
  for (const service of services) {
    const existing = byCategory.get(service.category);
    if (existing) {
      existing.push(service);
    } else {
      byCategory.set(service.category, [service]);
    }
  }

  const rows: CompareRow[] = [];
  for (const category of CATEGORIES) {
    const categoryServices = byCategory.get(category);
    if (!categoryServices || categoryServices.length === 0) continue;

    const cells = {} as Record<Provider, CompareCellService[]>;
    for (const provider of PROVIDERS) {
      cells[provider] = categoryServices
        .filter((service) => service.provider === provider)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((service) => ({
          id: service.id,
          name: service.name,
          equivalents: resolveEquivalents(service, edges, byId),
        }));
    }

    rows.push({ category, cells });
  }

  return rows;
}
