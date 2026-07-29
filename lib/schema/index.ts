/**
 * Barrel for the `data/` layer schemas.
 *
 * NOT YET CONSUMED. Every current import site reaches for the leaf module directly
 * (`@/lib/schema/service`, `@/lib/schema/usecase`, …), which is why this file has no
 * importers today. It exists so Phase 4's app code has one place to import from as the
 * number of call sites grows; until then, treat it as scaffolding rather than as a
 * convention in force. An earlier version of this comment asserted that app code and
 * the gates both import from here, which was simply untrue.
 *
 * `verified-hash.ts` is deliberately NOT re-exported: it uses `node:fs` and
 * `node:crypto`, so pulling it in here would drag Node built-ins into any client
 * component that imports a type. Import it directly where needed.
 */
export { CATEGORIES, categorySchema, type Category } from '@/lib/schema/category';

export {
  ALLOWED_CITATION_HOSTS,
  citationUrlSchema,
  isAllowedCitation,
  type CitationUrl,
} from '@/lib/schema/citation-url';

export { provenanceSchema, type Provenance } from '@/lib/schema/provenance';

export {
  PROVIDERS,
  equivalentSchema,
  limitSchema,
  providerSchema,
  serviceIdSchema,
  serviceSchema,
  type Provider,
  type Service,
} from '@/lib/schema/service';

export {
  DIFFICULTIES,
  costSchema,
  difficultySchema,
  graphEdgeSchema,
  graphNodeSchema,
  slugSchema,
  usecaseSchema,
  type GraphEdge,
  type GraphNode,
  type UseCase,
} from '@/lib/schema/usecase';

export {
  INDEXABLE_STATUSES,
  VERIFICATION_STATUSES,
  isIndexable,
  isVerifiedStatus,
  verificationSchema,
  verificationStatusSchema,
  type Verification,
  type VerificationStatus,
} from '@/lib/schema/verification';
