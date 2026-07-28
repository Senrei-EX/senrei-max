import { LabeledSample } from "../../../data/confidence/labels.schema";
import { ParsedTransaction } from "../../../api/prompts/schema";

export function determineQuality(original: ParsedTransaction, corrected: ParsedTransaction): "perfect" | "minor_issues" | "major_issues" | "unusable" {
  let issues = 0;
  if (original.amount !== corrected.amount) issues += 2;
  if (original.category !== corrected.category) issues += 2;
  if (original.paymentMethod !== corrected.paymentMethod) issues += 1;
  if (original.aiDetails?.fundingSource !== corrected.aiDetails?.fundingSource) issues += 1;

  if (issues === 0) return "perfect";
  if (issues === 1) return "minor_issues";
  if (issues <= 3) return "major_issues";
  return "unusable";
}

export function createLabelFromCorrection(
  originalText: string,
  originalParsed: ParsedTransaction,
  corrected: ParsedTransaction,
  source: "user_correction" | "manual_review" = "user_correction"
): LabeledSample {
  const quality = determineQuality(originalParsed, corrected);

  return {
    id: `label-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    text: originalText,
    parsed: originalParsed,
    humanLabels: {
      amountCorrect: originalParsed.amount === corrected.amount,
      categoryCorrect: originalParsed.category === corrected.category,
      merchantCorrect: originalParsed.aiDetails?.merchant === corrected.aiDetails?.merchant,
      itemCorrect: originalParsed.aiDetails?.item === corrected.aiDetails?.item,
      fundingSourceCorrect: originalParsed.aiDetails?.fundingSource === corrected.aiDetails?.fundingSource,
      paymentMethodCorrect: originalParsed.paymentMethod === corrected.paymentMethod,
      overallQuality: quality,
    },
    meta: {
      source,
      timestamp: Date.now(),
      parserVersion: "v2",
      category: originalParsed.category,
    },
  };
}
