import { MoneyPersonality } from "../types";

export const CATEGORY_LABELS = {
  kebutuhan: "Pokok",
  keinginan: "Jajan",
  tabungan: "Tabungan",
  tetap: "Tetap",
} as const;

export interface CategoryBadgeStyle {
  label: string;
  badgeClass: string;
  iconBgClass: string;
  textClass: string;
  borderClass: string;
}

export interface CategoryMeta {
  id: string;
  shortLabel: string;
  formLabel: string;
  badgeStyle: CategoryBadgeStyle;
}

export const CATEGORY_META: Record<string, CategoryMeta> = {
  kebutuhan: {
    id: "kebutuhan",
    shortLabel: "Pokok",
    formLabel: "Kebutuhan (Pokok)",
    badgeStyle: {
      label: "Pokok",
      badgeClass: "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20",
      iconBgClass: "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20",
      textClass: "text-[var(--accent)]",
      borderClass: "border-[var(--accent)]/20",
    },
  },
  keinginan: {
    id: "keinginan",
    shortLabel: "Jajan",
    formLabel: "Keinginan (Jajan)",
    badgeStyle: {
      label: "Jajan",
      badgeClass: "bg-[var(--warning-text)]/10 text-[var(--warning-text)] border-[var(--border)]",
      iconBgClass: "bg-[var(--warning-text)]/10 text-[var(--warning-text)] border-[var(--border)]",
      textClass: "text-[var(--warning-text)]",
      borderClass: "border-[var(--border)]",
    },
  },
  tabungan: {
    id: "tabungan",
    shortLabel: "Tabungan",
    formLabel: "Tabungan / Alokasi",
    badgeStyle: {
      label: "Tabungan",
      badgeClass: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800",
      iconBgClass: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800",
      textClass: "text-indigo-600 dark:text-indigo-400",
      borderClass: "border-indigo-200 dark:border-indigo-800",
    },
  },
  tetap: {
    id: "tetap",
    shortLabel: "Tetap",
    formLabel: "Tetap (Tagihan & Langganan)",
    badgeStyle: {
      label: "Tetap",
      badgeClass: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
      iconBgClass: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
      textClass: "text-blue-600 dark:text-blue-400",
      borderClass: "border-blue-200 dark:border-blue-800",
    },
  },
};

export function getCategoryLabel(category: string): string {
  if (category === "kebutuhan") return CATEGORY_LABELS.kebutuhan;
  if (category === "keinginan") return CATEGORY_LABELS.keinginan;
  if (category === "tabungan") return CATEGORY_LABELS.tabungan;
  return category;
}

export interface CategoryBadgeStyle {
  label: string;
  badgeClass: string;
  iconBgClass: string;
  textClass: string;
  borderClass: string;
}

export function getCategoryBadgeStyle(category: string): CategoryBadgeStyle {
  switch (category.toLowerCase()) {
    case "kebutuhan":
    case "pokok":
      return {
        label: "Pokok",
        badgeClass: "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20",
        iconBgClass: "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20",
        textClass: "text-[var(--accent)]",
        borderClass: "border-[var(--accent)]/20",
      };
    case "keinginan":
    case "jajan":
      return {
        label: "Jajan",
        badgeClass: "bg-[var(--warning-text)]/10 text-[var(--warning-text)] border-[var(--border)]",
        iconBgClass: "bg-[var(--warning-text)]/10 text-[var(--warning-text)] border-[var(--border)]",
        textClass: "text-[var(--warning-text)]",
        borderClass: "border-[var(--border)]",
      };
    case "tabungan":
      return {
        label: "Tabungan",
        badgeClass: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800",
        iconBgClass: "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800",
        textClass: "text-indigo-600 dark:text-indigo-400",
        borderClass: "border-indigo-200 dark:border-indigo-800",
      };
    case "tetap":
      return {
        label: "Tetap",
        badgeClass: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
        iconBgClass: "bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
        textClass: "text-blue-600 dark:text-blue-400",
        borderClass: "border-blue-200 dark:border-blue-800",
      };
    default:
      return {
        label: category,
        badgeClass: "bg-[var(--card)] text-[var(--text-secondary)] border-[var(--border)]",
        iconBgClass: "bg-[var(--card)] text-[var(--text-secondary)] border-[var(--border)]",
        textClass: "text-[var(--text-secondary)]",
        borderClass: "border-[var(--border)]",
      };
  }
}

