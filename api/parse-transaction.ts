import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  buildPaymentMethodPromptList,
  buildFundingSourcePromptList,
  MERCHANT_CHANNELS,
  MERCHANT_CATEGORIES,
} from "./_prompts.js";

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function fuzzyMatch(word: string, keyword: string): boolean {
  if (keyword.length <= 2) return false;
  const maxDist = Math.max(1, Math.floor(keyword.length / 4));
  return levenshtein(word, keyword) <= maxDist;
}

function countKeywordMatches(input: string, keywords: string[]): number {
  const tokens = input.split(/\s+/);
  let exactScore = 0;
  let fuzzyScore = 0;
  const fuzzyCandidates: string[] = [];

  for (const kw of keywords) {
    if (input.includes(kw)) {
      exactScore++;
      continue;
    }
    if (kw.includes(" ")) continue;
    fuzzyCandidates.push(kw);
  }

  for (const token of tokens) {
    if (token.length <= 2) continue;
    for (const kw of fuzzyCandidates) {
      if (fuzzyMatch(token, kw)) {
        fuzzyScore++;
        break;
      }
    }
  }

  return exactScore + fuzzyScore * 0.5;
}

// 1. Fallback regex-based parser when Gemini API Key is missing or fails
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

function fallbackLocalParser(text: string) {
  const lowercase = text.toLowerCase().trim();
  let amount = 0;

  const jtMatch = lowercase.match(/(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/);
  const rbMatch = lowercase.match(/(\d+(?:[.,]\d+)?)\s*(?:rb|k|ribu)\b/);
  const numMatch = lowercase.match(/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)\b/);
  const rpPlainMatch = lowercase.match(/(?:rp\.?\s*)(\d+)\b/);
  const plainNumMatches = lowercase.match(/\b\d+\b/g);

  if (jtMatch) {
    amount = parseFloat(jtMatch[1].replace(",", ".")) * 1000000;
  } else if (rbMatch) {
    amount = parseFloat(rbMatch[1].replace(",", ".")) * 1000;
  } else if (numMatch) {
    amount = parseInt(numMatch[1].replace(/\./g, ""), 10);
  } else if (rpPlainMatch) {
    amount = parseInt(rpPlainMatch[1], 10);
  } else if (plainNumMatches) {
    const validNum = plainNumMatches.find(numStr => {
      const val = parseInt(numStr, 10);
      return val > 100 && val !== 2026 && val !== 2025;
    });
    if (validNum) {
      amount = parseInt(validNum, 10);
    }
  }

  if (!amount || isNaN(amount)) {
    amount = 15000;
  }

  let category = "keinginan";
  let pokokScore = countKeywordMatches(lowercase, POKOK_KEYWORDS);
  let jajanScore = countKeywordMatches(lowercase, JAJAN_KEYWORDS);
  let tabunganScore = countKeywordMatches(lowercase, TABUNGAN_KEYWORDS);

  // Amount-based heuristic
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
  } else {
    category = "keinginan";
  }

  let paymentMethod = "QRIS";
  let paymentMethodDetail = "QRIS";

  if (/\bqris\b/.test(lowercase)) {
    paymentMethod = "QRIS"; paymentMethodDetail = "QRIS";
  } else if (/\b(?:tunai|cash|duit|kembalian|dompet)\b/.test(lowercase)) {
    paymentMethod = "cash"; paymentMethodDetail = "Cash";
  } else if (/\b(?:transfer|tf|rekening|mbanking|m-banking|bca|mandiri|bni|bri)\b/.test(lowercase)) {
    paymentMethod = "transfer"; paymentMethodDetail = "Bank Transfer";
  } else if (/\b(?:gopay|ovo|dana|shopeepay|spay|wallet|linkaja|shopee pay)\b/.test(lowercase)) {
    paymentMethod = "e-wallet"; paymentMethodDetail = "E-Wallet";
  } else if (/\b(?:paylater|spaylater|kredivo|akulaku|bnpl|shopeepaylater)\b/.test(lowercase)) {
    paymentMethod = "BNPL"; paymentMethodDetail = "PayLater";
  } else if (/\b(?:pinjol|pinjam|pinjaman|adapundi|ada pundi)\b/.test(lowercase)) {
    paymentMethod = "pinjol"; paymentMethodDetail = "Unpaid / Debt";
  } else if (/\b(?:cc|credit|kredit|kartu kredit)\b/.test(lowercase)) {
    paymentMethod = "transfer"; paymentMethodDetail = "Credit Card";
  } else if (/\b(?:debit|kartu debit)\b/.test(lowercase)) {
    paymentMethod = "transfer"; paymentMethodDetail = "Debit Card";
  }

  let isCcPayment = false;
  let paidCardId: any = undefined;
  let isInstallment = false;
  let tenor: any = undefined;
  let description = "";

  if (/\b(?:bayar tagihan|lunasin|bayar cc|tagihan cc|tagihan paylater|bayar paylater|lunas spaylater|lunas gopaylater|bayar kredivo|bayar akulaku|bayar shopeepaylater)\b/.test(lowercase)) {
    isCcPayment = true;
    category = "kebutuhan";

    if (/\b(?:spaylater|shopee|shopeepaylater)\b/.test(lowercase)) paidCardId = "SPayLater";
    else if (/\b(?:gopay|gojek|gopaylater)\b/.test(lowercase)) paidCardId = "GoPay Later";
    else if (/\b(?:kredivo)\b/.test(lowercase)) paidCardId = "Kredivo";
    else if (/\b(?:akulaku)\b/.test(lowercase)) paidCardId = "Akulaku";
    else if (/\b(?:indodana)\b/.test(lowercase)) paidCardId = "Indodana";
    else if (/\b(?:traveloka)\b/.test(lowercase)) paidCardId = "Traveloka PayLater";
    else if (/\b(?:ovo)\b/.test(lowercase)) paidCardId = "OVO PayLater";
    else if (/\b(?:bca)\b/.test(lowercase)) paidCardId = "BCA Visa";
    else if (/\b(?:mandiri)\b/.test(lowercase)) paidCardId = "Mandiri Mastercard";
    else if (/\b(?:bri|tokopedia)\b/.test(lowercase)) paidCardId = "BRI Tokopedia Card";
    else if (/\b(?:cimb)\b/.test(lowercase)) paidCardId = "CIMB JCB";
    else paidCardId = "SPayLater";

    description = `Bayar Tagihan ${paidCardId}`;
  }

  if (!isCcPayment && /\b(?:cicil|cicilan|angsuran|tenor|kali|bulan)\b/.test(lowercase)) {
    isInstallment = true;
    const m1 = lowercase.match(/(?:cicil|cicilan|tenor|angsuran|selama)\s*(\d+)\s*(?:bln|bulan|x|kali)?/i);
    const m2 = lowercase.match(/(\d+)\s*(?:bln|bulan|x|kali)\s*(?:cicil|cicilan|angsuran|tenor)/i);
    const m3 = lowercase.match(/(?:cicil|cicilan)\s*(\d+)\s*(?:x|kali)?/i);
    const m4 = lowercase.match(/\b(\d+)\s*x\b/i);
    const m5 = lowercase.match(/\b(\d+)\s*(?:bulan|bln)\b/i);
    if (m1) tenor = parseInt(m1[1], 10);
    else if (m2) tenor = parseInt(m2[1], 10);
    else if (m3) tenor = parseInt(m3[1], 10);
    else if (m4) tenor = parseInt(m4[1], 10);
    else if (m5) tenor = parseInt(m5[1], 10);
    else tenor = 12;
  }

  let stageLink = null;
  let subCategory = null;
  let investmentType = null;

  if (category === "tabungan") {
    stageLink = "dana_darurat";
    subCategory = "cash";

    if (/\b(?:rumah|kost|sewa|dp|tempat tinggal|apartemen|kontrak)\b/.test(lowercase)) stageLink = "tempat_tinggal";
    else if (/\b(?:anak|bayi|sekolah|kuliah|pendidikan|smp|sma|sd)\b/.test(lowercase)) stageLink = "dana_anak";
    else if (/\b(?:pensiun|tua|hari tua|purnabakti|masa depan)\b/.test(lowercase)) stageLink = "dana_pensiun";

    if (stageLink !== "dana_darurat") {
      if (/\b(?:saham|reksadana|reksa dana|obligasi|sbn|ori|sukuk|emas|invest|porto|portofolio)\b/.test(lowercase)) {
        subCategory = "investasi";
        if (lowercase.includes("saham")) investmentType = "saham";
        else if (lowercase.includes("reksadana") || lowercase.includes("reksa dana")) investmentType = "reksadana";
        else if (lowercase.includes("obligasi") || lowercase.includes("sbn") || lowercase.includes("ori") || lowercase.includes("sukuk")) investmentType = "obligasi";
        else if (lowercase.includes("emas") || lowercase.includes("logam mulia")) investmentType = "emas";
        else investmentType = "reksadana";
      }
    }
  }

  let location = "";
  let item = "";
  let activity = category === "tabungan" ? "Nabung" : "Beli";

  let cleaned = text
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:rb|k|ribu|jt|juta)\b/gi, "")
    .replace(/\b\d{3,}\b/g, "")
    .replace(/(?:pakai|dengan|bayar|via|pake|menggunakan)\s*(?:qris|cash|gopay|ovo|dana|transfer|paylater|cash|tunai|credit card|cc|kartu kredit|debit|kartu debit|spaylater|kredivo)/gi, "")
    .replace(/(?:untuk|ke|di)\s*(?:tabungan|tabung|simpan|celengan|investasi)/gi, "")
    .replace(/\s+/g, " ").trim();

  const locationMatch = cleaned.match(/\b(?:di|@|at)\s+(.+?)(?=\s+(?:cicil|bulan|total|jumlah|sebesar|pakai|dengan|bayar|via|pake|menggunakan|dan|serta)\b|$)/i);
  if (locationMatch) {
    location = locationMatch[1].trim();
    cleaned = cleaned.replace(/\b(?:di|@|at)\s+.+?(?=\s+(?:cicil|bulan|total|jumlah|sebesar|pakai|dengan|bayar|via|pake|menggunakan|dan|serta)\b|$)/i, "").trim();
  }

  const startVerbMatch = cleaned.match(/^(makan|minum|beli|jajan|bayar|nabung|simpan|sewa|kontrak|nongkrong|belanja|topup|top\s+up)\s+(.+)/i);
  if (startVerbMatch) {
    activity = startVerbMatch[1].charAt(0).toUpperCase() + startVerbMatch[1].slice(1).toLowerCase();
    item = startVerbMatch[2].trim();
  } else {
    item = cleaned.trim();
  }

  if (item) item = item.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  else item = category === "tabungan" ? "Tabungan" : category === "kebutuhan" ? "Kebutuhan" : "Jajan";

  if (location) location = location.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

  description = item;
  if (location) description = `${item} di ${location}`;

  let fundingSource = "Cash Wallet";

  if (/\b(?:spaylater|shopeepaylater|shopee paylater)\b/.test(lowercase)) fundingSource = "SPayLater";
  else if (/\b(?:gopaylater|gopay\s+later)\b/.test(lowercase)) fundingSource = "GoPay Later";
  else if (/\bkredivo\b/.test(lowercase)) fundingSource = "Kredivo";
  else if (/\bakulaku\b/.test(lowercase)) fundingSource = "Akulaku";
  else if (/\bindodana\b/.test(lowercase)) fundingSource = "Indodana";
  else if (/\btraveloka\b/.test(lowercase)) fundingSource = "Traveloka PayLater";
  else if (/\bovo\s+paylater\b/.test(lowercase)) fundingSource = "OVO PayLater";
  else if (/\b(?:bca\s+visa|bca\s+cc|bca\s+kredit)\b/.test(lowercase)) fundingSource = "BCA Visa";
  else if (/\b(?:mandiri\s+mastercard|mandiri\s+cc|mandiri\s+kredit)\b/.test(lowercase)) fundingSource = "Mandiri Mastercard";
  else if (/\b(?:bri\s+tokopedia|bri\s+cc|bri\s+kredit)\b/.test(lowercase)) fundingSource = "BRI Tokopedia Card";
  else if (/\b(?:cimb\s+jcb|cimb\s+cc|cimb\s+kredit)\b/.test(lowercase)) fundingSource = "CIMB JCB";
  else if (/\bbca\b/.test(lowercase)) fundingSource = "BCA";
  else if (/\bmandiri\b/.test(lowercase)) fundingSource = "Mandiri";
  else if (/\bbni\b/.test(lowercase)) fundingSource = "BNI";
  else if (/\bbri\b/.test(lowercase)) fundingSource = "BRI";
  else if (/\bcimb\b/.test(lowercase)) fundingSource = "CIMB Niaga";
  else if (/\bgopay\b/.test(lowercase)) fundingSource = "GoPay";
  else if (/\bovo\b/.test(lowercase)) fundingSource = "OVO";
  else if (/\bdana\b/.test(lowercase)) fundingSource = "DANA";
  else if (/\bshopeepay\b/.test(lowercase)) fundingSource = "ShopeePay";
  else if (/\bwallet|dompet\b/.test(lowercase)) fundingSource = "Cash Wallet";

  let merchantChannel: any = null;
  if (/\b(?:langganan|subscribe|netflix|spotify|youtube|disney)\b/.test(lowercase)) merchantChannel = "Subscription";
  else if (/\b(?:shopee|tokopedia|tokped|lazada|blibli|marketplace)\b/.test(lowercase)) merchantChannel = "Marketplace";
  else if (/\b(?:online|gojek|grab|gofood|grabfood|maxim|shopeefood)\b/.test(lowercase)) merchantChannel = "Online Store";
  else if (location) merchantChannel = "Offline Store";

  let merchantCategory = "Umum";
  if (/\b(?:kopi|coffee|starbucks|kenangan|tuku|mixue|boba|chatime|fore|donat|jco|dunkin|roti|cake|kue|es krim|ice cream|cemilan|snack|ngopi|nongkrong|cafe|kafe)\b/.test(lowercase)) merchantCategory = "Kopi & Cemilan";
  else if (/\b(?:makan|minum|padang|soto|resto|warung|kuliner|bakso|warteg|nasi|mie|ayam|sate|pecel|gulai|sayur|daging|groceries|sembako|beras|indomie|rm sederhana)\b/.test(lowercase)) merchantCategory = "Makanan Pokok";
  else if (/\b(?:listrik|air|pdam|token|pulsa|wifi|tagihan|bpjs|cicilan|kontrak|kos|sewa|kontrakan|spp|sekolah|kuliah)\b/.test(lowercase)) merchantCategory = "Tagihan Bulanan";
  else if (/\b(?:reksadana|saham|emas|invest|tabung|crypto|bitcoin|deposito)\b/.test(lowercase)) merchantCategory = "Investasi";
  else if (/\b(?:baju|sepatu|celana|kaos|jaket|jeans|tas|sneakers|fashion|pakaian|uniqlo|zara|h&m|distro)\b/.test(lowercase)) merchantCategory = "Pakaian & Fashion";
  else if (/\b(?:belanja|supermarket|mart|alfa|indo|carefour|hypermart|indomaret|alfamart|sabun|shampoo|odol|tisu|deterjen)\b/.test(lowercase)) merchantCategory = "Belanja Harian";
  else if (/\b(?:bensin|pertamax|pertalite|tol|ojek|taxi|gojek|grab|parkir|mrt|krl|kereta|bus)\b/.test(lowercase)) merchantCategory = "Transportasi";
  else if (/\b(?:bioskop|film|nonton|liburan|game|steam|konser|hobi|karaoke|tiket|ticket)\b/.test(lowercase)) merchantCategory = "Gaya Hidup";

  const explanation = category === "kebutuhan"
    ? "Kebutuhan esensial (Pokok) untuk menyokong kehidupan dan produktivitas Anda."
    : category === "tabungan"
    ? "Alokasi tabungan langsung untuk memperkuat tangga prioritas keuangan Anda."
    : "Pengeluaran keinginan (Jajan) non-esensial. Batasi agar tidak melampaui sisa batas harian Anda.";

  const isFixedExpense = category !== "tabungan" && /\b(?:kos|sewa|kontrakan|listrik|pln|pdam|wifi|indihome|internet|laundry|spp|langganan|netflix|spotify|youtube)\b/.test(lowercase);

  return {
    amount,
    category: isCcPayment ? "kebutuhan" : category,
    description: isCcPayment ? `Bayar Tagihan ${paidCardId}` : description,
    paymentMethod,
    stageLink,
    subCategory,
    investmentType,
    isFixedExpense,
    isInstallment: isInstallment ? true : undefined,
    tenor,
    isCcPayment: isCcPayment ? true : undefined,
    paidCardId,
    aiDetails: {
      activity: isCcPayment ? "Bayar Tagihan" : activity,
      item: isCcPayment ? `Bayar Tagihan ${paidCardId}` : (item || "Pengeluaran"),
      location: isCcPayment ? paidCardId : (location || null),
      explanation: isCcPayment ? `Pembayaran tagihan kartu/PayLater ${paidCardId} menggunakan kas/bank.` : explanation,
      paymentMethodDetail,
      fundingSource,
      merchantChannel: isCcPayment ? "Offline Store" : merchantChannel,
      merchant: isCcPayment ? paidCardId : (location || null),
      merchantCategory: isCcPayment ? "Tagihan Bulanan" : merchantCategory,
    },
    isFallback: true,
  };
}

