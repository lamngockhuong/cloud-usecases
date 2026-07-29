/**
 * Run both loaders and report what resolved.
 *
 * A quick local sanity check while authoring content. The authoritative, per-gate
 * version is `pnpm gates`; this stays useful because it prints the resolved shape
 * rather than only pass/fail.
 */
import { loadServices } from '@/lib/data/load-services';
import { loadUseCases } from '@/lib/data/load-usecases';
import { computeVerifiedHash } from '@/lib/schema/verified-hash';
import { collectCitations, groupByUrl } from '@/scripts/gates/collect-citations';

async function main(): Promise<void> {
  const services = await loadServices();
  console.log(`Services: ${services.all.length} parsed`);
  for (const service of services.all) {
    const equivalents = service.equivalents.map((e) => e.serviceId).join(', ') || '—';
    console.log(
      `  ${service.id.padEnd(22)} ${service.category.padEnd(20)} limits=${String(service.limits.length).padEnd(2)} equivalents=${equivalents}`,
    );
  }

  // Hand the already-loaded catalog through, rather than making loadUseCases re-read
  // and re-validate all of `data/services/` a second time.
  const { all: useCases } = await loadUseCases(process.cwd(), services);
  console.log(`\nUse cases: ${useCases.length} parsed`);

  for (const { useCase, servicesByNodeId } of useCases) {
    const { slug, graph, verification } = useCase;
    console.log(`  ${slug}`);
    console.log(
      `    nodes=${graph.nodes.length} edges=${graph.edges.length} status=${verification.status}`,
    );

    for (const node of graph.nodes) {
      const service = servicesByNodeId.get(node.id);
      console.log(`      ${node.id} -> ${node.serviceId} (${service?.name ?? 'UNRESOLVED'})`);
    }

    // Derive staleness from the hash we just computed instead of calling
    // isVerificationStale, which would re-read the file and re-hash it.
    const expected = await computeVerifiedHash(slug);
    const recorded = verification.verifiedHash;
    console.log(`    recorded=${recorded ?? 'null'}`);
    console.log(`    computed=${expected}`);
    console.log(`    stale=${recorded !== null && recorded !== expected}`);
  }

  // Uses the SAME traversal Gate 3 uses. An earlier version re-derived the cited-field
  // list here and had already drifted — it silently omitted `iac.citation`.
  const citations = groupByUrl(await collectCitations());
  console.log(`\nDistinct citation URLs: ${citations.size}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
