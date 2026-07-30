// ============================================================================
// merchantPatterns.ts — Productive Merchant Pattern Detection Engine
// Mengenali merchant lokal Indonesia dari pola nama usaha (tanpa gazetteer)
// Semua diproses 100% client-side, 0 network calls.
// ============================================================================

export interface PatternMatchResult {
  rawSurface: string;
  canonical: string;
  matchedPattern: string;
  merchantCategory: string;
  branch: string | null;
  confidence: number;
}

// ======================== LEXICONS ========================

export const HONORIFICS = [
  "pak", "bapak", "bu", "ibu", "bang", "abang", "mas", "mbak", "mang", "cak", "kang",
  "aa", "teteh", "teh", "uda", "uni", "ajo", "mak", "mamak", "bunda", "mamah", "om",
  "tante", "haji", "h.", "hajah", "hj."
];

export const BUSINESS_PREFIXES: string[] = [
  // Multi-word prefixes MUST come first (longest match first)
  "warung makan", "rumah makan", "kedai kopi", "toko roti", "toko suku cadang",
  "toko elektronik", "toko bangunan", "toko buku", "pangkas rambut",
  // Single-word prefixes
  "warung", "rm", "kedai", "kafe", "cafe", "restoran", "resto", "warteg",
  "dapur", "pondok", "depot", "kios", "gerobak", "toko", "apotek", "klinik",
  "bengkel", "laundry", "barbershop", "optik", "minimarket", "swalayan",
  "fotokopi", "percetakan", "kursus", "travel", "salon"
];

export const PRODUCT_TYPES: string[] = [
  // Multi-word product types MUST come first (longest match first)
  "mie ayam", "mie yamin", "nasi goreng", "soto ayam", "soto betawi",
  "bubur ayam", "ayam penyet", "ayam geprek", "ayam bakar", "pecel lele",
  "nasi uduk", "nasi kuning", "nasi padang", "sate ayam", "sate kambing",
  "gado-gado", "gado gado", "roti bakar", "es teh", "bubble tea",
  "lontong sayur", "lontong balap", "nasi campur", "nasi liwet",
  "sop buntut", "rawon setan", "bebek goreng", "ikan bakar",
  // Single-word product types
  "bakmi", "bakso", "soto", "sate", "martabak", "ketoprak", "seblak",
  "batagor", "siomay", "pempek", "gudeg", "rawon", "rendang", "seafood",
  "kopi", "gorengan", "jus", "boba", "pecel", "lontong", "kupat",
  "tongseng", "gulai", "pindang", "empek", "cilok", "cireng", "somay"
];

export const RECEIVER_CUES = [
  "untuk", "buat", "punya", "titip", "kasih", "kirim ke", "bayar ke",
  "patungan dengan", "pinjam dari", "ganti uang", "reimburse"
];

export const PREPOSITION_CUES = [
  "beli di", "makan di", "pesan di", "order di", "langganan di",
  "beli dari", "order dari", "di", "dari"
];

export const GENERIC_FOOD_DESCRIPTORS = new Set([
  "susu", "sayur", "seafood", "telur", "bakar", "goreng", "rebus", "bumbu", "hitam",
  "manis", "pedas", "dingin", "panas", "es", "hangat", "original", "spesial", "special",
  "komplit", "biasa", "murni", "keju", "cokelat", "coklat", "vanila", "tiramisu",
  "matcha", "taro", "alpukat", "durian", "mangga", "jeruk", "melon", "strawberry",
  "sedang", "besar", "kecil", "porsi", "paket", "piring", "mangkok", "gelas", "cup"
]);

// Words that must NEVER be part of a pattern-inferred merchant name
const EXCLUDED_PATTERN_WORDS = new Set([
  // Banks
  "bca", "mandiri", "bni", "bri", "cimb", "permata", "danamon", "jago", "seabank", "blu",
  "btn", "ocbc", "maybank", "mega", "muamalat", "bsi",
  // E-wallets
  "gopay", "dana", "ovo", "shopeepay", "linkaja",
  // Payment methods
  "qris", "transfer", "cash", "debit", "kredit", "credit", "paylater", "va",
  // Time words
  "kemarin", "tadi", "hari", "besok", "lusa", "minggu", "bulan",
  // Amount markers
  "rupiah", "rp", "ribu", "rb", "juta", "jt",
  // Transaction verbs/prepositions
  "beli", "bayar", "buat", "untuk", "dari", "via", "pakai", "pake"
]);

