import type { VercelRequest, VercelResponse } from "@vercel/node";
import { ConfidenceMetricsCollector } from "../../src/lib/confidence/metrics";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
    const summary = ConfidenceMetricsCollector.getSummary();
    const alerts = ConfidenceMetricsCollector.detectDrift();
    return res.status(200).json({
      success: true,
      summary,
      alerts,
      items: [],
    });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
