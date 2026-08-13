/**
 * merchantCategoryDefs.ts — SSOT TUNGGAL kategori merchant (id, label, emoji, keyword).
 * Dipakai oleh: form (dropdown), parser (kategori merchant), display/analytics, dan
 * dicerminkan ke api/_prompts.ts (Vercel runtime) — dicek parity via test.
 *
 * Urutan array = prioritas resolusi (def paling spesifik di depan, first-match wins).
 * Catatan urutan penting:
 *  - Perawatan/Kesehatan sebelum lainnya (produk perawatan sangat spesifik).
 *  - Cicilan dini agar "cicilan iphone" tidak jatuh ke Elektronik.
 *  - Kopi & Cemilan sebelum Makanan Pokok agar "kopi susu" tidak jatuh ke "susu".
 *  - Pakaian sebelum Belanja agar "toko baju di pasar" tidak jatuh ke "pasar".
 * Keyword dicocokkan sebagai SUBSTRING (bukan word boundary) — disengaja agar bentuk
 * majemuk tetap terdeteksi (mis. "didik" di "pendidikan", "langganan" di "berlangganan").
 * Karena itu hindari token pendek yang bisa false-positive (mis. "shop" cocok di
 * "workshop" — diganti "shopping"/"toko"; "tas" cocok di "investasi").
 */

export interface MerchantCategoryDef {
  id: string;
  label: string;
  emoji: string;
  keywords: string[];
}

export const MERCHANT_CATEGORY_DEFS: MerchantCategoryDef[] = [
  {
    id: "Perawatan Pribadi",
    label: "Perawatan Pribadi",
    emoji: "💇",
    keywords: [
      "shampoo", "sampo", "selsun", "sabun", "sabun mandi", "body care", "bodycare",
      "skincare", "skin care", "kosmetik", "makeup", "make up", "parfum", "deodoran",
      "pasta gigi", "odol", "sikat gigi", "popok", "pampers", "pembalut", "sunscreen",
      "sunblock", "lotion", "pelembab", "serum", "lipstik", "cukur", "tisu", "facial",
      "wajah", "jerawat", "toner", "micellar", "rambut", "salon", "potong rambut",
    ],
  },
  {
    id: "Kesehatan",
    label: "Kesehatan",
    emoji: "💊",
    keywords: [
      "sehat", "obat", "dokter", "klinik", "apotek", "vitamin", "rumah sakit",
      "bpjs", "vaksin", "sakit", "askes", "asuransi kesehatan",
    ],
  },
  {
    id: "Cicilan",
    label: "Cicilan / Kredit",
    emoji: "💳",
    keywords: ["cicil", "paylater", "kredit", "angsuran"],
  },
  {
    id: "Elektronik & Gadget",
    label: "Elektronik & Gadget",
    emoji: "🔌",
    keywords: [
      "elektronik", "gadget", "handphone", "smartphone", "laptop", "tablet", "ipad",
      "iphone", "airpods", "headphone", "headset", "earbud", "tws", "charger",
      "casing", "keyboard", "mouse", "monitor", "printer", "televisi", "kulkas",
      "mesin cuci", "vacuum", "dispenser", "powerbank", "ibox", "erafone", "webcam",
    ],
  },
  {
    id: "Olahraga & Fitness",
    label: "Olahraga & Fitness",
    emoji: "🏋️",
    keywords: [
      "olahraga", "gym", "fitness", "fitnes", "workout", "badminton", "bulutangkis",
      "futsal", "renang", "yoga", "lari", "sepatu lari", "matras", "dumbel", "squash",
    ],
  },
  {
    id: "Rumah Tangga & Kebersihan",
    label: "Rumah Tangga & Kebersihan",
    emoji: "🧺",
    keywords: [
      "detergen", "deterjen", "pelembut", "sabun cuci", "pembersih", "sapu", "kemoceng",
      "pel lantai", "ember", "lap", "handuk", "sprei", "bantal", "guling", "selimut",
      "lampu", "bohlam", "galon", "elpiji", "gas 3kg", "gas 12kg", "kebersihan rumah",
      "karpet", "gorden", "baterai",
    ],
  },
  {
    id: "Pulsa & Data",
    label: "Pulsa & Data",
    emoji: "📱",
    keywords: [
      "pulsa", "topup", "top up", "kuota", "paket data", "isi saldo", "data internet",
      "telkomsel", "indosat", "smartfren", "axis", "xl axiata", "byu", "by.u",
    ],
  },
  {
    id: "Tagihan Bulanan",
    label: "Tagihan Bulanan",
    emoji: "🧾",
    keywords: [
      "tagihan", "listrik", "pdam", "wifi", "utilitas", "kos", "kontrakan", "sewa",
      "token listrik", "ipl", "iuran", "sampah", "keamanan", "pbb", "spp", "bpjs",
      "asuransi", "indihome", "biznet", "first media", "myrepublic", "langganan internet",
    ],
  },
  {
    id: "Transportasi",
    label: "Transportasi / Ojek",
    emoji: "🚌",
    keywords: [
      "transport", "ojek", "grab", "gojek", "bensin", "pertamax", "pertalite", "tol",
      "parkir", "krl", "mrt", "lrt", "busway", "transjakarta", "kereta", "angkot",
      "maxim", "bluebird", "etoll", "e-toll", "spbu", "go car", "go ride",
    ],
  },
  {
    id: "Kopi & Cemilan",
    label: "Kopi & Cemilan",
    emoji: "☕",
    keywords: [
      "kopi", "cemilan", "coffee", "starbucks", "kenangan", "tuku", "boba", "mixue",
      "donat", "snack", "es teh", "thai tea", "brown sugar", "latte", "matcha",
      "ice cream", "es krim", "cokelat", "permen", "chiki", "kue", "roti", "ngopi",
      "kopi susu", "milk tea", "bubble tea", "kafe", "cafe",
    ],
  },
  {
    id: "Makanan Pokok",
    label: "Makanan Pokok",
    emoji: "🍚",
    keywords: [
      "makan", "minum", "food", "kuliner", "padang", "soto", "bakso", "warteg",
      "nasi", "beras", "sembako", "groceries", "sayur", "lauk", "daging", "telur",
      "buah", "susu", "minyak", "galon", "aqua", "indomie", "mie", "rendang",
      "gado gado", "siomay", "batagor", "ayam", "ikan", "tahu", "tempe", "restoran",
      "resto", "warung makan", "rumah makan", "nasi goreng", "nasi padang", "bakmi",
      "ramen", "soto ayam",
    ],
  },
  {
    id: "Pakaian & Fashion",
    label: "Pakaian & Fashion",
    emoji: "👗",
    keywords: [
      "fashion", "baju", "sepatu", "pakaian", "celana", "kaos", "jaket", "hoodie",
      "tote", "ransel", "sneakers", "uniqlo", "zara", "h&m", "distro", "jas", "gaun",
      "kemeja", "jeans", "kaos kaki",
    ],
  },
  {
    id: "Belanja Harian",
    label: "Belanja Harian",
    emoji: "🛒",
    keywords: [
      "belanja", "supermarket", "minimarket", "hypermart", "transmart", "lottemart",
      "alfamart", "indomaret", "pasar", "warung", "shopee", "tokopedia", "lazada",
      "blibli", "tiktok shop", "marketplace", "shopping", "toko", "grosir",
    ],
  },
  {
    id: "Investasi",
    label: "Investasi / Tabungan",
    emoji: "📈",
    keywords: [
      "invest", "saham", "reksadana", "reksa dana", "emas", "deposito", "bibit",
      "logam mulia", "crypto", "bitcoin", "sbn", "bareksa", "pluang", "pintu",
    ],
  },
  {
    id: "Gaya Hidup",
    label: "Gaya Hidup / Hiburan",
    emoji: "✨",
    keywords: [
      "hiburan", "cinema", "bioskop", "game", "nonton", "steam", "hotel", "liburan",
      "konser", "travel", "karaoke", "playstation", "xxi", "cgv", "staycation",
      "tiket pesawat",
    ],
  },
  {
    id: "Pendidikan",
    label: "Pendidikan",
    emoji: "📚",
    keywords: ["didik", "buku", "kursus", "kuliah", "sekolah", "les", "bimbel"],
  },
  {
    id: "Layanan Digital",
    label: "Layanan Digital",
    emoji: "💡",
    keywords: [
      "langganan", "spotify", "netflix", "youtube", "streaming", "subscription",
      "chatgpt", "canva", "icloud", "google one", "vidio", "disney",
    ],
  },
  {
    id: "Umum",
    label: "Umum",
    emoji: "📦",
    keywords: [],
  },
];

