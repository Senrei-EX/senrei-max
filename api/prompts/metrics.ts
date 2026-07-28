export interface ParseMetricRecord {
  timestamp: number;
  adapter: "local" | "custom" | "gemini";
  fallbackTier: number;
  latencyMs: number;
  tokensUsed: number;
  success: boolean;
  error?: string;
  category?: string;
  isFallback: boolean;
}

export class MetricsCollector {
  private static buffer: ParseMetricRecord[] = [];

  static record(metric: Partial<ParseMetricRecord> & { adapter: "local" | "custom" | "gemini"; fallbackTier: number }) {
    const fullMetric: ParseMetricRecord = {
      timestamp: Date.now(),
      adapter: metric.adapter,
      fallbackTier: metric.fallbackTier,
      latencyMs: metric.latencyMs || 0,
      tokensUsed: metric.tokensUsed || 0,
      success: metric.success !== false,
      error: metric.error,
      category: metric.category,
      isFallback: metric.fallbackTier > 0,
    };
    this.buffer.push(fullMetric);
    if (this.buffer.length > 200) {
      this.buffer = this.buffer.slice(-100); // cap buffer size in memory
    }
  }

  static getRecentStats(windowMs = 3600_000) {
    const cutoff = Date.now() - windowMs;
    const recent = this.buffer.filter(m => m.timestamp > cutoff);
    const total = recent.length;
    if (total === 0) return { totalRequests: 0, successRate: 1.0, avgLatencyMs: 0 };

    const successCount = recent.filter(m => m.success).length;
    const totalLatency = recent.reduce((sum, m) => sum + m.latencyMs, 0);

    return {
      totalRequests: total,
      successRate: successCount / total,
      avgLatencyMs: totalLatency / total,
      tierDistribution: {
        local: recent.filter(m => m.adapter === "local").length,
        custom: recent.filter(m => m.adapter === "custom").length,
        gemini: recent.filter(m => m.adapter === "gemini").length,
      }
    };
  }
}
