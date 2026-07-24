import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import { distance } from "fastest-levenshtein";

function fuzzyMatch(word: string, keyword: string): boolean {
  if (keyword.length <= 2) return false;
  const maxDist = Math.max(1, Math.floor(keyword.length / 4));
  return distance(word, keyword) <= maxDist;
}

function countKeywordMatches(input: string, keywords: string[]): number {
  const tokens = input.split(/\s+/);
  let exactScore = 0;
  let fuzzyScore = 0;
  const fuzzyCandidates: string[] = [];
  for (const kw of keywords) {
    if (input.includes(kw)) { exactScore++; continue; }
    if (kw.includes(" ")) continue;
    fuzzyCandidates.push(kw);
  }
  for (const token of tokens) {
    if (token.length <= 2) continue;
    for (const kw of fuzzyCandidates) {
      if (fuzzyMatch(token, kw)) { fuzzyScore++; break; }
    }
  }
  return exactScore + fuzzyScore * 0.5;
}

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialized Gemini API client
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

function extractJson(text: string): string {
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (match) {
    return match[1].trim();
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return text.slice(start, end + 1).trim();
  }
  return text.trim();
}

function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage = "Timeout"): Promise<T> {
  let timer: NodeJS.Timeout | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(errorMessage)), ms);
    if (timer && typeof timer.unref === 'function') {
      timer.unref();
    }
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

// Keyword lists for rule-based categorization
const POKOK_KEYWORDS = [
  "beras", "minyak", "gas", "galon", "air", "sembako", "groceries", "sayur", "lauk", "daging", "indomie", "mie instan",
  "telur", "bumbu", "bawang", "sayuran", "lauk pauk", "groseri", "tisu", "deterjen", "sabun", "odol", "shampoo",
  "belanja bulanan", "belanjaan", "supermarket", "pasar", "rm sederhana", "warteg", "warung", "nasi", "mie",
  "soto", "bakso", "pecel", "sate", "warung makan", "ayam", "ikan", "tahu", "tempe",
  "kos", "kost", "kontrakan", "sewa", "apartemen", "pln", "listrik", "token", "pdam", "air bersih", "wifi",
  "indihome", "biznet", "firstmedia", "first media", "myrepublic", "telkom", "pulsa", "paket data", "kuota",
  "telepon", "laundry", "ipl", "iuran", "sampah", "keamanan", "rt",
  "bensin", "pertamax", "pertalite", "shell", "tol", "parkir", "krl", "mrt", "lrt", "angkot", "busway",
  "transjakarta", "tije", "commuter", "ojek", "bus", "kereta", "etoll", "e-toll",
  "spp", "sekolah", "kuliah", "susu", "pampers", "popok", "bubur bayi", "obat", "dokter", "sakit",
  "klinik", "apotek", "vitamin", "vaksin", "rumahsakit", "rumah sakit", "bpjs", "askes", "asuransi",
  "tagihan", "cicilan", "angsuran", "bayar cc", "tagihan cc", "bayar paylater"
];

const JAJAN_KEYWORDS = [
  "ngopi", "kopi", "starbucks", "kenangan", "tuku", "mixue", "boba", "chatime", "fore", "janji jiwa",
  "kopi susu", "es teh", "esteh", "donat", "roti", "cake", "kue", "ice cream", "es krim", "jco", "dunkin",
  "cemilan", "snack", "chiki", "cokelat", "permen",
  "nongkrong", "cafe", "kafe", "hangout", "mall", "restoran", "resto", "makan malam mewah", "fine dining",
  "nonton", "bioskop", "cinema", "xxi", "cgv", "netflix", "spotify", "youtube", "disney", "hbo", "prime",
  "game", "steam", "topup", "mlbb", "pubg", "genshin", "top up", "voucher game", "karaoke",
  "liburan", "hotel", "tiket pesawat", "travel", "staycation", "tiket konser", "konser", "hobi",
  "novel", "komik", "tiket", "tiket bioskop", "tiket nonton", "tiket konser",
  "belanja baju", "sepatu", "kaos", "jaket", "jeans", "tas", "skincare", "makeup", "baju", "sneakers",
  "fashion", "uniqlo", "zara", "h&m", "distro", "pakaian", "celana", "shopee", "tokopedia", "tokped",
  "lazada", "blibli", "marketplace", "aksesoris", "jam tangan", "gaya hidup",
  "rokok", "vape", "liquid", "alkohol", "beer", "bir", "jajan"
];

const TABUNGAN_KEYWORDS = [
  "tabung", "simpan", "invest", "saham", "reksadana", "reksa dana", "emas", "sbn", "deposito", "bibit",
  "bareksa", "pluang", "pintu", "crypto", "bitcoin", "celengan", "dana darurat", "pensiun", "tua",
  "tabungan", "logam mulia"
];

