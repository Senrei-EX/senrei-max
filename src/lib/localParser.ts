import { TransactionCategory, PaymentMethod } from "../types";
import { distance } from "fastest-levenshtein";
import { db } from "./db";
import { 
  matchPaymentMethodDetailFromText, 
  matchFundingSourceFromText,
  DEFAULT_FUNDING_SOURCES,
  FUNDING_CATEGORY_NAMES,
  CC_PAYLATER_IDS
} from "./paymentRegistry";
import { makeDecision } from "./confidence/decisionEngine";
import { ConfidenceMetricsCollector } from "./confidence/metrics";
import { findMerchant, canonicalizeMerchant } from "./merchantGazetteer";
import { getLearnedMerchants } from "./learnedMerchants";

function fuzzyMatch(word: string, keyword: string): boolean {
  if (keyword.length <= 3) return false; // keyword pendek hanya exact match
  if (keyword.length <= 5) {
    // 4-5 huruf: maxDist 1
    return distance(word, keyword) <= 1;
  }
  // 6+ huruf: maxDist floor(len/4)
  const maxDist = Math.max(1, Math.floor(keyword.length / 4));
  return distance(word, keyword) <= maxDist;
}

function countKeywordMatches(input: string, keywords: string[]): number {
  const tokens = input.split(/\s+/);
  let exactScore = 0;
  let fuzzyScore = 0;
  const fuzzyCandidateKeywords: string[] = [];

  for (const kw of keywords) {
    // Exact substring match (handles multi-word keywords)
    if (input.includes(kw)) {
      exactScore++;
      continue;
    }
    // Skip multi-word keywords for fuzzy (too complex)
    if (kw.includes(" ")) continue;
    fuzzyCandidateKeywords.push(kw);
  }

  // Fuzzy match: for each input token, check against unmatched single-word keywords
  for (const token of tokens) {
    if (token.length <= 2) continue;
    for (const kw of fuzzyCandidateKeywords) {
      if (fuzzyMatch(token, kw)) {
        fuzzyScore++;
        break; // one match per token
      }
    }
  }

  // Fuzzy score gives 0.5 weight (bonus, not a full match)
  return exactScore + fuzzyScore * 0.5;
}

// Comprehensive Dictionary for Offline Parsing
const POKOK_KEYWORDS = [
  // Makanan Pokok & Sembako (spesifik, tidak ambigu)
  "beras", "minyak", "gas", "galon", "sembako", "groceries", "sayur", "lauk", "daging", "indomie", "mie instan",
  "telur", "bumbu", "bawang", "sayuran", "lauk pauk", "groseri", "tisu", "deterjen", "sabun", "odol", "shampoo",
  "belanja bulanan", "belanjaan", "supermarket", "pasar", "rm sederhana", "warteg", "warung makan", "nasi uduk", "nasi padang", 
  "soto", "bakso", "pecel", "sate", "ayam geprek", "ikan bakar", "tahu tempe",
  // Rumah & Utilitas
  "kos", "kost", "kontrakan", "sewa", "apartemen", "pln", "listrik", "token", "pdam", "wifi", 
  "indihome", "biznet", "firstmedia", "first media", "myrepublic", "telkom", "pulsa", "paket data", "kuota", 
  "telepon", "laundry", "ipl", "iuran", "sampah", "keamanan", "rt",
  // Transportasi Harian
  "bensin", "pertamax", "pertalite", "shell", "tol", "parkir", "krl", "mrt", "lrt", "angkot", "busway", 
  "transjakarta", "tije", "commuter", "ojek", "bus", "kereta", "etoll", "e-toll",
  // Kesehatan & Edukasi
  "spp", "sekolah", "kuliah", "pampers", "popok", "bubur bayi", "obat", "dokter", "sakit", 
  "klinik", "apotek", "vitamin", "vaksin", "rumahsakit", "rumah sakit", "bpjs", "askes", "asuransi",
  // Kewajiban & Tagihan
  "tagihan", "cicilan", "angsuran", "bayar cc", "tagihan cc", "bayar paylater", "langganan", "subscribe", "berlangganan", "subscrib"
];

