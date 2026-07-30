import { z } from 'zod';

/**
 * The three verification states, in increasing order of confidence.
 *
 * - `draft` — AI-generated or in progress. Not indexed, lives at `/incubator`.
 * - `doc-verified` — a human read the vendor documentation and confirmed every
 *   claim. Indexed.
 * - `field-tested` — additionally deployed for real, with observed cost.
 */
export const VERIFICATION_STATUSES = ['draft', 'doc-verified', 'field-tested'] as const;

export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);
export type VerificationStatus = z.infer<typeof verificationStatusSchema>;

/**
 * Statuses whose pages are allowed into the search index and the sitemap.
 *
 * THE definition of "verified". Gates 4 and 6 previously each hand-rolled
 * `status !== 'doc-verified' && status !== 'field-tested'`, which meant adding a
 * fourth status would have left both gates classifying it as neither verified nor
 * draft: Gate 4 would skip its hash (a "verified" page never re-checked) and Gate 6
 * would drop it from the denominator, loosening the brake. Zod would accept it and
 * both gates would go green with the mechanism silently off.
 */
export const INDEXABLE_STATUSES: readonly VerificationStatus[] = [
  'doc-verified',
  'field-tested',
];

export function isIndexable(status: VerificationStatus): boolean {
  return INDEXABLE_STATUSES.includes(status);
}

/**
 * Same predicate, for callers holding an unvalidated `string | undefined` — which is
 * every gate, since they read raw JSON rather than schema-parsed data.
 *
 * `isIndexable` itself is consumed by `lib/data/indexable-pages.ts`, which exposes
 * two shapes of the same rule: `isUseCaseIndexable(resolved)` for callers holding
 * a use case, and `resolveIndexability(page, bySlug)` for callers holding a docs
 * page whose `dataRef` may be absent or dangling. Everything that decides whether
 * content reaches a reader indexed goes through one of those two.
 *
 * Do NOT count the consumers here. An earlier version of this comment said "all
 * FOUR publication decisions" and was already wrong when written: `/explore`
 * rendered draft graphs on a sitemapped URL, making it a fifth. A fixed number in
 * a comment invites exactly that error, because the next surface is added
 * somewhere else. The structural answer is `loadUseCases()` returning a derived
 * `indexable` list alongside `all`, so a new surface must NAME which set it wants
 * instead of getting the unsafe one by default.
 */
export function isVerifiedStatus(status: string | undefined): boolean {
  return status !== undefined && (INDEXABLE_STATUSES as readonly string[]).includes(status);
}

/**
 * Verification block on a use case.
 *
 * The conditional rules are what make the state mean something:
 * - `field-tested` REQUIRES `fieldTestedAt` and `observedCost` — the claim "I ran
 *   this" is empty without the date and the number.
 * - `draft` REQUIRES `verifiedHash: null` — a draft carrying a hash would look
 *   verified to Gate 4.
 * - Verified states REQUIRE `verifiedHash`, `verifiedBy` and `verifiedAt` —
 *   otherwise there is nothing to re-check and nobody accountable.
 */
export const verificationSchema = z
  .object({
    status: verificationStatusSchema,
    verifiedBy: z.string().min(1).nullable().default(null),
    verifiedAt: z.iso.date().nullable().default(null),
    fieldTestedAt: z.iso.date().nullable().default(null),
    /** Observed monthly cost in USD. A number, never an account id or ARN. */
    observedCost: z.number().nonnegative().nullable().default(null),
    /**
     * Set true when Gate 4 auto-demotes a page whose content changed after
     * verification.
     *
     * This flag is the ONLY thing preventing a Gate 4 / Gate 6 deadlock: editing
     * prose on a verified page demotes it to `draft`, and if such demotions
     * counted toward the draft ratio, fixing a typo on two verified pages could
     * push the count over the limit and make the typo fix itself unmergeable.
     * Gate 6 counts only never-verified drafts.
     */
    previouslyVerified: z.boolean().default(false),
    /**
     * sha256 over the use-case JSON (minus this block) plus the VI prose.
     * See `verified-hash.ts` for the exact, pinned definition.
     */
    verifiedHash: z
      .string()
      .regex(/^sha256:[0-9a-f]{64}$/, 'Expected "sha256:" followed by 64 lowercase hex chars')
      .nullable()
      .default(null),
  })
  .superRefine((value, ctx) => {
    const verified = value.status !== 'draft';

    if (verified) {
      if (value.verifiedHash === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['verifiedHash'],
          message: `status "${value.status}" requires a verifiedHash — there is nothing for Gate 4 to re-check without it`,
        });
      }
      if (value.verifiedBy === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['verifiedBy'],
          message: `status "${value.status}" requires verifiedBy — verification needs someone accountable for it`,
        });
      }
      if (value.verifiedAt === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['verifiedAt'],
          message: `status "${value.status}" requires verifiedAt`,
        });
      }
    } else if (value.verifiedHash !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['verifiedHash'],
        message: 'status "draft" requires verifiedHash to be null, or the page would look verified to Gate 4',
      });
    }

    if (value.status === 'field-tested') {
      if (value.fieldTestedAt === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['fieldTestedAt'],
          message: 'status "field-tested" requires fieldTestedAt — "I deployed this" needs a date',
        });
      }
      if (value.observedCost === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['observedCost'],
          message:
            'status "field-tested" requires observedCost — the whole point of field-testing is comparing real cost against the estimate',
        });
      }
    }
  });

export type Verification = z.infer<typeof verificationSchema>;
