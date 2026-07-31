/**
 * paymentRegistry.ts — Single Source of Truth untuk Payment Method & Funding Source.
 *
 * Menggantikan duplikasi:
 *  - TransactionForm.tsx: ALL_PAYMENT_METHODS / ALL_FUNDING_SOURCES
 *  - ProfileTab.tsx: ALL_PAYMENT_METHODS / ALL_FUNDING_SOURCES (duplikat)
 *  - localParser.ts: hardcoded fundingSource + paymentMethodDetail
 *  - api/parse-transaction.ts: hardcoded system prompt list
 *  - TransactionList.tsx edit modal: hardcoded 6 opsi Cara Bayar
 *  - Onboarding.tsx: hardcoded payment/funding list
 *
 * Registry 2-level (sesuai prompt P1):
 *  - Level kategori/type: 12 tipe (Cash, QRIS, Bank Transfer, Debit Card, ...)
 *  - Level instance: provider konkret per kategori + instance personal user (flag is_active)
 *
 * Instance personal user disimpan sebagai row di tabel `paymentMethods` (db.ts v8).
 */

export interface PaymentMethodCategory {
  id: string;
  label: string;
  icon: string;
}

import { PaymentRuleType, AccountPaymentRuleConfig } from "../types";

export interface FundingSourceInstance {
  id: string;
  label: string;
  category: string; // nama kategori instance (bukan id kategori payment method)
  isActive: boolean;
  isPersonal?: boolean; // true jika dibuat user (row DB), bukan default built-in
  paymentRule?: PaymentRuleType;
  paymentRuleConfig?: AccountPaymentRuleConfig;
}

/**
 * Default suggestion mapping per-provider (SAAT SETUP / TAMBAH AKUN BARU).
 * CATATAN PENTING: Provider TIDAK di-hardcode. Nama provider hanya menjadi suggestion awal,
 * user bebas me-override paymentRule per akun kapan saja di Settings.
 */
export function getDefaultPaymentRuleForInstance(id: string, category: string): PaymentRuleType {
  if (category === "Kartu Kredit") {
    return "minimum_payment"; // Kartu Kredit: default revolving (SE BI)
  }
  if (category === "PayLater / Limit Kredit") {
    const idLower = id.toLowerCase();
    if (/\b(?:akulaku|indodana|home\s*credit)\b/i.test(idLower)) {
      return "fixed_installment"; // Default cicilan murni
    }
    return "pay_full"; // Default Shopee PayLater, GoPayLater, Kredivo (pay_full)
  }
  return "pay_full";
}

export const FUNDING_CASCADE_RULES: Record<string, string[]> = {
  "QRIS": ["QRIS", "E-Wallet", "Bank Account"],
  "Credit Card": ["Kartu Kredit"],
  "Debit Card": ["Bank Account"],
  "E-Wallet": ["E-Wallet"],
  "PayLater": ["PayLater / Limit Kredit"],
  "Cash": ["Tunai / Kas Kecil"],
  "Bank Transfer": ["Bank Account"],
  "BNPL": ["PayLater / Limit Kredit"],
  "Auto Debit": ["Bank Account"],
  "Balance": ["E-Wallet", "Tunai / Kas Kecil"],
  "Voucher / Gift Card": ["Tunai / Kas Kecil"],
  "Paid by Someone Else": ["Tunai / Kas Kecil"],
  "Unpaid / Debt": ["PayLater / Limit Kredit"],
};

// ─────────────────────────────────────────────────────────────
// LEVEL 1: KATEGORI / TYPE (12 sesuai prompt P1)
// ─────────────────────────────────────────────────────────────
export const PAYMENT_METHOD_CATEGORIES: PaymentMethodCategory[] = [
  { id: "Cash", label: "💵 Cash / Tunai", icon: "cash" },
  { id: "QRIS", label: "📱 QRIS Scan", icon: "qris" },
  { id: "Bank Transfer", label: "🏦 Bank Transfer", icon: "transfer" },
  { id: "Debit Card", label: "💳 Debit Card", icon: "debit" },
  { id: "Credit Card", label: "💳 Credit Card", icon: "credit" },
  { id: "E-Wallet", label: "📲 E-Wallet", icon: "ewallet" },
  { id: "PayLater", label: "💸 PayLater / BNPL", icon: "paylater" },
  { id: "Voucher / Gift Card", label: "🎁 Voucher", icon: "voucher" },
  { id: "Balance", label: "🪙 Saldo Akun", icon: "balance" },
  { id: "Auto Debit", label: "🧾 Auto Debit", icon: "autodebit" },
  { id: "Paid by Someone Else", label: "👤 Dibayarin Teman", icon: "other" },
  { id: "Unpaid / Debt", label: "⏳ Utang / Bon", icon: "debt" },
];

