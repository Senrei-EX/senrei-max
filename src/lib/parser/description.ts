import { TransactionCategory } from "../../types";
import { ReasonedField } from "./types";

export interface DescriptionResult {
  description: ReasonedField<string>;
  item: ReasonedField<string>;
  location: ReasonedField<string | null>;
  activity: ReasonedField<string>;
}

export function sanitizeDescription(
  text: string,
  category: TransactionCategory,
  amountRawMatch: string | null,
  merchantName: string | null,
  detectedLocation: string | null,
  isCcPayment: boolean,
  paidCardId?: string
): DescriptionResult {
  if (isCcPayment) {
    const desc = `Bayar Tagihan ${paidCardId || "Kartu"}`;
    return {
      description: { value: desc, reason: "Deskripsi otomatis pelunasan tagihan", confidence: 1.0 },
      item: { value: desc, reason: "Nama transaksi pelunasan", confidence: 1.0 },
      location: { value: paidCardId || null, reason: "Target kartu pelunasan", confidence: 1.0 },
      activity: { value: "Bayar Tagihan", reason: "Aktivitas pelunasan tagihan", confidence: 1.0 },
    };
  }

  let cleaned = text;

  // 1. Remove raw amount match
  if (amountRawMatch) {
    const escAmount = amountRawMatch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(escAmount, "gi"), "");
  }

  // 2. Remove numeric amount patterns safely
  cleaned = cleaned
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:rb|k|ribu|jt|juta)\b/gi, "")
    .replace(/\b\d{4,}\b/g, "");

  // 3. Remove payment method & funding source keywords safely (protecting object phrases like "topup gopay", "transfer bank", "dana darurat")
  const isTopUpOrTransferObject = /\b(?:topup|top-up|isi|isi\s+ulang|transfer|setor|bayar\s+tagihan)\s+(?:gopay|ovo|dana|shopeepay|e-money|flazz|bca|mandiri|bank)\b/i.test(text);

  if (isTopUpOrTransferObject) {
    // Keep topup/transfer object tokens intact
    cleaned = cleaned
      .replace(/(?:pakai|dengan|via|pake|menggunakan)\s*(?:qris|cash|tunai|credit card|cc|kartu kredit|debit|kartu debit)/gi, "")
      .replace(/\s+/g, " ")
      .trim();
  } else {
    cleaned = cleaned
      .replace(/(?:pakai|dengan|via|pake|menggunakan|kartu|card)\s*(?:qris|cash|gopay|ovo|dana|transfer|paylater|cash|tunai|credit card|cc|kartu kredit|debit|kartu debit|spaylater|kredivo|mandiri|bca|bri|cimb|tokopedia\s+card|bank\s+\w+)/gi, "")
      .replace(/\b(?:pakai|pake|via|dengan|menggunakan)\b/gi, "")
      .replace(/\bdana\b(?!\s+(?:darurat|pensiun|menikah|liburan|tabungan|pendidikan|pribadi))/gi, "")
      .replace(/(?:untuk|ke|di)\s*(?:tabungan|tabung|simpan|celengan|investasi)/gi, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  // 4. Remove location clause from item text
  if (detectedLocation) {
    const escLoc = detectedLocation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(`\\b(?:di|@|at)\\s+${escLoc}\\b`, "gi"), "").trim();
  }

  // 5. Remove merchant name from item text
  if (merchantName) {
    const escMerch = merchantName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(`(?:\\b(?:di|dari|pada|ke|at|@)\\s+)?\\b${escMerch}\\b`, "gi"), "").replace(/\s+/g, " ").trim();
  }

  // Clean trailing or leading dangling prepositions
  cleaned = cleaned.replace(/^\b(?:di|dari|pada|ke|at|@)\b\s*/gi, "").replace(/\s*\b(?:di|dari|pada|ke|at|@)\b$/gi, "").trim();

  // 6. Detect verb prefix
  let defaultActivity = category === TransactionCategory.Tabungan ? "Nabung" : "Beli";
  let itemText = cleaned.trim();

  const startVerbMatch = itemText.match(/^(makan|minum|beli|jajan|bayar|nabung|simpan|sewa|kontrak|nongkrong|belanja|topup|top\s+up)\s+(.+)/i);
  if (startVerbMatch) {
    defaultActivity = startVerbMatch[1].charAt(0).toUpperCase() + startVerbMatch[1].slice(1).toLowerCase();
    itemText = startVerbMatch[2].trim();
  }

  // Formatting item
  if (itemText) {
    itemText = itemText.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  } else if (merchantName) {
    itemText = merchantName;
  } else {
    itemText = category === TransactionCategory.Tabungan 
      ? "Tabungan" 
      : category === TransactionCategory.Kebutuhan 
      ? "Kebutuhan" 
      : "Jajan";
  }

  // Final description composition
  let fullDesc = itemText;
  if (detectedLocation) {
    fullDesc += ` di ${detectedLocation}`;
  }

  return {
    description: { value: fullDesc, reason: "Deskripsi dibersihkan dari keyword sistem & berformat rapi", confidence: 0.9 },
    item: { value: itemText, reason: "Nama item/transaksi hasil pembersihan", confidence: 0.9 },
    location: { value: detectedLocation, reason: detectedLocation ? `Lokasi "${detectedLocation}"` : "Tanpa lokasi", confidence: detectedLocation ? 0.85 : 0 },
    activity: { value: defaultActivity, reason: `Aktivitas "${defaultActivity}"`, confidence: 0.85 },
  };
}
