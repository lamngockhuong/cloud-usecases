import { z } from 'zod';

/**
 * Capability categories for the service catalog.
 *
 * CLOSED enum, deliberately. An open string field lets a model invent
 * near-duplicate categories ("object-storage", "objectStorage", "blob-store") and
 * the taxonomy rots within a dozen entries — at which point `/compare` cannot
 * group anything. Widening a closed enum is a one-line change; recovering a
 * rotted open taxonomy is a migration.
 *
 * Rows of the `/compare` table (Phase 4) ARE this enum, so a category only earns
 * a place here if a cross-provider comparison of it would teach something.
 */
export const CATEGORIES = [
  'storage-object',
  'storage-block',
  'storage-file',
  'compute-serverless',
  'compute-vm',
  'compute-container',
  'container-orchestration',
  'database-relational',
  'database-nosql',
  'database-cache',
  'data-warehouse',
  'queue',
  'event-bus',
  'streaming',
  'notification',
  'cdn',
  'dns',
  'load-balancer',
  'api-gateway',
  'iam',
  'secrets-management',
  'monitoring',
  'logging',
  'workflow-orchestration',
] as const;

export const categorySchema = z.enum(CATEGORIES);

export type Category = z.infer<typeof categorySchema>;