/** Alias SSOT untuk dropdown Cara Bayar (12 kategori). */
export const ALL_PAYMENT_METHODS = PAYMENT_METHOD_CATEGORIES;

// Kategori yang dihitung sebagai kartu kredit / paylater (ut201 debt_balance)
export const CC_PAYLATER_CATEGORIES = ["Credit Card", "PayLater"];

// Nama kategori instance (untuk optgroup Sumber Dana)
export const FUNDING_CATEGORY_NAMES = {
  CASH: "Tunai / Kas Kecil",
  BANK: "Bank Account",
  CREDIT: "Kartu Kredit",
  EWALLET: "E-Wallet",
  PAYLATER: "PayLater / Limit Kredit",
} as const;

// ─────────────────────────────────────────────────────────────
// LEVEL 2: INSTANCE DEFAULT (built-in, isActive=true)
// ─────────────────────────────────────────────────────────────
export const DEFAULT_FUNDING_SOURCES: FundingSourceInstance[] = [
  // Tunai
  { id: "Cash Wallet", label: "💵 Dompet Tunai", category: FUNDING_CATEGORY_NAMES.CASH, isActive: true },
  { id: "Petty Cash", label: "🪙 Petty Cash / Laci", category: FUNDING_CATEGORY_NAMES.CASH, isActive: true },

  // Bank Account
  { id: "BCA", label: "🏦 BCA", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Mandiri", label: "🏦 Mandiri", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "BNI", label: "🏦 BNI", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "BRI", label: "🏦 BRI", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "CIMB Niaga", label: "🏦 CIMB Niaga", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Permata", label: "🏦 Permata", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Danamon", label: "🏦 Danamon", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "OCBC", label: "🏦 OCBC", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Maybank", label: "🏦 Maybank", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Jago", label: "🏦 Bank Jago", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "SeaBank", label: "🏦 SeaBank", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "blu by BCA Digital", label: "🏦 blu by BCA Digital", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Bank Neo Commerce", label: "🏦 Bank Neo Commerce", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },
  { id: "Bank Syariah Indonesia", label: "🕌 Bank Syariah Indonesia", category: FUNDING_CATEGORY_NAMES.BANK, isActive: true },

  // Kartu Kredit (Default: minimum_payment - BI SE 14/17/DASP)
  { id: "BCA Visa", label: "💳 BCA Visa", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "BCA Mastercard", label: "💳 BCA Mastercard", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "BNI Visa", label: "💳 BNI Visa", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "BNI Mastercard", label: "💳 BNI Mastercard", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "BRI Mastercard", label: "💳 BRI Mastercard", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "Mandiri Visa", label: "💳 Mandiri Visa", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "Mandiri Mastercard", label: "💳 Mandiri Mastercard", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "CIMB Visa", label: "💳 CIMB Visa", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "CIMB JCB", label: "💳 CIMB JCB", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },
  { id: "BRI Tokopedia Card", label: "💳 BRI Tokopedia Card", category: FUNDING_CATEGORY_NAMES.CREDIT, isActive: true, paymentRule: "minimum_payment" },

  // E-Wallet
  { id: "GoPay", label: "📲 GoPay", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "OVO", label: "📲 OVO", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "DANA", label: "📲 DANA", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "ShopeePay", label: "📲 ShopeePay", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "LinkAja", label: "📲 LinkAja", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "AstraPay", label: "📲 AstraPay", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },
  { id: "Sakuku", label: "📲 Sakuku", category: FUNDING_CATEGORY_NAMES.EWALLET, isActive: true },

  // PayLater / Limit Kredit (Default: pay_full atau fixed_installment, NO MINIMUM PAYMENT - POJK 32/2025)
  { id: "SPayLater", label: "💸 SPayLater", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true, paymentRule: "pay_full" },
  { id: "GoPay Later", label: "💸 GoPay Later", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true, paymentRule: "pay_full" },
  { id: "Kredivo", label: "💸 Kredivo", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true, paymentRule: "pay_full" },
  { id: "Akulaku", label: "💸 Akulaku", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true, paymentRule: "fixed_installment" },
  { id: "Indodana", label: "💸 Indodana", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true, paymentRule: "fixed_installment" },
  { id: "Traveloka PayLater", label: "💸 Traveloka PayLater", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true, paymentRule: "pay_full" },
  { id: "OVO PayLater", label: "💸 OVO PayLater", category: FUNDING_CATEGORY_NAMES.PAYLATER, isActive: true, paymentRule: "pay_full" },
];

