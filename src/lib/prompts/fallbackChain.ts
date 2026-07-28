import { ParserAdapter, LocalParserAdapter, CustomAIAdapter, GeminiAdapter } from "./adapters";
import { SchemaValidator } from "./validator";
import { ParsedTransaction } from "./schema";
import { MetricsCollector } from "./metrics";

export interface FallbackResult {
  parsed: ParsedTransaction;
  adapter: "local" | "custom" | "gemini";
  latencyMs: number;
  fallbackTier: number;
  isFallback: boolean;
}

export class FallbackChain {
  private adapters: { adapter: ParserAdapter; condition?: (options: any) => boolean }[] = [
    { adapter: new LocalParserAdapter() },
    { adapter: new CustomAIAdapter(), condition: (opts) => !!opts.customEndpoint },
    { adapter: new GeminiAdapter(), condition: (opts) => !!opts.aiClient },
  ];

  async execute(text: string, systemPrompt: string, options: any = {}): Promise<FallbackResult> {
    const startAll = Date.now();
    let lastError: any = null;

    for (let tier = 0; tier < this.adapters.length; tier++) {
      const { adapter, condition } = this.adapters[tier];
      if (condition && !condition(options)) {
        continue;
      }

      const tierStart = Date.now();
      try {
        const rawJson = await adapter.parse(text, systemPrompt, options);
        const validation = SchemaValidator.validate(rawJson);

        if (validation.success) {
          const latencyMs = Date.now() - tierStart;
          MetricsCollector.record({
            adapter: adapter.name,
            fallbackTier: tier,
            latencyMs,
            success: true,
            category: validation.data.category,
          });

          return {
            parsed: validation.data,
            adapter: adapter.name,
            latencyMs: Date.now() - startAll,
            fallbackTier: tier,
            isFallback: tier > 0,
          };
        }

        MetricsCollector.record({
          adapter: adapter.name,
          fallbackTier: tier,
          latencyMs: Date.now() - tierStart,
          success: false,
          error: "Schema validation failed",
        });
      } catch (err: any) {
        lastError = err;
        MetricsCollector.record({
          adapter: adapter.name,
          fallbackTier: tier,
          latencyMs: Date.now() - tierStart,
          success: false,
          error: err.message || "Adapter error",
        });
      }
    }

    // Ultimate local parser fallback if network AI fails completely
    const localAdapter = new LocalParserAdapter();
    const rawJson = await localAdapter.parse(text);
    const validation = SchemaValidator.validate(rawJson);
    if (validation.success) {
      return {
        parsed: validation.data,
        adapter: "local",
        latencyMs: Date.now() - startAll,
        fallbackTier: 0,
        isFallback: true,
      };
    }

    throw lastError || new Error("All parser adapters failed");
  }
}
