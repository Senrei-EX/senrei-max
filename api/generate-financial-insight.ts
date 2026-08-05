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

function computeDerivedInsights(data: any, signals: any) {
  const fmt = (n: number) => "Rp " + Math.round(n || 0).toLocaleString("id-ID");
  const income = data.incomeMonthly || 0;
  const pokok = data.pokok || 0;
  const jajan = data.jajan || 0;
  const tabungan = data.tabungan || 0;
  const currentDay = data.currentDay || 0;
  const totalDays = data.totalDaysInCycle || 30;
  const dayLeft = Math.max(0, totalDays - currentDay);
  const histAvg = data.historicalAvg || {};
  const delta = data.deltaPct || {};
  const proj = data.projection || {};
  const gap = data.gapToTarget || {};
  const targetTabunganPct = data.targetTabunganPct ?? 20;
  const targetTabunganNominal = Math.round((income * targetTabunganPct) / 100);
  const sig = signals || {};
  const anomalies: string[] = Array.isArray(sig.anomalies) ? sig.anomalies : [];
  const catNames: Record<string, string> = {
    pokok: "Kebutuhan pokok",
    jajan: "Keinginan/jajan",
    tetap: "Biaya tetap",
    tabungan: "Tabungan",
  };

  const trends: string[] = [];
  for (const cat of ["pokok", "jajan", "tetap", "tabungan"] as const) {
    const avg = histAvg[cat];
    const d = delta[cat];
    if (avg != null && avg > 0 && d != null && Math.abs(d) >= 5) {
      trends.push(`${catNames[cat]} ${d > 0 ? "naik" : "turun"} ${Math.abs(d)}% vs siklus lalu (${fmt(avg)} → ${fmt(data[cat] || 0)})`);
    }
  }
  if (trends.length === 0) trends.push("Pola pengeluaran relatif stabil dibanding siklus lalu");

  let projectionRisk = "";
  if (proj.total && income > 0) {
    if (proj.total > income) projectionRisk = `Diproyeksi pengeluaran akhir siklus ${fmt(proj.total)} — MELEBIHI pendapatan ${fmt(income)}`;
    else if (proj.total > income * 0.9) projectionRisk = `Diproyeksi pengeluaran akhir siklus ${fmt(proj.total)} — menyisakan hanya ${Math.round((1 - proj.total / income) * 100)}% dari income`;
  }
  if (!projectionRisk && gap.tabungan != null && gap.tabungan > 0) {
    projectionRisk = `Tabungan ${fmt(tabungan)} masih kurang ${fmt(gap.tabungan)} dari target ${targetTabunganPct}% (${fmt(targetTabunganNominal)})`;
  }
  if (!projectionRisk && proj.total) projectionRisk = `Diproyeksi pengeluaran akhir siklus ${fmt(proj.total)}`;

  let savingsPace = "";
  if (gap.tabungan != null && gap.tabungan > 0 && dayLeft > 0) {
    savingsPace = `Untuk menutup selisih tersebut, sisihkan ±${fmt(Math.round(gap.tabungan / dayLeft))}/hari selama ${dayLeft} hari ke depan`;
  }

  const sampleCaveat = (data.transactionCount || 0) < 10 || currentDay < 5
    ? `Data terbatas (${data.transactionCount || 0} transaksi, hari ke-${currentDay}) — hindari kesimpulan terlalu tajam`
    : "";

  const keyDrivers: string[] = [];
  if (jajan > pokok) keyDrivers.push(`Pengeluaran keinginan (${fmt(jajan)}) melebihi kebutuhan pokok (${fmt(pokok)})`);
  if (income > 0 && (data.totalSpent || 0) > income * 0.7) keyDrivers.push(`Pengeluaran total mencapai ${Math.round(((data.totalSpent || 0) / income) * 100)}% dari income`);
  if (tabungan === 0 && income > 0) keyDrivers.push(`Belum ada alokasi tabungan sama sekali`);

  // --- Anonymous transaction pattern facts ---
  const patterns: string[] = [];
  const stats = data.catStats || {};
  const series = data.cycleSeries || {};
  for (const cat of ["pokok", "jajan", "tetap", "tabungan"] as const) {
    const st = stats[cat];
    if (!st || !st.count) continue;
    const name = catNames[cat];
    if (st.count >= 10 && st.avgAmt <= 100000) {
      patterns.push(`${name}: ${st.count} transaksi kecil (rata-rata ${fmt(st.avgAmt)}) — kebocoran frekuensi yang menumpuk`);
    } else if (st.count >= 2) {
      patterns.push(`${name}: ${st.count} transaksi, rata-rata ${fmt(st.avgAmt)}, terbesar ${fmt(st.maxAmt)}`);
    }
    if (st.weekendShare >= 50) patterns.push(`${name}: ${st.weekendShare}% nilai terjadi di akhir pekan`);
    if (st.earlyHalfShare >= 60 && st.count >= 2) patterns.push(`${name}: ${st.earlyHalfShare}% nilai terkonsentrasi di paruh pertama siklus`);
    if (st.topTx?.[0] && (data[cat] || 0) > 0 && st.topTx[0] > data[cat] * 0.35 && st.count >= 3) {
      patterns.push(`${name} didominasi transaksi besar ${fmt(st.topTx[0])} — kandidat pembelian musiman yang bisa dijadwalkan`);
    }
  }
  const risingAcross = (arr: number[]) => {
    if (!Array.isArray(arr) || arr.length < 3) return null;
    let rises = 0;
    for (let i = 1; i < arr.length; i++) if (arr[i] > arr[i - 1] * 1.05) rises++;
    return rises;
  };
  const jajanRises = risingAcross(series.jajan);
  if (jajanRises && jajanRises >= 2) patterns.push(`Keinginan/jajan naik di ${jajanRises} dari ${(series.jajan.length - 1)} perbandingan antar siklus — pola kenaikan berulang (${series.jajan.map(fmt).join(" → ")})`);
  const pokokRises = risingAcross(series.pokok);
  if (pokokRises && pokokRises >= 2) patterns.push(`Kebutuhan pokok naik di ${pokokRises} dari ${(series.pokok.length - 1)} perbandingan antar siklus — bukan kejadian satu kali (${series.pokok.map(fmt).join(" → ")})`);
  if (data.currentDay && data.totalDaysInCycle) patterns.push(`Angka siklus terakhir masih berjalan (hari ke-${data.currentDay} dari ${data.totalDaysInCycle})`);

  return { trends, anomalies, projectionRisk, savingsPace, keyDrivers, sampleCaveat, patterns };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { data, customAiEndpoint, customAiKey, customAiModel, aiMode, signals, geminiApiKey } = req.body;
  if (!data) return res.status(400).json({ error: "No data provided" });

  const fmt = (n: number) => "Rp " + (n || 0).toLocaleString("id-ID");

  const derived = computeDerivedInsights(data, signals);

  const systemPrompt = `Kamu adalah Senrei, analis keuangan pribadi pengguna. Analisis berdasarkan FAKTA terhitung berikut — jangan sekadar mengulang angka, jelaskan maknanya:

FAKTA (posisi: hari ke-${data.currentDay ?? "?"} dari ${data.totalDaysInCycle ?? "?"} hari siklus):
- Tren vs siklus lalu:
${derived.trends.map((t: string) => `  • ${t}`).join("\n")}
${derived.anomalies.length > 0 ? `- Anomali:\n${derived.anomalies.map((a: string) => `  • ${a}`).join("\n")}` : "- Tidak ada anomali menonjol."}
- Proyeksi: ${derived.projectionRisk || "tidak ada risiko signifikan yang terhitung"}
${derived.savingsPace ? `- Langkah kuantitatif terhitung: ${derived.savingsPace}` : ""}
${derived.sampleCaveat ? `- ⚠️ ${derived.sampleCaveat}` : ""}

POLA TRANSAKSI (anonim, dari riwayat transaksi pengguna):
${derived.patterns.length > 0 ? derived.patterns.map((p: string) => `- ${p}`).join("\n") : "- Belum ada pola transaksi yang terhitung"}

TUGAS:
1. Jelaskan MENGAPA pola ini terjadi, dengan menghubungkan antar kategori DAN pola transaksi (frekuensi, ukuran, waktu). Jangan mengulang angka mentah.
2. Keluarkan 2-4 opportunity. SETIAP "saranSpesifik" WAJIB berisi 3 lapis: (a) hipotesis penyebab berdasarkan pola transaksi, (b) aksi preskriptif kuantitatif (angka rupiah "Rp X.XXX" atau persen), (c) konsekuensi proyeksi di akhir siklus jika diabaikan. DILARANG menjadikan deltaPct/baselineValue sebagai isi saran — itu data mentah, bukan analisis.
3. "insightUtama" = tepat 1 kalimat kesimpulan terpenting yang menyebut PENYEBAB, bukan sekadar angka.

HANYA output JSON tanpa markdown, tanpa code block, tanpa teks lain:
{"insightUtama":"...","opportunities":[{"kategori":"pokok|jajan|tetap|tabungan","baselineValue":0,"currentValue":0,"deltaPct":0,"saranSpesifik":"...","estimasiDampakRupiah":0}]}

Contoh saranSpesifik yang DALAM:
"Kebocoran jajan berasal dari frekuensi: 23 transaksi rata-rata Rp 30.000 dengan 68% di akhir pekan. Batasi jajan akhir pekan maksimal 2 transaksi (total Rp 50.000) — hemat ±Rp 250.000/siklus atau 35% dari gap tabungan. Jika diabaikan, proyeksi akhir siklus Rp 2.404.222 dan target tabungan gagal untuk siklus kedua beruntun."

Data pendukung (angka mentah):
${JSON.stringify({ incomeMonthly: data.incomeMonthly, totalSpent: data.totalSpent, pokok: data.pokok, jajan: data.jajan, tetap: data.tetap, tabungan: data.tabungan, targetTabunganPct: data.targetTabunganPct, targetDailyMax: data.targetDailyMax, historicalAvg: data.historicalAvg, deltaPct: data.deltaPct, projection: data.projection, gapToTarget: data.gapToTarget, catStats: data.catStats || {}, cycleSeries: data.cycleSeries || {}, ratioFlags: signals.ratioFlags || {} }, null, 2)}`;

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

    const derived = computeDerivedInsights(d, signals);

    let insightLines = "";
    for (const t of derived.trends) insightLines += `- 📈 ${t}.\n`;
    for (const kd of derived.keyDrivers) insightLines += `- ⚠️ ${kd}.\n`;
    for (const a of derived.anomalies) {
      if (!derived.keyDrivers.some((k: string) => k === a || k.includes(a) || a.includes(k))) insightLines += `- ⚠️ ${a}.\n`;
    }
    for (const p of derived.patterns.slice(0, 4)) insightLines += `- 🔍 ${p}.\n`;
    if (derived.projectionRisk) insightLines += `- 🔮 ${derived.projectionRisk}.\n`;
    if (derived.savingsPace) insightLines += `- 🎯 ${derived.savingsPace}.\n`;
    if (derived.sampleCaveat) insightLines += `- ℹ️ ${derived.sampleCaveat}.\n`;

    const pokokRising = derived.trends.some((t: string) => t.startsWith("Kebutuhan pokok") && t.includes("naik"));
    if (jajan <= pokok && !derived.keyDrivers.some((k: string) => k.includes("melebihi kebutuhan pokok")) && !pokokRising) {
      insightLines += `- ✅ Kebutuhan pokok (${fmt(pokok)}) terkendali dengan baik.\n`;
    }
    insightLines += ratio > 70
      ? `- ⚠️ Pengeluaran mencapai ${ratio}% dari pendapatan. Idealnya di bawah 70%.\n`
      : ratio > 50
        ? `- Pengeluaran ${ratio}% dari pendapatan — masih dalam batas wajar.\n`
        : `- ✅ Pengeluaran hanya ${ratio}% dari pendapatan. Sangat sehat!\n`;
    insightLines += tabungan > 0
      ? `- ✅ Ada alokasi tabungan sebesar ${fmt(tabungan)}. Pertahankan!\n`
      : `- ⚠️ Belum ada alokasi tabungan. Mulai sisihkan minimal 10% dari pendapatan.\n`;

    const oppList: string[] = [];
    if (jajan > pokok) oppList.push(`Alihkan sebagian dana jajan ke tabungan — potensi hemat ±${fmt(Math.round(jajan * 0.3))}/siklus.`);
    if (ratio > 70) oppList.push(`Targetkan rasio di bawah 70% — hemat minimal ${fmt(Math.round((income * (ratio - 65)) / 100))}/bulan.`);
    if (tabungan === 0 && income > 0) oppList.push(`Mulai saving rate 10% = ${fmt(Math.round(income * 0.1))}/bulan → ${fmt(Math.round(income * 0.1 * 12))}/tahun.`);
    if (derived.savingsPace) oppList.push(derived.savingsPace);
    let opportunities = "";
    if (oppList.length > 0) {
      opportunities = "💰 **Opportunity Terdeteksi:**\n" + oppList.map((o) => `- ${o}`).join("\n") + "\n";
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

  const sendResponse = (narrative: string, mode: string, error?: string) =>
    res.status(200).json(error ? { narrative, mode, error } : { narrative, mode });

  // Quality gate
  function validateQualityGate(jsonStr: string): { valid: boolean; parsed?: any; reason?: string } {
    try {
      const parsed = JSON.parse(jsonStr);
      if (!parsed.insightUtama || typeof parsed.insightUtama !== "string") return { valid: false, reason: "insightUtama tidak ditemukan atau bukan string" };
      if (!Array.isArray(parsed.opportunities) || parsed.opportunities.length === 0) return { valid: false, reason: "opportunities harus array non-kosong" };
      for (const opp of parsed.opportunities) {
        if (!opp.saranSpesifik || typeof opp.saranSpesifik !== "string") return { valid: false, reason: "saranSpesifik tidak ditemukan" };
        if (!/Rp\s?\d[\d.,]*|\d[\d.,]*\s*%/.test(opp.saranSpesifik)) return { valid: false, reason: `saranSpesifik tidak mengandung angka: "${opp.saranSpesifik}"` };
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

  async function callAI(prompt: string): Promise<{ reply: string; mode: string; error?: string }> {
    if (aiMode === "custom" && customAiEndpoint?.trim() && isValidCustomEndpoint(customAiEndpoint.trim())) {
      try {
        let url = customAiEndpoint.trim();
        if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
          url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
        }
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (customAiKey?.trim()) headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
        const response = await fetchWithTimeout(url, {
          method: "POST", headers,
          body: JSON.stringify({
            model: customAiModel || "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            max_tokens: 2048,
          }),
        }, 60000);
        if (!response.ok) {
          const errBody = await response.text().catch(() => "");
          throw new Error(`HTTP ${response.status}${errBody ? `: ${errBody.slice(0, 300)}` : ""}`);
        }
        const resData = await response.json() as any;
        let replyText = "";
        if (resData.choices?.[0]?.message) replyText = resData.choices[0].message.content || "";
        else if (resData.response) replyText = resData.response;
        return { reply: replyText.trim(), mode: "custom" };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error("Custom AI insight endpoint failed:", msg);
        return { reply: "", mode: "custom", error: msg };
      }
    }

    const geminiKey = geminiApiKey?.trim() || getGeminiApiKey();
    if (!geminiKey) {
      console.warn("Gemini insight skipped: no API key (profile.geminiApiKey / customAiKey / env GEMINI_API_KEY semuanya kosong).");
      return { reply: "", mode: "gemini", error: "Gemini API key tidak dikonfigurasi" };
    }

    try {
      const replyText = await geminiFetch(prompt, geminiKey);
      return { reply: replyText.trim(), mode: "gemini" };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("Gemini insight request failed:", msg);
      return { reply: "", mode: "gemini", error: msg };
    }
  }

  const first = await callAI(systemPrompt);
  let processed = processAIReply(first.reply);
  let processedMode = first.reply ? first.mode : "";
  let lastError = first.error;

  if (!processed && !lastError) {
    const retryPrompt = systemPrompt + `\n\nPERINGATAN: Jawaban sebelumnya terlalu generik atau tidak mengikuti format JSON yang diminta. Setiap saranSpesifik WAJIB mengandung angka rupiah (Rp X.XXX) atau persentase (%). Keluarkan HANYA JSON valid sesuai skema yang diberikan.`;
    const second = await callAI(retryPrompt);
    processed = processAIReply(second.reply);
    if (processed) processedMode = second.mode;
    lastError = second.error;
  }

  if (processed) {
    return sendResponse(processed, processedMode || "local");
  } else {
    console.log("AI Insight gagal. Menggunakan fallback lokal.", lastError || "(quality gate)");
    return sendResponse(localFallback(), "local", lastError || "Output AI ditolak quality gate");
  }
}