export const DEFAULT_PREFERRED_PAYMENT_METHODS = ["Cash", "QRIS", "Bank Transfer", "E-Wallet"];
export const DEFAULT_PREFERRED_FUNDING_SOURCES = ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"];

// ─────────────────────────────────────────────────────────────
// HELPER SELECTORS (dipakai di semua komponen + parser)
// ─────────────────────────────────────────────────────────────

/** Semua kategori payment method (level 1). */
export function getAllPaymentMethodCategories(): PaymentMethodCategory[] {
  return PAYMENT_METHOD_CATEGORIES;
}

/**
 * Sumber dana aktif (gabungan default + instance personal dari DB).
 * `personalInstances` diisi dari tabel `paymentMethods` (db v8).
 */
export function getFundingSources(
  personalInstances: FundingSourceInstance[] = [],
  activeOnly = true
): FundingSourceInstance[] {
  const merged = [...DEFAULT_FUNDING_SOURCES, ...personalInstances];
  if (activeOnly) return merged.filter((s) => s.isActive);
  return merged;
}

/** Instance sumber dana untuk 1 kategori instance tertentu (misal "Kartu Kredit"). */
export function getFundingSourcesByCategory(
  categoryName: string,
  personalInstances: FundingSourceInstance[] = [],
  activeOnly = true
): FundingSourceInstance[] {
  return getFundingSources(personalInstances, activeOnly).filter(
    (s) => s.category === categoryName
  );
}

/** Mencari 1 instance by id (case-insensitive). */
export function findFundingSource(
  id: string,
  personalInstances: FundingSourceInstance[] = []
): FundingSourceInstance | undefined {
  const all = getFundingSources(personalInstances, false);
  return all.find(
    (s) => s.id.toLowerCase() === id.toLowerCase()
  );
}

/** True jika id termasuk kategori CC/PayLater (untuk debt_balance & statement calculations). */
export function isCcOrPaylaterSource(id: string | undefined, userCards: FundingSourceInstance[] = []): boolean {
  if (!id) return false;
  const idLower = id.toLowerCase().trim();

  // 1. Check direct matches against built-in or custom user cards
  const src = findFundingSource(id, userCards);
  if (src) {
    if (
      src.category === FUNDING_CATEGORY_NAMES.CREDIT ||
      src.category === FUNDING_CATEGORY_NAMES.PAYLATER ||
      src.category === "Kartu Kredit" ||
      src.category === "PayLater / Limit Kredit" ||
      src.category === "Credit Card" ||
      src.category === "PayLater"
    ) {
      return true;
    }
  }

  // 2. Check keyword patterns & aliases
  if (
    /\b(?:card|kredit|credit|paylater|bnpl|spaylater|gopaylater|kredivo|akulaku|indodana|home\s*credit)\b/i.test(idLower) ||
    /\b(?:visa|mastercard|jcb|amex|tokopedia\s+card|traveloka\s+paylater)\b/i.test(idLower)
  ) {
    return true;
  }

  return false;
}

/** Mapping kategori instance → kategori payment method (untuk cascading filter P2). */
export function fundingCategoryToPaymentMethodCategory(
  fundingCategoryName: string
): string | null {
  switch (fundingCategoryName) {
    case FUNDING_CATEGORY_NAMES.CASH:
      return "Cash";
    case FUNDING_CATEGORY_NAMES.BANK:
      return "Bank Transfer"; //涵盖 Debit Card juga
    case FUNDING_CATEGORY_NAMES.CREDIT:
      return "Credit Card";
    case FUNDING_CATEGORY_NAMES.EWALLET:
      return "E-Wallet";
    case FUNDING_CATEGORY_NAMES.PAYLATER:
      return "PayLater";
    default:
      return null;
  }
}

