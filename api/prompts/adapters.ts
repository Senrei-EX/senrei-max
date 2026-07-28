import { fallbackLocalParser } from "../../src/lib/localParser";

export interface ParserAdapter {
  name: "local" | "custom" | "gemini";
  maxLatencyMs: number;
  parse(text: string, systemPrompt: string, options?: any): Promise<string>;
}

export class LocalParserAdapter implements ParserAdapter {
  name = "local" as const;
  maxLatencyMs = 100;

  async parse(text: string): Promise<string> {
    const result = await fallbackLocalParser(text);
    return JSON.stringify(result);
  }
}

export class CustomAIAdapter implements ParserAdapter {
  name = "custom" as const;
  maxLatencyMs = 8000;

  async parse(text: string, systemPrompt: string, options?: { endpoint: string; key?: string; model?: string }): Promise<string> {
    if (!options?.endpoint) {
      throw new Error("Custom AI endpoint not configured");
    }

    let url = options.endpoint.trim();
    if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
      url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
    }

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (options.key?.trim()) headers["Authorization"] = `Bearer ${options.key.trim()}`;

    const body = {
      model: options.model || "gpt-4o-mini",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `Teks Input: "${text}"` }
      ],
      temperature: 0.1,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.maxLatencyMs);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Custom AI returned ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || data.response || JSON.stringify(data);
      return typeof content === "string" ? content : JSON.stringify(content);
    } finally {
      clearTimeout(timeout);
    }
  }
}

export class GeminiAdapter implements ParserAdapter {
  name = "gemini" as const;
  maxLatencyMs = 15000;

  async parse(text: string, systemPrompt: string, options?: { aiClient: any }): Promise<string> {
    if (!options?.aiClient) {
      throw new Error("Gemini AI client not initialized");
    }

    const fullPrompt = `${systemPrompt}\n\nTeks Input: "${text}"`;
    const response = await options.aiClient.models.generateContent({
      model: "gemini-2.5-flash",
      contents: fullPrompt,
    });

    const responseText = response.text || "";
    if (!responseText) {
      throw new Error("Empty response from Gemini API");
    }
    return responseText;
  }
}
