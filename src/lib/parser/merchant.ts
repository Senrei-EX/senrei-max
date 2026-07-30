import { ReasonedField, MerchantChannel } from "./types";
import { findMerchant, canonicalizeMerchant } from "../merchantGazetteer";

export interface MerchantResult {
  merchant: ReasonedField<string | null>;
  merchantChannel: ReasonedField<MerchantChannel | null>;
  merchantCategory: ReasonedField<string>;
  location: ReasonedField<string | null>;
}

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
  "rm sederhana", "rm"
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

function hasMatch(textLower: string, kws: string[]): boolean {
  return kws.some(kw => new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(textLower));
}

const EXCLUDED_MERCHANT_NAMES = new Set([
  "bca", "bank bca", "mandiri", "bank mandiri", "bni", "bank bni", "bri", "bank bri",
  "cimb", "cimb niaga", "bank cimb", "jago", "bank jago", "seabank", "blu", "bank blu",
  "permata", "permatabank", "danamon", "bank danamon", "btn", "bank btn", "ocbc", "maybank",
  "gopay", "dana", "ovo", "shopeepay", "linkaja", "spaylater", "gopaylater", "kredivo", "akulaku",
  "qris", "transfer", "cash", "debit", "kredit", "credit", "paylater", "va", "virtual account"
]);

export function detectMerchant(
  textLower: string,
  isSubscription: boolean,
  userSubs: Array<{ name: string; isActive?: boolean }> = [],
  learnedMerchants: Array<{ raw: string; canonical: string }> = []
): MerchantResult {
  // 1. Merchant Lookup: Gazetteer FIRST (SSOT 500+ entries) to prevent stale overrides
  let merchantName: string | null = null;
  const gazetteerMatch = findMerchant(textLower);
  
  if (gazetteerMatch) {
    merchantName = gazetteerMatch.canonicalName;
  } else {
    // Check learned merchants memory as fallback
    for (const lm of learnedMerchants) {
      if (textLower.includes(lm.raw.toLowerCase())) {
        merchantName = canonicalizeMerchant(lm.canonical);
        break;
      }
    }
  }

  // Protect against bank names / payment providers being misidentified as merchant
  if (merchantName && (
    EXCLUDED_MERCHANT_NAMES.has(merchantName.toLowerCase()) ||
    /\btokopedia\s+card\b/i.test(textLower)
  )) {
    merchantName = null;
  }

  // 2. Channel Detection
  let merchantChannel: MerchantChannel | null = null;
  
  // 2a. Subscription check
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

  // 3. Category Detection
  let merchantCategory = "Umum";
  if (hasMatch(textLower, KOPI_CEMILAN_KW)) merchantCategory = "Kopi & Cemilan";
  else if (hasMatch(textLower, MAKAN_POKOK_KW)) merchantCategory = "Makanan Pokok";
  else if (hasMatch(textLower, TAGIHAN_KW)) merchantCategory = "Tagihan Bulanan";
  else if (hasMatch(textLower, INVESTASI_KW)) merchantCategory = "Investasi";
  else if (hasMatch(textLower, FASHION_KW)) merchantCategory = "Pakaian & Fashion";
  else if (hasMatch(textLower, BELANJA_HARIAN_KW)) merchantCategory = "Belanja Harian";
  else if (hasMatch(textLower, TRANSPORTASI_KW)) merchantCategory = "Transportasi";
  else if (hasMatch(textLower, GAYA_HIDUP_KW)) merchantCategory = "Gaya Hidup";

  // 4. Location extraction
  let location: string | null = null;
  const locMatch = textLower.match(/\b(?:di|@|at)\s+([a-z\s]+?)(?=\s+(?:\d+|cicil|bulan|total|jumlah|sebesar|pakai|dengan|bayar|via|pake|menggunakan|dan|serta|qris|bca|bri|bni|mandiri|gopay|ovo|dana)\b|$)/i);
  if (locMatch) {
    const rawLoc = locMatch[1].trim();
    if (rawLoc.length > 1 && !rawLoc.startsWith("reksadana") && !rawLoc.startsWith("saham")) {
      location = rawLoc.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
    }
  }

  return {
    merchant: {
      value: merchantName,
      reason: merchantName ? `Merchant "${merchantName}" teridentifikasi` : "Merchant tidak teridentifikasi",
      confidence: merchantName ? 0.95 : 0,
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
  };
}