const JAJAN_KEYWORDS = [
  // Kopi, Cemilan & Minuman Kekinian
  "ngopi", "kopi", "starbucks", "kenangan", "tuku", "mixue", "boba", "chatime", "fore", "janji jiwa",
  "kopi susu", "es teh", "esteh", "thai tea", "thai", "tea", "donat", "roti", "cake", "kue", "ice cream", "es krim", "jco", "dunkin",
  "cemilan", "snack", "chiki", "cokelat", "permen", "topping", "brown sugar", "gula aren", "espresso", "latte", "cappuccino",
  "americano", "matcha", "greentea", "jasmine tea", "milk tea", "fruit tea", "yakult", "yogurt", "smoothie", "juice", "jus",
  // Nongkrong & Restoran Mewah
  "nongkrong", "cafe", "kafe", "hangout", "mall", "restoran", "resto", "makan malam mewah", "fine dining",
  // Hiburan & Layanan Digital
  "nonton", "bioskop", "cinema", "xxi", "cgv",
  "game", "steam", "mlbb", "pubg", "genshin", "voucher game", "karaoke",
  // Hobi, Konser & Liburan
  "liburan", "hotel", "tiket pesawat", "travel", "staycation", "tiket konser", "konser", "hobi",
  "novel", "komik", "tiket", "tiket bioskop", "tiket nonton", "tiket konser",
  // Pakaian, Belanja Online & Gaya Hidup
  "belanja baju", "sepatu", "kaos", "jaket", "jeans", "tas", "skincare", "makeup", "baju", "sneakers",
  "fashion", "uniqlo", "zara", "h&m", "distro", "pakaian", "celana", "shopee", "tokopedia", "tokped",
  "lazada", "blibli", "marketplace", "aksesoris", "jam tangan", "gaya hidup",
  // Lain-lain / Gaya Hidup Non-Esensial
  "rokok", "vape", "liquid", "alkohol", "beer", "bir", "jajan"
];

const TABUNGAN_KEYWORDS = [
  "tabung", "simpan", "invest", "saham", "reksadana", "reksa dana", "emas", "sbn", "deposito", "bibit",
  "bareksa", "pluang", "pintu", "crypto", "bitcoin", "celengan", "dana darurat", "pensiun", "tua",
  "tabungan", "logam mulia", "topup", "top up", "isi saldo", "isi gopay", "isi ovo", "isi dana", "isi shopeepay"
];

/** Cari merchant di teks (Exact, Substring, Fuzzy, Learned). Return nama merchant asli. */
function findMerchantInText(textLower: string): string | null {
  const learned = getLearnedMerchants();
  for (const lm of learned) {
    if (textLower.includes(lm.raw.toLowerCase())) {
      return lm.canonical;
    }
  }
  const match = findMerchant(textLower);
  return match ? match.canonicalName : null;
}

/** Kanonisasi: kalau token ada di map pakai nama baku, else kapitalisasi tiap kata. */
function canonicalMerchant(raw: string): string {
  return canonicalizeMerchant(raw);
}

