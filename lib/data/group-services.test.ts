import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { groupServicesByCategory } from '@/lib/data/group-services';
import { makeService } from '@/lib/data/test-fixtures';

/**
 * `groupServicesByCategory` is the one piece of catalog logic `/services`
 * depends on, and `pnpm test` only collects `lib/**` — so it is tested here
 * rather than by rendering the page (see plan constraint 1).
 */

describe('groupServicesByCategory', () => {
  it('returns an empty array for empty input', () => {
    assert.deepEqual(groupServicesByCategory([]), []);
  });

  it('orders groups by the CATEGORIES enum order, not input order', () => {
    // 'compute-vm' comes after 'storage-object' in CATEGORIES, so feeding them
    // in reverse must still emit storage-object first.
    const services = [
      makeService({ id: 'aws-ec2', provider: 'aws', name: 'EC2', category: 'compute-vm' }),
      makeService({ id: 'aws-s3', provider: 'aws', name: 'S3', category: 'storage-object' }),
    ];

    const groups = groupServicesByCategory(services);

    assert.deepEqual(
      groups.map((g) => g.category),
      ['storage-object', 'compute-vm'],
    );
  });

  it('omits categories with no services', () => {
    const services = [
      makeService({ id: 'aws-s3', provider: 'aws', name: 'S3', category: 'storage-object' }),
    ];

    const groups = groupServicesByCategory(services);

    assert.equal(groups.length, 1);
    assert.equal(groups[0]?.category, 'storage-object');
  });

  it('sorts within a group by provider then name, stably', () => {
    const services = [
      makeService({ id: 'gcp-cloud-storage', provider: 'gcp', name: 'Cloud Storage', category: 'storage-object' }),
      makeService({ id: 'azure-blob-storage', provider: 'azure', name: 'Blob Storage', category: 'storage-object' }),
      makeService({ id: 'aws-s3', provider: 'aws', name: 'S3', category: 'storage-object' }),
      makeService({ id: 'aws-glacier', provider: 'aws', name: 'Glacier', category: 'storage-object' }),
    ];

    const groups = groupServicesByCategory(services);

    assert.equal(groups.length, 1);
    assert.deepEqual(
      groups[0]?.services.map((s) => s.id),
      ['aws-glacier', 'aws-s3', 'azure-blob-storage', 'gcp-cloud-storage'],
    );
  });
});
