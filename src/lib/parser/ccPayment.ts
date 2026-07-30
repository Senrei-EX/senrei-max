import { ReasonedField } from "./types";
import { matchFundingSourceFromText, FundingSourceInstance } from "../paymentRegistry";
import { BillingPeriodIntent, PaymentAmountIntent } from "../billResolver";

export interface CCPaymentResult {
  isCcPayment: ReasonedField<boolean>;
  paidCardId: ReasonedField<string | undefined>;
  paidCardQuery: string | null;
  billingPeriodIntent: BillingPeriodIntent;
  paymentAmountIntent: PaymentAmountIntent;
  requestedAmount: number | null;
}

// Utility bills that MUST NOT trigger isCcPayment
const UTILITY_BILL_KEYWORDS = [
  "biznet", "indihome", "myrepublic", "firstmedia", "wifi", "pdam", "air pdam",
  "listrik", "pln", "token listrik", "bpjs", "spp", "sekolah", "kuliah", "kontrak",
  "kos", "kontrakan", "sewa"
];

export function detectCCPayment(
  textLower: string,
  isSubscription: boolean,
  userCards: FundingSourceInstance[] = []
): CCPaymentResult {
  const defaultResult: CCPaymentResult = {
    isCcPayment: { value: false, reason: "Bukan pelunasan tagihan", confidence: 1.0 },
    paidCardId: { value: undefined, reason: "Bukan pelunasan tagihan", confidence: 1.0 },
    paidCardQuery: null,
    billingPeriodIntent: "CURRENT_DUE",
    paymentAmountIntent: "FULL_OUTSTANDING",
    requestedAmount: null,
  };

  if (isSubscription) return defaultResult;

  // Check utility bill protection: "bayar Biznet bulan ini" -> isCcPayment = false
  const isUtility = UTILITY_BILL_KEYWORDS.some(kw => 
    new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, "i").test(textLower)
  );

  // CC / PayLater repayment explicit keywords
  const hasRepaymentAction = /\b(?:bayar|lunasin|lunasi|pelunasan|billing|setor|selesaikan)\b/i.test(textLower);
  const hasCcKeyword = /\b(?:cc|kartu kredit|tagihan cc|tagihan paylater|paylater|shopee\s+paylater|spaylater|gopay\s*later|gopaylater|kredivo|akulaku|indodana|traveloka\s+paylater|ovo\s+paylater|visa|mastercard|jcb|tokopedia\s+card)\b/i.test(textLower);

  // If text is a utility bill and lacks CC/PayLater keywords, return false
  if (isUtility && !hasCcKeyword) {
    return defaultResult;
  }

  // Must have repayment action + CC keyword, OR explicit card name + repayment action
  const detectedCard = matchFundingSourceFromText(textLower, userCards);
  const isCcCardMatch = detectedCard && detectedCard !== "Cash Wallet" && userCards.some(c => c.id === detectedCard);

  if (!hasCcKeyword && !isCcCardMatch) {
    return defaultResult;
  }

  if (!hasRepaymentAction && !hasCcKeyword) {
    return defaultResult;
  }

  const paidCardId = isCcCardMatch ? detectedCard : (userCards.find(c => c.category === "Kartu Kredit" || c.category === "PayLater / Limit Kredit")?.id || "SPayLater");

  // Extract paidCardQuery
  const queryMatch = textLower.match(/\b(?:tokopedia\s+card|bca\s+visa|mandiri\s+mastercard|spaylater|gopay\s*later|kredivo|akulaku|indodana|shopee\s+paylater|traveloka\s+paylater|ovo\s+paylater|visa|mastercard|paylater|cc)\b/i);
  const paidCardQuery = queryMatch ? queryMatch[0] : paidCardId;

  // Extract billingPeriodIntent
  let billingPeriodIntent: BillingPeriodIntent = "CURRENT_DUE";
  if (/\b(?:bulan\s+depan|periode\s+berikutnya|tagihan\s+selanjutnya)\b/i.test(textLower)) {
    billingPeriodIntent = "NEXT_UPCOMING";
  } else if (/\b(?:bulan\s+lalu|periode\s+lalu|tunggakan|sebelumnya)\b/i.test(textLower)) {
    billingPeriodIntent = "PREVIOUS_UNPAID";
  } else if (/\b(?:bulan\s+ini|periode\s+ini|sekarang|jatuh\s+tempo|aktif)\b/i.test(textLower)) {
    billingPeriodIntent = "CURRENT_DUE";
  }

  // Extract paymentAmountIntent & requestedAmount
  let paymentAmountIntent: PaymentAmountIntent = "FULL_OUTSTANDING";
  let requestedAmount: number | null = null;

  if (/\b(?:minimum|min|pembayaran\s+minimum)\b/i.test(textLower)) {
    paymentAmountIntent = "MINIMUM_DUE";
  } else {
    // Check if user mentioned explicit amount in text (e.g. "bayar Tokopedia Card 2 juta")
    const amountMatch = textLower.match(/\b(\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k))\b/i);
    if (amountMatch) {
      paymentAmountIntent = "USER_SPECIFIED";
    }
  }

  return {
    isCcPayment: { value: true, reason: `Pelunasan tagihan ${paidCardId} terdeteksi`, confidence: 1.0 },
    paidCardId: { value: paidCardId, reason: `Target kartu/PayLater pelunasan: ${paidCardId}`, confidence: 0.95 },
    paidCardQuery,
    billingPeriodIntent,
    paymentAmountIntent,
    requestedAmount,
  };
}
