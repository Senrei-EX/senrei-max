import { ReasonedField, BillType, createReasonedField } from "./types";
import { UTILITY_BILLS_DATA } from "../../data/keywords";

export interface BillPaymentResult {
  isBillPayment: ReasonedField<boolean>;
  billType: ReasonedField<BillType | null>;
}

export function detectBillPayment(textLower: string, isCcPayment: boolean): BillPaymentResult {
  if (isCcPayment) {
    return {
      isBillPayment: createReasonedField(false, "Pelunasan tagihan CC/PayLater", 1.0),
      billType: createReasonedField(null, "Pelunasan tagihan CC/PayLater", 1.0),
    };
  }

  // Regex matching non-CC utility bills dynamically constructed from SSOT UTILITY_BILLS_DATA
  const utilityPattern = UTILITY_BILLS_DATA.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const billMatch = textLower.match(new RegExp(`\\b(?:bayar|bayarkan|lunas|lunasin|tagihan)\\s+(?:tagihan\\s+)?(${utilityPattern})\\b`, "i")) ||
                    textLower.match(new RegExp(`\\b(${utilityPattern})\\b`, "i"));

  if (billMatch) {
    let rawType = billMatch[1].toLowerCase().replace(/\s+/g, "");
    if (rawType === "pbbrumah") rawType = "pbb";
    const billType = rawType as BillType;

    return {
      isBillPayment: createReasonedField(true, `Pembayaran tagihan utilitas/rutin (${billType.toUpperCase()}) terdeteksi`, 0.95),
      billType: createReasonedField(billType, `Jenis tagihan utilitas: ${billType.toUpperCase()}`, 0.95),
    };
  }

  return {
    isBillPayment: createReasonedField(false, "Bukan pembayaran tagihan utilitas/rutin", 1.0),
    billType: createReasonedField(null, "Bukan pembayaran tagihan utilitas/rutin", 1.0),
  };
}