// Merchant category inference from business prefix / product type
const CATEGORY_MAP: Record<string, string> = {
  // Business prefixes → categories
  "apotek": "Kesehatan", "klinik": "Kesehatan", "optik": "Kesehatan",
  "bengkel": "Umum", "laundry": "Umum", "salon": "Umum", "barbershop": "Umum",
  "pangkas rambut": "Umum", "fotokopi": "Umum", "percetakan": "Umum",
  "toko bangunan": "Umum", "toko elektronik": "Umum", "toko suku cadang": "Umum",
  "toko buku": "Pendidikan", "kursus": "Pendidikan",
  "travel": "Transportasi",
  "toko roti": "Kopi & Cemilan",
  "minimarket": "Belanja Harian", "swalayan": "Belanja Harian",
  // Product types → categories
  "kopi": "Kopi & Cemilan", "boba": "Kopi & Cemilan", "bubble tea": "Kopi & Cemilan",
  "roti bakar": "Kopi & Cemilan", "jus": "Kopi & Cemilan",
};

// ======================== HELPERS ========================

function capitalize(text: string): string {
  const UPPERCASE_WORDS = new Set(["rm", "kfc", "jco"]);
  return text
    .split(/\s+/)
    .map(word => {
      if (UPPERCASE_WORDS.has(word.toLowerCase())) return word.toUpperCase();
      if (word.includes(".")) return word; // preserve "h.", "hj."
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function inferCategory(surface: string): string {
  const lower = surface.toLowerCase();
  for (const [key, cat] of Object.entries(CATEGORY_MAP)) {
    if (lower.includes(key)) return cat;
  }
  return "Makanan Pokok"; // default for food patterns
}

function isExcludedWord(word: string): boolean {
  return EXCLUDED_PATTERN_WORDS.has(word.toLowerCase());
}

// Build regex source strings (escaped, longest-first already in arrays)
function buildAlternation(items: string[]): string {
  return items.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
}

// ======================== CORE DETECTION ========================

export function detectPatternMerchant(textLower: string): PatternMatchResult | null {
  // ---- Step 0: Check for RECEIVER CUE ----
  // If the honorific+person pattern appears AFTER a receiver cue, it's a recipient, not a merchant
  const honorificAlt = buildAlternation(HONORIFICS);
  for (const cue of RECEIVER_CUES) {
    const escapedCue = cue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const receiverRx = new RegExp(
      `\\b${escapedCue}\\s+(?:${honorificAlt})\\s+\\S+`,
      "i"
    );
    if (receiverRx.test(textLower)) {
      return null; // "buat pak joko", "titip bang udin" → not a merchant
    }
  }

  // ---- Step 1: Detect preposition cue for confidence boost ----
  let hasPrepCue = false;
  for (const cue of PREPOSITION_CUES) {
    const escapedCue = cue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escapedCue}\\s+`, "i").test(textLower)) {
      hasPrepCue = true;
      break;
    }
  }

  const productAlt = buildAlternation(PRODUCT_TYPES);
  const businessAlt = buildAlternation(BUSINESS_PREFIXES);

  // ---- PATTERN A: <PRODUCT_TYPE> + <HONORIFIC> + <PERSON> ----
  // e.g. "mie ayam pak joko", "nasi goreng seafood bang udin", "ayam geprek bunda rina"
  {
    const rx = new RegExp(
      `\\b(${productAlt})\\s+(?:([a-z]+)\\s+)?(${honorificAlt})\\.?\\s+([a-z][a-z0-9]*)\\b`,
      "i"
    );
    const m = textLower.match(rx);
    if (m && !isExcludedWord(m[4])) {
      const prodType = m[1];
      const honorificPerson = `${m[3]} ${m[4]}`;
      const surface = `${prodType} ${honorificPerson}`.trim();
      return {
        rawSurface: m[0].trim(),
        canonical: capitalize(surface),
        matchedPattern: "PRODUCT_HONORIFIC_PERSON",
        merchantCategory: inferCategory(surface),
        branch: null,
        confidence: hasPrepCue ? 0.92 : 0.88,
      };
    }
  }

  // ---- PATTERN B: <BUSINESS_PREFIX> + <HONORIFIC> + <PERSON> ----
  // e.g. "warung bu tini", "apotek bu rini", "bengkel pak eko"
  {
    const rx = new RegExp(
      `\\b(${businessAlt})\\s+(${honorificAlt})\\.?\\s+([a-z][a-z0-9]*)\\b`,
      "i"
    );
    const m = textLower.match(rx);
    if (m && !isExcludedWord(m[3])) {
      const surface = m[0].trim();
      return {
        rawSurface: surface,
        canonical: capitalize(surface),
        matchedPattern: "BUSINESS_HONORIFIC_PERSON",
        merchantCategory: inferCategory(surface),
        branch: null,
        confidence: hasPrepCue ? 0.94 : 0.90,
      };
    }
  }

  // ---- PATTERN E: <PRODUCT/BUSINESS> + <NUMBER 2-3 digits> ----
  // e.g. "nasi goreng 88", "martabak 99", "bakso 77", "laundry 57"
  // Number must NOT have amount markers (rb, ribu, k, jt, juta) after it
  {
    const rx = new RegExp(
      `\\b(${productAlt}|${businessAlt})\\s+(\\d{2,3})(?!\\s*(?:rb|ribu|k|jt|juta|rbu|000))\\b`,
      "i"
    );
    const m = textLower.match(rx);
    if (m) {
      const surface = m[0].trim();
      return {
        rawSurface: surface,
        canonical: capitalize(m[1]) + " " + m[2],
        matchedPattern: "PRODUCT_NUMBER",
        merchantCategory: inferCategory(surface),
        branch: null,
        confidence: 0.86,
      };
    }
  }

  // ---- PATTERN C: <BUSINESS_PREFIX> + <BRAND_OR_IDENTITY> (min 3 chars, 1-3 words) ----
  // e.g. "laundry bersih kilat", "toko sumber rejeki", "warung berkah"
  {
    const rx = new RegExp(
      `\\b(${businessAlt})\\s+([a-z][a-z]{2,}(?:\\s+[a-z][a-z]{2,}){0,2})\\b`,
      "i"
    );
    const m = textLower.match(rx);
    if (m) {
      const brandWords = m[2].trim().split(/\s+/);
      const firstWord = brandWords[0];
      // Guard: brand must not be excluded word, receiver cue, or honorific
      if (
        !isExcludedWord(firstWord) &&
        !RECEIVER_CUES.includes(firstWord) &&
        !HONORIFICS.includes(firstWord)
      ) {
        const surface = m[0].trim();
        return {
          rawSurface: surface,
          canonical: capitalize(surface),
          matchedPattern: "BUSINESS_BRAND_IDENTITY",
          merchantCategory: inferCategory(surface),
          branch: null,
          confidence: hasPrepCue ? 0.90 : 0.85,
        };
      }
    }
  }

  // ---- PATTERN D: <PRODUCT_TYPE> + <BRAND_OR_ATTRIBUTE> (1-2 words, not honorific) ----
  // e.g. "bakso mercon", "seblak jeletot", "ayam geprek juara"
  {
    const rx = new RegExp(
      `\\b(${productAlt})\\s+([a-z][a-z]{2,}(?:\\s+[a-z][a-z]{2,})?)\\b`,
      "i"
    );
    const m = textLower.match(rx);
    if (m) {
      const brandText = m[2].trim().toLowerCase();
      const brandWords = brandText.split(/\s+/);
      const firstWord = brandWords[0];
      if (
        !isExcludedWord(firstWord) &&
        !RECEIVER_CUES.includes(firstWord) &&
        !HONORIFICS.includes(firstWord) &&
        !PRODUCT_TYPES.includes(brandText) &&
        !GENERIC_FOOD_DESCRIPTORS.has(firstWord) &&
        !GENERIC_FOOD_DESCRIPTORS.has(brandWords[brandWords.length - 1]) &&
        // Pattern D requires preposition cue OR a non-generic brand
        hasPrepCue
      ) {
        const surface = m[0].trim();
        return {
          rawSurface: surface,
          canonical: capitalize(surface),
          matchedPattern: "PRODUCT_BRAND_ATTRIBUTE",
          merchantCategory: inferCategory(surface),
          branch: null,
          confidence: 0.86,
        };
      }
    }
  }

  return null;
}
