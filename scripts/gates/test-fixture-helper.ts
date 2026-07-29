import { createFixture, type Fixture } from '@/scripts/gates/fixture';

/**
 * Fixture bookkeeping shared by the gate self-test files.
 *
 * Each test gets a pristine temp copy, and everything is cleaned up in one place, so
 * an assertion failure cannot leave temp directories behind.
 */
export const GOLDEN_SLUG = 'serverless-image-pipeline';

export function fixtureTracker() {
  const created: Fixture[] = [];

  return {
    async fresh(): Promise<Fixture> {
      const fixture = await createFixture();
      created.push(fixture);
      return fixture;
    },
    async disposeAll(): Promise<void> {
      await Promise.all(created.map((fixture) => fixture.dispose()));
      created.length = 0;
    },
  };
}
