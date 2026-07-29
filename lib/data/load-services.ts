import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { serviceSchema, type Service } from '@/lib/schema/service';
import { formatZodIssues } from '@/lib/data/format-issues';
import { suggestClosest } from '@/lib/data/suggest-closest';

const SERVICES_DIR = ['data', 'services'] as const;

export interface LoadedServices {
  /** Indexed by service id for O(1) resolution from graph nodes. */
  byId: Map<string, Service>;
  all: Service[];
}

/**
 * Read and validate every service in the catalog.
 *
 * Throws on the first invalid FILE but reports all of that file's issues at once —
 * an author fixing a service wants the whole list, not one error per run.
 *
 * The catalog is the compounding asset here: a service written well once pays off
 * across every future use case that touches it.
 */
export async function loadServices(repoRoot = process.cwd()): Promise<LoadedServices> {
  const dir = path.join(repoRoot, ...SERVICES_DIR);

  let entries: string[];
  try {
    entries = (await readdir(dir)).filter((name) => name.endsWith('.json')).sort();
  } catch (cause) {
    throw new Error(`Cannot read service catalog at ${dir}`, { cause });
  }

  const byId = new Map<string, Service>();
  const all: Service[] = [];

  for (const entry of entries) {
    const relative = path.join(...SERVICES_DIR, entry);
    const raw = await readFile(path.join(dir, entry), 'utf8');

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch (cause) {
      throw new Error(`${relative}: invalid JSON`, { cause });
    }

    const result = serviceSchema.safeParse(parsedJson);
    if (!result.success) {
      throw new Error(
        `${relative}: schema validation failed\n${formatZodIssues(result.error.issues)}`,
      );
    }

    const service = result.data;

    // The filename must match the id, or `data/services/<id>.json` lookups and the
    // `/services/[id]` route silently disagree with the catalog.
    const expectedFile = `${service.id}.json`;
    if (entry !== expectedFile) {
      throw new Error(
        `${relative}: filename must match id — expected "${expectedFile}" for id "${service.id}"`,
      );
    }

    if (byId.has(service.id)) {
      throw new Error(`Duplicate service id "${service.id}" in ${relative}`);
    }

    byId.set(service.id, service);
    all.push(service);
  }

  // `equivalents` point at other catalog entries, so they must resolve too —
  // otherwise `/compare` renders a mapping to a service that does not exist.
  for (const service of all) {
    for (const equivalent of service.equivalents) {
      if (!byId.has(equivalent.serviceId)) {
        throw new Error(
          `data/services/${service.id}.json: equivalent "${equivalent.serviceId}" does not exist in the catalog. ` +
            `${suggestClosest(equivalent.serviceId, [...byId.keys()])}`,
        );
      }
    }
  }

  return { byId, all };
}
