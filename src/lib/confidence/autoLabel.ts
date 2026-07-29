import { LabeledSample } from "../../../data/confidence/labels.schema";
import { ParsedTransaction } from "../parser/types";

export function determineQuality(original: ParsedTransaction, corrected: ParsedTransaction): "perfect" | "minor_issues" | "major_issues" | "unusable" {
  let issues = 0;
  if (original.amount.value !== corrected.amount.value) issues += 2;
  if (original.category.value !== corrected.category.value) issues += 2;
  if (original.paymentMethod.value !== corrected.paymentMethod.value) issues += 1;
  if (original.fundingSource.value !== corrected.fundingSource.value) issues += 1;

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
      amountCorrect: originalParsed.amount.value === corrected.amount.value,
      categoryCorrect: originalParsed.category.value === corrected.category.value,
      merchantCorrect: originalParsed.merchant.value === corrected.merchant.value,
      itemCorrect: originalParsed.description.value === corrected.description.value,
      fundingSourceCorrect: originalParsed.fundingSource.value === corrected.fundingSource.value,
      paymentMethodCorrect: originalParsed.paymentMethod.value === corrected.paymentMethod.value,
      overallQuality: quality,
    },
    meta: {
      source,
      timestamp: Date.now(),
      parserVersion: "v2",
      category: originalParsed.category.value as any,
    },
  };
}
