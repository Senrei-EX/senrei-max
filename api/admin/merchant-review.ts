import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getLearnedMerchants, promoteLearnedMerchants } from "../../src/lib/learnedMerchants";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "GET") {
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

  return res.status(405).json({ error: "Method not allowed" });
}