export async function fallbackLocalParser(text: string) {
  const lowercase = text.toLowerCase().trim();
  
  // 0. Self-Learning Memory Lookup (db.learnedMerchants & db.aiOverrides)
  let learnedMerchantName: string | null = null;
  try {
    const override = await db.aiOverrides.get(text.trim());
    if (override && override.overrides) {
      const amount = override.overrides.amount || 15000;
      const category = override.overrides.category || "kebutuhan";
      return {
        amount,
        category: category as TransactionCategory,
        description: override.overrides.description || text,
        paymentMethod: override.overrides.paymentMethod || ("QRIS" as PaymentMethod),
        stageLink: override.overrides.stageLink || null,
        subCategory: override.overrides.subCategory || null,
        investmentType: (override.overrides.investmentType as any) || null,
        isFixedExpense: override.overrides.isFixedExpense || false,
        aiDetails: {
          activity: "Beli",
          item: override.overrides.description || text,
          location: null,
          explanation: "Berdasarkan memori koreksi pengguna terdahulu.",
          paymentMethodDetail: "QRIS",
          fundingSource: "Cash Wallet",
          merchantChannel: null,
          merchant: null,
          merchantCategory: "Umum",
        },
        isFallback: true,
      };
    }
    const learned = await db.learnedMerchants.get(lowercase);
    if (learned?.merchant) {
      learnedMerchantName = learned.merchant;
    }
  } catch (_) { /* gracefully proceed */ }

  // 1. Parsing Jumlah Uang (Amount) Heuristics
  let amount = 0;
  
  // Pattern 1: Jutaan (e.g. 2.5jt, 2,5 juta, 10jt)
  const jtMatch = lowercase.match(/(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/);
  // Pattern 2: Ribuan (e.g. 50rb, 25k, 100 ribu)
  const rbMatch = lowercase.match(/(\d+(?:[.,]\d+)?)\s*(?:rb|k|ribu)\b/);
  // Pattern 3: Formatted (e.g. Rp 150.000 or 1.500.000)
  const numMatch = lowercase.match(/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)\b/);
  // Pattern 4: Plain raw number with Rp prefix (e.g. rp15000)
  const rpPlainMatch = lowercase.match(/(?:rp\.?\s*)(\d+)\b/);
  // Pattern 5: Any plain number (fallback)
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
    // Look for the first number that is not a likely date (length 4 like 2026, or short lengths like day/month)
    const validNum = plainNumMatches.find(numStr => {
      const val = parseInt(numStr, 10);
      return val > 100 && val !== 2026 && val !== 2025; // filter potential years
    });
    if (validNum) {
      amount = parseInt(validNum, 10);
    }
  }

  // Fallback default amount if nothing was parsed
  if (!amount || isNaN(amount)) {
    amount = 15000;
  }

  // 2. Parsing Kategori — Fuzzy Keyword Matching + Amount Heuristic
  let category = "keinginan"; // default
  let pokokScore = countKeywordMatches(lowercase, POKOK_KEYWORDS);
  let jajanScore = countKeywordMatches(lowercase, JAJAN_KEYWORDS);
  let tabunganScore = countKeywordMatches(lowercase, TABUNGAN_KEYWORDS);

  // Amount-based heuristic: small QRIS transactions (< 25k) lean keinginan
  const hasQris = /\bqris\b/i.test(lowercase);
  if (hasQris && amount > 0 && amount < 25000) {
    jajanScore += 1.5; // strong signal for drinks/snacks
  }
  // Amount-based heuristic: large "kebutuhan" transactions are suspicious
  if (amount > 150000 && pokokScore > 0 && pokokScore - jajanScore <= 1) {
    jajanScore += 0.5; // tip the scale toward keinginan if borderline
  }
  // Very small "keinginan" transactions could be daily essentials
  if (amount > 0 && amount < 20000 && jajanScore > 0 && jajanScore >= pokokScore) {
    pokokScore += 0.5;
  }
  // Large amounts (>500k) with mixed keywords lean toward kebutuhan
  if (amount > 500000 && pokokScore > 0 && jajanScore > 0) {
    pokokScore += 1;
  }

  // Subscription text overrides to kebutuhan
  const isSubscriptionText = /\b(?:langganan|subscribe|subscrib|berlangganan|netflix|spotify|youtube|disney|hbo|chatgpt|notion|canva|adobe|icloud|google one)\b/i.test(lowercase);
  if (isSubscriptionText) {
    category = "kebutuhan";
  } else if (tabunganScore > 0 && tabunganScore >= pokokScore && tabunganScore >= jajanScore) {
    category = "tabungan";
  } else if (pokokScore > 0 && pokokScore > jajanScore) { // strict > instead of >=
    category = "kebutuhan";
  } else if (jajanScore > 0 && jajanScore > pokokScore) {
    category = "keinginan";
  } else if (jajanScore > 0 || pokokScore > 0) {
    // tie-breaker: nominal kecil QRIS -> keinginan
    category = (hasQris && amount < 30000) ? "keinginan" : "kebutuhan";
  }

  // 3. Penentuan Sumber Dana & Metode Pembayaran (Dynamic Card Gazetteer SSOT)
  let personalInstances: any[] = [];
  try {
    personalInstances = await db.paymentMethods.where("isActive").equals(1).toArray();
  } catch (_) { /* gracefully proceed */ }

  let fundingSource = matchFundingSourceFromText(text, personalInstances);
  let paymentMethodDetail = matchPaymentMethodDetailFromText(text);

  // Auto-cascade: Jika fundingSource terdeteksi sebagai Kartu Kredit / PayLater / E-Wallet / Bank
  if (fundingSource && fundingSource !== "Cash Wallet") {
    const matchedSrc = [...DEFAULT_FUNDING_SOURCES, ...personalInstances].find(s => s.id === fundingSource);
    if (matchedSrc) {
      if (matchedSrc.category === FUNDING_CATEGORY_NAMES.CREDIT || CC_PAYLATER_IDS.includes(fundingSource)) {
        paymentMethodDetail = "Credit Card";
      } else if (matchedSrc.category === FUNDING_CATEGORY_NAMES.PAYLATER) {
        paymentMethodDetail = "PayLater";
      } else if (matchedSrc.category === FUNDING_CATEGORY_NAMES.EWALLET) {
        paymentMethodDetail = "E-Wallet";
      } else if (matchedSrc.category === FUNDING_CATEGORY_NAMES.BANK) {
        if (/\b(?:debit|kartu debit|atm)\b/i.test(lowercase)) {
          paymentMethodDetail = "Debit Card";
        } else if (!hasQris) {
          paymentMethodDetail = "Bank Transfer";
        }
      }
    }
  }

  // Prioritas 1: QRIS FIRST
  let paymentMethod = "transfer";
  if (hasQris) {
    paymentMethod = "QRIS";
    paymentMethodDetail = "QRIS";
  } else if (isSubscriptionText) {
    paymentMethod = "transfer";
    if (!paymentMethodDetail || paymentMethodDetail === "QRIS") {
      paymentMethodDetail = "Credit Card";
    }
  } else if (paymentMethodDetail === "PayLater" || /\b(?:paylater|spaylater|kredivo|akulaku|bnpl|shopeepaylater)\b/i.test(lowercase)) {
    paymentMethod = "BNPL";
    paymentMethodDetail = "PayLater";
  } else if (paymentMethodDetail === "E-Wallet" || /\b(?:gopay|ovo|dana|shopeepay|spay|wallet|linkaja|shopee pay)\b/i.test(lowercase)) {
    paymentMethod = "e-wallet";
    paymentMethodDetail = "E-Wallet";
  } else if (paymentMethodDetail === "Cash" || /\b(?:tunai|cash|duit|kembalian|dompet)\b/i.test(lowercase)) {
    paymentMethod = "cash";
    paymentMethodDetail = "Cash";
  } else if (paymentMethodDetail === "Credit Card" || /\b(?:cc|credit|kredit|kartu kredit|card|kartu|visa|mastercard|jcb)\b/i.test(lowercase)) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Credit Card";
  } else if (paymentMethodDetail === "Bank Transfer" || /\b(?:transfer|tf|rekening|mbanking|m-banking)\b/i.test(lowercase)) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Bank Transfer";
  }

  // 3.5. Parsing CC Payment & Installment
  let isCcPayment = false;
  let description = "";
  let paidCardId = undefined;
  let isInstallment = false;
  let tenor = undefined;

  // Cek pelunasan tagihan CC/PayLater (TAPI skip jika Subscription)
  if (!isSubscriptionText && /\b(?:bayar tagihan|lunasin|bayar cc|tagihan cc|tagihan paylater|bayar paylater|lunas spaylater|lunas gopaylater|bayar kredivo|bayar akulaku|bayar shopeepaylater|lunas spaylater|lunas gopaylater|lunas kredivo|lunas akulaku|lunas)\b/i.test(lowercase)) {
    isCcPayment = true;
    category = "kebutuhan"; // Pokok
    
    // Deteksi kartu secara dinamis (built-in & custom user cards)
    const detectedCard = matchFundingSourceFromText(text, personalInstances);
    if (detectedCard && detectedCard !== "Cash Wallet") {
      paidCardId = detectedCard;
    } else {
      paidCardId = "SPayLater"; // Fallback
    }

    description = `Bayar Tagihan ${paidCardId}`;
  }

  // Cek cicilan tenor
  if (!isSubscriptionText && !isCcPayment && /\b(?:cicil|cicilan|angsuran|tenor|kali|bulan)\b/i.test(lowercase)) {
    isInstallment = true;
    category = "kebutuhan";
    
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

  // Final Garansi Kebutuhan untuk CC Payment, Subscription, & Cicilan
  if (isCcPayment || isSubscriptionText || isInstallment) {
    category = "kebutuhan";
  }

  // 4. Parsing Stage Link & Instrumen Investasi (Jika kategori Tabungan)
  let stageLink = null;
  let subCategory = null;
  let investmentType = null;

  if (category === "tabungan") {
    stageLink = "dana_darurat"; // Default
    subCategory = "cash"; // Default
    
    if (/\b(?:rumah|kost|sewa|dp|tempat tinggal|apartemen|kontrak)\b/.test(lowercase)) {
      stageLink = "tempat_tinggal";
    } else if (/\b(?:anak|bayi|sekolah|kuliah|pendidikan|smp|sma|sd)\b/.test(lowercase)) {
      stageLink = "dana_anak";
    } else if (/\b(?:pensiun|tua|hari tua|purnabakti|masa depan)\b/.test(lowercase)) {
      stageLink = "dana_pensiun";
    }

    // Rule 3c: Dana Darurat tidak boleh menerima kontribusi investasi,
    // TAPI investmentType TETAP diisi (data tidak hilang) terlepas stageLink,
    // konsisten dengan jalur AI — berguna kalau user ganti stage nanti.
    if (/\b(?:saham|reksadana|reksa dana|obligasi|sbn|ori|sukuk|emas|invest|porto|portofolio)\b/.test(lowercase)) {
      if (stageLink !== "dana_darurat") {
        subCategory = "investasi";
      }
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

  // 5. Pembersihan Teks Deskripsi (Natural Language Sanitizer)
  let location = "";
  let item = "";
  let activity = category === "tabungan" ? "Nabung" : "Beli";

  // Bersihkan angka-angka nominal
  let cleaned = text
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:rb|k|ribu|jt|juta)\b/gi, "")
    // Hapus angka nominal mentah yang sudah terdeteksi sebagai amount (misal "21500" tanpa suffix)
    .replace(/\b\d{3,}\b/g, "")
    // Bersihkan keyword metode bayar + sumber dana (bank/e-wallet/card)
    .replace(/(?:pakai|dengan|bayar|via|pake|menggunakan|kartu|card)\s*(?:qris|cash|gopay|ovo|dana|transfer|paylater|cash|tunai|credit card|cc|kartu kredit|debit|kartu debit|spaylater|kredivo|mandiri|bca|bri|cimb|tokopedia\s+card|bank\s+\w+)/gi, "")
    .replace(/\b(?:qris|cash|gopay|ovo|dana|transfer|paylater|credit card|cc|kartu kredit|debit|kartu debit|spaylater|kredivo|mandiri|bca|bri|cimb|tokopedia card|tunai|pakai|pake|via|dengan|menggunakan|bulanan|bln|per\s+bulan|langganan|subscribe)\b/gi, "")
    // Bersihkan keyword alokasi tabungan
    .replace(/(?:untuk|ke|di)\s*(?:tabungan|tabung|simpan|celengan|investasi)/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  // Deteksi Lokasi (" di [Lokasi]" atau " @ [Lokasi]" atau " at [Lokasi]")
  const locationMatch = cleaned.match(/\b(?:di|@|at)\s+(.+?)(?=\s+(?:cicil|bulan|total|jumlah|sebesar|pakai|dengan|bayar|via|pake|menggunakan|dan|serta)\b|$)/i);
  if (locationMatch) {
    location = locationMatch[1].trim();
    // Bersihkan lokasi dari bagian item
    cleaned = cleaned.replace(/\b(?:di|@|at)\s+.+?(?=\s+(?:cicil|bulan|total|jumlah|sebesar|pakai|dengan|bayar|via|pake|menggunakan|dan|serta)\b|$)/i, "").trim();
  }

  // Deteksi Merchant dari gazetteer / learned memory (pisah item vs merchant)
  let detectedMerchant: string | null = learnedMerchantName || findMerchantInText(cleaned.toLowerCase());
  // Kecualikan "tokopedia card" (itu sumber dana, bukan merchant)
  if (detectedMerchant && /\btokopedia\s+card\b/.test(cleaned.toLowerCase())) {
    detectedMerchant = null;
  }
  if (detectedMerchant) {
    // Buang nama merchant dari cleaned supaya tidak masuk item
    const esc = detectedMerchant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(esc, "gi"), "").replace(/\s+/g, " ").trim();
  }

  // Deteksi Aktivitas/Kata Kerja awal
  const startVerbMatch = cleaned.match(/^(makan|minum|beli|jajan|bayar|nabung|simpan|sewa|kontrak|nongkrong|belanja|topup|top\s+up)\s+(.+)/i);
  if (startVerbMatch) {
    activity = startVerbMatch[1].charAt(0).toUpperCase() + startVerbMatch[1].slice(1).toLowerCase();
    item = startVerbMatch[2].trim();
  } else {
    item = cleaned.trim();
  }

  // Formatting kapitalisasi huruf awal kata
  if (item) {
    item = item.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  } else {
    item = category === "tabungan" ? "Tabungan" : category === "kebutuhan" ? "Kebutuhan" : "Jajan";
  }

  if (location) {
    location = location.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }

  // Susun deskripsi akhir — pakai item saja (tanpa kata kerja)
  description = item;
  if (location) {
    description += ` di ${location}`;
  }

  // 6. Penentuan Sumber Dana (Funding Source) — sudah dihitung di step 3
  // fundingSource sudah memuat hasil matchFundingSourceFromText(text, personalInstances)

  // 7. Penentuan Saluran Merchant (Merchant Channel)
  let merchantChannel = null;

  // 7a. Subscription — cek DB langganan aktif user (dynamic, bukan hardcode)
  let isSubscription = false;
  try {
    const activeSubs = await db.subscriptions.where("isActive").equals(1).toArray();
    for (const sub of activeSubs) {
      if (sub.name && lowercase.includes(sub.name.toLowerCase())) {
        merchantChannel = "Subscription";
        isSubscription = true;
        break;
      }
    }
  } catch (_) { /* DB mungkin belum ada di context non-async; abaikan */ }

  // 7b. Fallback keyword subscription
  if (!merchantChannel && /\b(?:langganan|subscribe|netflix|spotify|youtube premium|youtube|disney\+?|hbo|prime video|amazon prime|apple music|apple tv|vidio|viu|canva|chatgpt|chat gpt|notion|figma|adobe|microsoft 365|ms365|google one|icloud)\b/.test(lowercase)) {
    merchantChannel = "Subscription";
    isSubscription = true;
  }

  // 7c. Marketplace (ecommerce)
  if (!merchantChannel && /\b(?:shopee|tokopedia|tokped|lazada|blibli|marketplace|tiktok shop|tiktokshop|bukalapak|jd\.?id|bilna|ruparupa|fabelio|ohayou)\b/.test(lowercase)) {
    merchantChannel = "Marketplace";
  }

  // 7d. Online Store (aplikasi pesan-antar / website / app)
  if (!merchantChannel && /\b(?:online|website|aplikasi|app\b|gojek|grab|gofood|go food|grabfood|grab food|shopeefood|shopee food|maxim|foodhall|shopeefood)\b/.test(lowercase)) {
    merchantChannel = "Online Store";
  }

  // 7e. Offline default: ada lokasi atau merchant dikenali
  if (!merchantChannel) {
    if (location || detectedMerchant || hasQris) {
      merchantChannel = "Offline Store";
    }
  }

  // 8. Penentuan Kategori Merchant
  let merchantCategory = "Umum";
  // Gabungkan keyword per kategori dengan word boundary masing-masing
  const kopiCemilanKw = [
    "kopi", "coffee", "starbucks", "kenangan", "tuku", "mixue", "boba", "chatime", "fore",
    "donat", "jco", "dunkin", "roti", "cake", "kue", "es krim", "ice cream",
    "cemilan", "snack", "ngopi", "nongkrong", "cafe", "kafe",
    "thai tea", "teh botol", "esteh", "es teh", "jus", "smoothie",
    "yakult", "yogurt", "greentea", "matcha", "milk tea", "fruit tea",
    "espresso", "latte", "cappuccino", "americano", "brown sugar", "gula aren"
  ];
  const makanPokokKw = [
    "makan", "minum", "padang", "soto", "resto", "warung", "kuliner",
    "bakso", "warteg", "nasi goreng", "nasi uduk", "nasi padang",
    "mie ayam", "ayam geprek", "ayam bakar", "sate", "pecel", "gulai",
    "sayur", "daging", "groceries", "sembako", "beras", "indomie",
    "rm sederhana"
  ];
  const tagihanKw = [
    "listrik", "air", "pdam", "token", "pulsa", "wifi", "tagihan",
    "bpjs", "cicilan", "kontrak", "kos", "sewa", "kontrakan",
    "spp", "sekolah", "kuliah"
  ];
  const investasiKw = ["reksadana", "saham", "emas", "invest", "tabung", "crypto", "bitcoin", "deposito"];
  const fashionKw = ["baju", "sepatu", "celana", "kaos", "jaket", "jeans", "tas", "sneakers", "fashion", "pakaian", "uniqlo", "zara", "h&m", "distro"];
  const belanjaHarianKw = ["belanja", "supermarket", "mart", "alfa", "indo", "carefour", "hypermart", "indomaret", "alfamart", "sabun", "shampoo", "odol", "tisu", "deterjen"];
  const transportasiKw = ["bensin", "pertamax", "pertalite", "tol", "ojek", "taxi", "gojek", "grab", "parkir", "mrt", "krl", "kereta", "bus"];
  const gayaHidupKw = ["bioskop", "film", "nonton", "liburan", "game", "steam", "konser", "hobi", "karaoke", "tiket", "ticket"];

  const hasCategory = (kws: string[]) => kws.some(kw => new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\b`, 'i').test(lowercase));

  if (hasCategory(kopiCemilanKw)) merchantCategory = "Kopi & Cemilan";
  else if (hasCategory(makanPokokKw)) merchantCategory = "Makanan Pokok";
  else if (hasCategory(tagihanKw)) merchantCategory = "Tagihan Bulanan";
  else if (hasCategory(investasiKw)) merchantCategory = "Investasi";
  else if (hasCategory(fashionKw)) merchantCategory = "Pakaian & Fashion";
  else if (hasCategory(belanjaHarianKw)) merchantCategory = "Belanja Harian";
  else if (hasCategory(transportasiKw)) merchantCategory = "Transportasi";
  else if (hasCategory(gayaHidupKw)) merchantCategory = "Gaya Hidup";

  const explanation = category === "kebutuhan"
    ? "Kebutuhan esensial (Pokok) untuk menyokong kehidupan dan produktivitas Anda."
    : category === "tabungan"
    ? "Alokasi tabungan langsung untuk memperkuat tangga prioritas keuangan Anda."
    : "Pengeluaran keinginan (Jajan) non-esensial. Batasi agar tidak melampaui sisa batas harian Anda.";

  const isFixedExpense = category !== "tabungan" && /\b(?:kos|sewa|kontrakan|listrik|pln|pdam|wifi|indihome|internet|laundry|spp|langganan|netflix|spotify|youtube)\b/.test(lowercase);

  return {
    amount,
    category: (isCcPayment ? "kebutuhan" : category) as TransactionCategory,
    description,
    paymentMethod: paymentMethod as PaymentMethod,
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
      paymentMethodDetail: category === "tabungan" ? null : paymentMethodDetail,
      fundingSource,
      merchantChannel: category === "tabungan" ? null : (isCcPayment ? "Offline Store" : merchantChannel),
      merchant: category === "tabungan" ? null : (isCcPayment ? paidCardId : (detectedMerchant ? canonicalMerchant(detectedMerchant) : (location || null))),
      merchantCategory: category === "tabungan" ? null : (isCcPayment ? "Tagihan Bulanan" : merchantCategory),
    },
    isFallback: true,
  };
}

/**
 * Hitung confidence (0-1) hasil local parser.
 * 4 komponen (lihat local-parser-strengthening.md §2.3):
 *  - amount_conf: pola nominal yang dipakai (1.0 kuat, 0.4 ambigu, 0.0 default)
 *  - category_conf: gap antar skor kategori (menang telak = yakin)
 *  - leftover_conf: 1 - (sisa teks tak dikenali / teks asli)
 *  - gazetteer_bonus: +0.2 kalau merchant dikenali
 * THRESHOLD default 0.75.
 */
export function calculateParseConfidence(
  text: string,
  parsed: { amount: number; category: string; aiDetails?: { merchant?: string | null; item?: string } },
  opts: { gazetteerHit?: boolean; threshold?: number } = {}
): { overall: number; amount: number; category: number; leftover: number; merchantBonus: number; aboveThreshold: boolean } {
  const lowercase = text.toLowerCase().trim();
  const originalLen = lowercase.length || 1;

  // amount_conf
  let amountConf = 0;
  if (/\d+(?:[.,]\d+)?\s*(?:rb|k|ribu|jt|juta)\b/.test(lowercase)) amountConf = 1;
  else if (/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)\b/.test(lowercase)) amountConf = 1;
  else if (/(?:rp\.?\s*)(\d+)\b/.test(lowercase)) amountConf = 1;
  else {
    const plain = lowercase.match(/\b\d+\b/g) || [];
    const valid = plain.find(n => { const v = parseInt(n, 10); return v > 100 && v !== 2026 && v !== 2025; });
    if (valid) amountConf = 0.4; // plain-number fallback, ambigu
    else amountConf = 0; // default 15000 dipakai
  }

  // category_conf: hitung ulang skor (sama dgn parser)
  const pokok = countKeywordMatches(lowercase, POKOK_KEYWORDS);
  const jajan = countKeywordMatches(lowercase, JAJAN_KEYWORDS);
  const tabung = countKeywordMatches(lowercase, TABUNGAN_KEYWORDS);
  const scores = [pokok, jajan, tabung].filter(s => s > 0).sort((a, b) => b - a);
  // Default 0.7 (netral): kalau tdk ada keyword kategori sama sekali, parser
  // mengandalkan item deskriptif yg tetap valid -> jangan dihukum berat.
  let categoryConf = 0.7;
  if (scores.length >= 2) {
    const [top, second] = scores;
    categoryConf = top === 0 ? 0 : Math.max(0.5, (top - second) / top);
  } else if (scores.length === 1) {
    categoryConf = 1; // satu kategori menang telak
  }

  // leftover_conf: ukur token YANG TIDAK DIKENALI (bukan sekadar sisa teks).
  // Token dianggap "dikenali" kalau masuk salah satu: nominal, metode/bank/card,
  // merchant (gazetteer), keyword kategori, kata kerja awal, atau stopword umum.
  // Sisa token deskriptif (item valid spt "kopi susu") TIDAK dihukum.
  const STOPWORDS = new Set([
    "di", "ke", "untuk", "pakai", "pake", "via", "dengan", "menggunakan", "bayar",
    "beli", "makan", "minum", "jajan", "nabung", "simpan", "sewa", "kontrak",
    "nongkrong", "belanja", "topup", "top", "up", "dan", "dgn", "dg", "yg", "yang",
    "nya", "dari", "ke", "pada", "saat", "setelah", "sebelum", "di", "atas", "bawah",
  ]);
  const KNOWN = new Set([
    ...POKOK_KEYWORDS, ...JAJAN_KEYWORDS, ...TABUNGAN_KEYWORDS,
    "qris", "cash", "gopay", "ovo", "dana", "transfer", "paylater", "credit", "kredit",
    "card", "cc", "debit", "spaylater", "kredivo", "akulaku", "mandiri", "bca", "bri",
    "cimb", "tokopedia", "bank", "tunai", "bulanan", "bln", "per", "bulan", "langganan",
    "subscribe", "kopi", "susu", "nasi", "tempong", "bloom", "netflix", "ribu", "rb", "k",
  ]);
  // Buang nominal & metode dari teks, sisakan token-item
  const itemTokens = lowercase
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:rb|k|ribu|jt|juta)\b/gi, " ")
    .replace(/(?:pakai|dengan|bayar|via|pake|menggunakan|kartu|card)\s*(?:qris|cash|gopay|ovo|dana|transfer|paylater|cash|tunai|credit card|cc|kartu kredit|debit|kartu debit|spaylater|kredivo|mandiri|bca|bri|cimb|tokopedia\s+card|bank\s+\w+)/gi, " ")
    .replace(/\b(?:qris|cash|gopay|ovo|dana|transfer|paylater|credit card|cc|kartu kredit|debit|kartu debit|spaylater|kredivo|mandiri|bca|bri|cimb|tokopedia card|tunai|pakai|pake|via|dengan|menggunakan|bulanan|bln|per\s+bulan|langganan|subscribe)\b/gi, " ")
    .replace(/(?:untuk|ke|di)\s*(?:tabungan|tabung|simpan|celengan|investasi)/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  // Token "dikenali" = ada di KNOWN, STOPWORDS, atau == merchant terdeteksi
  const merchantLower = (parsed.aiDetails?.merchant || "").toLowerCase();
  let unknownTokens = 0;
  for (const t of itemTokens) {
    if (KNOWN.has(t) || STOPWORDS.has(t)) continue;
    if (merchantLower && t.includes(merchantLower)) continue;
    if (/^\d+$/.test(t)) continue; // angka sisa
    unknownTokens++;
  }
  const totalTokens = itemTokens.length || 1;
  const unknownRatio = unknownTokens / totalTokens;
  // Makin banyak token tak dikenali -> confidence makin rendah
  const leftoverConf = 1 - Math.min(1, unknownRatio);

  // merchant gazetteer bonus
  const merchantBonus = opts.gazetteerHit || (parsed.aiDetails?.merchant ?? null) ? 0.2 : 0;

  const componentScores = {
    amount: amountConf,
    category: categoryConf,
    leftover: leftoverConf,
    merchant: merchantBonus,
  };

  const decision = makeDecision(componentScores, parsed.category);

  ConfidenceMetricsCollector.record({
    category: parsed.category,
    rawScore: decision.rawScore,
    calibratedScore: decision.calibratedScore,
    action: decision.action,
  });

  const threshold = opts.threshold ?? 0.80;

  return {
    ...decision,
    overall: decision.calibratedScore,
    amount: amountConf,
    category: categoryConf,
    leftover: leftoverConf,
    merchantBonus,
    aboveThreshold: decision.action === "auto_accept" || decision.calibratedScore >= threshold,
  };
}
