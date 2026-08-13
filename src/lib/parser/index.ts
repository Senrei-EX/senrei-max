import { ParsedTransaction, ParserContext } from "./types";
import { extractAmount } from "./amount";
import { classifyCategory } from "./category";
import { detectPaymentMethod } from "./payment";
import { resolveFundingSource } from "./funding";
import { detectMerchant } from "./merchant";
import { sanitizeDescription } from "./description";
import { detectSavingsIntent } from "./savings";
import { detectCCPayment } from "./ccPayment";
import { detectInstallment } from "./installment";
import { detectSubscription } from "./subscription";
import { detectBillPayment } from "./billPayment";
import { calculateConfidence } from "./confidence";

export * from "./types";

export function parseTransaction(text: string, ctx: ParserContext = {}): ParsedTransaction {
  const startTime = performance.now();
  const rawInput = text.trim();
  const textLower = rawInput.toLowerCase();

  // 1. Check direct override memory if exists
  if (ctx.overrides && ctx.overrides.has(rawInput)) {
    const o = ctx.overrides.get(rawInput);
    const amountVal = o.amount || 15000;
    const catVal = o.category || "kebutuhan";
    return {
      amount: { value: amountVal, reason: "Berdasarkan memori koreksi pengguna", confidence: 1.0 },
      category: { value: catVal, reason: "Berdasarkan memori koreksi pengguna", confidence: 1.0 },
      description: { value: o.description || rawInput, reason: "Berdasarkan memori koreksi pengguna", confidence: 1.0 },
      paymentMethod: { value: o.paymentMethod || "QRIS", reason: "Berdasarkan memori koreksi pengguna", confidence: 1.0 },
      paymentMethodDetail: { value: "QRIS", reason: "Memori pengguna", confidence: 1.0 },
      fundingSource: { value: "Cash Wallet", reason: "Memori pengguna", confidence: 1.0 },
      merchantChannel: { value: null, reason: "Memori pengguna", confidence: 1.0 },
      merchantCategory: { value: "Umum", reason: "Memori pengguna", confidence: 1.0 },
      merchant: { value: null, reason: "Memori pengguna", confidence: 1.0 },
      location: { value: null, reason: "Memori pengguna", confidence: 1.0 },
      activity: { value: "Beli", reason: "Memori pengguna", confidence: 1.0 },
      stageLink: { value: o.stageLink || null, reason: "Memori pengguna", confidence: 1.0 },
      subCategory: { value: o.subCategory || null, reason: "Memori pengguna", confidence: 1.0 },
      investmentType: { value: o.investmentType || null, reason: "Memori pengguna", confidence: 1.0 },
      isFixedExpense: { value: o.isFixedExpense || false, reason: "Memori pengguna", confidence: 1.0 },
      isInstallment: { value: false, reason: "Memori pengguna", confidence: 1.0 },
      tenor: { value: undefined, reason: "Memori pengguna", confidence: 1.0 },
      isCcPayment: { value: false, reason: "Memori pengguna", confidence: 1.0 },
      paidCardId: { value: undefined, reason: "Memori pengguna", confidence: 1.0 },
      isBillPayment: { value: false, reason: "Memori pengguna", confidence: 1.0 },
      billType: { value: null, reason: "Memori pengguna", confidence: 1.0 },
      billingPeriodIntent: null,
      paymentAmountIntent: null,
      rawInput,
      parseTimeMs: Math.round(performance.now() - startTime),
    };
  }

  // 2. Amount Extraction
  const amountRes = extractAmount(textLower);

  // 3. Subscription & CC Payment & Bill Payment & Installment Checks
  const subRes = detectSubscription(textLower, ctx.userSubs);
  const ccRes = detectCCPayment(textLower, subRes.isSubscription.value, ctx.userCards);
  const billRes = detectBillPayment(textLower, ccRes.isCcPayment.value);
  const instRes = detectInstallment(textLower, subRes.isSubscription.value, ccRes.isCcPayment.value);

  // 4. Category Classification
  const catRes = classifyCategory(
    textLower,
    amountRes.amount.value,
    subRes.isSubscription.value,
    ccRes.isCcPayment.value,
    instRes.isInstallment.value
  );

  // 5. Funding Source Resolution
  const fundingRes = resolveFundingSource(rawInput, ctx.userCards, ctx.preferredFunding, {
    isCcPayment: ccRes.isCcPayment.value,
    paidCardId: ccRes.paidCardId.value,
  });

  // 6. Payment Method Resolution
  const paymentRes = detectPaymentMethod(textLower, fundingRes.value, subRes.isSubscription.value, ctx.userCards);

  // 7. Merchant & Channel Resolution
  const merchantRes = detectMerchant(textLower, subRes.isSubscription.value, ctx.userSubs, ctx.learnedMerchants);

  // 8. Description & Item Sanitization
  const descRes = sanitizeDescription(
    rawInput,
    catRes.category.value,
    amountRes.rawMatch,
    merchantRes.merchant.value,
    merchantRes.location.value,
    ccRes.isCcPayment.value,
    ccRes.paidCardId.value
  );

  // 9. Savings Intent Resolution
  const savingsRes = detectSavingsIntent(textLower, catRes.category.value);

  // 10. Fixed Expense Flag
  const isFixed = catRes.category.value !== "tabungan" && (
    subRes.isSubscription.value ||
    ccRes.isCcPayment.value ||
    billRes.isBillPayment.value ||
    /\b(?:kos|sewa|kontrakan|listrik|pln|pdam|wifi|indihome|internet|laundry|spp)\b/i.test(textLower)
  );

  // When isCcPayment is true, merchant must be null, and installment options disabled
  if (ccRes.isCcPayment.value) {
    merchantRes.merchant.value = null;
    merchantRes.merchant.reason = "Merchant kosong untuk pelunasan tagihan";
    instRes.isInstallment.value = false;
    instRes.tenor.value = undefined;
  } else {
    ccRes.paidCardId.value = undefined;
  }

  const endTime = performance.now();

  const confidence = calculateConfidence(
    {
      amount: amountRes.amount,
      category: catRes.category,
      description: descRes.description,
      merchant: merchantRes.merchant,
    } as any,
    rawInput
  );

  return {
    amount: amountRes.amount,
    category: catRes.category,
    description: descRes.description,
    paymentMethod: paymentRes.paymentMethod,
    paymentMethodDetail: paymentRes.paymentMethodDetail,
    fundingSource: fundingRes,
    merchantChannel: merchantRes.merchantChannel,
    merchantCategory: merchantRes.merchantCategory,
    merchant: merchantRes.merchant,
    location: merchantRes.location,
    activity: descRes.activity,
    stageLink: savingsRes.stageLink,
    subCategory: savingsRes.subCategory,
    investmentType: savingsRes.investmentType,
    isFixedExpense: {
      value: isFixed,
      reason: isFixed ? "Terdeteksi pos rutin berulang (Fixed Expense)" : "Bukan pos rutin berulang",
      confidence: isFixed ? 0.95 : 1.0,
    },
    isInstallment: instRes.isInstallment,
    tenor: instRes.tenor,
    isCcPayment: ccRes.isCcPayment,
    paidCardId: ccRes.paidCardId,
    // S7: terusan intent periode tagihan dari deteksi CC → draft → resolver
    billingPeriodIntent: ccRes.billingPeriodIntent || null,
    paymentAmountIntent: ccRes.paymentAmountIntent || null,
    isBillPayment: billRes.isBillPayment,
    billType: billRes.billType,
    confidence,
    rawInput,
    parseTimeMs: Math.round((endTime - startTime) * 100) / 100,
  };
}

