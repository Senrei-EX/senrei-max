import type { VercelRequest, VercelResponse } from "@vercel/node";

function getGeminiApiKey(): string | null {
  const k = process.env.GEMINI_API_KEY;
  if (k && k !== "MY_GEMINI_API_KEY" && k.trim() !== "") return k.trim();
  return null;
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
  }, 60000);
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

  const { clusters, customAiEndpoint, customAiKey, customAiModel, aiMode, incomeMonthly, maritalStatus, city, customCityName, monthlyCommitment, totalDebt, geminiApiKey } = req.body;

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

    let riseCount = 0;
    let fallCount = 0;
    for (let i = 1; i < amounts.length; i++) {
      if (amounts[i] > amounts[i - 1]) riseCount++;
      else if (amounts[i] < amounts[i - 1]) fallCount++;
    }
    const volatility = avg > 0 && amounts.length >= 2 ? Math.round((Math.max(...amounts) - Math.min(...amounts)) / avg * 100) : 0;

    return {
      ...c,
      avgAmount: avg,
      priceChangePct,
      trendDirection,
      incomeRatio,
      lowFrequencyHighCost,
      riseCount,
      fallCount,
      volatility,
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

  const fmtRp = (n: number) => "Rp " + Math.round(n || 0).toLocaleString("id-ID");
  const income = incomeMonthly || 0;
  const totalEstimate = enrichedClusters.reduce((s: number, c: any) => s + (c.avgAmount || 0), 0);
  const totalIncomeRatio = income > 0 ? Math.round((totalEstimate / income) * 100) : 0;

  const factLines: string[] = [];
  factLines.push(`Estimasi total biaya tetap: ${fmtRp(totalEstimate)}/bulan (${totalIncomeRatio}% dari income).`);
  const growthClusters = enrichedClusters.filter((c: any) => c.priceChangePct > 10);
  if (growthClusters.length > 0) {
    factLines.push(`Biaya yang naik signifikan antar siklus: ${growthClusters.map((c: any) => `${c.name} (+${c.priceChangePct}%)`).join(", ")}.`);
  }
  const dupClusters = enrichedClusters.filter((c: any) => c.isDuplicateCategory);
  if (dupClusters.length >= 2) {
    const dupSavings = Math.round(dupClusters.reduce((s: number, c: any) => s + (c.avgAmount || 0), 0));
    factLines.push(`Kategori tampak redundan: ${dupClusters.map((c: any) => c.name).join(", ")} — potensi duplikasi ±${fmtRp(dupSavings)}/bulan.`);
  }
  const lfhcClusters = enrichedClusters.filter((c: any) => c.lowFrequencyHighCost);
  if (lfhcClusters.length > 0) {
    factLines.push(`Biaya besar tapi jarang muncul (kandidat langganan bernilai rendah): ${lfhcClusters.map((c: any) => `${c.name} (${fmtRp(c.avgAmount)})`).join(", ")}.`);
  }
  for (const c of enrichedClusters) {
    const cName = c.name || "Biaya";
    const cHint = c.categoryHint && c.categoryHint !== "Umum" ? ` (${c.categoryHint})` : "";
    if (c.riseCount >= 2 && (c.amounts || []).length >= 3) {
      factLines.push(`${cName}${cHint} naik ${c.riseCount} dari ${(c.amounts || []).length - 1} perbandingan antar siklus — kenaikan berulang, bukan sekali (${(c.amounts || []).map((a: number) => fmtRp(a)).join(" → ")}).`);
    } else if (c.volatility >= 30 && (c.amounts || []).length >= 3) {
      factLines.push(`${cName}${cHint} fluktuatif tidak menentu (variasi ±${c.volatility}% antar siklus).`);
    }
    if (c.incomeRatio > 20) {
      const isHousing = c.categoryHint === "Tagihan Bulanan";
      factLines.push(`${cName}${cHint} menguasai ${c.incomeRatio}% dari income${isHousing ? " — di atas patokan umum 30% untuk sewa/utilitas" : ""}.`);
    }
  }
  factLines.push(income > 0 && totalEstimate > income * 0.5
    ? `Biaya tetap total melebihi ambang sehat 50% income — ruang fleksibel bulanan menipis.`
    : `Biaya tetap total masih dalam ambang sehat 50% income.`);

  const compactClusters = enrichedClusters.map((c: any) => ({
    name: c.name,
    categoryHint: c.categoryHint,
    avgAmount: c.avgAmount,
    amounts: c.amounts,
    frequency: c.count,
    priceChangePct: c.priceChangePct,
    trendDirection: c.trendDirection,
    incomeRatio: c.incomeRatio,
    lowFrequencyHighCost: c.lowFrequencyHighCost,
    isDuplicateCategory: c.isDuplicateCategory,
    riseCount: c.riseCount,
    fallCount: c.fallCount,
    volatility: c.volatility,
  }));

  const systemPrompt = `Kamu adalah Senrei, analis keuangan pribadi yang ramah. Tugasmu: analisis pengeluaran tetap (kategori "Tetap") yang telah di-cluster, lalu buat narasi markdown ringkas.

Kontekstualisasi (${userContext}):
Sesuaikan gaya saran dengan status pernikahan dan tingkat biaya hidup kota pengguna. Jika rasio cicilan/utang tinggi, utamakan saran pelonggaran kewajiban.

FAKTA TERHITUNG (dasar analisis — gunakan sebagai primer, jangan sekadar mengulang):
${factLines.join("\n")}

DATA CLUSTER (nama sudah disamarkan demi privasi pengguna):
${JSON.stringify(compactClusters, null, 2)}

Aturan Penulisan:
1. Sapa pengguna dengan hangat; sebutkan jumlah item cluster yang dianalisis.
2. Buat estimasi total biaya hidup rutin di baris pertama/kedua.
3. Berikan rincian bullet-point per item (sertakan tren/flags relevan).
4. **Wajib** sertakan bagian "💰 Opportunity Terdeteksi" berisi 1-3 peluang paling berdampak, diurutkan dari dampak rupiah terbesar. SETIAP peluang WAJIB 3 lapis: (a) hipotesis PENYEBAB dari pola yang terlihat (kenaikan berulang antar siklus, fluktuatif, jarang muncul, porsi income besar), (b) AKSI spesifik dengan angka rupiah (mis. "downgrade paket", "negosiasi ulang", "kunci harga", target hemat Rp X/bulan), dan (c) KONSEKUENSI dalam 1-2 siklus ke depan jika dibiarkan. DILARANG hanya mengulang angka.
5. Gunakan field \`categoryHint\` (jenis biaya generik, bukan nama asli) untuk benchmark wajar — mis. sewa/utilitas di atas 30% income berarti membebani, biaya hidup rutin total di atas 50% income berarti ruang fleksibel menipis. JANGAN pernah menyebut atau mengira nama asli layanan yang telah disamarkan.
6. Komentar penyemangat atau tip keuangan singkat (1-2 kalimat) di akhir.
7. Bahasa Indonesia santai tapi profesional.
8. HANYA kembalikan teks markdown hasil narasi, tanpa teks lain.`;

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
    const oppLines: string[] = [];
    const dupClusters = enrichedClusters.filter((c: any) => c.isDuplicateCategory);
    if (dupClusters.length >= 2) {
      const dupSavings = Math.round(dupClusters.reduce((s: number, c: any) => s + (c.avgAmount || 0), 0));
      oppLines.push(`Kategori redundan terdeteksi (${dupClusters.map((c: any) => c.name).join(", ")}) — cek kontrak/langganan, potensi hemat ±${fmtRp(dupSavings)}/bulan.`);
    }
    for (const c of enrichedClusters) {
      if (c.incomeRatio > 20 && c.categoryHint === "Tagihan Bulanan") {
        oppLines.push(`"${c.name}" (${c.categoryHint}) menguasai ${c.incomeRatio}% dari income — di atas patokan umum 30% untuk sewa/utilitas; negosiasi kontrak atau cari alternatif.`);
      }
    }
    for (const c of enrichedClusters.filter((cl: any) => cl.lowFrequencyHighCost)) {
      oppLines.push(`"${c.name}" rata-rata ${fmtRp(c.avgAmount)}/bulan tapi jarang muncul — pertimbangkan downgrade atau paket yang lebih kecil.`);
    }
    for (const c of enrichedClusters) {
      const amountsArr = c.amounts || [];
      if (c.riseCount >= 2 && amountsArr.length >= 3 && amountsArr[amountsArr.length - 1] > amountsArr[0]) {
        const lastToFirst = amountsArr[amountsArr.length - 1] - amountsArr[0];
        const projected2Cycles = Math.round(lastToFirst * 2);
        oppLines.push(`"${c.name}" naik ${c.riseCount} dari ${amountsArr.length - 1} perbandingan antar siklus (${amountsArr.map((a: number) => fmt(a)).join(" → ")}) — cek tarif/perpanjangan; jika dibiarkan, ±${fmt(projected2Cycles)} tambahan dalam 2 siklus ke depan.`);
      }
    }
    const sortedByImpact = [...enrichedClusters].sort((a, b) => b.incomeRatio - a.incomeRatio);
    const topOpps = sortedByImpact.filter((c: any) => c.incomeRatio > 15 || c.priceChangePct > 10);
    for (const c of topOpps) {
      const parts: string[] = [];
      if (c.incomeRatio > 15) parts.push(`menguasai ${c.incomeRatio}% dari income`);
      if (c.priceChangePct > 10) parts.push(`harga naik ${c.priceChangePct}%`);
      oppLines.push(`Tinjau "${c.name}" (${parts.join(", ")}) — negosiasi ulang atau cari alternatif.`);
    }
    if (oppLines.length > 0) {
      opportunities = "\n\n💰 **Opportunity Terdeteksi:**\n" + oppLines.slice(0, 3).map(l => `• ${l}`).join("\n");
    }
    const riskLine = income > 0 && totalEstimate > income * 0.5
      ? `\n\n⚠️ **Perhatian:** Biaya tetap ini menyerap ${incomeRatio}% dari income — di atas ambang sehat 50%.`
      : "";
    return `Biaya hidup rutin kamu bulan ini diperkirakan sekitar **${fmtRp(totalEstimate)}** (${incomeRatio}% dari pendapatan):\n${itemsText}${riskLine}${opportunities}\n\n*Tip Senrei: Pertahankan pencatatan rutin ini agar estimasi pengeluaran wajibmu semakin akurat!*`;
  }

  const sendResponse = (narrative: string, mode: string, error?: string) =>
    res.status(200).json(error ? { narrative, mode, error } : { narrative, mode });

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
          messages: [{ role: "user", content: systemPrompt }],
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
      return sendResponse(replyText.trim() || localFallback(), "custom");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.log("Custom AI endpoint failed for Report. Using local fallback.", msg);
      return sendResponse(localFallback(), "local", msg);
    }
  }

  const geminiKey = geminiApiKey?.trim() || getGeminiApiKey();
  if (!geminiKey) {
    console.warn("Gemini report skipped: no API key (profile.geminiApiKey / env GEMINI_API_KEY kosong).");
    return sendResponse(localFallback(), "local", "Gemini API key tidak dikonfigurasi");
  }

  try {
    const replyText = await geminiFetch(systemPrompt, geminiKey);
    return sendResponse(replyText.trim() || localFallback(), "gemini");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Gemini report request failed:", msg);
    return sendResponse(localFallback(), "local", msg);
  }
}
