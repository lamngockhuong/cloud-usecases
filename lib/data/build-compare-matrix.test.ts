import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCompareMatrix } from '@/lib/data/build-compare-matrix';
import { makeService } from '@/lib/data/test-fixtures';

/**
 * `buildCompareMatrix` is the one piece of logic `/compare` depends on, and
 * `pnpm test` only collects `lib/**` — so it is tested here rather than by
 * rendering the page (see phase-02 plan constraint 1).
 */

const CAVEAT_A = 'A single Cloud Storage object caps at 5 TiB versus S3 multipart at 50 TB.';
const CAVEAT_B = 'Cloud Storage IAM changes are only eventually consistent, unlike S3 permissions.';

describe('buildCompareMatrix', () => {
  it('returns an empty array for empty input', () => {
    assert.deepEqual(buildCompareMatrix([]), []);
  });

  it('orders rows by the CATEGORIES enum order, not input order', () => {
    // 'compute-vm' comes after 'storage-object' in CATEGORIES, so feeding them
    // in reverse must still emit storage-object first.
    const services = [
      makeService({ id: 'aws-ec2', provider: 'aws', name: 'EC2', category: 'compute-vm' }),
      makeService({ id: 'aws-s3', provider: 'aws', name: 'S3', category: 'storage-object' }),
    ];

    const rows = buildCompareMatrix(services);

    assert.deepEqual(
      rows.map((r) => r.category),
      ['storage-object', 'compute-vm'],
    );
  });

  it('omits categories with no catalogued service from any provider', () => {
    const services = [
      makeService({ id: 'aws-s3', provider: 'aws', name: 'S3', category: 'storage-object' }),
    ];

    const rows = buildCompareMatrix(services);

    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.category, 'storage-object');
  });

  it('renders a category populated by only one provider, with empty cells for the rest', () => {
    const services = [
      makeService({ id: 'aws-sqs', provider: 'aws', name: 'SQS', category: 'queue' }),
    ];

    const rows = buildCompareMatrix(services);

    assert.equal(rows.length, 1);
    const row = rows[0];
    assert.equal(row?.cells.aws.length, 1);
    assert.deepEqual(row?.cells.gcp, []);
    assert.deepEqual(row?.cells.azure, []);
  });

  it('leaves equivalents empty for a service with none declared', () => {
    const services = [
      makeService({ id: 'aws-sqs', provider: 'aws', name: 'SQS', category: 'queue' }),
    ];

    const rows = buildCompareMatrix(services);

    assert.deepEqual(rows[0]?.cells.aws[0]?.equivalents, []);
  });

  it('mirrors a one-directionally declared equivalent onto the silent side', () => {
    // Only aws-s3 declares the pairing; gcp-cloud-storage says nothing back.
    const services = [
      makeService({
        id: 'aws-s3',
        provider: 'aws',
        name: 'S3',
        category: 'storage-object',
        equivalents: [
          { serviceId: 'gcp-cloud-storage', caveat: CAVEAT_A, citation: 'https://docs.cloud.google.com/storage/quotas' },
        ],
      }),
      makeService({ id: 'gcp-cloud-storage', provider: 'gcp', name: 'Cloud Storage', category: 'storage-object' }),
    ];

    const rows = buildCompareMatrix(services);
    const row = rows[0];

    const awsEquivalent = row?.cells.aws[0]?.equivalents[0];
    const gcpEquivalent = row?.cells.gcp[0]?.equivalents[0];

    assert.equal(awsEquivalent?.serviceId, 'gcp-cloud-storage');
    assert.equal(awsEquivalent?.caveat, CAVEAT_A);

    // The silent side gets the same caveat and citation mirrored onto it — the
    // pair must render identically regardless of who declared it.
    assert.equal(gcpEquivalent?.serviceId, 'aws-s3');
    assert.equal(gcpEquivalent?.caveat, CAVEAT_A);
    assert.equal(gcpEquivalent?.citation, 'https://docs.cloud.google.com/storage/quotas');
  });

  it('keeps each side\'s own caveat when both directions are declared', () => {
    const services = [
      makeService({
        id: 'aws-s3',
        provider: 'aws',
        name: 'S3',
        category: 'storage-object',
        equivalents: [
          { serviceId: 'gcp-cloud-storage', caveat: CAVEAT_A, citation: 'https://docs.cloud.google.com/storage/quotas' },
        ],
      }),
      makeService({
        id: 'gcp-cloud-storage',
        provider: 'gcp',
        name: 'Cloud Storage',
        category: 'storage-object',
        equivalents: [
          { serviceId: 'aws-s3', caveat: CAVEAT_B, citation: 'https://docs.cloud.google.com/storage/docs/consistency' },
        ],
      }),
    ];

    const rows = buildCompareMatrix(services);
    const row = rows[0];

    assert.equal(row?.cells.aws[0]?.equivalents[0]?.caveat, CAVEAT_A);
    assert.equal(row?.cells.gcp[0]?.equivalents[0]?.caveat, CAVEAT_B);
  });
});