// Fallback regex-based parser when Gemini API Key is missing or fails
function fallbackLocalParser(text: string) {
  const lowercase = text.toLowerCase();

  // 1. Parse Amount
  let amount = 0;
  const rbMatch = lowercase.match(/(\d+(?:\.\d+)?)\s*(?:rb|k|ribu)/);
  const jtMatch = lowercase.match(/(\d+(?:\.\d+)?)\s*(?:jt|juta)/);
  const numMatch = lowercase.match(/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)/);
  const plainNumMatch = lowercase.match(/\b\d+\b/);

  if (jtMatch) {
    amount = parseFloat(jtMatch[1].replace(",", ".")) * 1000000;
  } else if (rbMatch) {
    amount = parseFloat(rbMatch[1].replace(",", ".")) * 1000;
  } else if (numMatch) {
    amount = parseInt(numMatch[1].replace(/\./g, ""), 10);
  } else if (plainNumMatch) {
    amount = parseInt(plainNumMatch[0], 10);
  }

  // 2. Parse Category — Fuzzy keyword matching + amount heuristic
  let category = "keinginan";
  let pokokScore = countKeywordMatches(lowercase, POKOK_KEYWORDS);
  let jajanScore = countKeywordMatches(lowercase, JAJAN_KEYWORDS);
  let tabunganScore = countKeywordMatches(lowercase, TABUNGAN_KEYWORDS);

  if (amount > 150000 && pokokScore > 0 && pokokScore - jajanScore <= 1) {
    jajanScore += 0.5;
  }
  if (amount > 0 && amount < 20000 && jajanScore > 0 && jajanScore >= pokokScore) {
    pokokScore += 0.5;
  }
  if (amount > 500000 && pokokScore > 0 && jajanScore > 0) {
    pokokScore += 1;
  }

  if (tabunganScore > 0 && tabunganScore >= pokokScore && tabunganScore >= jajanScore) {
    category = "tabungan";
  } else if (pokokScore > 0 && pokokScore >= jajanScore) {
    category = "kebutuhan";
  }

  // 3. Parse Payment Method
  let paymentMethod = "QRIS";
  let paymentMethodDetail = "QRIS";
  if (lowercase.includes("cc") || lowercase.includes("credit card") || lowercase.includes("kartu kredit")) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Credit Card";
  } else if (lowercase.includes("debit") || lowercase.includes("kartu debit")) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Debit Card";
  } else if (lowercase.includes("paylater") || lowercase.includes("spaylater") || lowercase.includes("kredivo") || lowercase.includes("akula")) {
    paymentMethod = "BNPL";
    paymentMethodDetail = "PayLater";
  } else if (lowercase.includes("gopay") || lowercase.includes("ovo") || lowercase.includes("dana") || lowercase.includes("shopeepay") || lowercase.includes("linkaja") || lowercase.includes("e-wallet")) {
    paymentMethod = "e-wallet";
    paymentMethodDetail = "E-Wallet";
  } else if (lowercase.includes("qris")) {
    paymentMethod = "QRIS";
    paymentMethodDetail = "QRIS";
  } else if (lowercase.includes("tunai") || lowercase.includes("cash") || lowercase.includes("duit") || lowercase.includes("kembalian")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Cash";
  } else if (lowercase.includes("pinjol") || lowercase.includes("pinjam") || lowercase.includes("pinjaman") || lowercase.includes("ada pundi") || lowercase.includes("utang") || lowercase.includes("bon")) {
    paymentMethod = "pinjol";
    paymentMethodDetail = "Unpaid / Debt";
  } else if (lowercase.includes("transfer") || lowercase.includes("tf") || lowercase.includes("atm") || lowercase.includes("rekening") || lowercase.includes("mbanking") || lowercase.includes("bca") || lowercase.includes("mandiri") || lowercase.includes("bni") || lowercase.includes("bri") || lowercase.includes("cimb") || lowercase.includes("jago") || lowercase.includes("seabank")) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Bank Transfer";
  } else if (lowercase.includes("autodebit") || lowercase.includes("auto debit")) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Auto Debit";
  } else if (lowercase.includes("dibayarin") || lowercase.includes("traktir")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Paid by Someone Else";
  } else if (lowercase.includes("voucher") || lowercase.includes("gift card")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Voucher / Gift Card";
  } else if (lowercase.includes("saldo") || lowercase.includes("balance")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Balance";
  }

  // 4. Parse Stage Link (if Tabungan)
  let stageLink = null;
  let subCategory = null;
  let investmentType = null;

  if (category === "tabungan") {
    stageLink = "dana_darurat";
    subCategory = "cash";

    if (lowercase.includes("rumah") || lowercase.includes("tempat tinggal") || lowercase.includes("sewa") || lowercase.includes("dp")) {
      stageLink = "tempat_tinggal";
    } else if (lowercase.includes("anak") || lowercase.includes("sekolah") || lowercase.includes("kuliah") || lowercase.includes("bayi")) {
      stageLink = "dana_anak";
    } else if (lowercase.includes("pensiun") || lowercase.includes("tua") || lowercase.includes("purnabakti") || lowercase.includes("investasi")) {
      stageLink = "dana_pensiun";
    }

    if (stageLink !== "dana_darurat") {
      if (
        lowercase.includes("saham") ||
        lowercase.includes("reksadana") ||
        lowercase.includes("reksa dana") ||
        lowercase.includes("obligasi") ||
        lowercase.includes("sbn") ||
        lowercase.includes("emas") ||
        lowercase.includes("invest") ||
        lowercase.includes("porto")
      ) {
        subCategory = "investasi";
        if (lowercase.includes("saham")) {
          investmentType = "saham";
        } else if (lowercase.includes("reksadana") || lowercase.includes("reksa dana")) {
          investmentType = "reksadana";
        } else if (lowercase.includes("obligasi") || lowercase.includes("sbn") || lowercase.includes("ori") || lowercase.includes("sukuk")) {
          investmentType = "obligasi";
        } else if (lowercase.includes("emas") || lowercase.includes("logam mulia")) {
          investmentType = "emas";
        } else {
          investmentType = "reksadana";
        }
      }
    }
  }

  // 4b. Cek Bayar Tagihan CC/PayLater
  let isCcPayment = false;
  let paidCardId: any = undefined;
  let isInstallment = false;
  let tenor: any = undefined;
  if (/\b(?:bayar tagihan|lunasin|bayar cc|tagihan cc|tagihan paylater|bayar paylater|lunas spaylater|lunas gopaylater|bayar kredivo|bayar akulaku|bayar shopeepaylater)\b/.test(lowercase)) {
    isCcPayment = true;
    category = "kebutuhan";
    if (lowercase.match(/\bspaylater\b/)) paidCardId = "SPayLater";
    else if (lowercase.match(/(?:gopaylater|gopay later)/)) paidCardId = "GoPay Later";
    else if (lowercase.match(/\bkredivo\b/)) paidCardId = "Kredivo";
    else if (lowercase.match(/\bakulaku\b/)) paidCardId = "Akulaku";
    else if (lowercase.match(/\bindodana\b/)) paidCardId = "Indodana";
    else if (lowercase.match(/\btraveloka\b/)) paidCardId = "Traveloka PayLater";
    else if (lowercase.match(/\bovo\b/)) paidCardId = "OVO PayLater";
    else if (lowercase.match(/\bbca\b/)) paidCardId = "BCA Visa";
    else if (lowercase.match(/\bmandiri\b/)) paidCardId = "Mandiri Mastercard";
    else if (lowercase.match(/\bbri|tokopedia\b/)) paidCardId = "BRI Tokopedia Card";
    else if (lowercase.match(/\bcimb\b/)) paidCardId = "CIMB JCB";
    else paidCardId = "SPayLater";
  }

  // 5. Cek Cicilan Tenor
  if (!isCcPayment && /\b(?:cicil|cicilan|angsuran|tenor|kali|bulan)\b/.test(lowercase)) {
    isInstallment = true;
    const m1 = lowercase.match(/(?:cicil|cicilan|tenor|angsuran|selama)\s*(\d+)\s*(?:bln|bulan|x|kali)?/i);
    const m2 = lowercase.match(/(\d+)\s*(?:bln|bulan|x|kali)\s*(?:cicil|cicilan|angsuran|tenor)/i);
    if (m1) tenor = parseInt(m1[1], 10);
    else if (m2) tenor = parseInt(m2[1], 10);
    else tenor = 12;
  }

  // 6. Build clean details
  let activity = "Beli";
  let item = "";
  let location = "";

  const cleanTextNoNumbers = text
    .replace(/(?:rp\.?\s*)?\d+(?:\.\d+)?\s*(?:rb|k|ribu|jt|juta)\b/gi, "")
    .replace(/\b\d{3,}\b/g, "")
    .replace(/(?:pakai|dengan|bayar|via|menggunakan)\s*(?:qris|cash|gopay|ovo|dana|transfer|paylater|cash|tunai)/gi, "")
    .replace(/(?:untuk|ke|di)\s*(?:tabungan|tabung|simpan)/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const diIndex = cleanTextNoNumbers.toLowerCase().indexOf(" di ");
  let itemPart = cleanTextNoNumbers;
  if (diIndex !== -1) {
    itemPart = cleanTextNoNumbers.substring(0, diIndex).trim();
    let rawLocation = cleanTextNoNumbers.substring(diIndex + 4).trim();
    // Potong lokasi jika ada keyword cicilan/total/pakai dll
    const keywordCut = rawLocation.match(/(.+?)\s+(?:cicil|bulan|total|jumlah|sebesar|pakai|dengan|bayar|via|pake|menggunakan|dan|serta)\b/i);
    if (keywordCut) rawLocation = keywordCut[1].trim();
    location = rawLocation.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }

  const startWordMatch = itemPart.match(/^(makan|beli|jajan|bayar|nabung|simpan|sewa|kontrak|nongkrong)\s+(.+)/i);
  if (startWordMatch) {
    activity = startWordMatch[1].charAt(0).toUpperCase() + startWordMatch[1].slice(1).toLowerCase();
    item = startWordMatch[2].trim();
  } else {
    activity = category === "tabungan" ? "Nabung" : "Beli";
    item = itemPart.trim();
  }

  if (item) {
    item = item.charAt(0).toUpperCase() + item.slice(1);
  } else {
    item = category === "tabungan" ? "Tabungan" : "Kebutuhan";
  }

  let description = `${activity} ${item}`;
  if (location) {
    description += ` di ${location}`;
  }

  const lowercaseText = lowercase;
  let fundingSource = "Cash Wallet";
  if (lowercase.includes("bca")) fundingSource = "BCA";
  else if (lowercaseText.includes("mandiri")) fundingSource = "Mandiri";
  else if (lowercaseText.includes("bni")) fundingSource = "BNI";
  else if (lowercaseText.includes("bri")) fundingSource = "BRI";
  else if (lowercaseText.includes("cimb")) fundingSource = "CIMB Niaga";
  else if (lowercaseText.includes("gopay")) fundingSource = "GoPay";
  else if (lowercaseText.includes("ovo")) fundingSource = "OVO";
  else if (lowercaseText.includes("dana")) fundingSource = "DANA";
  else if (lowercaseText.includes("spaylater")) fundingSource = "SPayLater";
  else if (lowercaseText.includes("shopeepay")) fundingSource = "ShopeePay";
  else if (lowercaseText.includes("spay")) fundingSource = "ShopeePay";
  else if (lowercaseText.includes("kredivo")) fundingSource = "Kredivo";
  else if (lowercaseText.includes("petty cash") || lowercaseText.includes("kas kecil")) fundingSource = "Petty Cash";
  else if (lowercaseText.includes("cash") || lowercaseText.includes("tunai")) fundingSource = "Cash Wallet";

  let merchantChannel = null;
  if (lowercaseText.includes("langganan") || lowercaseText.includes("subscribe") || lowercaseText.includes("netflix") || lowercaseText.includes("spotify")) {
    merchantChannel = "Subscription";
  } else if (lowercaseText.includes("shopee") || lowercaseText.includes("tokopedia") || lowercaseText.includes("tokped") || lowercaseText.includes("lazada") || lowercaseText.includes("blibli") || lowercaseText.includes("marketplace")) {
    merchantChannel = "Marketplace";
  } else if (lowercaseText.includes("online") || lowercaseText.includes("gojek") || lowercaseText.includes("grab") || lowercaseText.includes("gofood") || lowercaseText.includes("grabfood")) {
    merchantChannel = "Online Store";
  } else if (location) {
    merchantChannel = "Offline Store";
  }

  let merchant = location || null;

  let merchantCategory = "Umum";
  if (/\b(?:kopi|coffee|starbucks|kenangan|tuku|mixue|boba|chatime|fore|donat|jco|dunkin|roti|cake|kue|es krim|ice cream|cemilan|snack|ngopi|nongkrong|cafe|kafe)\b/.test(lowercaseText)) {
    merchantCategory = "Kopi & Cemilan";
  } else if (/\b(?:makan|minum|padang|soto|resto|warung|kuliner|bakso|warteg|nasi|mie|ayam|sate|pecel|gulai|sayur|daging|groceries|sembako|beras|indomie|rm sederhana)\b/.test(lowercaseText)) {
    merchantCategory = "Makanan Pokok";
  } else if (/\b(?:listrik|air|pdam|token|pulsa|wifi|tagihan|bpjs|cicilan|kontrak|kos|sewa|kontrakan|spp|sekolah|kuliah)\b/.test(lowercaseText)) {
    merchantCategory = "Tagihan Bulanan";
  } else if (lowercaseText.includes("reksadana") || lowercaseText.includes("saham") || lowercaseText.includes("emas") || lowercaseText.includes("invest") || lowercaseText.includes("tabung")) {
    merchantCategory = "Investasi";
  } else if (/\b(?:baju|sepatu|celana|kaos|jaket|jeans|tas|sneakers|fashion|pakaian|uniqlo|zara|h&m|distro)\b/.test(lowercaseText)) {
    merchantCategory = "Pakaian & Fashion";
  } else if (/\b(?:belanja|supermarket|mart|alfa|indo|carefour|hypermart|indomaret|alfamart|sabun|shampoo|odol|tisu|deterjen)\b/.test(lowercaseText)) {
    merchantCategory = "Belanja Harian";
  } else if (lowercaseText.includes("bioskop") || lowercaseText.includes("film") || lowercaseText.includes("nonton") || lowercaseText.includes("liburan") || lowercaseText.includes("game")) {
    merchantCategory = "Gaya Hidup";
  } else if (lowercaseText.includes("bensin") || lowercaseText.includes("gojek") || lowercaseText.includes("grab") || lowercaseText.includes("ojek") || lowercaseText.includes("taxi") || lowercaseText.includes("parkir")) {
    merchantCategory = "Transportasi";
  }

  const explanation = category === "kebutuhan"
    ? "Kebutuhan esensial untuk mendukung produktivitas dan kelangsungan hidup Anda."
    : category === "tabungan"
    ? "Alokasi tabungan untuk memperkuat tangga prioritas keuangan Anda."
    : "Keinginan non-esensial/gaya hidup. Batasi agar tidak melampaui sisa batas harian Anda.";

  return {
    amount: amount || 15000,
    category: isCcPayment ? "kebutuhan" : category,
    description: isCcPayment ? `Bayar Tagihan ${paidCardId}` : description,
    paymentMethod,
    stageLink,
    subCategory,
    investmentType,
    isFixedExpense: isCcPayment ? true : undefined,
    isInstallment: isInstallment ? true : undefined,
    tenor,
    isCcPayment: isCcPayment ? true : undefined,
    paidCardId,
    aiDetails: {
      activity: isCcPayment ? "Bayar Tagihan" : activity,
      item: isCcPayment ? `Bayar Tagihan ${paidCardId}` : (item || "Pengeluaran"),
      location: isCcPayment ? paidCardId : (location || null),
      explanation: isCcPayment
        ? `Pembayaran tagihan kartu/PayLater ${paidCardId} menggunakan kas/bank.`
        : explanation,
      paymentMethodDetail,
      fundingSource,
      merchantChannel: isCcPayment ? "Offline Store" : merchantChannel,
      merchant: isCcPayment ? paidCardId : (location || null),
      merchantCategory: isCcPayment ? "Tagihan Bulanan" : merchantCategory,
    },
    isFallback: true,
  };
}

