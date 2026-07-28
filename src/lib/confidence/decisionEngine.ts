import { ComponentScores, ConfidenceDecision, ConfidenceAction } from "./types";
import { IsotonicCalibrator } from "./calibrator";
import { ThresholdPolicy, DEFAULT_THRESHOLD_POLICY, getThresholdsForCategory } from "./thresholdPolicy";

const calibrator = new IsotonicCalibrator();

export function calculateRawScore(rawScores: ComponentScores): number {
  const amountWeight = 0.45;
  const categoryWeight = 0.30;
  const leftoverWeight = 0.20;
  const merchantWeight = 0.05;

  const baseScore =
    rawScores.amount * amountWeight +
    rawScores.category * categoryWeight +
    rawScores.leftover * leftoverWeight;

  return Math.min(1.0, baseScore + rawScores.merchant * merchantWeight);
}

export function makeDecision(
  rawScores: ComponentScores,
  category: string,
  policy: ThresholdPolicy = DEFAULT_THRESHOLD_POLICY
): ConfidenceDecision {
  const rawScore = calculateRawScore(rawScores);
  const calibratedScore = calibrator.calibrate(rawScore, category);
  const thresholds = getThresholdsForCategory(category, policy);

  let action: ConfidenceAction;
  let reviewReason: string | undefined = undefined;

  if (calibratedScore >= thresholds.autoAccept) {
    action = "auto_accept";
  } else if (calibratedScore < thresholds.autoReject) {
    action = "auto_reject";
    reviewReason = `Low confidence score (${calibratedScore.toFixed(2)} < ${thresholds.autoReject})`;
  } else {
    action = "review_queue";
    reviewReason = `Score ${calibratedScore.toFixed(2)} falls in review queue range [${thresholds.reviewMin}, ${thresholds.reviewMax})`;
  }

  const quality = calibrator.predictQuality(calibratedScore);

  return {
    calibratedScore,
    rawScore,
    category,
    quality,
    action,
    shouldReview: action === "review_queue",
    reviewReason,
    componentScores: rawScores,
  };
}