export function getJajanMicrocopy(
  status: "safe" | "warn" | "over",
  personality: MoneyPersonality
): { statusText: string; statusDesc: string } {
  if (status === "safe") {
    switch (personality) {
      case MoneyPersonality.Avoider:
        return {
          statusText: "Aman",
          statusDesc: "Pace jajan masih aman. Santai, semua tercatat rapi kok!"
        };
      case MoneyPersonality.Vigilance:
        return {
          statusText: "Aman",
          statusDesc: "Masih aman. Gak apa-apa kok jajan sesekali untuk self-reward."
        };
      case MoneyPersonality.Status:
        return {
          statusText: "Aman",
          statusDesc: "Budget jajan masih aman. Belanja pintar biar gaya hidup tetap sustain."
        };
      case MoneyPersonality.Focus:
      default:
        return {
          statusText: "Aman",
          statusDesc: "Pengeluaran jajan seimbang dan sesuai rencana."
        };
    }
  }

  if (status === "warn") {
    switch (personality) {
      case MoneyPersonality.Avoider:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward hari ini udah lumayan nih. Tarik rem dikit biar gak cemas nanti."
        };
      case MoneyPersonality.Vigilance:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward-nya hampir menyentuh batas harian. Yuk, amankan kenyamanan finansialmu!"
        };
      case MoneyPersonality.Status:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward-mu udah pas untuk hari ini. Keep it classy, kurangi spending impulsif."
        };
      case MoneyPersonality.Focus:
      default:
        return {
          statusText: "Perlu Direm",
          statusDesc: "Self reward hari ini udah lumayan nih. Kurangi jajan biar pace harian terjaga."
        };
    }
  }

  // status === "over"
  switch (personality) {
    case MoneyPersonality.Avoider:
      return {
        statusText: "Kelebihan",
        statusDesc: "Jajan melebihi batas. Tarik napas, mari kendalikan pengeluaran besok."
      };
    case MoneyPersonality.Vigilance:
      return {
        statusText: "Kelebihan",
        statusDesc: "Batas jajan terlampaui. Prioritaskan rasa tenangmu, rem dulu jajannya ya."
      };
    case MoneyPersonality.Status:
      return {
        statusText: "Kelebihan",
        statusDesc: "Budget self-reward habis! Saatnya kembali fokus ke prioritas utama."
      };
    case MoneyPersonality.Focus:
    default:
      return {
        statusText: "Kelebihan",
        statusDesc: "Batas pengeluaran jajan terlampaui. Kurangi belanja non-esensial."
      };
  }
}

// ─────────────────────────────────────────────────────────────
// MERCHANT CHANNEL & CATEGORY — SSOT (P1 prinsip global)
// ─────────────────────────────────────────────────────────────

import { findMerchant } from "./merchantGazetteer";

export interface MerchantOption {
  id: string;
  label: string;
  emoji: string;
}

/** Channel tempat transaksi terjadi. */
export const MERCHANT_CHANNELS: MerchantOption[] = [
  { id: "Offline Store", label: "Offline Store", emoji: "🏪" },
  { id: "Online Store", label: "Online Store / App", emoji: "🌐" },
  { id: "Marketplace", label: "Marketplace", emoji: "🛍️" },
  { id: "Subscription", label: "Subscription", emoji: "🔁" },
];