/**
 * Backward compatibility wrapper matching old fallbackLocalParser signature
 */
export async function fallbackLocalParser(text: string) {
  try {
    const parsed = parseTransaction(text);
    return {
      amount: parsed.amount.value,
      category: parsed.category.value,
      description: parsed.description.value,
      paymentMethod: parsed.paymentMethod.value,
      stageLink: parsed.stageLink.value,
      subCategory: parsed.subCategory.value,
      investmentType: parsed.investmentType.value,
      isFixedExpense: parsed.isFixedExpense.value,
      isInstallment: parsed.isInstallment.value ? true : undefined,
      tenor: parsed.tenor.value,
      isCcPayment: parsed.isCcPayment.value ? true : undefined,
      paidCardId: parsed.paidCardId.value,
      isBillPayment: parsed.isBillPayment.value ? true : undefined,
      billType: parsed.billType.value || undefined,
      aiDetails: {
        activity: parsed.activity.value,
        item: parsed.description.value,
        location: parsed.location.value,
        explanation: parsed.category.reason,
        paymentMethodDetail: parsed.paymentMethodDetail.value,
        fundingSource: parsed.fundingSource.value,
        merchantChannel: parsed.merchantChannel.value,
        merchant: parsed.merchant.value,
        merchantCategory: parsed.merchantCategory.value,
        isBillPayment: parsed.isBillPayment.value,
        billType: parsed.billType.value || undefined,
        resolvedBy: "local-confident" as const,
        merchantResolution: (parsed as any).merchantResolution,
      },
      isFallback: true,
    };
  } catch (err) {
    console.error("[fallbackLocalParser] Error during parsing, returning safe fallback:", err);
    return {
      amount: 0,
      category: "keinginan" as const,
      description: text || "",
      paymentMethod: "E-Wallet",
      aiDetails: {
        activity: "Makan & Minum",
        item: text || "",
        location: null,
        explanation: "Fallback lokal darurat",
        paymentMethodDetail: "E-Wallet",
        fundingSource: "Cash Wallet",
        merchantChannel: "Offline Store",
        merchant: null,
        merchantCategory: "Umum",
        resolvedBy: "local-fallback" as const,
      },
      isFallback: true,
    };
  }
}
