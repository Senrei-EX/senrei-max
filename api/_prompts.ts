/**
 * _prompts.ts — Duplicate LOKAL dari paymentRegistry / categoryLabels
 * untuk di-pakai oleh API functions (Vercel) TANPA import dari `src/lib`
 * (Vercel function runtime tidak bisa resolve relatif `../src/lib/...`).
 * Data statis; sync manual kalau registry berubah.
 */

export interface FundingSourceInstance {
  id: string;
  label: string;
  category: string;
  isActive?: boolean;
  isPersonal?: boolean;
}

const FUNDING_CATEGORY_NAMES = {
  CASH: "Tunai / Kas Kecil",
  BANK: "Bank Account",
  CREDIT: "Kartu Kredit",
  EWALLET: "E-Wallet",
  PAYLATER: "PayLater / Limit Kredit",
} as const;

const DEFAULT_FUNDING_SOURCES: FundingSourceInstance[] = [
  { id: "Cash Wallet", label: "Dompet Tunai", category: FUNDING_CATEGORY_NAMES.CASH, isActive: true },
  { id: "Petty Cash", label: "Petty Cash / Laci", category: FUNDING_CATEGORY_NAMES.CASH, isActive: true },

  { id: "BCA", label: "BCA", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Mandiri", label: "Mandiri", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "BNI", label: "BNI", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "BRI", label: "BRI", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "CIMB Niaga", label: "CIMB Niaga", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Permata", label: "Permata", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Danamon", label: "Danamon", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "OCBC", label: "OCBC", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Maybank", label: "Maybank", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Jago", label: "Bank Jago", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "SeaBank", label: "SeaBank", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "blu by BCA Digital", label: "blu by BCA Digital", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Bank Neo Commerce", label: "Bank Neo Commerce", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Bank Syariah Indonesia", label: "Bank Syariah Indonesia", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },

  { id: "BCA Visa", label: "BCA Visa", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true },
  { id: "Mandiri Mastercard", label: "Mandiri Mastercard", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true },
  { id: "BRI Tokopedia Card", label: "BRI Tokopedia Card", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true },
  { id: "CIMB JCB", label: "CIMB JCB", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true },

  { id: "GoPay", label: "GoPay", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "OVO", label: "OVO", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "DANA", label: "DANA", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "ShopeePay", label: "ShopeePay", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "LinkAja", label: "LinkAja", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "AstraPay", label: "AstraPay", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "Sakuku", label: "Sakuku", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },

  { id: "SPayLater", label: "SPayLater", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true },
  { id: "GoPay Later", label: "GoPay Later", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true },
  { id: "Kredivo", label: "Kredivo", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true },
  { id: "Akulaku", label: "Akulaku", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true },
  { id: "Indodana", label: "Indodana", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true },
  { id: "Traveloka PayLater", label: "Traveloka PayLater", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true },
  { id: "OVO PayLater", label: "OVO PayLater", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true },
];

const PAYMENT_METHOD_CATEGORIES = [
  { id: "Cash", label: "Cash / Tunai", icon: "cash" },
  { id: "QRIS", label: "QRIS Scan", icon: "qris" },
  { id: "Bank Transfer", label: "Bank Transfer", icon: "transfer" },
  { id: "Debit Card", label: "Debit Card", icon: "debit" },
  { id: "Credit Card", label: "Credit Card", icon: "credit" },
  { id: "E-Wallet", label: "E-Wallet", icon: "ewallet" },
  { id: "PayLater", label: "PayLater / BNPL", icon: "paylater" },
  { id: "Voucher / Gift Card", label: "Voucher", icon: "voucher" },
  { id: "Balance", label: "Saldo Akun", icon: "balance" },
  { id: "Auto Debit", label: "Auto Debit", icon: "autodebit" },
  { id: "Paid by Someone Else", label: "Dibayarin Teman", icon: "other" },
  { id: "Unpaid / Debt", label: "Utang / Bon", icon: "debt" },
];

export const MERCHANT_CHANNELS = [
  { id: "Offline Store", label: "Offline Store", emoji: "🏪" },
  { id: "Online Store", label: "Online Store / App", emoji: "🌐" },
  { id: "Marketplace", label: "Marketplace", emoji: "🛍️" },
  { id: "Subscription", label: "Subscription", emoji: "🔁" },
];

export const MERCHANT_CATEGORIES = [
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
  { id: "Elektronik & Gadget", label: "Elektronik & Gadget", emoji: "🔌" },
  { id: "Olahraga & Fitness", label: "Olahraga & Fitness", emoji: "🏋️" },
  { id: "Rumah Tangga & Kebersihan", label: "Rumah Tangga & Kebersihan", emoji: "🧺" },
  { id: "Pulsa & Data", label: "Pulsa & Data", emoji: "📱" },
  { id: "Umum", label: "Umum", emoji: "📦" },
];

export function getFundingSources(
  personalInstances: FundingSourceInstance[] = [],
  activeOnly = true
): FundingSourceInstance[] {
  const merged = [...DEFAULT_FUNDING_SOURCES, ...personalInstances];
  if (activeOnly) return merged.filter((s) => s.isActive);
  return merged;
}

export function buildFundingSourcePromptList(personalInstances: FundingSourceInstance[] = []): string {
  const sources = getFundingSources(personalInstances, true);
  const groups: Record<string, string[]> = {};
  for (const s of sources) {
    if (!groups[s.category]) groups[s.category] = [];
    groups[s.category].push(`"${s.id}"`);
  }
  return Object.entries(groups)
    .map(([cat, ids]) => `${cat}: ${ids.join(" | ")}`)
    .join("\n");
}

export function buildPaymentMethodPromptList(): string {
  return PAYMENT_METHOD_CATEGORIES.map((c) => `"${c.id}"`).join(" | ");
}
