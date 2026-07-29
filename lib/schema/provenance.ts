import { z } from 'zod';

/**
 * Where a use case came from.
 *
 * Either hand-authored (all generator fields null) or generated (all three
 * present). The refinement rejects the dangerous middle: content with no
 * provenance AND no hand-author claim, which is how untracked AI output slips in
 * looking like considered work.
 *
 * `generator` is the prompt/pipeline version, so a later discovery that "prompt
 * v3 systematically overstated egress cost" can be traced to exactly the pages it
 * produced.
 */
export const provenanceSchema = z
  .object({
    /** Prompt or pipeline version, e.g. `usecase-drafter@v3`. */
    generator: z.string().min(1).nullable().default(null),
    /** Model id, e.g. `claude-opus-5`. */
    model: z.string().min(1).nullable().default(null),
    generatedAt: z.iso.date().nullable().default(null),
    handAuthored: z.boolean(),
  })
  .superRefine((value, ctx) => {
    const generatorFields = [
      ['generator', value.generator],
      ['model', value.model],
      ['generatedAt', value.generatedAt],
    ] as const;

    if (value.handAuthored) {
      for (const [key, fieldValue] of generatorFields) {
        if (fieldValue !== null) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: `handAuthored: true requires ${key} to be null — it was not generated`,
          });
        }
      }
      return;
    }

    for (const [key, fieldValue] of generatorFields) {
      if (fieldValue === null) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `handAuthored: false requires ${key} — generated content must record what produced it`,
        });
      }
    }
  });

export type Provenance = z.infer<typeof provenanceSchema>;
