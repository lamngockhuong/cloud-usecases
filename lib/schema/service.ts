import { z } from 'zod';
import { categorySchema } from '@/lib/schema/category';
import { citationUrlSchema } from '@/lib/schema/citation-url';

export const PROVIDERS = ['aws', 'gcp', 'azure'] as const;
export const providerSchema = z.enum(PROVIDERS);
export type Provider = z.infer<typeof providerSchema>;

/**
 * Service id: `<provider>-<slug>`, kebab-case.
 *
 * The pattern is also a path-traversal guard — ids reach the filesystem when
 * loading `data/services/<id>.json` and become URL segments at
 * `/{lang}/services/[id]`.
 */
export const serviceIdSchema = z
  .string()
  .regex(
    /^(aws|gcp|azure)-[a-z0-9]+(-[a-z0-9]+)*$/,
    'Service id must be "<provider>-<kebab-slug>", e.g. "aws-s3" or "gcp-cloud-storage"',
  );

/**
 * A cross-provider equivalent.
 *
 * `caveat` is MANDATORY and must be substantive. "S3 ≈ GCS" is useful; "S3 = GCS"
 * teaches a falsehood, and an equivalence with no stated difference is exactly
 * that. The caveat must name a CONCRETE behavioural difference — a limit, a
 * consistency model, a timeout — not "similar but different".
 */
export const equivalentSchema = z.object({
  serviceId: serviceIdSchema,
  caveat: z
    .string()
    .min(40, 'Caveat must state a concrete behavioural difference, not "similar but different"'),
  /** Source for the claimed difference. Required: the caveat is itself a factual claim. */
  citation: citationUrlSchema,
});

/** A quantitative limit. Every limit is a factual claim, so every limit is cited. */
export const limitSchema = z.object({
  claim: z.string().min(1),
  citation: citationUrlSchema,
});

export const serviceSchema = z.object({
  id: serviceIdSchema,
  provider: providerSchema,
  name: z.string().min(1),
  category: categorySchema,
  /** One or two sentences on what it is. Kept in English — this is a factual identifier layer. */
  summary: z.string().min(1),
  equivalents: z.array(equivalentSchema).default([]),
  limits: z.array(limitSchema).min(1, 'At least one cited limit — an uncharacterised service teaches nothing'),
  pricingModel: z.object({
    summary: z.string().min(1),
    citation: citationUrlSchema,
  }),
  citations: z.array(citationUrlSchema).min(1),
})
  .superRefine((value, ctx) => {
    // The provider prefix in the id must agree with the provider field, or
    // `/compare` groups the service into the wrong column.
    const expectedPrefix = `${value.provider}-`;
    if (!value.id.startsWith(expectedPrefix)) {
      ctx.addIssue({
        code: 'custom',
        path: ['id'],
        message: `id "${value.id}" must start with "${expectedPrefix}" to match provider "${value.provider}"`,
      });
    }

    // A service cannot be its own equivalent.
    for (const [index, equivalent] of value.equivalents.entries()) {
      if (equivalent.serviceId === value.id) {
        ctx.addIssue({
          code: 'custom',
          path: ['equivalents', index, 'serviceId'],
          message: `"${value.id}" cannot be an equivalent of itself`,
        });
      }
    }

    // Cross-PROVIDER equivalents are the point. A same-provider "equivalent" is
    // usually a different service tier and belongs in prose, not here.
    for (const [index, equivalent] of value.equivalents.entries()) {
      const otherProvider = equivalent.serviceId.split('-')[0];
      if (otherProvider === value.provider) {
        ctx.addIssue({
          code: 'custom',
          path: ['equivalents', index, 'serviceId'],
          message: `equivalents are for CROSS-provider mapping; "${equivalent.serviceId}" is also ${value.provider}`,
        });
      }
    }
  });

export type Service = z.infer<typeof serviceSchema>;
