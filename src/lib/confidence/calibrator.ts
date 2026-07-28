import { CalibrationResult, QualityRating } from "./types";
import { LabeledSample } from "../../../data/confidence/labels.schema";

export class IsotonicCalibrator {
  // Calibrated break-point mappings (Raw -> Calibrated) per category
  private categoryMap: Record<string, { x: number[]; y: number[] }> = {
    kebutuhan: {
      x: [0.0, 0.4, 0.6, 0.75, 0.85, 1.0],
      y: [0.0, 0.35, 0.65, 0.82, 0.94, 1.0],
    },
    keinginan: {
      x: [0.0, 0.35, 0.55, 0.70, 0.85, 1.0],
      y: [0.0, 0.30, 0.58, 0.78, 0.91, 1.0],
    },
    tabungan: {
      x: [0.0, 0.45, 0.65, 0.80, 0.90, 1.0],
      y: [0.0, 0.40, 0.70, 0.88, 0.96, 1.0],
    },
  };

  calibrate(rawScore: number, category: string): number {
    const clampedRaw = Math.max(0, Math.min(1, rawScore));
    const points = this.categoryMap[category] || this.categoryMap["kebutuhan"];
    return this.interpolate(clampedRaw, points.x, points.y);
  }

  predictQuality(calibratedScore: number): QualityRating {
    if (calibratedScore >= 0.90) return "perfect";
    if (calibratedScore >= 0.75) return "minor_issues";
    if (calibratedScore >= 0.50) return "major_issues";
    return "unusable";
  }

  private interpolate(x: number, xPoints: number[], yPoints: number[]): number {
    if (x <= xPoints[0]) return yPoints[0];
    if (x >= xPoints[xPoints.length - 1]) return yPoints[yPoints.length - 1];

    for (let i = 0; i < xPoints.length - 1; i++) {
      if (x >= xPoints[i] && x <= xPoints[i + 1]) {
        const t = (x - xPoints[i]) / (xPoints[i + 1] - xPoints[i]);
        return yPoints[i] + t * (yPoints[i + 1] - yPoints[i]);
      }
    }
    return x;
  }
}