/** Kategori merchant (jenis barang/jasa). */
export const MERCHANT_CATEGORIES: MerchantOption[] = [
  { id: "Makanan Pokok", label: "Makanan Pokok", emoji: "🍚" },
  { id: "Kopi & Cemilan", label: "Kopi & Cemilan", emoji: "☕" },
  { id: "Tagihan Bulanan", label: "Tagihan Bulanan", emoji: "🧾" },
  { id: "Investasi", label: "Investasi / Tabungan", emoji: "📈" },
  { id: "Cicilan", label: "Cicilan / Kredit", emoji: "💳" },
  { id: "Pakaian & Fashion", label: "Pakaian & Fashion", emoji: "👗" },
  { id: "Belanja Harian", label: "Belanja Harian", emoji: "🛒" },
  { id: "Transportasi", label: "Transportasi / Ojek", emoji: "🚌" },
  { id: "Gaya Hidup", label: "Gaya Hidup / Hiburan", emoji: "✨" },
  { id: "Kesehatan", label: "Kesehatan", emoji: "💊" },
  { id: "Perawatan Pribadi", label: "Perawatan Pribadi", emoji: "💇" },
  { id: "Pendidikan", label: "Pendidikan", emoji: "📚" },
  { id: "Layanan Digital", label: "Layanan Digital", emoji: "💡" },
  { id: "Umum", label: "Umum", emoji: "📦" },
];

/** Mapping regex → merchant category id (dipakai parser/aggregasi/analytics). SSOT tunggal. */
export const MERCHANT_CATEGORY_KEYWORDS: Record<string, RegExp> = {
  "Makanan Pokok": /makan|minum|food|kuliner|padang|soto|resto|warteg|nasi|bakso|beras|sembako|sayur|daging|telur|indomie|buah|susu|minyak|galon|aqua|groceries/i,
  "Kopi & Cemilan": /kopi|cemilan|coffee|starbucks|kenangan|tuku|boba|mixue|donat|snack|es teh|thai tea|brown sugar|latte|matcha|ice cream/i,
  "Transportasi": /transport|ojek|grab|gojek|bensin|uber|pertamax|pertalite|tol|parkir|krl|mrt|busway|transjakarta/i,
  "Tagihan Bulanan": /tagihan|listrik|pdam|wifi|utilitas|kos|sewa|kontrakan|token|ipl|iuran|bpjs|spp|asuransi/i,
  "Pakaian & Fashion": /fashion|baju|sepatu|pakaian|celana|kaos|jaket|hoodie|tote|ransel|sneakers|uniqlo|zara|h&m|distro/i,
  "Belanja Harian": /belanja|jajan|shop|supermarket|mart|alfa|indo|pasar|warung/i,
  "Gaya Hidup": /hiburan|cinema|bioskop|game|nonton|steam|hotel|liburan|konser|travel/i,
  "Investasi": /invest|saham|reksadana|reksa dana|emas|deposito|bibit|logam mulia|crypto/i,
  "Kesehatan": /sehat|obat|dokter|klinik|apotek|vitamin|rumah sakit|rs |bpjs/i,
  "Perawatan Pribadi": /shampoo|sampo|selsun|sabun|body care|skincare|kosmetik|makeup|parfum|deodoran|pasta gigi|odol|sikat gigi|popok|pampers|pembalut|sunscreen|sunblock|lotion|pelembab|serum|lipstik|cukur|tisu|facial/i,
  "Pendidikan": /didik|buku|kursus|kuliah|sekolah/i,
  "Layanan Digital": /langganan|spotify|netflix|youtube|streaming|subscription/i,
  "Cicilan": /cicil|paylater|kredit|angsuran/i,
};

export function getMerchantChannelMeta(id?: string | null): MerchantOption {
  return MERCHANT_CHANNELS.find((c) => c.id === id) || { id: id || "Offline Store", label: id || "Offline Store", emoji: "🏪" };
}

export function resolveMerchantCategory(text: string): string {
  for (const [cat, re] of Object.entries(MERCHANT_CATEGORY_KEYWORDS)) {
    if (re.test(text)) return cat;
  }
  return "Umum";
}

