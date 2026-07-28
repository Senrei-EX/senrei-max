import { z } from "zod";
import { ParsedTransactionSchema } from "../../src/lib/prompts/schema";

export const HumanLabelsSchema = z.object({
  amountCorrect: z.boolean(),
  categoryCorrect: z.boolean(),
  merchantCorrect: z.boolean(),
  itemCorrect: z.boolean(),
  fundingSourceCorrect: z.boolean(),
  paymentMethodCorrect: z.boolean(),
  overallQuality: z.enum(["perfect", "minor_issues", "major_issues", "unusable"]),
});

export const LabeledSampleSchema = z.object({
  id: z.string(),
  text: z.string(),
  parsed: ParsedTransactionSchema,
  humanLabels: HumanLabelsSchema,
  meta: z.object({
    source: z.enum(["user_correction", "manual_review", "synthetic"]),
    timestamp: z.number(),
    parserVersion: z.string(),
    category: z.enum(["kebutuhan", "keinginan", "tabungan"]),
  }),
});

export type HumanLabels = z.infer<typeof HumanLabelsSchema>;
export type LabeledSample = z.infer<typeof LabeledSampleSchema>;
