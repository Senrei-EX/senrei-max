import { useSyncExternalStore } from "react";
import { TransactionCategory, PaymentMethod } from "../types";
import { FundingSourceInstance, DEFAULT_FUNDING_SOURCES } from "./paymentRegistry";
import { ParsedTransaction } from "./parser/types";

export type InputMode = "MANUAL" | "AI_PARSER";

export type AmountSource =
  | "USER_INPUT"
  | "PARSER_EXTRACTED"
  | "DASHBOARD_REMAINING_AMOUNT_DUE"
  | "DASHBOARD_MINIMUM_AMOUNT_DUE"
  | "USER_SPECIFIED"
  | "UNRESOLVED";

export type CategoryDraft =
  | TransactionCategory
  | "kebutuhan"
  | "keinginan"
  | "tabungan"
  | "tetap"
  | "Kebutuhan"
  | "Keinginan"
  | "Tabungan"
  | "Tetap (Tagihan & Langganan)"
  | null;

export type PaymentMethodDetailDraft =
  | "QRIS"
  | "Cash"
  | "Bank Transfer"
  | "Debit Card"
  | "Credit Card"
  | "E-Wallet"
  | "PayLater"
  | null;

export type MerchantResolutionDraft =
  | "EXACT"
  | "ALIAS"
  | "FUZZY"
  | "PATTERN"
  | "USER_INPUT"
  | "UNRESOLVED"
  | null;

export type MerchantChannelDraft =
  | "Offline Store"
  | "Online Store / App"
  | "Marketplace"
  | "Subscription"
  | "Tidak Ada"
  | null;

export type MerchantCategoryDraft =
  | "Makanan Pokok"
  | "Kopi & Cemilan"
  | "Tagihan Bulanan"
  | "Investasi"
  | "Cicilan"
  | "Pakaian & Fashion"
  | "Belanja Harian"
  | "Transportasi"
  | "Gaya Hidup"
  | "Kesehatan"
  | "Perawatan Pribadi"
  | "Pendidikan"
  | "Layanan Digital"
  | "Elektronik & Gadget"
  | "Olahraga & Fitness"
  | "Rumah Tangga & Kebersihan"
  | "Pulsa & Data"
  | "Umum"
  | null;

export type TenorDraft = "3 Bulan" | "6 Bulan" | "12 Bulan" | "24 Bulan" | null;

export type BillingPeriodIntentDraft =
  | "CURRENT_DUE"
  | "CURRENT_OPEN"
  | "NEXT_UPCOMING"
  | "PREVIOUS_UNPAID"
  | "EXPLICIT_MONTH"
  | "EXPLICIT_DUE_DATE"
  | "UNSPECIFIED"
  | null;

export type PaymentAmountIntentDraft =
  | "FULL_OUTSTANDING"
  | "MINIMUM_DUE"
  | "USER_SPECIFIED"
  | null;

export type SubCategoryDraft =
  | "Tabungan Cash"
  | "Investasi / Portofolio"
  | null;

export type InvestmentTypeDraft =
  | "Reksa Dana"
  | "Saham"
  | "Obligasi Negara / SBN"
  | "Emas Fisik / Digital"
  | null;

export type ProvenanceSource =
  | "MANUAL"
  | "PARSER"
  | "RESOLVER"
  | "DEFAULT"
  | "SYSTEM_GENERATED";

export interface TransactionDraft {
  revision: number;
  inputMode: InputMode;

  transactionDate: string; // YYYY-MM-DDTHH:MM (datetime-local)

  isCcPayment: boolean;

  description: string | null;
  amount: number | null;
  amountSource: AmountSource;

  category: CategoryDraft;

  paymentMethodDetail: PaymentMethodDetailDraft;

  fundingSourceId: string | null;
  fundingSourceName: string | null;
  fundingSourceQuery: string | null;

  merchantId: string | null;
  merchant: string | null;
  merchantQuery: string | null;
  merchantResolution: MerchantResolutionDraft;

  merchantChannel: MerchantChannelDraft;
  merchantCategory: MerchantCategoryDraft;

  isInstallment: boolean;
  tenor: TenorDraft;

  paidCardId: string | null;
  paidCardName: string | null;
  paidCardQuery: string | null;

  billingPeriodIntent: BillingPeriodIntentDraft;
  selectedBillId: string | null;

  paymentAmountIntent: PaymentAmountIntentDraft;
  requestedAmount: number | null;

  allocationLink: string | null;
  subCategory: SubCategoryDraft;
  investmentType: InvestmentTypeDraft;

  fieldProvenance: Record<string, ProvenanceSource>;

  needsReview: boolean;
  reviewReasons: string[];

  // Original raw text input if parsed
  rawInput: string | null;
  parsedTimeMs?: number;
}