/** Normalisasi teks sebelum pencocokan keyword: buang kata kerja belanja & satuan ukuran. */
const MERCHANT_CATEGORY_CLEANUP_WORDS = /\b(?:beli|bayar|top ?up|isi|langganan|tambah|membeli|pembayaran|ongkir|biaya|fee|ppn|pajak|jajan|nongkrong|makan)\b/gi;
const MERCHANT_CATEGORY_MEASURE_RE = /\b\d+(?:[.,]\d+)?\s*(?:ml|gr|g|kg|l|pcs|btl|box|strip|sachet|pack|ribu|rb|k|jt|juta)?\b/g;

/** Resolusi kata-frasa: gazetteer (brand) dulu, lalu keyword pada teks yang dibersihkan. */
export function resolveMerchantCategorySmart(text: string): string {
  if (!text) return "Umum";
  const t = text.trim();
  const entry = findMerchant(t);
  if (entry) return entry.category;
  const cleaned = t
    .toLowerCase()
    .replace(MERCHANT_CATEGORY_CLEANUP_WORDS, " ")
    .replace(MERCHANT_CATEGORY_MEASURE_RE, " ")
    .replace(/\s+/g, " ")
    .trim();
  return resolveMerchantCategory(cleaned || t);
}

export function resolveMerchantDisplayCategory(category: string, merchantCategory?: string | null): string {
  const raw = (merchantCategory || "").trim();
  const known = MERCHANT_CATEGORIES.find((c) => c.id === raw);
  const resolved = known ? known.id : resolveMerchantCategorySmart(raw || "Umum");
  if (resolved === "Makanan Pokok") {
    return category === "kebutuhan" ? "Makanan Pokok & Sembako" : "Kuliner, Resto & Cafe";
  }
  return resolved;
}

export const DailyBudget = {
  calculateDailyMax: (incomeMonthly: number, fixedRentAmount?: number, fixedElectricityAmount?: number, fixedLaundryAmount?: number, fixedOthersAmount?: number, totalDaysInMonth: number = 30): number => {
    const allocatedKebutuhan = Math.round(incomeMonthly * 0.5);
    const allocatedKeinginan = Math.round(incomeMonthly * 0.3);
    const fixedExpenses = (fixedRentAmount || 0) + 
                          (fixedElectricityAmount || 0) + 
                          (fixedLaundryAmount || 0) + 
                          (fixedOthersAmount || 0);
    return Math.max(0, Math.round((allocatedKebutuhan - fixedExpenses + allocatedKeinginan) / totalDaysInMonth));
  }
};

export function getDynamicActivityFromCategory(
  merchantCategory?: string | null,
  category?: string | null,
  isCcPayment?: boolean,
  isSubscription?: boolean
): string {
  if (isSubscription) return "Langganan";
  if (isCcPayment) return "Bayar Tagihan";
  if (category === "tabungan") return "Nabung";

  const mc = (merchantCategory || "").toLowerCase().trim();
  if (mc.includes("subscription") || mc.includes("langganan")) return "Langganan";
  if (mc.includes("kopi") || mc.includes("cemilan") || mc.includes("snack")) return "Jajan";
  if (mc.includes("makanan") || mc.includes("pokok") || mc.includes("kuliner")) return "Makan";
  if (mc.includes("belanja")) return "Belanja";
  if (mc.includes("transport")) return "Transport";
  if (mc.includes("tagihan") || mc.includes("utilitas")) return "Bayar Tagihan";
  if (mc.includes("pakaian") || mc.includes("fashion")) return "Fashion";
  if (mc.includes("hiburan") || mc.includes("hobi") || mc.includes("gaya hidup")) return "Hiburan";
  if (mc.includes("kesehatan") || mc.includes("skincare")) return "Kesehatan";
  if (mc.includes("investasi")) return "Investasi";
  return "Bayar";
}
