import { ConfidenceAction, QualityRating } from "./types";

export interface ConfidenceMetricRecord {
  timestamp: number;
  parserVersion: string;
  category: string;
  rawScore: number;
  calibratedScore: number;
  action: ConfidenceAction;
  humanLabel?: QualityRating;
  latencyMs: number;
}

export interface DriftAlert {
  type: "psi_drift" | "accuracy_drop";
  severity: "warning" | "critical";
  value: number;
  message: string;
}

export class ConfidenceMetricsCollector {
  private static buffer: ConfidenceMetricRecord[] = [];

  static record(metric: Partial<ConfidenceMetricRecord> & { category: string; calibratedScore: number; action: ConfidenceAction }) {
    const fullMetric: ConfidenceMetricRecord = {
      timestamp: Date.now(),
      parserVersion: metric.parserVersion || "v2",
      category: metric.category,
      rawScore: metric.rawScore || metric.calibratedScore,
      calibratedScore: metric.calibratedScore,
      action: metric.action,
      humanLabel: metric.humanLabel,
      latencyMs: metric.latencyMs || 0,
    };

    this.buffer.push(fullMetric);
    if (this.buffer.length > 500) {
      this.buffer = this.buffer.slice(-250);
    }
  }

  static calculatePSI(currentScores: number[], baselineScores: number[] = [0.85, 0.90, 0.95, 0.88, 0.92]): number {
    if (currentScores.length === 0 || baselineScores.length === 0) return 0;

    const numBins = 5;
    const binWidth = 1.0 / numBins;

    let psi = 0;
    for (let i = 0; i < numBins; i++) {
      const min = i * binWidth;
      const max = (i + 1) * binWidth;

      const currCount = currentScores.filter(s => s >= min && s < max).length;
      const baseCount = baselineScores.filter(s => s >= min && s < max).length;

      const currPct = Math.max(0.01, currCount / currentScores.length);
      const basePct = Math.max(0.01, baseCount / baselineScores.length);

      psi += (currPct - basePct) * Math.log(currPct / basePct);
    }

    return psi;
  }

  static detectDrift(): DriftAlert[] {
    const alerts: DriftAlert[] = [];
    const recent = this.buffer.slice(-50);
    if (recent.length < 10) return alerts;

    const scores = recent.map(m => m.calibratedScore);
    const psi = this.calculatePSI(scores);

    if (psi > 0.25) {
      alerts.push({
        type: "psi_drift",
        severity: psi > 0.5 ? "critical" : "warning",
        value: psi,
        message: `Population Stability Index (PSI) drift detected: ${psi.toFixed(3)}`,
      });
    }

    return alerts;
  }

  static getSummary() {
    const total = this.buffer.length;
    if (total === 0) return { total: 0, autoAcceptRate: 1.0, reviewRate: 0.0, rejectRate: 0.0 };

    const autoAccept = this.buffer.filter(m => m.action === "auto_accept").length;
    const review = this.buffer.filter(m => m.action === "review_queue").length;
    const reject = this.buffer.filter(m => m.action === "auto_reject").length;

    return {
      total,
      autoAcceptRate: autoAccept / total,
      reviewRate: review / total,
      rejectRate: reject / total,
      avgCalibratedScore: this.buffer.reduce((s, m) => s + m.calibratedScore, 0) / total,
    };
  }
}
