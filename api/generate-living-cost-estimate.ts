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
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { clusters, customAiEndpoint, customAiKey, customAiModel, aiMode, incomeMonthly, maritalStatus, city, customCityName, monthlyCommitment, totalDebt } = req.body;

  if (!clusters || !Array.isArray(clusters) || clusters.length === 0) {
    return res.status(200).json({ narrative: "Belum ada data biaya tetap yang tercatat dari 3 siklus terakhir untuk dianalisis.", mode: "local" });
  }

  // Compute derived signals for each cluster
  const enrichedClusters = clusters.map((c: any) => {
    const amounts: number[] = c.amounts || [];
    const avg = c.averageAmount || c.avgAmount || 0;
    const count = c.frequency || c.count || 0;

    // priceChangePct: % change between oldest and newest amount
    let priceChangePct = 0;
    if (amounts.length >= 2) {
      const oldest = amounts[0];
      const newest = amounts[amounts.length - 1];
      priceChangePct = oldest > 0 ? Math.round(((newest - oldest) / oldest) * 100) : 0;
    }

    // trendDirection
    let trendDirection = "stable";
    if (amounts.length >= 2) {
      const oldest = amounts[0];
      const newest = amounts[amounts.length - 1];
      if (newest > oldest * 1.05) trendDirection = "increasing";
      else if (newest < oldest * 0.95) trendDirection = "decreasing";
    }

    const income = incomeMonthly || 1;
    const incomeRatio = Math.round((avg / income) * 100);

    // lowFrequencyHighCost: avg > 10% income but appears ≤2 times
    const lowFrequencyHighCost = avg > income * 0.1 && count <= 2;

    return {
      ...c,
      avgAmount: avg,
      priceChangePct,
      trendDirection,
      incomeRatio,
      lowFrequencyHighCost,
    };
  });

  // isDuplicateCategory: detect similar names within clusters
  const cleanNames = enrichedClusters.map((c: any) => (c.name || "").toLowerCase().replace(/[^a-z0-9]/g, ""));
  const duplicateFlags: boolean[] = enrichedClusters.map((c: any, i: number) => {
    return cleanNames.some((otherName: string, j: number) => j !== i && (otherName.includes(cleanNames[i]) || cleanNames[i].includes(otherName)));
  });
  enrichedClusters.forEach((c: any, i: number) => { c.isDuplicateCategory = duplicateFlags[i]; });

  const cityName = customCityName || city || "Indonesia";
  const userContext = `Profil Pengguna: ${maritalStatus === "married_with_kids" ? "Menikah & Punya Anak" : maritalStatus === "married" ? "Menikah Tanpa Anak" : "Lajang"}, Kota: ${cityName}, Gaji: Rp ${(incomeMonthly || 0).toLocaleString("id-ID")}/bln, Cicilan Aktif: Rp ${(monthlyCommitment || 0).toLocaleString("id-ID")}/bln, Total Utang: Rp ${(totalDebt || 0).toLocaleString("id-ID")}.`;

  const systemPrompt = `Kamu adalah asisten keuangan pribadi yang ramah dan cerdas bernama Senrei. Tugasmu adalah menganalisis data pengeluaran rutin (kategori "Tetap") pengguna yang telah di-cluster berikut, lalu membuat narasi ringkas berformat markdown.

Kontekstualisasi (${userContext}):
Sesuaikan gaya saran dengan status pernikahan dan tingkat biaya hidup kota pengguna. Jika rasio cicilan/utang tinggi, utamakan saran pelonggaran kewajiban.

Kamu TIDAK boleh sekadar mendeskripsikan ulang angka-angka di bawah. Tugasmu adalah **menemukan dan mengurutkan** peluang penghematan atau perbaikan dari data yang ada.

Aturan Penulisan:
1. Sapa pengguna dengan hangat.
2. Sebutkan scope data yang dipakai (jumlah item cluster yang dianalisis).
3. Buat estimasi total biaya hidup rutin di baris pertama/kedua.
4. Berikan rincian bullet-point per item pengeluaran.
5. **Wajib** sertakan bagian "💰 Opportunity Terdeteksi" berisi 1-3 peluang penghematan paling berdampak, diurutkan dari yang paling signifikan.
6. Berikan komentar singkat yang menyemangati atau tip keuangan pendek (1-2 kalimat) di akhir.
7. Gunakan bahasa Indonesia santai tapi profesional.
8. HANYA kembalikan teks markdown hasil narasi.

Flag Signal yang tersedia (gunakan untuk deteksi opportunity):
- \`priceChangePct\` — persen perubahan harga antar siklus (positif = naik, negatif = turun)
- \`trendDirection\` — "increasing" | "decreasing" | "stable"
- \`incomeRatio\` — persen terhadap pendapatan bulanan
- \`lowFrequencyHighCost\` — true jika biaya besar tapi jarang muncul (kandidat langganan value rendah)
- \`isDuplicateCategory\` — true jika ada cluster lain dengan kategori serupa (kandidat redundansi)

Data Cluster dengan Signal Flags:
${JSON.stringify(enrichedClusters, null, 2)}`;

  function localFallback(): string {
    let totalEstimate = 0;
    const income = incomeMonthly || 0;
    const fmt = (n: number) => "Rp " + n.toLocaleString("id-ID");
    const itemsText = enrichedClusters.map(c => {
      const name = c.name || c.description || "Pengeluaran";
      const avg = c.avgAmount || 0;
      totalEstimate += avg;
      const amountsList = c.amounts || [];
      const minAmt = amountsList.length > 0 ? Math.min(...amountsList) : avg;
      const maxAmt = amountsList.length > 0 ? Math.max(...amountsList) : avg;
      const isStable = (maxAmt - minAmt) / Math.max(maxAmt, 1) <= 0.02;
      const line = !isStable && minAmt !== maxAmt
        ? `• ${name}: ${fmt(minAmt)}–${fmt(maxAmt)}/bulan (fluktuatif)`
        : `• ${name}: ~${fmt(avg)}/bulan (stabil)`;
      const signals: string[] = [];
      if (c.priceChangePct > 5) signals.push(`⬆️ naik ${c.priceChangePct}%`);
      else if (c.priceChangePct < -5) signals.push(`⬇️ turun ${Math.abs(c.priceChangePct)}%`);
      if (c.incomeRatio > 20) signals.push(`⚠️ ${c.incomeRatio}% dari income`);
      if (c.lowFrequencyHighCost) signals.push(`🔔 jarang muncul`);
      return signals.length > 0 ? `${line} — ${signals.join(", ")}` : line;
    }).join("\n");
    const incomeRatio = income > 0 ? Math.round((totalEstimate / income) * 100) : 0;
    let opportunities = "";
    const sortedByImpact = [...enrichedClusters].sort((a, b) => b.incomeRatio - a.incomeRatio);
    const topOpps = sortedByImpact.filter(c => c.incomeRatio > 15 || c.priceChangePct > 10 || c.lowFrequencyHighCost);
    if (topOpps.length > 0) {
      opportunities = "\n\n💰 **Opportunity Terdeteksi:**\n" + topOpps.slice(0, 3).map(c =>
        `• **${c.name}**: ${c.incomeRatio}% dari income${c.priceChangePct > 5 ? `, harga naik ${c.priceChangePct}%` : ""}${c.lowFrequencyHighCost ? ", evaluasi apakah masih diperlukan" : ""}`
      ).join("\n");
    }
    return `Biaya hidup rutin kamu bulan ini diperkirakan sekitar **${fmt(totalEstimate)}** (${incomeRatio}% dari pendapatan):\n${itemsText}${opportunities}\n\n*Tip Senrei: Pertahankan pencatatan rutin ini agar estimasi pengeluaran wajibmu semakin akurat!*`;
  }

  const sendResponse = (narrative: string, mode: string) => res.status(200).json({ narrative, mode });

  if (aiMode === "local" || (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === ""))) {
    return sendResponse(localFallback(), "local");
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
        body: JSON.stringify({ model: customAiModel || "gpt-4o-mini", messages: [{ role: "user", content: systemPrompt }] }),
      }, 30000);
      if (!response.ok) throw new Error("Status failed");
      const resData = await response.json() as any;
      let replyText = "";
      if (resData.choices?.[0]?.message) replyText = resData.choices[0].message.content || "";
      else if (resData.response) replyText = resData.response;
      return sendResponse(replyText.trim() || localFallback(), "custom");
    } catch (e) {
      console.log("Custom AI endpoint failed for Report. Using local fallback.");
      return sendResponse(localFallback(), "local");
    }
  }

  const geminiKey = customAiKey?.trim() || getGeminiApiKey();
  if (!geminiKey) return sendResponse(localFallback(), "local");

  try {
    const replyText = await geminiFetch(systemPrompt, geminiKey);
    return sendResponse(replyText.trim() || localFallback(), "gemini");
  } catch (err) {
    console.error("Gemini failed for Report. Using local fallback.");
    return sendResponse(localFallback(), "local");
  }
}
