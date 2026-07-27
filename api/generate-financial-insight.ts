import type { VercelRequest, VercelResponse } from "@vercel/node";

function getGeminiApiKey(): string | null {
  const k = process.env.GEMINI_API_KEY;
  if (k && k !== "MY_GEMINI_API_KEY" && k.trim() !== "") return k.trim();
  return null;
}

function isValidCustomEndpoint(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 30000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(id);
  }
}

async function geminiFetch(prompt: string, apiKey: string, model = "gemini-3.5-flash"): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const body = JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] });
  console.log("GEMINI_PAYLOAD_URL:", url.replace(apiKey, "REDACTED"));
  console.log("GEMINI_PAYLOAD_BODY:", body);
  const res = await fetchWithTimeout(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  }, 30000);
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

  const enrichedData = { ...data, signals: signals || {} };
  const fmt = (n: number) => "Rp " + (n || 0).toLocaleString("id-ID");
  const income = data.incomeMonthly || 0;

  const dailyBudgetTarget = data.targetDailyMax ? fmt(data.targetDailyMax) : "-";
  const targetSavingPct = data.targetTabunganPct ?? 20;
  const projectedTotal = data.projection?.total ? fmt(data.projection.total) : "-";
  const gapDailyLabel = data.gapToTarget?.dailyMax !== undefined ? fmt(data.gapToTarget.dailyMax) : "-";

  const systemPrompt = `Kamu adalah asisten keuangan pribadi yang cerdas bernama Senrei. Analisis data keuangan berikut dan keluarkan HANYA JSON tanpa markdown, tanpa code block, tanpa teks lain.

INSTRUKSI KETAT:
1. Cek kecukupan data: jika transactionCount < 10 ATAU currentDay < 5, turunkan tingkat keyakinan klaim; sebutkan eksplisit datanya masih terbatas; jangan buat kesimpulan tajam dari sampel kecil.
2. Interpretasikan semua angka relatif ke posisi currentDay/totalDaysInCycle — "belum ada tabungan" beda makna di hari ke-3 vs hari ke-24.
3. Setiap opportunity WAJIB dibandingkan ke baseline milik user sendiri (historicalAvg atau targetTabunganPct/targetDailyMax), BUKAN rule-of-thumb generik.
4. Setiap saran WAJIB dikuantifikasi ke rupiah/persen spesifik dari data user — gunakan angka dari projection, gapToTarget, deltaPct yang sudah dihitung.
5. Jika ada kategori over-budget sementara kategori lain surplus, sarankan rebalance spesifik antar-kategori (pokok/jajan/tetap/tabungan).
6. DILARANG keluarkan saran generik yang bisa berlaku untuk profil manapun — setiap saran harus mengandung angka spesifik.
7. "Insight Utama" harus 1 kalimat padat, bukan daftar observasi.

Data spesifik hari ini:
- Posisi siklus: hari ke-${data.currentDay || "?"} dari ${data.totalDaysInCycle || "?"} hari
- Target tabungan: ${targetSavingPct}% dari income (≈ ${data.gapToTarget?.tabungan !== undefined ? fmt(Math.abs(data.gapToTarget.tabungan)) : "-"} lagi untuk capai target)
- Anggaran harian: ${dailyBudgetTarget}/hari
- Proyeksi akhir siklus: ${projectedTotal}
- Gap anggaran harian: ${gapDailyLabel}

Perbandingan historis (Δ = selisih vs rata-rata siklus lalu):
- Pokok: ${data.historicalAvg?.pokok ? fmt(data.historicalAvg.pokok) : "-"} (${data.deltaPct?.pokok != null ? (data.deltaPct.pokok > 0 ? "+" : "") + data.deltaPct.pokok + "%" : "-"})
- Jajan: ${data.historicalAvg?.jajan ? fmt(data.historicalAvg.jajan) : "-"} (${data.deltaPct?.jajan != null ? (data.deltaPct.jajan > 0 ? "+" : "") + data.deltaPct.jajan + "%" : "-"})
- Tetap: ${data.historicalAvg?.tetap ? fmt(data.historicalAvg.tetap) : "-"} (${data.deltaPct?.tetap != null ? (data.deltaPct.tetap > 0 ? "+" : "") + data.deltaPct.tetap + "%" : "-"})

WAJIB keluarkan JSON dengan skema berikut (HANYA JSON, tanpa teks lain):
{
  "insightUtama": "string — 1 kalimat kesimpulan paling penting",
  "opportunities": [
    {
      "kategori": "string — nama kategori (pokok/jajan/tetap/tabungan)",
      "baselineValue": number,
      "currentValue": number,
      "deltaPct": number,
      "saranSpesifik": "string — WAJIB mengandung angka rupiah (Rp X.XXX) atau persentase, contoh: 'alihkan Rp 50.000 dari jajan ke tabungan'",
      "estimasiDampakRupiah": number
    }
  ]
}

Jangan bungkus JSON dalam markdown code block. HANYA output JSON. Data:

${JSON.stringify(enrichedData, null, 2)}`;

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

    if (trend.jajan?.direction === "increasing") {
      insightLines += `- ⚠️ Pengeluaran jajan menunjukkan tren **naik** (${trend.jajan.change > 0 ? "+" : ""}${Math.round(trend.jajan.change * 100)}%). Perhatikan agar tidak mengganggu budget.\n`;
    }
    if (trend.pokok?.direction === "increasing") {
      insightLines += `- ⚠️ Kebutuhan pokok juga naik (${Math.round(trend.pokok.change * 100)}%). Mungkin ada biaya baru yang perlu dianggarkan.\n`;
    }
    if (anomalies.length > 0) {
      insightLines += `- 🔔 Terdeteksi ${anomalies.length} anomali pengeluaran yang perlu dicek.\n`;
    }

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

  // Quality gate
  function validateQualityGate(jsonStr: string): { valid: boolean; parsed?: any; reason?: string } {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed.insightUtama || typeof parsed.insightUtama !== "string") return { valid: false, reason: "insightUtama tidak ditemukan atau bukan string" };
      if (!Array.isArray(parsed.opportunities) || parsed.opportunities.length === 0) return { valid: false, reason: "opportunities harus array non-kosong" };
      for (const opp of parsed.opportunities) {
        if (!opp.saranSpesifik || typeof opp.saranSpesifik !== "string") return { valid: false, reason: "saranSpesifik tidak ditemukan" };
        if (!/Rp[\d.,]+|%\d+/.test(opp.saranSpesifik)) return { valid: false, reason: `saranSpesifik tidak mengandung angka: "${opp.saranSpesifik}"` };
        if (opp.kategori == null || opp.baselineValue == null || opp.currentValue == null || opp.deltaPct == null || opp.estimasiDampakRupiah == null) {
          return { valid: false, reason: `opportunity "${opp.kategori}" tidak memiliki semua field wajib` };
        }
      }
      return { valid: true, parsed };
    } catch (e) {
      return { valid: false, reason: "JSON tidak valid" };
    }
  }

  function processAIReply(replyText: string): string {
    const result = validateQualityGate(replyText);
    if (result.valid) return replyText;
    const jsonMatch = replyText.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
    if (jsonMatch) {
      const extracted = jsonMatch[1].trim();
      const result2 = validateQualityGate(extracted);
      if (result2.valid) return extracted;
    }
    return "";
  }

  if (aiMode === "local" || (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === ""))) {
    return sendResponse(localFallback(), "local");
  }

  async function callAI(prompt: string): Promise<{ reply: string; mode: string }> {
    if (customAiEndpoint?.trim() && isValidCustomEndpoint(customAiEndpoint.trim())) {
      try {
        let url = customAiEndpoint.trim();
        if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
          url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
        }
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (customAiKey?.trim()) headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
        const response = await fetchWithTimeout(url, {
          method: "POST", headers,
          body: JSON.stringify({ model: customAiModel || "gpt-4o-mini", messages: [{ role: "user", content: prompt }] }),
        }, 30000);
        if (!response.ok) throw new Error("Status failed");
        const resData = await response.json() as any;
        let replyText = "";
        if (resData.choices?.[0]?.message) replyText = resData.choices[0].message.content || "";
        else if (resData.response) replyText = resData.response;
        return { reply: replyText.trim(), mode: "custom" };
      } catch (e) {
        return { reply: "", mode: "custom" };
      }
    }

    const geminiKey = customAiKey?.trim() || getGeminiApiKey();
    if (!geminiKey) return { reply: "", mode: "gemini" };

    try {
      const replyText = await geminiFetch(prompt, geminiKey);
      return { reply: replyText.trim(), mode: "gemini" };
    } catch (err) {
      return { reply: "", mode: "gemini" };
    }
  }

  const first = await callAI(systemPrompt);
  let processed = processAIReply(first.reply);

  if (!processed) {
    const retryPrompt = systemPrompt + `\n\nPERINGATAN: Jawaban sebelumnya terlalu generik atau tidak mengikuti format JSON yang diminta. Setiap saranSpesifik WAJIB mengandung angka rupiah (Rp X.XXX) atau persentase (%). Keluarkan HANYA JSON valid sesuai skema yang diberikan.`;
    const second = await callAI(retryPrompt);
    processed = processAIReply(second.reply);
  }

  if (processed) {
    return sendResponse(processed, first.reply ? first.mode : "local");
  } else {
    console.log("AI Insight gagal quality gate. Menggunakan fallback lokal.");
    return sendResponse(localFallback(), "local");
  }
}
