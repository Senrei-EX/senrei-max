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

  const { data, customAiEndpoint, customAiKey, customAiModel, aiMode } = req.body;
  if (!data) return res.status(400).json({ error: "No data provided" });

  const systemPrompt = `Kamu adalah asisten keuangan pribadi yang cerdas bernama Senrei. Analisis data keuangan berikut dan berikan insight personal dalam format markdown.

Gunakan bahasa Indonesia yang hangat, santai, tapi profesional. Struktur:

# 📊 Ringkasan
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

# 💡 Saran Senrei
- [2-3 saran spesifik berdasarkan data, misal: kurangi jajan kopi, tingkatkan saving rate, dll]

Jangan bungkus dalam code block. HANYA output markdown. Data:

\`\`\`json
${JSON.stringify(data, null, 2)}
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
${jajan > pokok ? `- ⚠️ Pengeluaran keinginan (${fmt(jajan)}) lebih besar dari kebutuhan pokok (${fmt(pokok)}). Coba evaluasi pos-pos jajan yang bisa dikurangi.` : `- ✅ Pengeluaran kebutuhan pokok terkendali dengan baik.`}
${ratio > 70 ? `- ⚠️ Pengeluaran mencapai ${ratio}% dari pendapatan. Idealnya di bawah 70%.` : ratio > 50 ? `- Pengeluaran ${ratio}% dari pendapatan — masih dalam batas wajar.` : `- ✅ Pengeluaran hanya ${ratio}% dari pendapatan. Sangat sehat!`}
${tabungan > 0 ? `- ✅ Ada alokasi tabungan sebesar ${fmt(tabungan)}. Pertahankan!` : `- ⚠️ Belum ada alokasi tabungan. Mulai sisihkan minimal 10% dari pendapatan.`}

# 💡 Saran Senrei
${jajan > pokok ? `- Coba kurangi jajan non-esensial dan alihkan ke tabungan atau investasi.` : `- Tingkatkan persentase tabungan secara bertahap menuju 20% pendapatan.`}
- Catat setiap pengeluaran secara rutin agar pola keuangan semakin terlihat jelas.
- Review pengeluaran tetap bulanan dan evaluasi mana yang bisa di-nego atau diganti.`;
  }

  if (aiMode === "local" || (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === ""))) {
    return res.status(200).json({ narrative: localFallback() });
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
      return res.status(200).json({ narrative: replyText.trim() || localFallback() });
    } catch (e) {
      console.log("Custom AI endpoint failed for Full Insight. Using local fallback.");
      return res.status(200).json({ narrative: localFallback() });
    }
  }

  const geminiKey = customAiKey?.trim() || getGeminiApiKey();
  if (!geminiKey) return res.status(200).json({ narrative: localFallback() });

  try {
    const replyText = await geminiFetch(systemPrompt, geminiKey);
    return res.status(200).json({ narrative: replyText.trim() || localFallback() });
  } catch (err) {
    console.error("Gemini failed for Full Insight. Using local fallback.");
    return res.status(200).json({ narrative: localFallback() });
  }
}
