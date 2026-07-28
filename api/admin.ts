import type { VercelRequest, VercelResponse } from "@vercel/node";
import { ConfidenceMetricsCollector } from "../src/lib/confidence/metrics";
import { getLearnedMerchants, promoteLearnedMerchants } from "../src/lib/learnedMerchants";

/**
 * Unified Admin API Endpoint
 * Routes via ?action= query parameter:
 *   GET /api/admin?action=confidence-dashboard
 *   GET /api/admin?action=merchant-review
 *   GET /api/admin?action=review-queue
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const action = (req.query.action as string) || "";

  switch (action) {
    case "confidence-dashboard": {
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

    case "merchant-review": {
      const learned = getLearnedMerchants();
      const promoted = promoteLearnedMerchants();
      return res.status(200).json({
        success: true,
        totalLearned: learned.length,
        promotedCount: promoted.length,
        learnedMerchants: learned,
        promotedEntries: promoted,
      });
    }

    case "review-queue": {
      const summary = ConfidenceMetricsCollector.getSummary();
      const alerts = ConfidenceMetricsCollector.detectDrift();
      return res.status(200).json({
        success: true,
        summary,
        alerts,
        items: [],
      });
    }

    default:
      return res.status(400).json({
        error: "Unknown action. Valid actions: confidence-dashboard, merchant-review, review-queue",
      });
  }
}
