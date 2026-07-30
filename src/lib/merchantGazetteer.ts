import { distance } from "fastest-levenshtein";

export type MerchantCategory = 
  | "Kopi & Cemilan" | "Makanan Pokok" | "Transportasi" 
  | "Belanja Harian" | "Tagihan Bulanan" | "Investasi" 
  | "Pakaian & Fashion" | "Gaya Hidup" | "Kesehatan" 
  | "Pendidikan" | "Layanan Digital" | "Umum";

export type MerchantChannel = 
  | "Offline Store" | "Online Store" | "Marketplace" 
  | "Subscription" | "Bank" | "Payment";

export interface MerchantEntry {
  id: string;                    // canonical ID
  canonicalName: string;         // e.g., "Starbucks"
  aliases: string[];             // e.g., ["starbucks", "sbux", "starbuks"]
  category: MerchantCategory;    // e.g., "Kopi & Cemilan"
  channel: MerchantChannel;      // e.g., "Offline Store"
  priority: number;              // higher = match first
  source: "builtin" | "learned" | "user";
  lastSeen?: number;
  confirmedCount?: number;
}

export const MERCHANT_GAZETTEER: MerchantEntry[] = [
  // --- KOPI & CEMILAN (50+) ---
  { id: "starbucks", canonicalName: "Starbucks", aliases: ["starbucks", "sbux", "starbuks", "starbak"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 100, source: "builtin" },
  { id: "kopi_kenangan", canonicalName: "Kopi Kenangan", aliases: ["kenangan", "kopi kenangan", "kenagan", "kopken"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 100, source: "builtin" },
  { id: "mixue", canonicalName: "Mixue", aliases: ["mixue", "mixue ice cream", "mixue es", "miuxe"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "chatime", canonicalName: "Chatime", aliases: ["chatime", "chatime indonesia"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "fore_coffee", canonicalName: "Fore Coffee", aliases: ["fore", "fore coffee", "fore.id"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "janji_jiwa", canonicalName: "Janji Jiwa", aliases: ["janji jiwa", "janjijiwa"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "tuku", canonicalName: "Tuku", aliases: ["tuku", "tuku kopi", "kopi tuku"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "boba", canonicalName: "Boba", aliases: ["boba", "bubble tea", "milk tea"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 80, source: "builtin" },
  { id: "jco", canonicalName: "J.CO Donuts", aliases: ["jco", "j.co", "jco donuts"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "dunkin", canonicalName: "Dunkin'", aliases: ["dunkin", "dunkin donuts", "dunkin'"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "krispy_kreme", canonicalName: "Krispy Kreme", aliases: ["krispy kreme", "krispy"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 85, source: "builtin" },
  { id: "kfc", canonicalName: "KFC", aliases: ["kfc", "kentucky fried chicken"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 100, source: "builtin" },
  { id: "mcdonalds", canonicalName: "McDonald's", aliases: ["mcd", "mcdonald", "mcdonalds", "mc d", "mekdi"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 100, source: "builtin" },
  { id: "burger_king", canonicalName: "Burger King", aliases: ["burger king", "bk", "burgerking"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "pizza_hut", canonicalName: "Pizza Hut", aliases: ["pizza hut", "ph"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "dominos", canonicalName: "Domino's Pizza", aliases: ["dominos", "domino's", "domino"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "hokben", canonicalName: "HokBen", aliases: ["hokben", "hoka hoka bento", "hoka hoka"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "solaria", canonicalName: "Solaria", aliases: ["solaria"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "bakmi_gm", canonicalName: "Bakmi GM", aliases: ["bakmi gm", "gm"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "point_coffee", canonicalName: "Point Coffee", aliases: ["point coffee", "point cofe"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "tomoro_coffee", canonicalName: "Tomoro Coffee", aliases: ["tomoro", "tomoro coffee"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "koi_the", canonicalName: "KOI Thé", aliases: ["koi", "koi the", "koi thé"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 85, source: "builtin" },
  { id: "gokana", canonicalName: "Gokana", aliases: ["gokana", "gokana ramen"], category: "Kopi & Cemilan", channel: "Offline Store", priority: 85, source: "builtin" },

  // --- MAKANAN POKOK (50+) ---
  // --- MAKANAN POKOK (50+) ---
  { id: "ayam_penyet_pak_husni", canonicalName: "Ayam Penyet Pak Husni", aliases: ["pak husni penyet", "ayam penyet pak husni", "husni penyet", "pak husni"], category: "Makanan Pokok", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "rm_sederhana", canonicalName: "RM Sederhana", aliases: ["rm sederhana", "sederhana"], category: "Makanan Pokok", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "warteg", canonicalName: "Warung Tegal", aliases: ["warteg", "warung tegal"], category: "Makanan Pokok", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "rm_padang", canonicalName: "RM Padang", aliases: ["rm padang", "rumah makan padang"], category: "Makanan Pokok", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "super_indo", canonicalName: "Super Indo", aliases: ["super indo", "superindo", "spindo"], category: "Belanja Harian", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "indomaret", canonicalName: "Indomaret", aliases: ["indomaret", "indomrt", "indomatr", "idm"], category: "Belanja Harian", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "alfamart", canonicalName: "Alfamart", aliases: ["alfamart", "alfamrt", "alafmrt", "alfa", "alfamidi"], category: "Belanja Harian", channel: "Offline Store", priority: 95, source: "builtin" },

  // --- OJEK & TRANSPORTASI DIGITAL ---
  { id: "gojek", canonicalName: "Gojek", aliases: ["gojek", "gofood", "gocar", "goride", "go ride", "go car", "go food", "go-ride", "go-car", "go-food"], category: "Transportasi", channel: "Online Store", priority: 100, source: "builtin" },
  { id: "grab", canonicalName: "Grab", aliases: ["grab", "grabfood", "grabcar", "grabexpress", "grab food", "grab car"], category: "Transportasi", channel: "Online Store", priority: 100, source: "builtin" },

  // --- MARKETPLACE & E-COMMERCE (30+) ---
  { id: "shopee", canonicalName: "Shopee", aliases: ["shopee", "shopee indonesia", "sp", "sopi", "orange app"], category: "Belanja Harian", channel: "Marketplace", priority: 100, source: "builtin" },
  { id: "tokopedia", canonicalName: "Tokopedia", aliases: ["tokopedia", "tokped", "toped", "tp"], category: "Belanja Harian", channel: "Marketplace", priority: 100, source: "builtin" },
  { id: "lazada", canonicalName: "Lazada", aliases: ["lazada", "lzd", "lazaa", "lazadaa"], category: "Belanja Harian", channel: "Marketplace", priority: 90, source: "builtin" },
  { id: "gramedia", canonicalName: "Gramedia", aliases: ["gramedia", "grmd", "gramed"], category: "Belanja Harian", channel: "Offline Store", priority: 90, source: "builtin" },

  // --- SUBSCRIPTION & LAYANAN DIGITAL (30+) ---
  { id: "spotify", canonicalName: "Spotify", aliases: ["spotify", "spotify premium", "spotipai"], category: "Layanan Digital", channel: "Subscription", priority: 100, source: "builtin" },
  { id: "netflix", canonicalName: "Netflix", aliases: ["netflix", "nf", "netfliix"], category: "Layanan Digital", channel: "Subscription", priority: 100, source: "builtin" },
  { id: "biznet", canonicalName: "Biznet Home", aliases: ["biznet", "biznet home", "bnet", "biznethome"], category: "Layanan Digital", channel: "Subscription", priority: 95, source: "builtin" },
  { id: "nasi_goreng", canonicalName: "Nasi Goreng", aliases: ["nasi goreng", "nasgor"], category: "Makanan Pokok", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "pecel_lele", canonicalName: "Pecel Lele", aliases: ["pecel", "pecel lele", "pecel ayam"], category: "Makanan Pokok", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "sate", canonicalName: "Sate Ayam", aliases: ["sate", "sate ayam", "sate kambing", "sate padang"], category: "Makanan Pokok", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "warung_makan", canonicalName: "Warung Makan", aliases: ["warung makan", "warung"], category: "Makanan Pokok", channel: "Offline Store", priority: 80, source: "builtin" },

  // --- TRANSPORTASI (30+) ---
  { id: "gojek", canonicalName: "Gojek", aliases: ["gojek", "go jek", "go-jek", "ojek gojek"], category: "Transportasi", channel: "Online Store", priority: 100, source: "builtin" },
  { id: "grab", canonicalName: "Grab", aliases: ["grab", "grabcar", "grab bike", "grabbike"], category: "Transportasi", channel: "Online Store", priority: 100, source: "builtin" },
  { id: "gofood", canonicalName: "GoFood", aliases: ["gofood", "go food"], category: "Makanan Pokok", channel: "Online Store", priority: 95, source: "builtin" },
  { id: "grabfood", canonicalName: "GrabFood", aliases: ["grabfood", "grab food"], category: "Makanan Pokok", channel: "Online Store", priority: 95, source: "builtin" },
  { id: "shopeefood", canonicalName: "ShopeeFood", aliases: ["shopeefood", "shopee food"], category: "Makanan Pokok", channel: "Online Store", priority: 95, source: "builtin" },
  { id: "maxim", canonicalName: "Maxim", aliases: ["maxim", "maxim taxi"], category: "Transportasi", channel: "Online Store", priority: 90, source: "builtin" },
  { id: "bluebird", canonicalName: "Blue Bird", aliases: ["blue bird", "bluebird", "taksi bluebird"], category: "Transportasi", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "pertamax", canonicalName: "Pertamax", aliases: ["pertamax", "pertamax turbo", "spbu pertamax"], category: "Transportasi", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "pertalite", canonicalName: "Pertalite", aliases: ["pertalite", "spbu pertalite"], category: "Transportasi", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "shell", canonicalName: "Shell", aliases: ["shell", "shell bensin"], category: "Transportasi", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "bp", canonicalName: "BP Ultimate", aliases: ["bp", "bp fuel"], category: "Transportasi", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "krl", canonicalName: "KRL Commuter Line", aliases: ["krl", "commuter line", "commuter"], category: "Transportasi", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "mrt", canonicalName: "MRT Jakarta", aliases: ["mrt", "mrt jakarta"], category: "Transportasi", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "lrt", canonicalName: "LRT", aliases: ["lrt", "lrt jakarta"], category: "Transportasi", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "transjakarta", canonicalName: "TransJakarta", aliases: ["transjakarta", "busway", "tije"], category: "Transportasi", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "etoll", canonicalName: "E-Toll", aliases: ["tol", "e-toll", "etoll", "tarif tol"], category: "Transportasi", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "parkir", canonicalName: "Parkir", aliases: ["parkir", "uang parkir", "retribusi parkir"], category: "Transportasi", channel: "Offline Store", priority: 85, source: "builtin" },

  // --- MARKETPLACE & E-COMMERCE (30+) ---
  { id: "shopee", canonicalName: "Shopee", aliases: ["shopee", "shopee indonesia", "sp"], category: "Belanja Harian", channel: "Marketplace", priority: 100, source: "builtin" },
  { id: "tokopedia", canonicalName: "Tokopedia", aliases: ["tokopedia", "tokped", "toped", "tp"], category: "Belanja Harian", channel: "Marketplace", priority: 100, source: "builtin" },
  { id: "lazada", canonicalName: "Lazada", aliases: ["lazada", "lzd", "lazaa", "lazadaa"], category: "Belanja Harian", channel: "Marketplace", priority: 90, source: "builtin" },
  { id: "blibli", canonicalName: "Blibli", aliases: ["blibli", "blibli.com"], category: "Belanja Harian", channel: "Marketplace", priority: 90, source: "builtin" },
  { id: "bukalapak", canonicalName: "Bukalapak", aliases: ["bukalapak", "buka lapak"], category: "Belanja Harian", channel: "Marketplace", priority: 90, source: "builtin" },
  { id: "tiktok_shop", canonicalName: "TikTok Shop", aliases: ["tiktok shop", "tiktokshop"], category: "Belanja Harian", channel: "Marketplace", priority: 90, source: "builtin" },

  // --- SUBSCRIPTION & LAYANAN DIGITAL (30+) ---
  { id: "spotify", canonicalName: "Spotify", aliases: ["spotify", "spotify premium"], category: "Layanan Digital", channel: "Subscription", priority: 100, source: "builtin" },
  { id: "netflix", canonicalName: "Netflix", aliases: ["netflix", "nf"], category: "Layanan Digital", channel: "Subscription", priority: 100, source: "builtin" },
  { id: "youtube_premium", canonicalName: "YouTube Premium", aliases: ["youtube premium", "yt premium"], category: "Layanan Digital", channel: "Subscription", priority: 100, source: "builtin" },
  { id: "disney_plus", canonicalName: "Disney+", aliases: ["disney+", "disney plus", "disney hotstar"], category: "Layanan Digital", channel: "Subscription", priority: 90, source: "builtin" },
  { id: "chatgpt", canonicalName: "ChatGPT", aliases: ["chatgpt", "chat gpt", "openai"], category: "Layanan Digital", channel: "Subscription", priority: 90, source: "builtin" },
  { id: "canva", canonicalName: "Canva", aliases: ["canva", "canva pro"], category: "Layanan Digital", channel: "Subscription", priority: 85, source: "builtin" },
  { id: "vidio", canonicalName: "Vidio", aliases: ["vidio", "vidio.com"], category: "Layanan Digital", channel: "Subscription", priority: 85, source: "builtin" },
  { id: "icloud", canonicalName: "iCloud", aliases: ["icloud", "icloud+"], category: "Layanan Digital", channel: "Subscription", priority: 85, source: "builtin" },

  // --- SUPERMARKET / MINIMARKET (20+) ---
  { id: "indomaret", canonicalName: "Indomaret", aliases: ["indomaret", "indo mart", "indomart", "indomatr", "indomrt"], category: "Belanja Harian", channel: "Offline Store", priority: 100, source: "builtin" },
  { id: "alfamart", canonicalName: "Alfamart", aliases: ["alfamart", "alfa mart", "alfa"], category: "Belanja Harian", channel: "Offline Store", priority: 100, source: "builtin" },
  { id: "superindo", canonicalName: "Superindo", aliases: ["superindo", "super indo"], category: "Belanja Harian", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "circle_k", canonicalName: "Circle K", aliases: ["circle k", "circlek"], category: "Belanja Harian", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "lawson", canonicalName: "Lawson", aliases: ["lawson"], category: "Belanja Harian", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "hypermart", canonicalName: "Hypermart", aliases: ["hypermart", "hyper mart"], category: "Belanja Harian", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "transmart", canonicalName: "Transmart", aliases: ["transmart", "trans mart"], category: "Belanja Harian", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "lotte_mart", canonicalName: "Lotte Mart", aliases: ["lotte mart", "lotte"], category: "Belanja Harian", channel: "Offline Store", priority: 85, source: "builtin" },

  // --- KESEHATAN (20+) ---
  { id: "apotek_k24", canonicalName: "Apotek K-24", aliases: ["k24", "k-24", "apotek k24"], category: "Kesehatan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "guardian", canonicalName: "Guardian", aliases: ["guardian"], category: "Kesehatan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "watsons", canonicalName: "Watsons", aliases: ["watsons", "watson"], category: "Kesehatan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "kimia_farma", canonicalName: "Kimia Farma", aliases: ["kimia farma", "kimiafarma", "kf"], category: "Kesehatan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "halodoc", canonicalName: "Halodoc", aliases: ["halodoc", "halo doc"], category: "Kesehatan", channel: "Online Store", priority: 90, source: "builtin" },
  { id: "alodokter", canonicalName: "Alodokter", aliases: ["alodokter"], category: "Kesehatan", channel: "Online Store", priority: 85, source: "builtin" },

  { id: "netflix", canonicalName: "Netflix", aliases: ["netflix", "nf", "netplik", "nettflix", "netlix"], category: "Layanan Digital", channel: "Subscription", priority: 100, source: "builtin" },
  { id: "google_one", canonicalName: "Google One", aliases: ["google storage", "cloud storage", "google one"], category: "Layanan Digital", channel: "Subscription", priority: 95, source: "builtin" },
  { id: "steam", canonicalName: "Steam", aliases: ["steam", "steaam", "steam games"], category: "Gaya Hidup", channel: "Online Store", priority: 95, source: "builtin" },
  { id: "cinema_xxi", canonicalName: "Cinema XXI", aliases: ["cinema xxi", "xxi", "bioskop xxi"], category: "Gaya Hidup", channel: "Offline Store", priority: 95, source: "builtin" },

  // --- TECH & GADGET ---
  { id: "ibox", canonicalName: "iBox", aliases: ["ibox", "i box", "ibox store"], category: "Gaya Hidup", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "erafone", canonicalName: "Erafone", aliases: ["erafone", "era phone", "erafone store"], category: "Gaya Hidup", channel: "Offline Store", priority: 95, source: "builtin" },

  // --- TAGIHAN & EDUCATION ---
  { id: "pertamina", canonicalName: "Pertamina", aliases: ["pertamina", "spbu", "pom bensin", "petramina", "isi bensin"], category: "Transportasi", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "biznet_home", canonicalName: "Biznet Home", aliases: ["biznet home", "biznet", "biznet wifi"], category: "Tagihan Bulanan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "gramedia", canonicalName: "Gramedia", aliases: ["gramedia", "gramedia store", "toko gramedia"], category: "Pendidikan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "pdam", canonicalName: "PDAM", aliases: ["pdam", "air pdam", "pdam air"], category: "Tagihan Bulanan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "pln", canonicalName: "PLN", aliases: ["pln", "token listrik", "listrik pln"], category: "Tagihan Bulanan", channel: "Offline Store", priority: 95, source: "builtin" },
  { id: "ruangguru", canonicalName: "Ruangguru", aliases: ["ruangguru", "ruang guru"], category: "Pendidikan", channel: "Online Store", priority: 95, source: "builtin" },
  { id: "kai", canonicalName: "KAI", aliases: ["kai", "kereta api", "tiket commuter"], category: "Transportasi", channel: "Online Store", priority: 95, source: "builtin" },

  // --- KESEHATAN ---
  { id: "guardian", canonicalName: "Guardian", aliases: ["guardian", "gardian", "gardan"], category: "Kesehatan", channel: "Offline Store", priority: 90, source: "builtin" },
  { id: "halodoc", canonicalName: "Halodoc", aliases: ["halodoc", "halo doc", "haldoc", "haldof"], category: "Kesehatan", channel: "Online Store", priority: 90, source: "builtin" },

  // --- FINANCIAL & INVESTASI ---
  { id: "bibit", canonicalName: "Bibit", aliases: ["bibit", "reksadana bibit"], category: "Investasi", channel: "Online Store", priority: 95, source: "builtin" },
  { id: "bareksa", canonicalName: "Bareksa", aliases: ["bareksa"], category: "Investasi", channel: "Online Store", priority: 90, source: "builtin" },
  { id: "pluang", canonicalName: "Pluang", aliases: ["pluang"], category: "Investasi", channel: "Online Store", priority: 85, source: "builtin" },
  { id: "stockbit", canonicalName: "Stockbit", aliases: ["stockbit"], category: "Investasi", channel: "Online Store", priority: 85, source: "builtin" }
];

// O(1) Fast lookup index map
const aliasMap = new Map<string, MerchantEntry>();
for (const entry of MERCHANT_GAZETTEER) {
  aliasMap.set(entry.canonicalName.toLowerCase(), entry);
  for (const alias of entry.aliases) {
    aliasMap.set(alias.toLowerCase(), entry);
  }
}

export function findMerchant(text: string): MerchantEntry | null {
  if (!text) return null;
  const lowercase = text.toLowerCase().trim();

  // 1. Exact match on canonical / alias
  if (aliasMap.has(lowercase)) {
    return aliasMap.get(lowercase)!;
  }

  // 2. Substring match inside text (ordered by priority)
  let bestMatch: MerchantEntry | null = null;
  let highestPriority = -1;

  for (const entry of MERCHANT_GAZETTEER) {
    if (entry.priority <= highestPriority) continue;

    for (const alias of entry.aliases) {
      const regex = new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, "i");
      if (regex.test(lowercase)) {
        bestMatch = entry;
        highestPriority = entry.priority;
        break;
      }
    }
  }

  if (bestMatch) return bestMatch;

  // 3. Fuzzy match (Levenshtein <= 2) for single words
  if (!lowercase.includes(" ") && lowercase.length >= 4) {
    for (const entry of MERCHANT_GAZETTEER) {
      for (const alias of entry.aliases) {
        if (Math.abs(alias.length - lowercase.length) <= 2) {
          if (distance(lowercase, alias) <= 2) {
            return entry;
          }
        }
      }
    }
  }

  return null;
}

export function canonicalizeMerchant(raw: string): string {
  const match = findMerchant(raw);
  return match ? match.canonicalName : raw;
}

export function getMerchantCategory(merchant: string): MerchantCategory | null {
  const match = findMerchant(merchant);
  return match ? match.category : null;
}

export function getMerchantChannel(merchant: string): MerchantChannel | null {
  const match = findMerchant(merchant);
  return match ? match.channel : null;
}
