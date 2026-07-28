import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  buildPaymentMethodPromptList,
  buildFundingSourcePromptList,
  MERCHANT_CHANNELS,
  MERCHANT_CATEGORIES,
} from "./_prompts.js";
import { PromptRegistry } from "../src/lib/prompts/registry.js";
import { FewShotSelector } from "../src/lib/prompts/selector.js";
import { TokenBudget, estimateTokens } from "../src/lib/prompts/tokenBudget.js";
import { FallbackChain } from "../src/lib/prompts/fallbackChain.js";
import { fallbackLocalParser } from "../src/lib/localParser.js";
import { GoogleGenAI } from "@google/genai";

function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "MY_GEMINI_API_KEY" || key.trim() === "") return null;
  return key.trim();
}

function isValidCustomEndpoint(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_) {
    return false;
  }
}

const fallbackChain = new FallbackChain();

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed. Use POST." });
  }

  const {
    text,
    personalInstances = [],
    customAiEndpoint,
    customAiKey,
    customAiModel,
    aiMode = "auto",
    promptVersion = "v2",
    isTestConnection,
  } = req.body || {};

  // Connection test mode
  if (isTestConnection) {
    if (aiMode === "local") {
      return res.json({ success: true, isFallback: false });
    }
    if (aiMode === "custom") {
      if (!customAiEndpoint || !isValidCustomEndpoint(customAiEndpoint)) {
        return res.json({ isFallback: true, aiError: "Endpoint Custom AI tidak valid" });
      }
      return res.json({ success: true, isFallback: false });
    }
    const geminiKey = customAiKey?.trim() || getGeminiApiKey();
    if (!geminiKey) return res.json({ isFallback: true, aiError: "Gemini API key tidak terkonfigurasi" });
    return res.json({ success: true, isFallback: false });
  }

  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Input teks tidak valid." });
  }

  if (aiMode === "local") {
    const result = await fallbackLocalParser(text);
    return res.json({ ...result, isFallback: false });
  }

  // Build modular prompt using PromptRegistry, FewShotSelector, & TokenBudget
  const template = PromptRegistry.get(promptVersion as any);
  const fewShots = FewShotSelector.select(undefined, [], 3);
  const fewShotText = fewShots.length > 0
    ? `\n\nCONTOH PARSING REAL (FEW-SHOT):\n${fewShots.map(fs => `Input: "${fs.input}" -> Output: ${JSON.stringify(fs.output)}`).join("\n")}`
    : "";

  const rawInstances = Array.isArray(personalInstances) ? personalInstances : [];
  const modelName = customAiModel || "gemini-2.5-flash";
  const basePromptWithoutInstances = `${template.system}${fewShotText}\n\naiDetails > paymentMethodDetail:\n${buildPaymentMethodPromptList()}\n\naiDetails > merchantChannel: ${MERCHANT_CHANNELS.map((c) => `"${c.id}"`).join(" | ")} | null\naiDetails > merchantCategory: ${MERCHANT_CATEGORIES.map((c) => `"${c.id}"`).join(" | ")}`;

  const availableTokens = TokenBudget.calculateAvailable(modelName, estimateTokens(basePromptWithoutInstances));
  const truncatedInstances = TokenBudget.truncateInstances(rawInstances, availableTokens);
  const instancesPrompt = buildFundingSourcePromptList(truncatedInstances);

  const systemInstructions = `${basePromptWithoutInstances}\n\naiDetails > fundingSource (daftar resmi):\n${instancesPrompt}`;

  // Initialize Gemini client if key present
  let aiClient: GoogleGenAI | null = null;
  const geminiKey = customAiKey?.trim() || getGeminiApiKey();
  if (geminiKey) {
    try {
      aiClient = new GoogleGenAI({ apiKey: geminiKey });
    } catch (_) { /* ignore */ }
  }

  try {
    const result = await fallbackChain.execute(text, systemInstructions, {
      customEndpoint: customAiEndpoint,
      customKey: customAiKey,
      customModel: customAiModel,
      aiClient,
    });

    return res.status(200).json({
      ...result.parsed,
      isFallback: result.isFallback,
      adapter: result.adapter,
    });
  } catch (err: any) {
    console.error("FallbackChain execution error:", err.message);
    const localResult = await fallbackLocalParser(text);
    return res.json({ ...localResult, isFallback: true, aiError: err.message });
  }
}