function getGeminiApiKey(): string | null {
  const k = process.env.GEMINI_API_KEY;
  if (k && k !== "MY_GEMINI_API_KEY" && k.trim() !== "") return k.trim();
  return null;
}

function isValidCustomEndpoint(urlStr: string): boolean {
  if (!urlStr || typeof urlStr !== "string") return false;
  const trimmed = urlStr.trim();
  if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch (_) {
    return false;
  }
}

async function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 30000): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (err: any) {
    clearTimeout(id);
    if (err.name === "AbortError") {
      throw new Error(`Request timed out after ${timeoutMs / 1000}s`);
    }
    throw err;
  }
}

async function geminiFetch(prompt: string, apiKey: string, model = "gemini-3.5-flash"): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const body = JSON.stringify({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: "application/json" },
  });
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

function extractJson(text: string): string {
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (match) return match[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) return text.slice(start, end + 1).trim();
  return text.trim();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { text, customAiEndpoint, customAiKey, customAiModel, aiMode, isTestConnection, personalInstances } = req.body;

  // Connection test — must check BEFORE text validation (test has no text)
  if (isTestConnection) {
    if (aiMode === "local") return res.json({ success: true, isFallback: false });

    if (aiMode === "custom") {
      try {
        let url = customAiEndpoint.trim();
        if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
          url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
        }
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (customAiKey?.trim()) headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
        const response = await fetch(url, {
          method: "POST", headers,
          body: JSON.stringify({ model: customAiModel || "gpt-4o-mini", messages: [{ role: "user", content: "ping" }], max_tokens: 5 }),
        });
        if (!response.ok) throw new Error(`Custom AI endpoint returned status ${response.status}`);
        return res.json({ success: true, isFallback: false });
      } catch (err: any) {
        return res.json({ isFallback: true, aiError: err.message || "Custom AI connection failed" });
      }
    }

    const geminiKey = customAiKey?.trim() || getGeminiApiKey();
    if (!geminiKey) return res.json({ isFallback: true, aiError: "Gemini API key not configured" });

    try {
      await geminiFetch("ok", geminiKey);
      return res.json({ success: true, isFallback: false });
    } catch (error: any) {
      return res.json({ isFallback: true, aiError: error.message || "Gemini connection failed" });
    }
  }

  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Input teks tidak valid." });
  }

  if (aiMode === "local") {
    return res.json(fallbackLocalParser(text));
  }

  if (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === "")) {
    return res.json(fallbackLocalParser(text));
  }

  const systemInstructions = `Kamu adalah parser transaksi keuangan Bahasa Indonesia. Parse teks user ke JSON. Rules:

KATEGORI: "kebutuhan" (esensial) | "keinginan" (non-esensial) | "tabungan" (menabung/investasi)

paymentMethod: "QRIS"|"e-wallet"|"BNPL"|"pinjol"|"cash"|"transfer"

Jika "tabungan":
- stageLink: "dana_darurat"|"tempat_tinggal"|"dana_anak"|"dana_pensiun"
- subCategory: "cash"|"investasi" (dana_darurat WAJIB "cash")
- investmentType: "reksadana"|"saham"|"obligasi"|"emas" (hanya jika investasi)

Jika kata "qris" muncul di teks: WAJIB paymentMethod="QRIS".
Jika kata "langganan"/"subscribe"/"berlangganan" muncul: WAJIB category="kebutuhan", merchantChannel="Subscription", dan WAJIB isCcPayment=false (karena membayar langganan dengan Kartu Kredit/PayLater BUKAN pelunasan tagihan CC).
Jika pelunasan tagihan CC/PayLater (misal: "bayar tagihan bca", "lunas spaylater"): isCcPayment=true, paidCardId=nama kartu.
Jika cicilan: isInstallment=true, tenor=jumlah bulan.

aiDetails > paymentMethodDetail (pilih salah satu):
${buildPaymentMethodPromptList()}

aiDetails > fundingSource (pilih salah satu dari daftar DI BAWAH — ini satu-satunya sumber resmi, termasuk kartu personal user):
${buildFundingSourcePromptList(Array.isArray(personalInstances) ? personalInstances : [])}

aiDetails > merchantChannel (pilih dari): ${MERCHANT_CHANNELS.map((c) => `"${c.id}"`).join(" | ")} | null
aiDetails > merchantCategory (pilih SATU, aturan: "Makanan Pokok" = makanan berat/utama spt ayam, nasi, daging, soto, bakso, warteg, padang, sayur, lauk pauk, sembako, restoran Indonesia; "Kopi & Cemilan" = kopi, boba, donat, cake, cemilan, cafe; "Belanja Harian" = supermarket, alfamart, sabun, detergent; "Tagihan Bulanan" = listrik, air, wifi, langganan; "Transportasi" = bensin, ojek, tol, parkir; "Pakaian & Fashion" = baju, sepatu, tas; "Investasi" = saham, emas, reksadana; "Gaya Hidup" = bioskop, netflix, game, konser; "Kesehatan" = apotek, dokter, obat; "Pendidikan" = sekolah, buku, kursus; "Layanan Digital" = langganan app/software; "Umum" = lainnya): ${MERCHANT_CATEGORIES.map((c) => `"${c.id}"`).join(" | ")}

  Format description: proper case (Huruf Kapital di Awal), **hanya nama barang/jasa** (tanpa kata kerja, tanpa nominal angka, tanpa metode bayar, tanpa nama bank). Contoh: input "beli kopi susu 15000 qris" → description: "Kopi Susu", item: "Kopi Susu", activity: "Beli", amount: 15000. Pisahkan nama tempat/merk ke field merchant. activity: kata kerja singkat ("Beli", "Makan", "Jajan", "Bayar", "Nabung").

Output JSON murni, tanpa markdown:
{"amount":number,"category":"kebutuhan"|"keinginan"|"tabungan","description":string,"paymentMethod":"QRIS"|"e-wallet"|"BNPL"|"pinjol"|"cash"|"transfer","stageLink":string|null,"subCategory":string|null,"investmentType":string|null,"isFixedExpense":boolean,"isInstallment":boolean|null,"tenor":number|null,"isCcPayment":boolean|null,"paidCardId":string|null,"aiDetails":{"activity":string,"item":string,"location":string|null,"explanation":string,"paymentMethodDetail":string,"fundingSource":string,"merchantChannel":string|null,"merchant":string|null,"merchantCategory":string}}

Teks Input: "${text}"`;

  const messages = [{ role: "user", content: systemInstructions }];

  if (customAiEndpoint?.trim()) {
    try {
      let url = customAiEndpoint.trim();
      if (!isValidCustomEndpoint(url)) {
        throw new Error("Invalid custom AI endpoint URL scheme (must be http:// or https://)");
      }
      if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
        url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
      }
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (customAiKey?.trim()) headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
      const response = await fetchWithTimeout(url, {
        method: "POST", headers,
        body: JSON.stringify({ model: customAiModel || "gpt-4o-mini", messages }),
      }, 30000);
      if (!response.ok) throw new Error(`Custom AI Endpoint returned status code ${response.status}`);
      const resData = await response.json() as any;
      let replyText = "";
      if (resData.choices?.[0]?.message) replyText = resData.choices[0].message.content || "";
      else if (resData.response) replyText = resData.response;
      else replyText = JSON.stringify(resData);
      const cleanJsonStr = extractJson(replyText);
      const parsed = JSON.parse(cleanJsonStr);
      if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
        parsed.subCategory = "cash"; parsed.investmentType = null;
      }
      return res.status(200).json({ ...parsed, isFallback: false });
    } catch (err: any) {
      console.error("Custom AI Endpoint failed, falling back:", err.message);
      return res.json({ ...fallbackLocalParser(text), isFallback: true, aiError: err.message });
    }
  }

  const geminiKey = customAiKey?.trim() || getGeminiApiKey();
  if (!geminiKey) {
    console.log("Gemini API key not configured. Using local parser.");
    return res.json(fallbackLocalParser(text));
  }

  try {
    const replyText = await geminiFetch(systemInstructions, geminiKey);
    const cleanJsonStr = extractJson(replyText);
    const parsed = JSON.parse(cleanJsonStr);
    if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
      parsed.subCategory = "cash"; parsed.investmentType = null;
    }
    return res.status(200).json({ ...parsed, isFallback: false });
  } catch (error: any) {
    console.error("Gemini Parsing Error, falling back:", error);
    return res.json({ ...fallbackLocalParser(text), isFallback: true, aiError: error.message });
  }
}