export function formatDateForDraft(timestamp: number = Date.now()): string {
  const d = new Date(timestamp);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function createInitialDraft(seed?: Partial<TransactionDraft>): TransactionDraft {
  return {
    revision: 1,
    inputMode: "MANUAL",
    transactionDate: formatDateForDraft(),
    isCcPayment: false,
    description: null,
    amount: null,
    amountSource: "UNRESOLVED",
    category: TransactionCategory.Kebutuhan,
    paymentMethodDetail: "QRIS",
    fundingSourceId: "BCA",
    fundingSourceName: "🏦 BCA",
    fundingSourceQuery: null,
    merchantId: null,
    merchant: null,
    merchantQuery: null,
    merchantResolution: "UNRESOLVED",
    merchantChannel: "Offline Store",
    merchantCategory: "Umum",
    isInstallment: false,
    tenor: null,
    paidCardId: null,
    paidCardName: null,
    paidCardQuery: null,
    billingPeriodIntent: null,
    selectedBillId: null,
    paymentAmountIntent: null,
    requestedAmount: null,
    allocationLink: null,
    subCategory: null,
    investmentType: null,
    fieldProvenance: {
      category: "DEFAULT",
      paymentMethodDetail: "DEFAULT",
      fundingSourceId: "DEFAULT",
      merchantChannel: "DEFAULT",
      merchantCategory: "DEFAULT",
    },
    needsReview: false,
    reviewReasons: [],
    rawInput: null,
    ...seed,
  };
}

// Store listeners and state
let currentDraft: TransactionDraft = createInitialDraft();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export const transactionDraftStore = {
  getSnapshot(): TransactionDraft {
    return currentDraft;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  initializeDraft(seed?: Partial<TransactionDraft>) {
    currentDraft = createInitialDraft(seed);
    notify();
  },

  patchDraft(
    patch: Partial<TransactionDraft>,
    source: ProvenanceSource = "MANUAL"
  ) {
    const nextProv = { ...currentDraft.fieldProvenance };
    Object.keys(patch).forEach((key) => {
      nextProv[key] = source;
    });

    currentDraft = {
      ...currentDraft,
      ...patch,
      revision: currentDraft.revision + 1,
      fieldProvenance: nextProv,
    };
    notify();
  },

  setField<K extends keyof TransactionDraft>(
    field: K,
    value: TransactionDraft[K],
    source: ProvenanceSource = "MANUAL"
  ) {
    currentDraft = {
      ...currentDraft,
      [field]: value,
      revision: currentDraft.revision + 1,
      fieldProvenance: {
        ...currentDraft.fieldProvenance,
        [field as string]: source,
      },
    };
    notify();
  },

  switchToBillPaymentMode(cardId?: string) {
    const targetCardId = cardId || currentDraft.paidCardId || "SPayLater";
    currentDraft = {
      ...currentDraft,
      revision: currentDraft.revision + 1,
      isCcPayment: true,
      paidCardId: targetCardId,
      paidCardName: targetCardId,
      paidCardQuery: targetCardId.toLowerCase(),
      merchant: null,
      merchantId: null,
      merchantQuery: null,
      merchantChannel: "Tidak Ada",
      merchantCategory: "Umum",
      isInstallment: false,
      tenor: null,
      description: null,
      amount: null,
      amountSource: "UNRESOLVED",
      selectedBillId: null,
      category: TransactionCategory.Kebutuhan,
      paymentMethodDetail: "Bank Transfer",
      fieldProvenance: {
        ...currentDraft.fieldProvenance,
        isCcPayment: "MANUAL",
        paidCardId: "MANUAL",
        merchant: "SYSTEM_GENERATED",
        isInstallment: "SYSTEM_GENERATED",
      },
    };
    notify();
  },

  switchToRegularTransactionMode() {
    currentDraft = {
      ...currentDraft,
      revision: currentDraft.revision + 1,
      isCcPayment: false,
      paidCardId: null,
      paidCardName: null,
      paidCardQuery: null,
      selectedBillId: null,
      billingPeriodIntent: null,
      paymentAmountIntent: null,
      requestedAmount: null,
      amountSource: "UNRESOLVED",
      paymentMethodDetail: currentDraft.paymentMethodDetail || "QRIS",
      fundingSourceId: currentDraft.fundingSourceId || "BCA",
      fieldProvenance: {
        ...currentDraft.fieldProvenance,
        isCcPayment: "MANUAL",
        paidCardId: "SYSTEM_GENERATED",
      },
    };
    notify();
  },

  applyBillResolution(res: {
    status: string;
    paidCardId?: string;
    paidCardName?: string;
    selectedBillId?: string;
    remainingAmountDue?: number;
    minimumAmountDue?: number;
    periodLabel?: string;
    intent?: PaymentAmountIntentDraft;
    requestRevision?: number;
  }) {
    if (res.requestRevision && res.requestRevision !== currentDraft.revision) {
      // Stale update protection!
      console.warn(`[DraftStore] Ignored stale bill resolution revision ${res.requestRevision} (current: ${currentDraft.revision})`);
      return;
    }

    let nextAmount = currentDraft.amount;
    let nextAmountSource = currentDraft.amountSource;

    const intent = res.intent || currentDraft.paymentAmountIntent || "FULL_OUTSTANDING";
    if (res.status === "RESOLVED" && res.remainingAmountDue !== undefined) {
      if (intent === "FULL_OUTSTANDING") {
        nextAmount = res.remainingAmountDue;
        nextAmountSource = "DASHBOARD_REMAINING_AMOUNT_DUE";
      } else if (intent === "MINIMUM_DUE" && res.minimumAmountDue !== undefined) {
        nextAmount = res.minimumAmountDue;
        nextAmountSource = "DASHBOARD_MINIMUM_AMOUNT_DUE";
      } else if (intent === "USER_SPECIFIED") {
        nextAmount = currentDraft.requestedAmount || currentDraft.amount || 0;
        nextAmountSource = "USER_SPECIFIED";
      }
    }

    currentDraft = {
      ...currentDraft,
      revision: currentDraft.revision + 1,
      paidCardId: res.paidCardId || currentDraft.paidCardId,
      paidCardName: res.paidCardName || currentDraft.paidCardName,
      selectedBillId: res.selectedBillId || null,
      amount: nextAmount,
      amountSource: nextAmountSource,
      paymentAmountIntent: intent,
    };
    notify();
  },

  resetDraft() {
    currentDraft = createInitialDraft();
    notify();
  },
};

/** React Hook for component binding */
export function useTransactionDraft(): TransactionDraft {
  return useSyncExternalStore(
    transactionDraftStore.subscribe,
    transactionDraftStore.getSnapshot,
    transactionDraftStore.getSnapshot
  );
}
