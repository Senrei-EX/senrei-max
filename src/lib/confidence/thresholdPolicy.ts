export interface CategoryThresholds {
  autoAccept: number;
  reviewMin: number;
  reviewMax: number;
  autoReject: number;
}

export interface ThresholdPolicy {
  default: CategoryThresholds;
  categoryOverrides: Record<string, CategoryThresholds>;
}

export const DEFAULT_THRESHOLD_POLICY: ThresholdPolicy = {
  default: {
    autoAccept: 0.90,
    reviewMin: 0.65,
    reviewMax: 0.90,
    autoReject: 0.65,
  },
  categoryOverrides: {
    tabungan: {
      autoAccept: 0.85,
      reviewMin: 0.60,
      reviewMax: 0.85,
      autoReject: 0.60,
    },
    keinginan: {
      autoAccept: 0.88,
      reviewMin: 0.62,
      reviewMax: 0.88,
      autoReject: 0.62,
    },
    kebutuhan: {
      autoAccept: 0.90,
      reviewMin: 0.65,
      reviewMax: 0.90,
      autoReject: 0.65,
    },
  },
};

export function getThresholdsForCategory(category: string, policy: ThresholdPolicy = DEFAULT_THRESHOLD_POLICY): CategoryThresholds {
  return policy.categoryOverrides[category] || policy.default;
}
