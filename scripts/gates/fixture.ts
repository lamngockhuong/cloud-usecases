import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { collectCitations } from '@/scripts/gates/collect-citations';
import { type LinkCache, saveLinkCache } from '@/scripts/gates/link-cache';

/**
 * Throwaway copy of the content fixture, for proving the gates fire.
 *
 * Operates on a temp directory rather than the real repo on purpose: a self-test
 * that mutates `data/` and restores it is one crash away from leaving the working
 * tree corrupted. Every gate accepts a `repoRoot`, which makes this possible.
 */
export interface Fixture {
  root: string;
  useCase(slug: string): Promise<Record<string, unknown>>;
  writeUseCase(slug: string, value: Record<string, unknown>): Promise<void>;
  service(id: string): Promise<Record<string, unknown>>;
  writeService(id: string, value: Record<string, unknown>): Promise<void>;
  appendViProse(slug: string, text: string): Promise<void>;
  /**
   * Mark every citation currently in the fixture as freshly verified.
   *
   * Network tests inject ONE bad URL but previously ran with `ignoreCache: true`,
   * so each of them re-probed all 30 real vendor URLs just to reach the one
   * assertion — 62 live HTTP requests per `pnpm test` and ~23s of the runtime.
   * Seeding leaves only the injected URL uncached, and incidentally exercises the
   * cache-hit path that nothing else covered.
   */
  seedLinkCache(): Promise<void>;
  dispose(): Promise<void>;
}

export async function createFixture(repoRoot = process.cwd()): Promise<Fixture> {
  const root = await mkdtemp(path.join(tmpdir(), 'cloud-gates-'));

  for (const dir of ['data', 'content', 'config']) {
    await cp(path.join(repoRoot, dir), path.join(root, dir), { recursive: true });
  }

  // Named `caseFilePath`, not `useCasePath`: the `use` prefix makes
  // `react-hooks/rules-of-hooks` treat a plain helper as a React hook.
  const caseFilePath = (slug: string) => path.join(root, 'data', 'usecases', `${slug}.json`);
  const servicePath = (id: string) => path.join(root, 'data', 'services', `${id}.json`);

  async function readJson(file: string): Promise<Record<string, unknown>> {
    return JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
  }

  async function writeJson(file: string, value: Record<string, unknown>): Promise<void> {
    await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  }

  return {
    root,
    useCase: (slug) => readJson(caseFilePath(slug)),
    writeUseCase: (slug, value) => writeJson(caseFilePath(slug), value),
    service: (id) => readJson(servicePath(id)),
    writeService: (id, value) => writeJson(servicePath(id), value),

    async appendViProse(slug, text) {
      const file = path.join(root, 'content', 'docs', 'vi', `${slug}.mdx`);
      await writeFile(file, (await readFile(file, 'utf8')) + text, 'utf8');
    },

    async seedLinkCache() {
      const refs = await collectCitations(root);
      const checkedAt = new Date().toISOString();
      const cache: LinkCache = {};
      for (const { url } of refs) cache[url] = { status: 200, checkedAt };
      await saveLinkCache(root, cache);
    },

    dispose: () => rm(root, { recursive: true, force: true }),
  };
}
