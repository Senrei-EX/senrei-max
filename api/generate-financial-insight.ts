import type { VercelRequest, VercelResponse } from "@vercel/node";

function getGeminiApiKey(): string | null {
  const k = process.env.GEMINI_API_KEY;
  if (k && k !== "MY_GEMINI_API_KEY" && k.trim() !== "") return k.trim();
  return null;
}

async function geminiFetch(prompt: string, apiKey: string, model = "gemini-3.5-flash"): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const body = JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] });
  console.log("GEMINI_PAYLOAD_URL:", url.replace(apiKey, "REDACTED"));
  console.log("GEMINI_PAYLOAD_BODY:", body);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gemini API returned ${res.status}: ${errBody}`);
  }
  const data = await res.json() as any;
  return data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { data, customAiEndpoint, customAiKey, customAiModel, aiMode, signals } = req.body;
  if (!data) return res.status(400).json({ error: "No data provided" });

  // Enrich data with signal flags
  const enrichedData = {
    ...data,
    signals: signals || {},
  };

  const systemPrompt = `Kamu adalah asisten keuangan pribadi yang cerdas bernama Senrei. Analisis data keuangan berikut dan berikan insight personal dalam format markdown.

Gunakan bahasa Indonesia yang hangat, santai, tapi profesional. Struktur:

# 📊 Ringkasan
- Scope data: sebutkan jumlah transaksi dan rentang siklus yang dianalisis.
- Total pemasukan: [jumlah]
- Total pengeluaran: [jumlah]
- Rasio pengeluaran/pendapatan: [persen]
- Sisa tabungan: [jumlah]

# 📈 Breakdown Pengeluaran
- **Pokok (kebutuhan)**: [jumlah] ([persen])
- **Jajan (keinginan)**: [jumlah] ([persen])
- **Tetap (rutin)**: [jumlah] ([persen])
- **Tabungan**: [jumlah] ([persen])

# 🔍 Insight Utama
- [2-3 temuan menarik dari pola belanja, misal keinginan terlalu tinggi, tabungan bagus, dll]

# 💰 Opportunity Terdeteksi
- [1-3 peluang penghematan atau perbaikan paling berdampak, diurutkan dari yang paling signifikan. Gunakan signal flags di bawah untuk identifikasi: trendDirection (increasing/decreasing), ratioFlags, dan anomalyFlags.]

# 💡 Saran Senrei
- [2-3 saran spesifik berdasarkan data, misal: kurangi jajan kopi, tingkatkan saving rate, dll]

Jangan bungkus dalam code block. HANYA output markdown. Data + Signal Flags:

