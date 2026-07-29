import { ReasonedField, BillType } from "./types";

export interface BillPaymentResult {
  isBillPayment: ReasonedField<boolean>;
  billType: ReasonedField<BillType | null>;
}

export function detectBillPayment(textLower: string, isCcPayment: boolean): BillPaymentResult {
  if (isCcPayment) {
    return {
      isBillPayment: { value: false, reason: "Pelunasan tagihan CC/PayLater", confidence: 1.0 },
      billType: { value: null, reason: "Pelunasan tagihan CC/PayLater", confidence: 1.0 },
    };
  }

  // Regex matching non-CC utility bills
  const billMatch = textLower.match(/\b(?:bayar|bayarkan|lunas|lunasin|tagihan)\s+(?:tagihan\s+)?(pbb|pdam|pam|air|listrik|pln|token|pulsa|wifi|internet|indihome|biznet|firstmedia|myrepublic|iuran|sampah|spp|sekolah|kuliah|bpjs|asuransi)\b/i) ||
                    textLower.match(/\b(pbb|pdam|pam|listrik|pln|indihome|biznet|firstmedia|myrepublic|bpjs|pbb\s+rumah)\b/i);

  if (billMatch) {
    let rawType = billMatch[1].toLowerCase().replace(/\s+/g, "");
    if (rawType === "pbbrumah") rawType = "pbb";
    const billType = rawType as BillType;

    return {
      isBillPayment: {
        value: true,
        reason: `Pembayaran tagihan utilitas/rutin (${billType.toUpperCase()}) terdeteksi`,
        confidence: 0.95,
      },
      billType: {
        value: billType,
        reason: `Jenis tagihan utilitas: ${billType.toUpperCase()}`,
        confidence: 0.95,
      },
    };
  }

  return {
    isBillPayment: {
      value: false,
      reason: "Bukan pembayaran tagihan utilitas/rutin",
      confidence: 1.0,
    },
    billType: {
      value: null,
      reason: "Bukan pembayaran tagihan utilitas/rutin",
      confidence: 1.0,
    },
  };
}