/**
 * P2: Diberi paymentMethodDetail (Cara Bayar), kembalikan daftar nama kategori
 * instance Sumber Dana yang VALID. Digunakan untuk cascade filter + empty state.
 */
export function getValidFundingCategoriesForPaymentMethod(
  paymentMethodDetail: string
): string[] {
  switch (paymentMethodDetail) {
    case "Credit Card":
      return [FUNDING_CATEGORY_NAMES.CREDIT];
    case "PayLater":
      return [FUNDING_CATEGORY_NAMES.PAYLATER];
    case "Debit Card":
      return [FUNDING_CATEGORY_NAMES.BANK, FUNDING_CATEGORY_NAMES.CASH];
    case "Bank Transfer":
      return [FUNDING_CATEGORY_NAMES.BANK];
    case "E-Wallet":
      return [FUNDING_CATEGORY_NAMES.EWALLET];
    case "Cash":
      return [FUNDING_CATEGORY_NAMES.CASH];
    case "QRIS":
      // QRIS bisa lewat bank atau e-wallet
      return [FUNDING_CATEGORY_NAMES.BANK, FUNDING_CATEGORY_NAMES.EWALLET];
    default:
      // Voucher / Balance / Auto Debit / Paid by Someone / Unpaid → semua kategori
      return Object.values(FUNDING_CATEGORY_NAMES);
  }
}

/**
 * Resolves paymentMethodDetail, fundingSourceId, and valid funding sources
 * given a fundingSourceId or paymentMethod enum.
 * Smart SSOT filter that respects user's preferredFundingSources.
 */
export function resolvePaymentAndFunding(
  fundingSourceId: string | undefined,
  paymentMethodEnum: string | undefined,
  preferredSources: string[] = [],
  personalInstances: FundingSourceInstance[] = []
): { paymentMethodDetail: string; fundingSourceId: string; validSources: FundingSourceInstance[] } {
  const allSources = getFundingSources(personalInstances, true);
  
  // Filter by preferredSources if provided
  const preferredFilter = preferredSources.length > 0 
    ? allSources.filter(s => preferredSources.includes(s.id))
    : allSources;
  const availableSources = preferredFilter.length > 0 ? preferredFilter : allSources;

  // 1. If fundingSourceId is provided, look it up first
  if (fundingSourceId) {
    const src = availableSources.find(s => s.id.toLowerCase() === fundingSourceId.toLowerCase())
      || allSources.find(s => s.id.toLowerCase() === fundingSourceId.toLowerCase());
    
    if (src) {
      const pmDetail = fundingCategoryToPaymentMethodCategory(src.category) || "Credit Card";
      const validCategories = getValidFundingCategoriesForPaymentMethod(pmDetail);
      const validSources = availableSources.filter(s => validCategories.includes(s.category));
      return {
        paymentMethodDetail: pmDetail,
        fundingSourceId: src.id,
        validSources: validSources.length > 0 ? validSources : [src],
      };
    }
  }

  // 2. Fallback to paymentMethodEnum mapping
  let defaultPmDetail = "Bank Transfer";
  if (paymentMethodEnum === "BNPL") defaultPmDetail = "Credit Card";
  else if (paymentMethodEnum === "QRIS") defaultPmDetail = "QRIS";
  else if (paymentMethodEnum === "EWallet") defaultPmDetail = "E-Wallet";
  else if (paymentMethodEnum === "Cash") defaultPmDetail = "Cash";

  const validCategories = getValidFundingCategoriesForPaymentMethod(defaultPmDetail);
  const validSources = availableSources.filter(s => validCategories.includes(s.category));
  const fallbackSource = validSources[0]?.id || availableSources[0]?.id || "BCA";

  return {
    paymentMethodDetail: defaultPmDetail,
    fundingSourceId: fallbackSource,
    validSources: validSources.length > 0 ? validSources : availableSources,
  };
}

/**
 * Generate teks daftar funding source untuk system prompt LLM (api/parse-transaction.ts).
 * Kelompokkan per kategori instance.
 */
