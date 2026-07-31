import { ReasonedField, MerchantChannel, MerchantResolution, ResolutionType } from "./types";
import { findMerchant, canonicalizeMerchant, MerchantEntry } from "../merchantGazetteer";
import { detectPatternMerchant, PatternMatchResult } from "./merchantPatterns";

export interface MerchantResult {
  merchant: ReasonedField<string | null>;
  merchantChannel: ReasonedField<MerchantChannel | null>;
  merchantCategory: ReasonedField<string>;
  location: ReasonedField<string | null>;
  merchantResolution?: MerchantResolution;
}

// ======================== KEYWORD LISTS (for merchantCategory) ========================

const KOPI_CEMILAN_KW = [
  "kopi", "coffee", "starbucks", "kenangan", "tuku", "mixue", "boba", "chatime", "fore",
  "donat", "jco", "dunkin", "roti", "cake", "kue", "es krim", "ice cream",
  "cemilan", "snack", "ngopi", "nongkrong", "cafe", "kafe",
  "thai tea", "teh botol", "esteh", "es teh", "jus", "smoothie",
  "yakult", "yogurt", "greentea", "matcha", "milk tea", "fruit tea",
  "espresso", "latte", "cappuccino", "americano", "brown sugar", "gula aren"
];

const MAKAN_POKOK_KW = [
  "makan", "minum", "padang", "soto", "resto", "warung", "kuliner",
  "bakso", "warteg", "nasi goreng", "nasi uduk", "nasi padang", "nasi",
  "mie ayam", "mie goreng", "mie", "ayam geprek", "ayam bakar", "ayam penyet", "ayam", "penyet", "penyetan",
  "sate", "pecel", "gulai", "sayur", "daging", "groceries", "sembako", "beras", "indomie", "galon",
  "rm sederhana", "rm", "lontong", "gudeg", "rawon", "rendang", "pempek", "siomay", "batagor",
  "seblak", "ketoprak", "gado-gado", "martabak", "seafood", "bubur"
];

const TAGIHAN_KW = [
  "listrik", "pdam", "token", "pulsa", "wifi", "tagihan",
  "bpjs", "cicilan", "cicil", "angsuran", "kontrak", "kos", "sewa", "kontrakan",
  "spp", "sekolah", "kuliah"
];

const INVESTASI_KW = ["reksadana", "saham", "emas", "invest", "tabung", "crypto", "bitcoin", "deposito"];
const FASHION_KW = ["baju", "sepatu", "celana", "kaos", "jaket", "jeans", "tas", "sneakers", "fashion", "pakaian", "uniqlo", "zara", "h&m", "distro"];
const BELANJA_HARIAN_KW = ["belanja", "supermarket", "mart", "alfa", "indo", "carefour", "hypermart", "indomaret", "alfamart", "sabun", "shampoo", "odol", "tisu", "deterjen"];
const TRANSPORTASI_KW = ["bensin", "pertamax", "pertalite", "tol", "ojek", "taxi", "gojek", "grab", "parkir", "mrt", "krl", "kereta", "bus"];
const GAYA_HIDUP_KW = ["bioskop", "film", "nonton", "liburan", "game", "steam", "konser", "hobi", "karaoke", "tiket", "ticket"];
const KESEHATAN_KW = ["apotek", "klinik", "obat", "vitamin", "farmasi", "laboratorium", "lab", "optik", "dokter"];

function hasMatch(textLower: string, kws: string[]): boolean {
  return kws.some(kw => new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(textLower));
}

// ======================== NEGATIVE MERCHANT GAZETTEER ========================