/** Kata kerja belanja & satuan ukuran yang dibuang sebelum pencocokan keyword. */
export const MERCHANT_CATEGORY_CLEANUP_WORDS =
  /\b(?:beli|bayar|top ?up|isi|langganan|tambah|membeli|pembayaran|ongkir|biaya|fee|ppn|pajak|jajan|nongkrong|makan)\b/gi;
export const MERCHANT_CATEGORY_MEASURE_RE =
  /\b\d+(?:[.,]\d+)?\s*(?:ml|gr|g|kg|l|pcs|btl|box|strip|sachet|pack|ribu|rb|k|jt|juta)?\b/g;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const keywordRegexCache = new Map<string, RegExp>();
function keywordRegexFor(def: MerchantCategoryDef): RegExp {
  let rx = keywordRegexCache.get(def.id);
  if (!rx) {
    rx = new RegExp(def.keywords.map(escapeRegex).join("|"), "i");
    keywordRegexCache.set(def.id, rx);
  }
  return rx;
}

/** Resolusi kata-frasa murni keyword (tanpa gazetteer/learned). Urutan defs = prioritas. */
export function resolveMerchantCategoryFromKeywords(text: string): string {
  if (!text) return "Umum";
  const cleaned = text
    .toLowerCase()
    .replace(MERCHANT_CATEGORY_CLEANUP_WORDS, " ")
    .replace(MERCHANT_CATEGORY_MEASURE_RE, " ")
    .replace(/\s+/g, " ")
    .trim();
  const target = cleaned || text;
  for (const def of MERCHANT_CATEGORY_DEFS) {
    if (def.keywords.length > 0 && keywordRegexFor(def).test(target)) {
      return def.id;
    }
  }
  return "Umum";
}