export function buildFundingSourcePromptList(
  personalInstances: FundingSourceInstance[] = []
): string {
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

/** Generate teks paymentMethodDetail untuk system prompt LLM. */
export function buildPaymentMethodPromptList(): string {
  return PAYMENT_METHOD_CATEGORIES.map((c) => `"${c.id}"`).join(" | ");
}

/**
 * Keyword → instance id untuk resolver teks bahasa alami (fallback parser & API).
 * Dipakai lokal tanpa akses DB (DEFAULT_FUNDING_SOURCES saja).
 */
export const FUNDING_SOURCE_KEYWORDS: Record<string, RegExp> = {
  "SPayLater": /\b(?:spaylater|shopeepaylater|shopee\s+paylater)\b/i,
  "GoPay Later": /\b(?:gopaylater|gopay\s+later|gojek\s+later|gopay\s+paylater)\b/i,
  "Kredivo": /\b(?:kredivo|kredi\s*vo)\b/i,
  "Akulaku": /\b(?:akulaku|aku\s*laku)\b/i,
  "Indodana": /\b(?:indodana)\b/i,
  "Traveloka PayLater": /\b(?:traveloka\s+paylater|traveloka\s+card)\b/i,
  "OVO PayLater": /\b(?:ovo\s+paylater)\b/i,
  "BCA Visa": /\b(?:bca\s+visa)\b/i,
  "BCA Mastercard": /\b(?:bca\s+mastercard)\b/i,
  "BNI Visa": /\b(?:bni\s+visa)\b/i,
  "BNI Mastercard": /\b(?:bni\s+mastercard)\b/i,
  "BRI Mastercard": /\b(?:bri\s+mastercard)\b/i,
  "Mandiri Visa": /\b(?:mandiri\s+visa)\b/i,
  "Mandiri Mastercard": /\b(?:mandiri\s+mastercard)\b/i,
  "CIMB Visa": /\b(?:cimb\s+visa)\b/i,
  "CIMB JCB": /\b(?:cimb\s+jcb)\b/i,
  "BRI Tokopedia Card": /\b(?:bri\s+tokopedia|tokopedia\s+card)\b/i,
  "blu by BCA Digital": /\b(?:blu|blu\s+by\s+bca|blu\s+bca|bank\s+blu)\b/i,
  "Jago": /\b(?:jago|bank\s+jago)\b/i,
  "SeaBank": /\b(?:seabank|sea\s+bank)\b/i,
  "BCA": /\b(?:bca)\b/i,
  "Mandiri": /\b(?:mandiri)\b/i,
  "BNI": /\b(?:bni)\b/i,
  "BRI": /\b(?:bri)\b/i,
  "CIMB Niaga": /\b(?:cimb|cimb\s+niaga)\b/i,
  "Permata": /\b(?:permata|permatabank)\b/i,
  "Danamon": /\b(?:danamon)\b/i,
  "OCBC": /\b(?:ocbc)\b/i,
  "Maybank": /\b(?:maybank)\b/i,
  "Bank Neo Commerce": /\b(?:neo\s+commerce|bank\s+neo)\b/i,
  "Bank Syariah Indonesia": /\b(?:bsi|bank\s+syariah)\b/i,
  "GoPay": /\b(?:gopay|gojek)\b/i,
  "OVO": /\b(?:ovo)\b/i,
  "DANA": /\bdana(?!\s+(?:darurat|pensiun|menikah|liburan|kendaraan|rumah|pendidikan|kuliah|pribadi))\b/i,
  "ShopeePay": /\b(?:shopeepay|shopee\s+pay|spay)\b/i,
  "LinkAja": /\b(?:linkaja)\b/i,
  "AstraPay": /\b(?:astrapay)\b/i,
  "Sakuku": /\b(?:sakuku)\b/i,
  "Cash Wallet": /\b(?:wallet|dompet|tunai|cash|kontan|uang\s+kontan)\b/i,
  "Petty Cash": /\b(?:petty\s+cash|laci)\b/i,
};

/**
 * Resolver teks → instance funding source id (dengan dukungan kartu kustom user).
 * Mengembalikan id yang cocok dengan keyword, atau default "Cash Wallet".
 */
export function matchFundingSourceFromText(
  text: string,
  personalInstances: FundingSourceInstance[] = []
): string {
  const lowercase = text.toLowerCase();
  const all = [...DEFAULT_FUNDING_SOURCES, ...personalInstances];

  // Pass 1: Prioritaskan Kartu Kredit & PayLater spesifik (sebelum Bank umum)
  const ccPaylaterSources = all.filter(s => CC_PAYLATER_IDS.includes(s.id) || s.category === FUNDING_CATEGORY_NAMES.CREDIT || s.category === FUNDING_CATEGORY_NAMES.PAYLATER);
  for (const src of ccPaylaterSources) {
    const re = FUNDING_SOURCE_KEYWORDS[src.id];
    if (re && re.test(lowercase)) return src.id;
  }

  // Pass 2: Check static FUNDING_SOURCE_KEYWORDS regex lainnya
  for (const src of all) {
    const re = FUNDING_SOURCE_KEYWORDS[src.id];
    if (re && re.test(lowercase)) return src.id;
  }

  // Pass 3: Dynamic label matching untuk kartu kustom buatan user dari Settings/Onboarding
  for (const src of all) {
    const cleanLabel = src.label.replace(/[^\w\s]/gi, "").toLowerCase().trim();
    if (cleanLabel && cleanLabel.length > 2 && lowercase.includes(cleanLabel)) {
      return src.id;
    }
    const cleanId = src.id.toLowerCase().trim();
    if (cleanId && cleanId.length > 2 && lowercase.includes(cleanId)) {
      return src.id;
    }
  }

  return "Cash Wallet";
}

/**
 * Resolver teks → paymentMethodDetail kategori.
 */
export function matchPaymentMethodDetailFromText(text: string): string {
  const lowercase = text.toLowerCase();
  if (/\b(?:tunai|cash|duit|kembalian|dompet|kontan|uang\s+kontan)\b/i.test(lowercase)) return "Cash";
  if (/\bqris\b/i.test(lowercase)) return "QRIS";
  if (/\b(?:bank\s+transfer|tf|transfer|mbanking|m-banking)\b/i.test(lowercase)) return "Bank Transfer";
  if (/\b(?:spaylater|gopaylater|gopay\s+later|kredivo|akulaku|indodana|traveloka\s+paylater|ovo\s+paylater|paylater|bnpl)\b/i.test(lowercase)) return "PayLater";
  if (/\b(?:kartu\s+kredit|credit\s+card|cc\s+|visa|mastercard|jcb)\b/i.test(lowercase)) return "Credit Card";
  if (/\b(?:debit|kartu\s+debit|atm|kartu\s+atm)\b/i.test(lowercase)) return "Debit Card";
  if (/\b(?:gopay|ovo|dana(?!\s+(?:darurat|pensiun|menikah|liburan|kendaraan|rumah|pendidikan|kuliah|pribadi))|shopeepay|spay|linkaja|astrapay|sakuku)\b/i.test(lowercase)) return "E-Wallet";
  if (/\b(?:pinjol|pinjam|pinjaman|adapundi|ada pundi)\b/i.test(lowercase)) return "Unpaid / Debt";
  if (/\b(?:rekening|bca|mandiri|bni|bri|cimb|permata|danamon|jago|seabank|blu)\b/i.test(lowercase)) return "Bank Transfer";
  return "Bank Transfer";
}

/**
 * SSOT List of Credit Card and PayLater Funding Source IDs.
 */
export const CC_PAYLATER_IDS = [
  "SPayLater",
  "GoPay Later",
  "Kredivo",
  "Akulaku",
  "Indodana",
  "Traveloka PayLater",
  "OVO PayLater",
  "BCA Visa",
  "Mandiri Mastercard",
  "BRI Tokopedia Card",
  "CIMB JCB",
];

export interface CcPayLaterConfig {
  id: string;
  label: string;
}

export const CC_PAYLATER_CONFIG: CcPayLaterConfig[] = [
  { id: "BCA Visa", label: "💳 BCA Visa" },
  { id: "Mandiri Mastercard", label: "💳 Mandiri Mastercard" },
  { id: "BRI Tokopedia Card", label: "💳 BRI Tokopedia Card" },
  { id: "CIMB JCB", label: "💳 CIMB JCB" },
  { id: "SPayLater", label: "💸 SPayLater" },
  { id: "GoPay Later", label: "💸 GoPay Later" },
  { id: "Kredivo", label: "💸 Kredivo" },
  { id: "Akulaku", label: "💸 Akulaku" },
  { id: "Indodana", label: "💸 Indodana" },
  { id: "Traveloka PayLater", label: "💸 Traveloka PayLater" },
  { id: "OVO PayLater", label: "💸 OVO PayLater" },
];

