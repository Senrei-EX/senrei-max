import { ParsedTransaction } from "./parser/types";
import { TransactionCategory } from "../types";
import { 
  TransactionDraft, 
  CategoryDraft, 
  PaymentMethodDetailDraft, 
  MerchantChannelDraft,
  MerchantCategoryDraft,
  TenorDraft,
  BillingPeriodIntentDraft,
  PaymentAmountIntentDraft,
  transactionDraftStore
} from "./transactionDraftStore";
import { FundingSourceInstance, DEFAULT_FUNDING_SOURCES } from "./paymentRegistry";

/**
 * Normalizes parser output into a clean, canonical TransactionDraft patch
 * adhering to SSOT mapping rules.
 */
export function mapParserResultToDraftPatch(
  parsed: ParsedTransaction,
  userCards: FundingSourceInstance[] = []
): Partial<TransactionDraft> {
  // 1. Map Category
  let category: any = TransactionCategory.Keinginan;
  const catRaw = String(parsed.category.value || "").toLowerCase();
  if (catRaw === "kebutuhan") category = TransactionCategory.Kebutuhan;
  else if (catRaw === "tabungan") category = TransactionCategory.Tabungan;
  else if (catRaw === "tetap") category = TransactionCategory.Tetap;

  // 2. Map PaymentMethodDetail
  let paymentMethodDetail: PaymentMethodDetailDraft = "QRIS";
  const detailRaw = String(parsed.paymentMethodDetail.value || "").toLowerCase();
  if (detailRaw === "cash") paymentMethodDetail = "Cash";
  else if (detailRaw === "bank transfer") paymentMethodDetail = "Bank Transfer";
  else if (detailRaw === "debit card") paymentMethodDetail = "Debit Card";
  else if (detailRaw === "credit card") paymentMethodDetail = "Credit Card";
  else if (detailRaw === "e-wallet") paymentMethodDetail = "E-Wallet";
  else if (detailRaw === "paylater") paymentMethodDetail = "PayLater";
  else if (detailRaw === "qris") paymentMethodDetail = "QRIS";

  // 3. Resolve FundingSource ID and Display Name
  const rawFunding = String(parsed.fundingSource.value || "BCA");
  const allCards = [...DEFAULT_FUNDING_SOURCES, ...userCards];
  const matchedCard = allCards.find(c =>
    c.id.toLowerCase() === rawFunding.toLowerCase() ||
    c.label.toLowerCase().includes(rawFunding.toLowerCase())
  );

  const fundingSourceId = matchedCard ? matchedCard.id : rawFunding;
  const fundingSourceName = matchedCard ? matchedCard.label : rawFunding;
  const fundingSourceQuery = rawFunding.toLowerCase();

  // 4. Map Merchant Channel & Category
  let merchantChannel: MerchantChannelDraft = "Offline Store";
  const channelRaw = String(parsed.merchantChannel.value || "").toLowerCase();
  if (channelRaw.includes("marketplace")) merchantChannel = "Marketplace";
  else if (channelRaw.includes("online")) merchantChannel = "Online Store / App";
  else if (channelRaw.includes("subscription")) merchantChannel = "Subscription";
  else if (channelRaw.includes("tidak")) merchantChannel = "Tidak Ada";

  let merchantCategory: MerchantCategoryDraft = "Umum";
  const mCatRaw = String(parsed.merchantCategory.value || "").toLowerCase();
  if (mCatRaw.includes("makanan pokok")) merchantCategory = "Makanan Pokok";
  else if (mCatRaw.includes("kopi")) merchantCategory = "Kopi & Cemilan";
  else if (mCatRaw.includes("tagihan")) merchantCategory = "Tagihan Bulanan";
  else if (mCatRaw.includes("investasi")) merchantCategory = "Investasi";
  else if (mCatRaw.includes("cicilan")) merchantCategory = "Cicilan";
  else if (mCatRaw.includes("pakaian") || mCatRaw.includes("fashion")) merchantCategory = "Pakaian & Fashion";
  else if (mCatRaw.includes("belanja")) merchantCategory = "Belanja Harian";
  else if (mCatRaw.includes("transportasi")) merchantCategory = "Transportasi";
  else if (mCatRaw.includes("gaya hidup") || mCatRaw.includes("hiburan")) merchantCategory = "Gaya Hidup";
  else if (mCatRaw.includes("kesehatan")) merchantCategory = "Kesehatan";
  else if (mCatRaw.includes("perawatan")) merchantCategory = "Perawatan Pribadi";
  else if (mCatRaw.includes("pendidikan")) merchantCategory = "Pendidikan";
  else if (mCatRaw.includes("digital")) merchantCategory = "Layanan Digital";
  else if (mCatRaw.includes("elektronik") || mCatRaw.includes("gadget")) merchantCategory = "Elektronik & Gadget";
  else if (mCatRaw.includes("olahraga") || mCatRaw.includes("fitness") || mCatRaw.includes("gym")) merchantCategory = "Olahraga & Fitness";
  else if (mCatRaw.includes("rumah tangga") || mCatRaw.includes("kebersihan")) merchantCategory = "Rumah Tangga & Kebersihan";
  else if (mCatRaw.includes("pulsa") || mCatRaw.includes("data") || mCatRaw.includes("kuota")) merchantCategory = "Pulsa & Data";

  // 5. Map Tenor
  let tenor: TenorDraft = null;
  if (parsed.isInstallment.value && parsed.tenor.value) {
    const tNum = Number(parsed.tenor.value);
    if (tNum === 3) tenor = "3 Bulan";
    else if (tNum === 6) tenor = "6 Bulan";
    else if (tNum === 12) tenor = "12 Bulan";
    else if (tNum === 24) tenor = "24 Bulan";
    else tenor = `${tNum} Bulan` as any;
  }

  // 6. Map CC / PayLater Pelunasan
  const isCcPayment = Boolean(parsed.isCcPayment.value);
  const paidCardId = isCcPayment ? (parsed.paidCardId.value || "SPayLater") : null;
  const paidCardName = paidCardId;
  const paidCardQuery = isCcPayment ? (parsed.paidCardQuery || paidCardId) : null;
  // S7: intent periode tagihan (bulan lalu/tagihan depan) diteruskan ke draft
  const billingPeriodIntent = isCcPayment ? ((parsed.billingPeriodIntent as any) || "CURRENT_DUE") : null;

  return {
    inputMode: "AI_PARSER",
    isCcPayment,
    description: isCcPayment ? null : (parsed.description.value || null),
    amount: parsed.amount.value || null,
    amountSource: parsed.amount.value ? "PARSER_EXTRACTED" : "UNRESOLVED",
    category,
    paymentMethodDetail: isCcPayment ? "Bank Transfer" : paymentMethodDetail,
    fundingSourceId,
    fundingSourceName,
    fundingSourceQuery,
    merchantId: null,
    merchant: isCcPayment ? null : (parsed.merchant.value || null),
    merchantQuery: parsed.merchant.value ? parsed.merchant.value.toLowerCase() : null,
    merchantResolution: parsed.merchant.value ? "PATTERN" : "UNRESOLVED",
    merchantChannel: isCcPayment ? "Tidak Ada" : merchantChannel,
    merchantCategory: isCcPayment ? "Umum" : merchantCategory,
    isInstallment: isCcPayment ? false : Boolean(parsed.isInstallment.value),
    tenor: isCcPayment ? null : tenor,
    paidCardId,
    paidCardName,
    paidCardQuery,
    billingPeriodIntent,
    rawInput: parsed.rawInput,
    parsedTimeMs: parsed.parseTimeMs,
  };
}

/** Atomic application of parser result into draft store */
export function applyParserResultToStore(
  parsed: ParsedTransaction,
  userCards: FundingSourceInstance[] = []
) {
  const patch = mapParserResultToDraftPatch(parsed, userCards);

  if (patch.isCcPayment) {
    transactionDraftStore.switchToBillPaymentMode(patch.paidCardId || undefined);
    transactionDraftStore.patchDraft(patch, "PARSER");
  } else {
    transactionDraftStore.switchToRegularTransactionMode();
    transactionDraftStore.patchDraft(patch, "PARSER");
  }
}