// API endpoint to parse transactions with Gemini or Custom Endpoint
app.post("/api/parse-transaction", async (req, res) => {
  const { text, customAiEndpoint, customAiKey, customAiModel, aiMode, isTestConnection } = req.body;

  // Intercept test connection FIRST before text validation
  if (isTestConnection) {
    if (aiMode === "local") {
      return res.json({ success: true, isFallback: false });
    }

    if (aiMode === "custom") {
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
            messages: [{ role: "user", content: "ping" }],
            max_tokens: 5,
          }),
        });
        if (!response.ok) throw new Error(`Custom AI endpoint returned status ${response.status}`);
        return res.json({ success: true, isFallback: false });
      } catch (err: any) {
        return res.json({ isFallback: true, aiError: err.message || "Custom AI connection failed" });
      }
    }

    // Gemini connection test
    let client: GoogleGenAI | null = null;
    if (customAiKey && customAiKey.trim() !== "") {
      client = new GoogleGenAI({ apiKey: customAiKey.trim() });
    } else {
      client = getGeminiClient();
    }
    if (!client) {
      return res.json({ isFallback: true, aiError: "Gemini client not initialized" });
    }

    try {
      // Fast lightweight ping: list models instead of generating content
      await withTimeout(
        client.models.generateContent({
          model: "gemini-3.5-flash",
          contents: "ok",
          config: { maxOutputTokens: 1 },
        }),
        4000,
        "Koneksi Gemini timeout (4 detik)."
      );
      return res.json({ success: true, isFallback: false });
    } catch (error: any) {
      const msg = error?.message || "Gemini connection failed";
      if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)) {
        return res.json({ isFallback: true, aiError: "API key Gemini TIDAK VALID / sudah di-revoke. Buat key baru di aistudio.google.com/apikey, lalu set GEMINI_API_KEY (Vercel: Settings → Environment Variables)." });
      }
      return res.json({ isFallback: true, aiError: msg });
    }
  }

  // Text validation for actual parsing (not needed for test connection)
  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Input teks tidak valid." });
  }

  // If local mode is specified, immediately use offline rule-based fallback
  if (aiMode === "local") {
    console.log("Processing parse request via Local Mode (Offline Rules)");
    const parsed = fallbackLocalParser(text);
    return res.json(parsed);
  }

  // If custom mode but no endpoint configured, use local fallback
  if (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === "")) {
    console.log("Custom AI Mode active but no endpoint configured. Using local rule-based fallback.");
    const parsed = fallbackLocalParser(text);
    return res.json(parsed);
  }

  const systemInstructions = `Kamu adalah parser transaksi keuangan Bahasa Indonesia. Parse teks user ke JSON. Rules:

KATEGORI: "kebutuhan" (esensial: makan, beras, listrik, kos, bensin, dll) | "keinginan" (non-esensial: kopi cafe, bioskop, jajan) | "tabungan" (menabung/investasi)

paymentMethod (wajib): "QRIS" | "e-wallet" | "BNPL" | "pinjol" | "cash" | "transfer"

Jika "tabungan":
- stageLink: "dana_darurat" | "tempat_tinggal" | "dana_anak" | "dana_pensiun"
- subCategory: "cash" | "investasi" (dana_darurat WAJIB "cash")
- investmentType: "reksadana" | "saham" | "obligasi" | "emas" (hanya jika subCategory="investasi")

Jika bayar tagihan CC/PayLater: isCcPayment=true, paidCardId=nama kartu, category="kebutuhan"
Jika cicilan: isInstallment=true, tenor=jumlah bulan

aiDetails > paymentMethodDetail (pilih salah satu):
"Cash" | "QRIS" | "Bank Transfer" | "Debit Card" | "Credit Card" | "E-Wallet" | "PayLater" | "Voucher / Gift Card" | "Balance" | "Auto Debit" | "Paid by Someone Else" | "Unpaid / Debt"

aiDetails > fundingSource (pilih salah satu dari daftar ini):
Bank: "BCA" | "Mandiri" | "BNI" | "BRI" | "CIMB Niaga" | "Permata" | "Danamon" | "OCBC" | "Maybank" | "Jago" | "SeaBank" | "blu by BCA Digital" | "Bank Neo Commerce" | "Bank Syariah Indonesia"
E-Wallet: "GoPay" | "OVO" | "DANA" | "ShopeePay" | "LinkAja" | "AstraPay" | "Sakuku"
PayLater/Kartu Kredit: "SPayLater" | "GoPay Later" | "Kredivo" | "Akulaku" | "Indodana" | "Traveloka PayLater" | "OVO PayLater" | "BCA Visa" | "Mandiri Mastercard" | "BRI Tokopedia Card" | "CIMB JCB"
Tunai: "Cash Wallet" | "Petty Cash"

aiDetails > merchantChannel: "Offline Store" | "Online Store" | "Marketplace" | "Subscription" | null
aiDetails > merchantCategory (pilih SATU, pakai aturan: "Makanan Pokok" = makanan berat/utama seperti ayam, nasi, daging, soto, bakso, warteg, padang, sayur, lauk pauk, sembako, restoran makanan Indonesia; "Kopi & Cemilan" = kopi, boba, donat, cake, cemilan, cafe; "Belanja Harian" = supermarket, alkalmart, sabun, detergent; "Tagihan Bulanan" = listrik, air, wifi, langganan; "Transportasi" = bensin, ojek, tol, parkir; "Pakaian & Fashion" = baju, sepatu, tas; "Investasi" = saham, emas, reksadana; "Gaya Hidup" = bioskop, netflix, game, konser; "Kesehatan" = apotek, dokter, obat; "Pendidikan" = sekolah, buku, kursus; "Layanan Digital" = langganan app/software; "Umum" = lainnya): "Makanan Pokok" | "Kopi & Cemilan" | "Belanja Harian" | "Tagihan Bulanan" | "Transportasi" | "Pakaian & Fashion" | "Investasi" | "Gaya Hidup" | "Kesehatan" | "Pendidikan" | "Layanan Digital" | "Umum"

Format description: proper case (Huruf Kapital di Awal), **hanya nama barang/jasa** (tanpa kata kerja, tanpa nominal angka, tanpa metode bayar, tanpa nama bank). Contoh: input "beli kopi susu 15000 qris" → description: "Kopi Susu", item: "Kopi Susu", activity: "Beli", amount: 15000.
Pisahkan nama tempat/merk (contoh: "bloom", "starbucks", "alfamart") dari item ke field merchant. Jika ada kata "di" sebelum nama tempat, ambil sebagai merchant.
activity: kata kerja singkat seperti "Beli", "Makan", "Jajan", "Bayar", "Nabung" (bukan "Pembelian").
Contoh: "kopi susu bloom 18rb qris bca" → description "Kopi Susu Bloom", item "Kopi Susu", merchant "Bloom", fundingSource "BCA".

Output JSON murni, tanpa markdown:
{"amount":number,"category":"kebutuhan"|"keinginan"|"tabungan","description":string,"paymentMethod":"QRIS"|"e-wallet"|"BNPL"|"pinjol"|"cash"|"transfer","stageLink":string|null,"subCategory":string|null,"investmentType":string|null,"isFixedExpense":boolean,"isInstallment":boolean|null,"tenor":number|null,"isCcPayment":boolean|null,"paidCardId":string|null,"aiDetails":{"activity":string,"item":string,"location":string|null,"explanation":string,"paymentMethodDetail":string,"fundingSource":string,"merchantChannel":string|null,"merchant":string|null,"merchantCategory":string}}`;

  // Check if custom AI endpoint is requested
  if (customAiEndpoint && customAiEndpoint.trim() !== "") {
    try {
      let url = customAiEndpoint.trim();
      if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
        url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
      }

      console.log(`Routing parse request to Custom AI Endpoint: ${url}`);

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (customAiKey && customAiKey.trim() !== "") {
        headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
      }

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: customAiModel || "gpt-4o-mini",
          messages: [
            { role: "system", content: systemInstructions },
            { role: "user", content: `Teks Input Pengguna: "${text}"` },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`Custom AI Endpoint returned status code ${response.status}`);
      }

      const resData = await response.json() as any;
      let replyText = "";

      if (resData.choices && resData.choices[0] && resData.choices[0].message) {
        replyText = resData.choices[0].message.content || "";
      } else if (resData.response) {
        replyText = resData.response;
      } else {
        replyText = JSON.stringify(resData);
      }

      const cleanJsonStr = extractJson(replyText);
      const parsed = JSON.parse(cleanJsonStr);

      if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
        parsed.subCategory = "cash";
        parsed.investmentType = null;
      }

      return res.json({ ...parsed, isFallback: false });

    } catch (err: any) {
      console.error("Custom AI Endpoint parsing failed, falling back to local rule-based parser:", err.message);
      const parsed = fallbackLocalParser(text);
      return res.json({ ...parsed, isFallback: true, aiError: err.message || "Unknown error" });
    }
  }

  // Otherwise, use standard Gemini API
  let client: GoogleGenAI | null = null;
  if (customAiKey && customAiKey.trim() !== "") {
    client = new GoogleGenAI({ apiKey: customAiKey.trim() });
  } else {
    client = getGeminiClient();
  }

  if (!client) {
    console.log("Gemini API key is not configured. Using local rule-based parser.");
    const parsed = fallbackLocalParser(text);
    return res.json(parsed);
  }

  try {
    const response = await withTimeout(
      client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Teks Input Pengguna: "${text}"`,
        config: {
          systemInstruction: systemInstructions,
          responseMimeType: "application/json",
        }
      }),
      10000,
      "Permintaan Gemini API melebihi batas waktu (timeout 10 detik)."
    );

    const replyText = response.text || "";
    const cleanJsonStr = extractJson(replyText);
    const parsed = JSON.parse(cleanJsonStr);

    if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
      parsed.subCategory = "cash";
      parsed.investmentType = null;
    }

    return res.json({ ...parsed, isFallback: false });
  } catch (error: any) {
    console.error("Gemini Parsing Error, falling back to local rule-based parser:", error);
    const parsed = fallbackLocalParser(text);
    return res.json({ ...parsed, isFallback: true, aiError: error.message || "Unknown error" });
  }
});

app.post("/api/generate-living-cost-estimate", async (req, res) => {
  const { clusters, customAiEndpoint, customAiKey, customAiModel, aiMode, incomeMonthly, maritalStatus, city, customCityName, monthlyCommitment, totalDebt } = req.body;

  if (!clusters || !Array.isArray(clusters) || clusters.length === 0) {
    return res.json({ narrative: "Belum ada data biaya tetap yang tercatat dari 3 siklus terakhir untuk dianalisis.", mode: "local" });
  }

  // Compute derived signals for each cluster
  const enrichedClusters = clusters.map((c: any) => {
    const amounts: number[] = c.amounts || [];
    const avg = c.averageAmount || c.avgAmount || 0;
    const count = c.frequency || c.count || 0;

    let priceChangePct = 0;
    if (amounts.length >= 2) {
      const oldest = amounts[0];
      const newest = amounts[amounts.length - 1];
      priceChangePct = oldest > 0 ? Math.round(((newest - oldest) / oldest) * 100) : 0;
    }

    let trendDirection = "stable";
    if (amounts.length >= 2) {
      const oldest = amounts[0];
      const newest = amounts[amounts.length - 1];
      if (newest > oldest * 1.05) trendDirection = "increasing";
      else if (newest < oldest * 0.95) trendDirection = "decreasing";
    }

    const income = incomeMonthly || 1;
    const incomeRatio = Math.round((avg / income) * 100);
    const lowFrequencyHighCost = avg > income * 0.1 && count <= 2;

    return { ...c, avgAmount: avg, priceChangePct, trendDirection, incomeRatio, lowFrequencyHighCost };
  });

  // isDuplicateCategory
  const cleanNames = enrichedClusters.map((c: any) => (c.name || "").toLowerCase().replace(/[^a-z0-9]/g, ""));
  const duplicateFlags: boolean[] = enrichedClusters.map((c: any, i: number) =>
    cleanNames.some((otherName: string, j: number) => j !== i && (otherName.includes(cleanNames[i]) || cleanNames[i].includes(otherName)))
  );
  enrichedClusters.forEach((c: any, i: number) => { c.isDuplicateCategory = duplicateFlags[i]; });

    const systemInstructions = `Kamu adalah asisten keuangan pribadi yang ramah dan cerdas bernama Senrei. Tugasmu adalah menganalisis data pengeluaran rutin (kategori "Tetap") pengguna yang telah di-cluster berikut, lalu membuat narasi ringkas berformat markdown.

Kamu TIDAK boleh sekadar mendeskripsikan ulang angka-angka di bawah. Tugasmu adalah menemukan dan mengurutkan peluang penghematan atau perbaikan dari data yang ada.

Aturan Penulisan:
1. Sapa pengguna dengan hangat.
2. Sebutkan scope data yang dipakai (total item cluster, rentang siklus) di baris pertama.
3. Buat estimasi total biaya hidup rutin di baris pertama/kedua.
4. Berikan rincian bullet-point per item pengeluaran.
5. **Wajib** sertakan bagian "💰 Opportunity Terdeteksi" berisi 1-3 peluang penghematan paling berdampak, diurutkan dari yang paling signifikan.
6. Berikan komentar singkat yang menyemangati atau tip keuangan pendek (1-2 kalimat) di akhir.
7. Gunakan bahasa Indonesia santai tapi profesional.
8. HANYA kembalikan teks markdown hasil narasi, jangan bungkus dalam kode markdown block ataupun format JSON.

Flag Signal yang tersedia (gunakan untuk deteksi opportunity):
- \`priceChangePct\` — persen perubahan harga antar siklus
- \`trendDirection\` — "increasing" | "decreasing" | "stable"
- \`incomeRatio\` — persen terhadap pendapatan bulanan
- \`lowFrequencyHighCost\` — true jika biaya besar tapi jarang muncul
- \`isDuplicateCategory\` — true jika ada cluster lain dengan kategori serupa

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

  const sendResponse = (narrative: string, mode: string) => res.json({ narrative, mode });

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
        body: JSON.stringify({ model: customAiModel || "gpt-4o-mini", messages: [{ role: "user", content: systemInstructions }] }),
      });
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

  // Gemini API
  let client: GoogleGenAI | null = null;
  if (customAiKey?.trim()) client = new GoogleGenAI({ apiKey: customAiKey.trim() });
  else client = getGeminiClient();
  if (!client) return sendResponse(localFallback(), "local");

  try {
    const response = await withTimeout(
      client.models.generateContent({ model: "gemini-3.5-flash", contents: `Data Cluster: ${JSON.stringify(enrichedClusters, null, 2)}`, config: { systemInstruction: systemInstructions } }),
      10000, "Permintaan Gemini API melebihi batas waktu (timeout 10 detik)."
    );
    return sendResponse((response.text || "").trim() || localFallback(), "gemini");
  } catch (err) {
    console.error("Gemini failed for Report. Using local fallback.");
    return sendResponse(localFallback(), "local");
  }
});

app.post("/api/generate-financial-insight", async (req, res) => {
  const { data, customAiEndpoint, customAiKey, customAiModel, aiMode, signals } = req.body;
  if (!data) return res.status(400).json({ error: "No data provided" });

  const enrichedData = { ...data, signals: signals || {} };
  const fmt = (n: number) => "Rp " + (n || 0).toLocaleString("id-ID");
  const income = data.incomeMonthly || 0;
  const totalSpent = data.totalSpent || 0;

  // Build specific numbers for AI to reference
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

  const sendResponse = (narrative: string, mode: string) => res.json({ narrative, mode });

  // Quality gate: validasi JSON AI response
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
    // Try to parse as JSON; if fails, return as-is (local fallback markdown)
    const result = validateQualityGate(replyText);
    if (result.valid) {
      return replyText; // Valid JSON, pass through
    }
    // Invalid JSON — try to extract JSON from markdown code block
    const jsonMatch = replyText.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
    if (jsonMatch) {
      const extracted = jsonMatch[1].trim();
      const result2 = validateQualityGate(extracted);
      if (result2.valid) return extracted;
    }
    return ""; // Signal invalid
  }

  if (aiMode === "local" || (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === ""))) {
    return sendResponse(localFallback(), "local");
  }

  // Helper: call AI, validate, retry once if needed
  async function callAI(prompt: string): Promise<{ reply: string; mode: string }> {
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
          body: JSON.stringify({ model: customAiModel || "gpt-4o-mini", messages: [{ role: "user", content: prompt }] }),
        });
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

    // Gemini
    let client: GoogleGenAI | null = null;
    if (customAiKey?.trim()) client = new GoogleGenAI({ apiKey: customAiKey.trim() });
    else client = getGeminiClient();
    if (!client) return { reply: "", mode: "gemini" };

    try {
      const response = await withTimeout(
        client.models.generateContent({ model: "gemini-3.5-flash", contents: prompt }),
        15000, "Permintaan Gemini API melebihi batas waktu (timeout 15 detik)."
      );
      return { reply: (response.text || "").trim(), mode: "gemini" };
    } catch (err) {
      return { reply: "", mode: "gemini" };
    }
  }

  // First attempt
  const first = await callAI(systemPrompt);
  let processed = processAIReply(first.reply);

  if (!processed) {
    // Retry with stricter instruction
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
});

// Setup Vite Dev Server / Static files
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { clientPort: PORT } },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static files serving mounted.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Senrei Finance server is running on http://localhost:${PORT}`);
  });
}

start();
