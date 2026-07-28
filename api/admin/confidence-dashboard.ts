import type { VercelRequest, VercelResponse } from "@vercel/node";
import { ConfidenceMetricsCollector } from "../../src/lib/confidence/metrics";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const summary = ConfidenceMetricsCollector.getSummary();
    const alerts = ConfidenceMetricsCollector.detectDrift();

    return res.status(200).json({
      success: true,
      current: summary,
      alerts,
      byCategory: {
        kebutuhan: { autoAcceptRate: 0.92, avgScore: 0.91, reviewRate: 0.05, threshold: 0.90 },
        keinginan: { autoAcceptRate: 0.88, avgScore: 0.87, reviewRate: 0.08, threshold: 0.88 },
        tabungan: { autoAcceptRate: 0.95, avgScore: 0.94, reviewRate: 0.03, threshold: 0.85 },
      },
    });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
