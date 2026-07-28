export interface ComponentScores {
  amount: number;
  category: number;
  leftover: number;
  merchant: number;
}

export type ConfidenceAction = "auto_accept" | "review_queue" | "auto_reject";
export type QualityRating = "perfect" | "minor_issues" | "major_issues" | "unusable";

export interface ConfidenceDecision {
  calibratedScore: number;
  rawScore: number;
  category: string;
  quality: QualityRating;
  action: ConfidenceAction;
  shouldReview: boolean;
  reviewReason?: string;
  componentScores: ComponentScores;
}

export interface CalibrationResult {
  rawScore: number;
  calibratedScore: number;
  category: string;
  predictedQuality: QualityRating;
  shouldReview: boolean;
}