\`\`\`json
${JSON.stringify(enrichedData, null, 2)}
\`\`\``;

  function localFallback() {
    const d = data;
    const income = d.incomeMonthly || 0;
    const totalSpent = d.totalSpent || 0;
    const pokok = d.pokok || 0;
    const jajan = d.jajan || 0;
    const tetap = d.tetap || 0;
    const tabungan = d.tabungan || 0;
    const ratio = income > 0 ? Math.round((totalSpent / income) * 100) : 0;
    const savings = income - totalSpent;
    const fmt = (n: number) => "Rp " + (n || 0).toLocaleString("id-ID");

    // Use signals for enriched fallback
    const sig = signals || {};
    const trend = sig.cycleTrends || {};
    const anomalies = sig.anomalies || [];
    const ratioFlags = sig.ratioFlags || {};

    let insightLines = "";
    if (jajan > pokok) {
      insightLines += `- ⚠️ Pengeluaran keinginan (${fmt(jajan)}) lebih besar dari kebutuhan pokok (${fmt(pokok)}). Coba evaluasi pos-pos jajan yang bisa dikurangi.\n`;
    } else {
      insightLines += `- ✅ Pengeluaran kebutuhan pokok terkendali dengan baik.\n`;
    }
    insightLines += ratio > 70
      ? `- ⚠️ Pengeluaran mencapai ${ratio}% dari pendapatan. Idealnya di bawah 70%.\n`
      : ratio > 50
        ? `- Pengeluaran ${ratio}% dari pendapatan — masih dalam batas wajar.\n`
        : `- ✅ Pengeluaran hanya ${ratio}% dari pendapatan. Sangat sehat!\n`;
    insightLines += tabungan > 0
      ? `- ✅ Ada alokasi tabungan sebesar ${fmt(tabungan)}. Pertahankan!\n`
      : `- ⚠️ Belum ada alokasi tabungan. Mulai sisihkan minimal 10% dari pendapatan.\n`;

    // Trend-based insights
    if (trend.jajan?.direction === "increasing") {
      insightLines += `- ⚠️ Pengeluaran jajan menunjukkan tren **naik** (${trend.jajan.change > 0 ? "+" : ""}${Math.round(trend.jajan.change * 100)}%). Perhatikan agar tidak mengganggu budget.\n`;
    }
    if (trend.pokok?.direction === "increasing") {
      insightLines += `- ⚠️ Kebutuhan pokok juga naik (${Math.round(trend.pokok.change * 100)}%). Mungkin ada biaya baru yang perlu dianggarkan.\n`;
    }
    if (anomalies.length > 0) {
      insightLines += `- 🔔 Terdeteksi ${anomalies.length} anomali pengeluaran yang perlu dicek.\n`;
    }

    // Opportunity section
    let opportunities = "";
    if (jajan > pokok) {
      opportunities += `💰 **Opportunity:** Alihkan sebagian dana jajan ke tabungan — potensi hemat ~${fmt(Math.round(jajan * 0.3))}/bulan.\n`;
    }
    if (ratio > 70) {
      opportunities += `💰 **Opportunity:** Targetkan rasio pengeluaran di bawah 70% — hemat minimal ${fmt(Math.round(income * (ratio - 65) / 100))}/bulan.\n`;
    }
    if (tabungan === 0 && income > 0) {
      opportunities += `💰 **Opportunity:** Mulai saving rate 10% = ${fmt(Math.round(income * 0.1))}/bulan → ${fmt(Math.round(income * 0.1 * 12))}/tahun.\n`;
    }

    return `# 📊 Ringkasan Keuangan
Total pemasukan: **${fmt(income)}**
Total pengeluaran: **${fmt(totalSpent)}** (${ratio}% dari pendapatan)
Sisa tabungan: **${fmt(savings)}** (${income > 0 ? Math.round((savings / income) * 100) : 0}% dari pendapatan)

# 📈 Breakdown Pengeluaran
- **Pokok (kebutuhan)**: ${fmt(pokok)} (${totalSpent > 0 ? Math.round((pokok / totalSpent) * 100) : 0}%)
- **Jajan (keinginan)**: ${fmt(jajan)} (${totalSpent > 0 ? Math.round((jajan / totalSpent) * 100) : 0}%)
- **Tetap (rutin)**: ${fmt(tetap)} (${totalSpent > 0 ? Math.round((tetap / totalSpent) * 100) : 0}%)
- **Tabungan**: ${fmt(tabungan)} (${totalSpent > 0 ? Math.round((tabungan / totalSpent) * 100) : 0}%)

# 🔍 Insight Utama
${insightLines}
${opportunities}
# 💡 Saran Senrei
${jajan > pokok ? `- Coba kurangi jajan non-esensial dan alihkan ke tabungan atau investasi.` : `- Tingkatkan persentase tabungan secara bertahap menuju 20% pendapatan.`}
- Catat setiap pengeluaran secara rutin agar pola keuangan semakin terlihat jelas.
- Review pengeluaran tetap bulanan dan evaluasi mana yang bisa di-nego atau diganti.`;
  }

  const sendResponse = (narrative: string, mode: string) => res.status(200).json({ narrative, mode });

  if (aiMode === "local" || (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === ""))) {
    return sendResponse(localFallback(), "local");
  }

  if (customAiEndpoint?.trim()) {
    try {
      let url = customAiEndpoint.trim();
      if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
        url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
      }
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (customAiKey?.trim()) headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
      const response = await fetch(url, {
        method: "POST", headers,
        body: JSON.stringify({ model: customAiModel || "gpt-4o-mini", messages: [{ role: "user", content: systemPrompt }] }),
      });
      if (!response.ok) throw new Error("Status failed");
      const resData = await response.json() as any;
      let replyText = "";
      if (resData.choices?.[0]?.message) replyText = resData.choices[0].message.content || "";
      else if (resData.response) replyText = resData.response;
      return sendResponse(replyText.trim() || localFallback(), "custom");
    } catch (e) {
      console.log("Custom AI endpoint failed for Full Insight. Using local fallback.");
      return sendResponse(localFallback(), "local");
    }
  }

  const geminiKey = customAiKey?.trim() || getGeminiApiKey();
  if (!geminiKey) return sendResponse(localFallback(), "local");

  try {
    const replyText = await geminiFetch(systemPrompt, geminiKey);
    return sendResponse(replyText.trim() || localFallback(), "gemini");
  } catch (err) {
    console.error("Gemini failed for Full Insight. Using local fallback.");
    return sendResponse(localFallback(), "local");
  }
}
