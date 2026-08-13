import { ReasonedField } from "./types";
import { matchFundingSourceFromText, FundingSourceInstance } from "../paymentRegistry";
import { BillingPeriodIntent, PaymentAmountIntent } from "../billResolver";
import { UTILITY_BILLS_DATA } from "../../data/keywords";

export interface CCPaymentResult {
  isCcPayment: ReasonedField<boolean>;
  paidCardId: ReasonedField<string | undefined>;
  paidCardQuery: string | null;
  billingPeriodIntent: BillingPeriodIntent;
  paymentAmountIntent: PaymentAmountIntent;
  requestedAmount: number | null;
}

// Utility bills that MUST NOT trigger isCcPayment
const UTILITY_BILL_KEYWORDS = UTILITY_BILLS_DATA;

/**
 * PayLater & CC Repayment Detection Engine
 * 
 * ATURAN UTAMA:
 * Jangan mengaktifkan isCcPayment HANYA KARENA nama Kartu Kredit / PayLater ditemukan.
 * Nama PayLater/CC memiliki 2 peran:
 * 1. Sebagai fundingSource untuk pembelian baru (isCcPayment: false)
 * 2. Sebagai paidCardId untuk pelunasan tagihan (isCcPayment: true)
 * 
 * ATURAN TAMBAHAN (Opsi 2):
 * - "tokopedia card 500k" (nama kartu langsung diikuti nominal, tanpa verba pembelian) -> pelunasan
 * - "bayar tokopedia card" (bayar langsung diikuti nama kartu, tanpa objek produk) -> pelunasan
 */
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

  // 1. Check utility bill protection: "bayar Biznet bulan ini" -> isCcPayment = false
  const isUtility = UTILITY_BILL_KEYWORDS.some(kw => 
    new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, "i").test(textLower)
  );

  const hasCcKeyword = /\b(?:cc|kartu\s+kredit|tagihan\s+cc|tagihan\s+paylater|paylater|shopee\s+paylater|spaylater|gopay\s*later|gopaylater|kredivo|akulaku|indodana|traveloka\s+paylater|ovo\s+paylater|visa|mastercard|jcb|tokopedia\s+card)\b/i.test(textLower);

  if (isUtility && !hasCcKeyword) {
    return defaultResult;
  }

  // 2. Search for explicit repayment signals where the OBJECT is a bill / obligation
  // Sinyal pelunasan yang kuat:
  // - "bayar tagihan", "lunasi tagihan", "lunasi", "pelunasan", "bayar billing", "lunasi billing"
  // - "bayar tunggakan", "lunasi tunggakan", "bayar minimum", "minimum payment"
  // - "bayar cicilan yang jatuh tempo", "selesaikan tagihan", "tutup tagihan", "bayar sisa tagihan"
  // - "bayar tagihan bulan ini", "bayar tagihan periode ini"
  // - "lunasi [PayLater/CC]", "bayar [PayLater/CC] bulan ini"
  const hasObligationKeyword = /\b(?:tagihan|billing|tunggakan|sisa\s+tagihan|jatuh\s+tempo|minimum\s+payment|minimum|tutup\s+tagihan|selesaikan\s+tagihan)\b/i.test(textLower);
  const hasExplicitLunasi = /\b(?:lunasi|pelunasan|selesaikan|tutup)\b/i.test(textLower);

  // Check if text has explicit repayment patterns
  const isExplicitRepaymentPhrase = 
    hasExplicitLunasi ||
    /\bbayar\s+(?:tagihan|billing|tunggakan|sisa\s+tagihan|cicilan\s+jatuh\s+tempo|minimum|minimum\s+payment)\b/i.test(textLower) ||
    /\bbayar\s+(?:spaylater|gopay\s*later|gopaylater|shopee\s+paylater|kredivo|akulaku|indodana|traveloka\s+paylater|ovo\s+paylater|cc|kartu\s+kredit|visa|mastercard|tokopedia\s+card)\s+(?:bulan\s+ini|periode\s+ini|sekarang|jatuh\s+tempo)\b/i.test(textLower);

  // 3. Check for PURCHASE signals (where "bayar" or PayLater is for buying a product/service)
  // Example: "bayar eartips csizone 250k pakai spaylater" -> Object of "bayar" is "eartips csizone", NOT SPayLater bill!
  const hasPurchaseVerb = /\b(?:beli|belanja|order|pesan|checkout|cicil|pake|pakai)\b/i.test(textLower);
  
  // If text contains "bayar", check if it's "bayar [product/merchant]" vs "bayar [tagihan/paylater]"
  // T3: daftar negatif lengkap termasuk shopee paylater / shopeepaylater / ovo paylater.
  const isBayarProduct = /\bbayar\s+(?!tagihan|billing|tunggakan|sisa|minimum|cicilan\s+jatuh\s+tempo|spaylater|shopeepaylater|shopee\s+paylater|gopaylater|gopay\s*later|kredivo|akulaku|indodana|traveloka\s+paylater|ovo\s+paylater|cc|kartu\s+kredit|visa|mastercard|jcb|amex|tokopedia\s+card)[a-z0-9]+/i.test(textLower);

  // DECISION RULE:
  // If it has purchase verbs or pays a product/merchant, AND lacks explicit obligation keywords (tagihan/lunasi/tunggakan),
  // then it is a NEW PURCHASE using PayLater/CC as funding source -> isCcPayment = false!
  if ((hasPurchaseVerb || isBayarProduct) && !hasObligationKeyword && !hasExplicitLunasi) {
    return defaultResult;
  }

  // 3b. Opsi 2: "tokopedia card 500k" / "bayar tokopedia card 500k" tanpa objek belanja
  // Nama kartu langsung diikuti nominal, ATAU "bayar" langsung diikuti nama kartu
  // -> dianggap pelunasan CC, bukan pembelian baru.
  // T9: hanya produk PayLater/CC bernama; istilah generik (cc/visa/mastercard) TIDAK
  // mengaktifkan pelunasan — "bayar visa 500k" = bayar PAKAI visa, bukan melunasi tagihan.
  const CARD_NAME_PATTERN = "(?:spaylater|shopeepaylater|shopee\\s+paylater|gopay\\s*later|gopaylater|kredivo|akulaku|indodana|traveloka\\s+paylater|ovo\\s+paylater|tokopedia\\s+card)";
  const isBareCardWithAmount =
    new RegExp(`\\b${CARD_NAME_PATTERN}\\s+(?:\\d+(?:[.,]\\d+)?\\s*(?:jt|juta|rb|ribu|k)\\b|\\d{3,})\\b`, "i").test(textLower) &&
    !hasPurchaseVerb &&
    !isBayarProduct &&
    !isUtility;
  const isBayarCardDirect =
    new RegExp(`\\bbayar\\s+${CARD_NAME_PATTERN}\\b`, "i").test(textLower) &&
    !hasPurchaseVerb &&
    !isBayarProduct &&
    !isUtility;

  // If there is NO explicit repayment phrase and NO bare card+amount signal, default to isCcPayment = false!
  if (!isExplicitRepaymentPhrase && !isBareCardWithAmount && !isBayarCardDirect) {
    return defaultResult;
  }

  // 4. Resolve target card/PayLater being paid
  const detectedCard = matchFundingSourceFromText(textLower, userCards);
  const isCcCardMatch = detectedCard && detectedCard !== "Cash Wallet" && userCards.some(c => c.id === detectedCard);

  // Extract named card from text with canonical casing
  const queryMatch = textLower.match(/\b(?:tokopedia\s+card|bca\s+visa|mandiri\s+mastercard|spaylater|gopay\s*later|gopaylater|kredivo|akulaku|indodana|shopee\s+paylater|traveloka\s+paylater|ovo\s+paylater|visa|mastercard|paylater|cc)\b/i);
  let paidCardQuery: string | null = null;
  if (queryMatch) {
    const q = queryMatch[0].toLowerCase();
    if (q.includes("spaylater") || q.includes("shopee")) paidCardQuery = "SPayLater";
    else if (q.includes("gopay")) paidCardQuery = "GoPayLater";
    else if (q.includes("kredivo")) paidCardQuery = "Kredivo";
    else if (q.includes("akulaku")) paidCardQuery = "Akulaku";
    else if (q.includes("indodana")) paidCardQuery = "Indodana";
    else if (q.includes("traveloka")) paidCardQuery = "Traveloka PayLater";
    else if (q.includes("tokopedia")) paidCardQuery = "Tokopedia Card";
    else paidCardQuery = queryMatch[0];
  }

  // T2: Nama kartu eksplisit dalam teks tetap dipakai walau belum terdaftar di userCards.
  // Hanya istilah generik polos (cc/visa/mastercard/paylater) yang jatuh ke kartu CC/PL pertama user.
  const GENERIC_CARD_TERMS = new Set(["cc", "visa", "mastercard", "paylater", "kartu kredit", "credit card"]);
  let paidCardId: string;
  if (isCcCardMatch) {
    paidCardId = detectedCard;
  } else if (paidCardQuery && !GENERIC_CARD_TERMS.has(paidCardQuery.toLowerCase())) {
    paidCardId = paidCardQuery;
  } else {
    paidCardId = userCards.find(c => c.category === "Kartu Kredit" || c.category === "PayLater / Limit Kredit")?.id || "SPayLater";
  }

  if (!queryMatch) {
    paidCardQuery = paidCardId;
  }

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
    // Check if user mentioned explicit amount in text (e.g. "bayar tagihan gopaylater 500rb")
    const amountMatch = textLower.match(/\b(\d+(?:[.,]\d+)?\s*(?:jt|juta|rb|ribu|k))\b/i);
    if (amountMatch && (hasObligationKeyword || isExplicitRepaymentPhrase || isBareCardWithAmount)) {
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
