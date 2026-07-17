import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI } from "@google/genai";

// Local fallback generator for narrative
function fallbackEstimateNarrative(clusters: any[]) {
  if (!clusters || clusters.length === 0) {
    return "Belum ada catatan pengeluaran rutin (Tetap) yang terdeteksi untuk dianalisis.";
  }

  let totalEstimate = 0;
  const itemsText = clusters.map(c => {
    const name = c.name || c.description || "Pengeluaran";
    const avg = c.averageAmount || c.avgAmount || 0;
    totalEstimate += avg;
    
    const amountsList = c.amounts || [];
    const minAmt = amountsList.length > 0 ? Math.min(...amountsList) : avg;
    const maxAmt = amountsList.length > 0 ? Math.max(...amountsList) : avg;
    const isStable = (maxAmt - minAmt) / Math.max(maxAmt, 1) <= 0.02;

    const formatIDR = (num: number) => "Rp " + num.toLocaleString("id-ID");
    if (!isStable && minAmt !== maxAmt) {
      return `• ${name}: ${formatIDR(minAmt)}–${formatIDR(maxAmt)}/bulan (fluktuatif, tergantung pemakaian)`;
    } else {
      return `• ${name}: ~${formatIDR(avg)}/bulan (stabil)`;
    }
  }).join("\n");

  const formatIDR = (num: number) => "Rp " + num.toLocaleString("id-ID");
  return `Biaya hidup rutin kamu bulan ini diperkirakan sekitar **${formatIDR(totalEstimate)}**:\n${itemsText}\n\n*Tip Senrei: Pertahankan pencatatan rutin ini agar estimasi pengeluaran wajibmu semakin akurat!*`;
}

let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.trim() !== "") {
      aiClient = new GoogleGenAI({ apiKey });
    }
  }
  return aiClient;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { clusters, customAiEndpoint, customAiKey, customAiModel, aiMode } = req.body;
  
  if (!clusters || !Array.isArray(clusters) || clusters.length === 0) {
    return res.status(200).json({ narrative: "Belum ada data biaya tetap yang tercatat dari 3 siklus terakhir untuk dianalisis." });
  }

  const prompt = `
Kamu adalah asisten keuangan pribadi yang ramah dan cerdas bernama Senrei.
Tugasmu adalah menganalisis data pengeluaran rutin (kategori "Tetap") pengguna yang telah di-cluster berikut, lalu membuat narasi ringkas berformat markdown yang memperkirakan biaya hidup bulanan mereka.

Aturan Penulisan:
1. Sapa pengguna dengan hangat.
2. Buat estimasi total biaya hidup rutin di baris pertama.
3. Berikan rincian bullet-point per item pengeluaran:
   - Untuk item "stabil" (volatility = stabil), tampilkan nilai rata-ratanya diawali tanda tilde (~). Contoh: "• Kos: ~Rp1.800.000/bulan (stabil)"
   - Untuk item "fluktuatif" (volatility = fluktuatif), tampilkan kisaran min sampai max (bukan angka tunggal) dan sebutkan penjelasannya. Contoh: "• Listrik: Rp150.000–300.000/bulan (fluktuatif, tergantung pemakaian)"
4. Berikan komentar singkat yang menyemangati atau tip keuangan pendek (1-2 kalimat) di akhir.
5. Gunakan bahasa Indonesia santai tapi profesional, asyik, dan mudah dipahami.
6. HANYA kembalikan teks markdown hasil narasi, jangan bungkus dalam kode markdown block ataupun format JSON.

Data Cluster:
${JSON.stringify(clusters, null, 2)}
`;

  // Local fallback
  if (aiMode === "local" || (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === ""))) {
    const narrative = fallbackEstimateNarrative(clusters);
    return res.status(200).json({ narrative });
  }

  // Custom Endpoint
  if (customAiEndpoint && customAiEndpoint.trim() !== "") {
    try {
      let url = customAiEndpoint.trim();
      if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
        url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
      }
      
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (customAiKey && customAiKey.trim() !== "") {
        headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
      }

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: customAiModel || "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!response.ok) throw new Error("Status failed");
      const resData = await response.json() as any;
      let replyText = "";
      if (resData.choices && resData.choices[0] && resData.choices[0].message) {
        replyText = resData.choices[0].message.content || "";
      } else if (resData.response) {
        replyText = resData.response;
      }
      return res.status(200).json({ narrative: replyText.trim() });
    } catch (e) {
      console.log("Custom AI endpoint failed for Report. Using local fallback.");
      return res.status(200).json({ narrative: fallbackEstimateNarrative(clusters) });
    }
  }

  // Gemini API
  let client: GoogleGenAI | null = null;
  if (customAiKey && customAiKey.trim() !== "") {
    client = new GoogleGenAI({ apiKey: customAiKey.trim() });
  } else {
    client = getGeminiClient();
  }

  if (!client) {
    return res.status(200).json({ narrative: fallbackEstimateNarrative(clusters) });
  }

  try {
    const response = await client.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
    });
    return res.status(200).json({ narrative: (response.text || "").trim() });
  } catch (err) {
    console.error("Gemini failed for Report. Using local fallback.");
    return res.status(200).json({ narrative: fallbackEstimateNarrative(clusters) });
  }
}
