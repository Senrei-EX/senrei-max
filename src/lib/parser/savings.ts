import { TransactionCategory } from "../../types";
import { ReasonedField, InvestmentType } from "./types";

export interface SavingsResult {
  stageLink: ReasonedField<string | null>;
  subCategory: ReasonedField<"cash" | "investasi" | null>;
  investmentType: ReasonedField<InvestmentType | null>;
}

export function detectSavingsIntent(textLower: string, category: TransactionCategory): SavingsResult {
  if (category !== TransactionCategory.Tabungan) {
    return {
      stageLink: { value: null, reason: "Bukan transaksi tabungan", confidence: 1.0 },
      subCategory: { value: null, reason: "Bukan transaksi tabungan", confidence: 1.0 },
      investmentType: { value: null, reason: "Bukan transaksi tabungan", confidence: 1.0 },
    };
  }

  let stageLink = "dana_darurat";
  let subCategory: "cash" | "investasi" = "cash";
  let investmentType: InvestmentType | null = null;
  let stageReason = "Default alokasi ke Dana Darurat";

  if (/\b(?:rumah|kost|sewa|dp|tempat tinggal|apartemen|kontrak)\b/.test(textLower)) {
    stageLink = "tempat_tinggal";
    stageReason = "Terdeteksi alokasi tempat tinggal / properti";
  } else if (/\b(?:anak|bayi|sekolah|kuliah|pendidikan|smp|sma|sd)\b/.test(textLower)) {
    stageLink = "dana_anak";
    stageReason = "Terdeteksi alokasi dana pendidikan anak";
  } else if (/\b(?:pensiun|tua|hari tua|purnabakti|masa depan)\b/.test(textLower)) {
    stageLink = "dana_pensiun";
    stageReason = "Terdeteksi alokasi dana pensiun";
  }

  if (/\b(?:saham|reksadana|reksa dana|obligasi|sbn|ori|sukuk|emas|invest|porto|portofolio)\b/.test(textLower)) {
    if (stageLink !== "dana_darurat") {
      subCategory = "investasi";
    }

    if (textLower.includes("saham")) {
      investmentType = "saham";
    } else if (textLower.includes("reksadana") || textLower.includes("reksa dana")) {
      investmentType = "reksadana";
    } else if (textLower.includes("obligasi") || textLower.includes("sbn") || textLower.includes("ori") || textLower.includes("sukuk")) {
      investmentType = "obligasi";
    } else if (textLower.includes("emas") || textLower.includes("logam mulia")) {
      investmentType = "emas";
    } else {
      investmentType = "reksadana";
    }
  }

  return {
    stageLink: { value: stageLink, reason: stageReason, confidence: 0.9 },
    subCategory: { value: subCategory, reason: `Sub-kategori alokasi: ${subCategory}`, confidence: 0.9 },
    investmentType: {
      value: investmentType,
      reason: investmentType ? `Instrumen investasi: ${investmentType}` : "Tanpa instrumen spesifik (tunai/kas)",
      confidence: investmentType ? 0.95 : 0,
    },
  };
}
