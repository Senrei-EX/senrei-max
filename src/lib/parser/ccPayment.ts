import { ReasonedField } from "./types";
import { matchFundingSourceFromText, FundingSourceInstance } from "../paymentRegistry";

export interface CCPaymentResult {
  isCcPayment: ReasonedField<boolean>;
  paidCardId: ReasonedField<string | undefined>;
}

export function detectCCPayment(
  textLower: string,
  isSubscription: boolean,
  userCards: FundingSourceInstance[] = []
): CCPaymentResult {
  if (isSubscription) {
    return {
      isCcPayment: { value: false, reason: "Bukan pelunasan tagihan (transaksi berlangganan)", confidence: 1.0 },
      paidCardId: { value: undefined, reason: "Bukan pelunasan tagihan", confidence: 1.0 },
    };
  }

  const isCcMatch = /\b(?:bayar|lunasin|lunasi|pelunasan|billing|tagihan)\s*(?:cc|kartu kredit|tagihan cc|tagihan paylater|paylater|shopee\s+paylater|spaylater|gopaylater|gopay\s+later|kredivo|akulaku|indodana|visa|mastercard|mandiri\s+visa|bca\s+visa|bni\s+visa|bri\s+mastercard|cimb\s+visa)\b|\b(?:bayar cc|tagihan cc|tagihan paylater|bayar paylater|lunas spaylater|lunas gopaylater|bayar kredivo|bayar akulaku|bayar shopeepaylater|lunas kredivo|lunas akulaku|pelunasan|lunasi)\b/i.test(textLower);

  if (!isCcMatch) {
    return {
      isCcPayment: { value: false, reason: "Bukan pelunasan tagihan", confidence: 1.0 },
      paidCardId: { value: undefined, reason: "Bukan pelunasan tagihan", confidence: 1.0 },
    };
  }

  const detectedCard = matchFundingSourceFromText(textLower, userCards);
  const paidCardId = detectedCard && detectedCard !== "Cash Wallet" ? detectedCard : "SPayLater";

  return {
    isCcPayment: { value: true, reason: "Pembayaran pelunasan tagihan kartu/PayLater terdeteksi", confidence: 1.0 },
    paidCardId: { value: paidCardId, reason: `Target kartu/PayLater yang dilunasi: ${paidCardId}`, confidence: 0.95 },
  };
}
