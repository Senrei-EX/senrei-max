import type { VercelRequest, VercelResponse } from "@vercel/node";
import { GoogleGenAI } from "@google/genai";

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
  let pokokScore = 0;
  let jajanScore = 0;
  let tabunganScore = 0;

  POKOK_KEYWORDS.forEach(kw => {
    if (lowercase.includes(kw)) pokokScore++;
  });
  JAJAN_KEYWORDS.forEach(kw => {
    if (lowercase.includes(kw)) jajanScore++;
  });
  TABUNGAN_KEYWORDS.forEach(kw => {
    if (lowercase.includes(kw)) tabunganScore++;
  });

  if (tabunganScore > 0 && tabunganScore >= pokokScore && tabunganScore >= jajanScore) {
    category = "tabungan";
  } else if (pokokScore > 0 && pokokScore >= jajanScore) {
    category = "kebutuhan";
  } else {
    category = "keinginan";
  }

  let paymentMethod = "QRIS";
  let paymentMethodDetail = "QRIS";

  if (/\b(?:tunai|cash|duit|kembalian|dompet)\b/.test(lowercase)) {
    paymentMethod = "cash";
    paymentMethodDetail = "Cash";
  } else if (/\b(?:transfer|tf|rekening|mbanking|m-banking|bca|mandiri|bni|bri)\b/.test(lowercase)) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Bank Transfer";
  } else if (/\b(?:gopay|ovo|dana|shopeepay|spay|wallet|linkaja|shopee pay)\b/.test(lowercase)) {
    paymentMethod = "e-wallet";
    paymentMethodDetail = "E-Wallet";
  } else if (/\b(?:paylater|spaylater|kredivo|akulaku|bnpl|shopeepaylater)\b/.test(lowercase)) {
    paymentMethod = "BNPL";
    paymentMethodDetail = "PayLater";
  } else if (/\b(?:pinjol|pinjam|pinjaman|adapundi|ada pundi)\b/.test(lowercase)) {
    paymentMethod = "pinjol";
    paymentMethodDetail = "Unpaid / Debt";
  } else if (/\b(?:cc|credit|kredit|kartu kredit)\b/.test(lowercase)) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Credit Card";
  } else if (/\b(?:debit|kartu debit)\b/.test(lowercase)) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Debit Card";
  }

  let isCcPayment = false;
  let paidCardId: any = undefined;
  let isInstallment = false;
  let tenor: any = undefined;
  let description = "";

  if (/\b(?:bayar tagihan|lunasin|bayar cc|tagihan cc|tagihan paylater|bayar paylater|lunas spaylater|lunas gopaylater|bayar kredivo|bayar akulaku|bayar shopeepaylater)\b/.test(lowercase)) {
    isCcPayment = true;
    category = "kebutuhan";
    
    if (/\b(?:spaylater|shopee|shopeepaylater)\b/.test(lowercase)) {
      paidCardId = "SPayLater";
    } else if (/\b(?:gopay|gojek|gopaylater)\b/.test(lowercase)) {
      paidCardId = "GoPay Later";
    } else if (/\b(?:kredivo)\b/.test(lowercase)) {
      paidCardId = "Kredivo";
    } else if (/\b(?:akulaku)\b/.test(lowercase)) {
      paidCardId = "Akulaku";
    } else if (/\b(?:indodana)\b/.test(lowercase)) {
      paidCardId = "Indodana";
    } else if (/\b(?:traveloka)\b/.test(lowercase)) {
      paidCardId = "Traveloka PayLater";
    } else if (/\b(?:ovo)\b/.test(lowercase)) {
      paidCardId = "OVO PayLater";
    } else if (/\b(?:bca)\b/.test(lowercase)) {
      paidCardId = "BCA Visa";
    } else if (/\b(?:mandiri)\b/.test(lowercase)) {
      paidCardId = "Mandiri Mastercard";
    } else if (/\b(?:bri|tokopedia)\b/.test(lowercase)) {
      paidCardId = "BRI Tokopedia Card";
    } else if (/\b(?:cimb)\b/.test(lowercase)) {
      paidCardId = "CIMB JCB";
    } else {
      paidCardId = "SPayLater";
    }

    description = `Bayar Tagihan ${paidCardId}`;
  }

  if (!isCcPayment && /\b(?:cicil|cicilan|angsuran|tenor|kali|bulan)\b/.test(lowercase)) {
    isInstallment = true;
    
    // Cari angka tenor secara robust
    const m1 = lowercase.match(/(?:cicil|cicilan|tenor|angsuran|selama)\s*(\d+)\s*(?:bln|bulan|x|kali)?/i);
    const m2 = lowercase.match(/(\d+)\s*(?:bln|bulan|x|kali)\s*(?:cicil|cicilan|angsuran|tenor)/i);
    const m3 = lowercase.match(/(?:cicil|cicilan)\s*(\d+)\s*(?:x|kali)?/i);
    const m4 = lowercase.match(/\b(\d+)\s*x\b/i);
    const m5 = lowercase.match(/\b(\d+)\s*(?:bulan|bln)\b/i);

    if (m1) {
      tenor = parseInt(m1[1], 10);
    } else if (m2) {
      tenor = parseInt(m2[1], 10);
    } else if (m3) {
      tenor = parseInt(m3[1], 10);
    } else if (m4) {
      tenor = parseInt(m4[1], 10);
    } else if (m5) {
      tenor = parseInt(m5[1], 10);
    } else {
      tenor = 12; // Default 12 bulan
    }
  }

  let stageLink = null;
  let subCategory = null;
  let investmentType = null;

  if (category === "tabungan") {
    stageLink = "dana_darurat";
    subCategory = "cash";
    
    if (/\b(?:rumah|kost|sewa|dp|tempat tinggal|apartemen|kontrak)\b/.test(lowercase)) {
      stageLink = "tempat_tinggal";
    } else if (/\b(?:anak|bayi|sekolah|kuliah|pendidikan|smp|sma|sd)\b/.test(lowercase)) {
      stageLink = "dana_anak";
    } else if (/\b(?:pensiun|tua|hari tua|purnabakti|masa depan)\b/.test(lowercase)) {
      stageLink = "dana_pensiun";
    }

    if (stageLink !== "dana_darurat") {
      if (/\b(?:saham|reksadana|reksa dana|obligasi|sbn|ori|sukuk|emas|invest|porto|portofolio)\b/.test(lowercase)) {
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

  let location = "";
  let item = "";
  let activity = category === "tabungan" ? "Nabung" : "Beli";

  let cleaned = text
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:rb|k|ribu|jt|juta|)\b/gi, "")
    .replace(/(?:pakai|dengan|bayar|via|pake|menggunakan)\s*(?:qris|cash|gopay|ovo|dana|transfer|paylater|cash|tunai|credit card|cc|kartu kredit|debit|kartu debit|spaylater|kredivo)/gi, "")
    .replace(/(?:untuk|ke|di)\s*(?:tabungan|tabung|simpan|celengan|investasi)/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const locationMatch = cleaned.match(/\b(?:di|@|at)\s+([a-zA-Z0-9\s\-]+)$/i);
  if (locationMatch) {
    location = locationMatch[1].trim();
    cleaned = cleaned.replace(/\b(?:di|@|at)\s+[a-zA-Z0-9\s\-]+$/i, "").trim();
  }

  const startVerbMatch = cleaned.match(/^(makan|minum|beli|jajan|bayar|nabung|simpan|sewa|kontrak|nongkrong|belanja|topup|top\s+up)\s+(.+)/i);
  if (startVerbMatch) {
    activity = startVerbMatch[1].charAt(0).toUpperCase() + startVerbMatch[1].slice(1).toLowerCase();
    item = startVerbMatch[2].trim();
  } else {
    item = cleaned.trim();
  }

  if (item) {
    item = item.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  } else {
    item = category === "tabungan" ? "Tabungan" : category === "kebutuhan" ? "Kebutuhan" : "Jajan";
  }

  if (location) {
    location = location.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }

  description = `${activity} ${item}`;
  if (location) {
    description = `${activity} ${item} di ${location}`;
  }

  let fundingSource = "Cash Wallet";
  
  if (/\b(?:spaylater|shopeepaylater|shopee paylater)\b/.test(lowercase)) {
    fundingSource = "SPayLater";
  } else if (/\b(?:gopaylater|gopay\s+later)\b/.test(lowercase)) {
    fundingSource = "GoPay Later";
  } else if (/\bkredivo\b/.test(lowercase)) {
    fundingSource = "Kredivo";
  } else if (/\bakulaku\b/.test(lowercase)) {
    fundingSource = "Akulaku";
  } else if (/\bindodana\b/.test(lowercase)) {
    fundingSource = "Indodana";
  } else if (/\btraveloka\b/.test(lowercase)) {
    fundingSource = "Traveloka PayLater";
  } else if (/\bovo\s+paylater\b/.test(lowercase)) {
    fundingSource = "OVO PayLater";
  } else if (/\b(?:bca\s+visa|bca\s+cc|bca\s+kredit)\b/.test(lowercase)) {
    fundingSource = "BCA Visa";
  } else if (/\b(?:mandiri\s+mastercard|mandiri\s+cc|mandiri\s+kredit)\b/.test(lowercase)) {
    fundingSource = "Mandiri Mastercard";
  } else if (/\b(?:bri\s+tokopedia|bri\s+cc|bri\s+kredit)\b/.test(lowercase)) {
    fundingSource = "BRI Tokopedia Card";
  } else if (/\b(?:cimb\s+jcb|cimb\s+cc|cimb\s+kredit)\b/.test(lowercase)) {
    fundingSource = "CIMB JCB";
  }
  else if (/\bbca\b/.test(lowercase)) {
    fundingSource = "BCA";
  } else if (/\bmandiri\b/.test(lowercase)) {
    fundingSource = "Mandiri";
  } else if (/\bbni\b/.test(lowercase)) {
    fundingSource = "BNI";
  } else if (/\bbri\b/.test(lowercase)) {
    fundingSource = "BRI";
  } else if (/\bcimb\b/.test(lowercase)) {
    fundingSource = "CIMB Niaga";
  } else if (/\bgopay\b/.test(lowercase)) {
    fundingSource = "GoPay";
  } else if (/\bovo\b/.test(lowercase)) {
    fundingSource = "OVO";
  } else if (/\bdana\b/.test(lowercase)) {
    fundingSource = "DANA";
  } else if (/\bshopeepay\b/.test(lowercase)) {
    fundingSource = "ShopeePay";
  } else if (/\bwallet|dompet\b/.test(lowercase)) {
    fundingSource = "Cash Wallet";
  }

  let merchantChannel: any = null;
  if (/\b(?:langganan|subscribe|netflix|spotify|youtube|disney)\b/.test(lowercase)) {
    merchantChannel = "Subscription";
  } else if (/\b(?:shopee|tokopedia|tokped|lazada|blibli|marketplace)\b/.test(lowercase)) {
    merchantChannel = "Marketplace";
  } else if (/\b(?:online|gojek|grab|gofood|grabfood|maxim|shopeefood)\b/.test(lowercase)) {
    merchantChannel = "Online Store";
  } else if (location) {
    merchantChannel = "Offline Store";
  }

  let merchantCategory = "Umum";
  if (/\b(?:kopi|coffee|starbucks|kenangan|tuku|mixue|boba|chatime|fore|donat|jco|dunkin|roti|cake|kue|es krim|ice cream|cemilan|snack|ngopi|nongkrong|cafe|kafe)\b/.test(lowercase)) {
    merchantCategory = "Kopi & Cemilan";
  } else if (/\b(?:makan|minum|padang|soto|resto|warung|kuliner|bakso|warteg|nasi|mie|ayam|sate|pecel|gulai|sayur|daging|groceries|sembako|beras|indomie|rm sederhana)\b/.test(lowercase)) {
    merchantCategory = "Makanan Pokok";
  } else if (/\b(?:listrik|air|pdam|token|pulsa|wifi|tagihan|bpjs|cicilan|kontrak|kos|sewa|kontrakan|spp|sekolah|kuliah)\b/.test(lowercase)) {
    merchantCategory = "Tagihan Bulanan";
  } else if (/\b(?:reksadana|saham|emas|invest|tabung|crypto|bitcoin|deposito)\b/.test(lowercase)) {
    merchantCategory = "Investasi";
  } else if (/\b(?:baju|sepatu|celana|kaos|jaket|jeans|tas|sneakers|fashion|pakaian|uniqlo|zara|h&m|distro)\b/.test(lowercase)) {
    merchantCategory = "Pakaian & Fashion";
  } else if (/\b(?:belanja|supermarket|mart|alfa|indo|carefour|hypermart|indomaret|alfamart|sabun|shampoo|odol|tisu|deterjen)\b/.test(lowercase)) {
    merchantCategory = "Belanja Harian";
  } else if (/\b(?:bensin|pertamax|pertalite|tol|ojek|taxi|gojek|grab|parkir|mrt|krl|kereta|bus)\b/.test(lowercase)) {
    merchantCategory = "Transportasi";
  } else if (/\b(?:bioskop|film|nonton|liburan|game|steam|konser|hobi|karaoke|tiket|ticket)\b/.test(lowercase)) {
    merchantCategory = "Gaya Hidup";
  }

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { text, customAiEndpoint, customAiKey, customAiModel, aiMode } = req.body;
  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Input teks tidak valid." });
  }

  // If local mode is specified, immediately use offline rule-based fallback
  if (aiMode === "local") {
    console.log("Processing parse request via Local Mode (Offline Rules)");
    const parsed = fallbackLocalParser(text);
    return res.status(200).json(parsed);
  }

  // If custom mode is specified but no customAiEndpoint is configured, use local rule-based fallback instead of Gemini
  if (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === "")) {
    console.log("Custom AI Mode active but no endpoint configured. Using local rule-based fallback.");
    const parsed = fallbackLocalParser(text);
    return res.status(200).json(parsed);
  }

  const prompt = `
Kamu adalah sistem AI parser transaksi keuangan tercanggih dalam Bahasa Indonesia.
Tugasmu adalah menganalisis teks input pengguna, lalu mengembalikan data transaksi ter-parse secara mendalam dalam format JSON yang valid.

Aturan Kategori Transaksi Utama:
1. "kebutuhan": pengeluaran esensial (makan rutin sehari-hari, beras, bensin, listrik, air, kos, cicilan rumah, transportasi kerja).
2. "keinginan": pengeluaran non-esensial/gaya hidup (kopi cafe, bioskop, liburan, langganan Netflix, jajan boba, makan mewah di restoran premium).
3. "tabungan": uang yang disisihkan/ditabung untuk masa depan atau investasi.

Aturan Pilihan Metode Pembayaran Utama (paymentMethod) - WAJIB pilih salah satu:
"QRIS" | "e-wallet" | "BNPL" | "pinjol" | "cash" | "transfer"

Aturan Pilihan Hubungan Tahapan (stageLink) - hanya diisi jika kategori adalah "tabungan":
- "dana_darurat" (jika menabung untuk dana darurat, simpanan darurat, celengan darurat, atau tabungan tanpa nama tahap spesifik)
- "tempat_tinggal" (jika menabung untuk rumah, kos, kontrakan, DP rumah, atau tempat tinggal)
- "dana_anak" (jika menabung untuk anak, sekolah anak, pendidikan anak, bayi)
- "dana_pensiun" (jika menabung untuk pensiun, hari tua, investasi jangka panjang, masa depan)
- null (jika bukan kategori "tabungan")

Aturan Pilihan subCategory - hanya diisi jika kategori adalah "tabungan":
- "cash" (default, jika menabung dalam cash likuid, tabungan bank biasa, celengan)
- "investasi" (jika menabung dalam bentuk investasi reksadana, saham, obligasi, emas, portofolio, dst. CATATAN: Untuk stageLink "dana_darurat", subCategory WAJIB "cash", tidak boleh "investasi"!)

Aturan Pilihan investmentType - hanya diisi jika subCategory adalah "investasi":
- "reksadana" (reksa dana, bibit, bareksa, pasar uang)
- "saham" (saham, bursa, stock, sekuritas)
- "obligasi" (obligasi, sbn, ori, sbr, sukuk, surat utang)
- "emas" (emas, antam, logam mulia)
- null (jika subCategory bukan "investasi")

=== SPESIFIKASI PARSING MENDALAM (REVISI 4.0) ===

Setiap input harus dibedah menjadi komponen-komponen berikut:

1. Cara Bayar (paymentMethodDetail):
Pilih salah satu dari daftar eksklusif ini berdasarkan kata kunci input:
- "Cash" (jika pakai cash, tunai, uang fisik)
- "QRIS" (jika pakai QRIS, scan)
- "Bank Transfer" (jika pakai transfer, tf, mobile banking)
- "Debit Card" (jika pakai kartu debit, gesek debit)
- "Credit Card" (jika pakai kartu kredit, CC)
- "E-Wallet" (jika pakai GoPay, OVO, DANA, ShopeePay, LinkAja, dll)
- "PayLater" (jika pakai PayLater, cicilan pendek, SPayLater, GoPay Later, Kredivo, dll)
- "Voucher / Gift Card" (jika pakai voucher, kupon, gift card)
- "Balance" (jika memotong saldo akun internal/platform)
- "Auto Debit" (jika ditarik otomatis dari rekening)
- "Paid by Someone Else" (jika dibayarin teman, ditraktir pacar, dll)
- "Unpaid / Debt" (jika belum bayar, ngutang, ngebon, pinjam)

2. Sumber Dana (fundingSource):
Tentukan akun/sumber dana asal uang diambil. Cari tahu perbedaannya dengan metode pembayaran.
Contoh: "pakai QRIS BCA Mobile" -> Metode pembayaran = "QRIS", Sumber dana = "BCA" (karena BCA adalah bank pemegang saldo uangnya).
Pilih nilai yang paling spesifik sesuai teks:
- Jika Cash/Tunai: "Cash Wallet" atau "Petty Cash"
- Jika Bank Account: "BCA", "Mandiri", "BNI", "BRI", "CIMB Niaga", "Permata", "Danamon", "OCBC", "Maybank", "Jago", "SeaBank", "blu by BCA Digital", "Bank Neo Commerce", "Bank Syariah Indonesia", dll.
- Jika Debit Card: "BCA Debit", "Mandiri Debit", "BNI Debit", dll.
- Jika Credit Card: "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB", dll.
- Jika E-Wallet: "GoPay", "OVO", "DANA", "ShopeePay", "LinkAja", "AstraPay", "Sakuku", dll.
- Jika PayLater: "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana", "Traveloka PayLater", "OVO PayLater", dll.

3. Merchant Channel (merchantChannel):
Identifikasi channel penjualan:
- "Offline Store" (jika beli langsung di toko fisik, warung, pasar, mall, rumah makan)
- "Online Store" (jika beli online melalui app seperti Gojek/Grab, GoFood, web, dll)
- "Marketplace" (jika lewat Shopee, Tokopedia, Lazada, Blibli, dll)
- "Subscription" (jika biaya bulanan berulang seperti Netflix, Spotify, Disney+, dll)

4. Nama Merchant (merchant):
Nama spesifik toko, warung, atau merchant (misal: "RM Sederhana", "Starbucks", "Bibit", "Netflix", "Alfamart"). Jika tidak ada, isi null.

5. Kategori Merchant (merchantCategory):
Kategori pengeluaran ritel yang asyik: "Makanan & Minuman", "Pendidikan", "Gaya Hidup", "Transportasi", "Layanan Digital", "Investasi", "Kesehatan", "Tagihan Bulanan", "Belanja Harian", "Umum".

Format output harus berupa JSON murni tanpa penanda markdown (jangan dibungkus \`\`\`json).
Skema JSON:
{
  "amount": number, // Nominal angka integer dalam Rupiah (IDR). Misal "25rb" jadi 25000, "1.5jt" jadi 1500000.
  "category": "kebutuhan" | "keinginan" | "tabungan",
  "description": string, // Judul bersih ringkas diawali kapital, gabungan kegiatan+item+lokasi. Contoh: "Makan Nasi Padang di RM Sederhana" atau "Beli Kopi Susu di Starbucks".
  "paymentMethod": "QRIS" | "e-wallet" | "BNPL" | "pinjol" | "cash" | "transfer",
  "stageLink": "dana_darurat" | "tempat_tinggal" | "dana_anak" | "dana_pensiun" | null,
  "subCategory": "cash" | "investasi" | null,
  "investmentType": "reksadana" | "saham" | "obligasi" | "emas" | null,
  "isInstallment": boolean, // true jika transaksi dicicil / bayar bertahap (misal "cicil 3 bulan", "cicilan 12x", "bayar bertahap").
  "tenor": number | null,   // jumlah bulan tenor cicilan jika isInstallment adalah true (misal 3, 6, 12, 24). Jika tidak ada cicilan, isi null.
  "isCcPayment": boolean,   // true jika transaksi ini untuk melunasi tagihan Kartu Kredit atau PayLater (pelunasan utang/tagihan).
  "paidCardId": "BCA Visa" | "Mandiri Mastercard" | "BRI Tokopedia Card" | "CIMB JCB" | "SPayLater" | "GoPay Later" | "Kredivo" | "Akulaku" | "Indodana" | "Traveloka PayLater" | "OVO PayLater" | null, // Kartu/PayLater yang dilunasi jika isCcPayment = true.
  "aiDetails": {
    "activity": string, // Kata kerja utama diawali kapital. Contoh: "Makan", "Beli", "Bayar", "Nabung", "Jajan".
    "item": string,     // Objek konkret diawali kapital. Contoh: "Nasi Padang", "Kopi Susu", "Token Listrik", "Celengan".
    "location": string | null, // Lokasi fisik atau toko jika ada. Contoh: "RM Sederhana", "Starbucks". Jika tidak ada, isi null.
    "explanation": string, // Penjelasan asyik & edukatif kenapa transaksi ini masuk kategori kebutuhan/keinginan/tabungan.
    "paymentMethodDetail": "Cash" | "QRIS" | "Bank Transfer" | "Debit Card" | "Credit Card" | "E-Wallet" | "PayLater" | "Voucher / Gift Card" | "Balance" | "Auto Debit" | "Paid by Someone Else" | "Unpaid / Debt",
    "fundingSource": string, // e.g., "BCA", "GoPay", "SPayLater", "Cash Wallet"
    "merchantChannel": "Offline Store" | "Online Store" | "Marketplace" | "Subscription" | null,
    "merchant": string | null, // e.g. "RM Sederhana", "Starbucks", "Netflix", null
    "merchantCategory": string // e.g., "Makanan & Minuman", "Gaya Hidup", "Tagihan Bulanan", "Investasi", "Transportasi", "Belanja Harian", "Umum"
  }
}

Teks Input Pengguna: "${text}"
`;

  // Check if custom AI endpoint is requested
  if (customAiEndpoint && customAiEndpoint.trim() !== "") {
    try {
      let url = customAiEndpoint.trim();
      // Auto-append chat/completions to base URL if missing
      if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
        url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
      }

      console.log(`Routing parse request to Custom AI Endpoint: ${url}`);
      
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customAiKey && customAiKey.trim() !== "") {
        headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
      }

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: customAiModel || "gpt-4o-mini",
          messages: [
            {
              role: "user",
              content: prompt,
            },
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

      // Safety check: force cash subCategory for Dana Darurat
      if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
        parsed.subCategory = "cash";
        parsed.investmentType = null;
      }

      return res.status(200).json({
        ...parsed,
        isFallback: false,
      });

    } catch (err: any) {
      console.error("Custom AI Endpoint parsing failed, falling back to local rule-based parser:", err.message);
      const parsed = fallbackLocalParser(text);
      return res.status(200).json({
        ...parsed,
        isFallback: true,
        aiError: err.message || "Unknown error",
      });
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
    return res.status(200).json(parsed);
  }

  try {
    const response = await client.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });

    const replyText = response.text || "";
    const cleanJsonStr = extractJson(replyText);
    const parsed = JSON.parse(cleanJsonStr);
    
    // Safety check: force cash subCategory for Dana Darurat
    if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
      parsed.subCategory = "cash";
      parsed.investmentType = null;
    }

    return res.status(200).json({
      ...parsed,
      isFallback: false,
    });
  } catch (error: any) {
    console.error("Gemini Parsing Error, falling back to local rule-based parser:", error);
    const parsed = fallbackLocalParser(text);
    return res.status(200).json({
      ...parsed,
      isFallback: true,
      aiError: error.message || "Unknown error",
    });
  }
}