const EXCLUDED_MERCHANT_NAMES = new Set([
  "bca", "bank bca", "mandiri", "bank mandiri", "bni", "bank bni", "bri", "bank bri",
  "cimb", "cimb niaga", "bank cimb", "jago", "bank jago", "seabank", "blu", "bank blu",
  "permata", "permatabank", "danamon", "bank danamon", "btn", "bank btn", "ocbc", "maybank",
  "gopay", "dana", "ovo", "shopeepay", "linkaja", "spaylater", "gopaylater", "kredivo", "akulaku",
  "qris", "transfer", "cash", "debit", "kredit", "credit", "paylater", "va", "virtual account"
]);

// ======================== MAIN PIPELINE ========================

export function detectMerchant(
  textLower: string,
  isSubscription: boolean,
  userSubs: Array<{ name: string; isActive?: boolean }> = [],
  learnedMerchants: Array<{ raw: string; canonical: string }> = []
): MerchantResult {
  let merchantName: string | null = null;
  let resolutionType: ResolutionType = "unresolved";
  let confidence = 0;
  let matchedPattern: string | null = null;
  let surface = textLower;
  let patternCategory: string | null = null;
  let branch: string | null = null;

  // ======== Step 1: Exact/Alias Gazetteer Match ========
  const gazetteerMatch = findMerchant(textLower);
  if (gazetteerMatch) {
    merchantName = gazetteerMatch.canonicalName;
    // Determine if it was exact canonical or alias match
    const isExactCanonical = textLower.includes(gazetteerMatch.canonicalName.toLowerCase());
    resolutionType = isExactCanonical ? "exact_gazetteer" : "alias_gazetteer";
    confidence = isExactCanonical ? 0.98 : 0.95;
    surface = gazetteerMatch.canonicalName.toLowerCase();
  }

  // ======== Step 2: User Learned Memory ========
  if (!merchantName) {
    for (const lm of learnedMerchants) {
      if (textLower.includes(lm.raw.toLowerCase())) {
        merchantName = canonicalizeMerchant(lm.canonical);
        resolutionType = "user_learned";
        confidence = 0.95;
        surface = lm.raw.toLowerCase();
        break;
      }
    }
  }

  // ======== Step 3: Fuzzy Gazetteer (already handled inside findMerchant) ========
  // findMerchant already does Levenshtein ≤ 2 for single words ≥ 4 chars
  // If gazetteerMatch was from fuzzy, adjust resolution type
  if (merchantName && resolutionType === "alias_gazetteer" && gazetteerMatch) {
    // Check if it was actually a fuzzy match (no exact substring found)
    const hasExactSubstring = gazetteerMatch.aliases.some(alias =>
      new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, "i").test(textLower)
    );
    if (!hasExactSubstring) {
      resolutionType = "fuzzy_gazetteer";
      confidence = 0.88;
    }
  }

  // ======== Step 4: Pattern Detection (NEW) ========
  if (!merchantName) {
    const patternResult = detectPatternMerchant(textLower);
    if (patternResult && patternResult.confidence >= 0.60) {
      merchantName = patternResult.canonical;
      resolutionType = "pattern_inferred";
      confidence = patternResult.confidence;
      matchedPattern = patternResult.matchedPattern;
      surface = patternResult.rawSurface;
      patternCategory = patternResult.merchantCategory;
      branch = patternResult.branch;
    }
  }

  // ======== Step 5: Validation & Exclusion ========
  if (merchantName && (
    EXCLUDED_MERCHANT_NAMES.has(merchantName.toLowerCase()) ||
    /\btokopedia\s+card\b/i.test(textLower)
  )) {
    merchantName = null;
    resolutionType = "unresolved";
    confidence = 0;
  }

  // Confidence threshold: below 0.60 → null
  if (merchantName && confidence < 0.60) {
    merchantName = null;
    resolutionType = "unresolved";
  }

  // ======== Channel Detection ========
  let merchantChannel: MerchantChannel | null = null;

  if (isSubscription) {
    merchantChannel = "Subscription";
  } else {
    for (const sub of userSubs) {
      if (sub.name && sub.isActive !== false && textLower.includes(sub.name.toLowerCase())) {
        merchantChannel = "Subscription";
        break;
      }
    }
  }

  if (!merchantChannel && /\b(?:shopee|tokopedia|tokped|lazada|blibli|marketplace|tiktok shop|tiktokshop|bukalapak|jd\.?id|ruparupa)\b/i.test(textLower)) {
    merchantChannel = "Marketplace";
  }

  if (!merchantChannel && /\b(?:online|website|aplikasi|app\b|gojek|grab|gofood|go food|grabfood|grab food|shopeefood|shopee food|maxim)\b/i.test(textLower)) {
    merchantChannel = "Online Store";
  }

  if (!merchantChannel) {
    merchantChannel = "Offline Store";
  }

  // ======== Category Detection ========
  let merchantCategory = patternCategory || "Umum";
  if (!patternCategory) {
    if (hasMatch(textLower, KOPI_CEMILAN_KW)) merchantCategory = "Kopi & Cemilan";
    else if (hasMatch(textLower, MAKAN_POKOK_KW)) merchantCategory = "Makanan Pokok";
    else if (hasMatch(textLower, KESEHATAN_KW)) merchantCategory = "Kesehatan";
    else if (hasMatch(textLower, TAGIHAN_KW)) merchantCategory = "Tagihan Bulanan";
    else if (hasMatch(textLower, INVESTASI_KW)) merchantCategory = "Investasi";
    else if (hasMatch(textLower, FASHION_KW)) merchantCategory = "Pakaian & Fashion";
    else if (hasMatch(textLower, BELANJA_HARIAN_KW)) merchantCategory = "Belanja Harian";
    else if (hasMatch(textLower, TRANSPORTASI_KW)) merchantCategory = "Transportasi";
    else if (hasMatch(textLower, GAYA_HIDUP_KW)) merchantCategory = "Gaya Hidup";
  }

  // ======== Location extraction (Non-greedy & Payment Stripped) ========
  let location: string | null = null;
  const locMatch = textLower.match(/\b(?:di|@|at)\s+([a-z\s]+?)(?=\s+(?:\d+|cicil|bulan|total|jumlah|sebesar|pakai|dengan|bayar|via|pake|menggunakan|dan|serta|qris|bca|bri|bni|mandiri|gopay|ovo|dana|shopee|spaylater|kredivo|tunai|cash)\b|$)/i);
  if (locMatch) {
    let rawLoc = locMatch[1].replace(/\b(?:qris|bca|bri|bni|mandiri|cimb|gopay|ovo|dana|shopee|spaylater|kredivo|tunai|cash)\b/gi, "").trim();
    if (rawLoc.length > 1 && !rawLoc.startsWith("reksadana") && !rawLoc.startsWith("saham")) {
      location = rawLoc.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }
  }

  // ======== Build MerchantResolution ========
  const needsReview = merchantName !== null && confidence >= 0.60 && confidence < 0.80;

  const merchantResolution: MerchantResolution = {
    surface,
    canonical: merchantName,
    resolutionType,
    matchedPattern,
    merchantCategory,
    branch,
    confidence,
    needsReview,
  };

  return {
    merchant: {
      value: merchantName,
      reason: merchantName
        ? `Merchant "${merchantName}" teridentifikasi (${resolutionType}, confidence: ${confidence.toFixed(2)})`
        : "Merchant tidak teridentifikasi",
      confidence,
    },
    merchantChannel: {
      value: merchantChannel,
      reason: `Channel merchant: ${merchantChannel}`,
      confidence: 0.9,
    },
    merchantCategory: {
      value: merchantCategory,
      reason: `Kategori merchant: ${merchantCategory}`,
      confidence: 0.85,
    },
    location: {
      value: location,
      reason: location ? `Lokasi "${location}" terdeteksi` : "Lokasi tidak terdeteksi",
      confidence: location ? 0.85 : 0,
    },
    merchantResolution,
  };
}
