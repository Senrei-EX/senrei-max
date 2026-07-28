export function estimateTokens(text: string): number {
  if (!text) return 0;
  // Approximation for Indonesian/English: 1 token ≈ 4 characters
  return Math.ceil(text.length / 4);
}

export class TokenBudget {
  static readonly MODEL_LIMITS: Record<string, number> = {
    "gemini-2.5-flash": 1_000_000,
    "gemini-1.5-flash": 1_000_000,
    "custom": 128_000,
    "local": 4_000,
  };

  static readonly RESERVED = {
    systemPrompt: 800,
    fewShots: 1_200,
    outputSchema: 300,
    outputTokens: 2_000,
    safetyMargin: 500,
  };

  static calculateAvailable(model: string, systemTokens: number): number {
    const limit = this.MODEL_LIMITS[model] ?? 4_000;
    const reserved = Object.values(this.RESERVED).reduce((a, b) => a + b, 0) + systemTokens;
    return Math.max(0, limit - reserved);
  }

  static truncateInstances<T>(instances: T[], maxTokens: number): T[] {
    let tokens = 0;
    const result: T[] = [];

    for (const inst of instances) {
      const estTokens = estimateTokens(JSON.stringify(inst));
      if (tokens + estTokens > maxTokens) break;
      result.push(inst);
      tokens += estTokens;
    }

    return result;
  }
}
