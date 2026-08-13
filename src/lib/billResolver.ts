import { db, getStatementInfo, getActiveInstallmentPlans } from "./db";
import { getFundingSourcesByCategory, CC_PAYLATER_IDS, getDefaultPaymentRuleForInstance } from "./paymentRegistry";
import { UserProfile, PaymentRuleType, MinimumPaymentConfig, FixedInstallmentConfig } from "../types";

export type BillingPeriodIntent = 
  | "CURRENT_DUE" 
  | "NEXT_UPCOMING" 
  | "PREVIOUS_UNPAID" 
  | "EXPLICIT_MONTH" 
  | "EXPLICIT_DUE_DATE" 
  | "UNSPECIFIED";

export type PaymentAmountIntent = 
  | "FULL_OUTSTANDING" 
  | "MINIMUM_DUE" 
  | "USER_SPECIFIED";

export type AmountSource = 
  | "DASHBOARD_REMAINING_AMOUNT_DUE" 
  | "DASHBOARD_MINIMUM_AMOUNT_DUE" 
  | "USER_SPECIFIED" 
  | "UNRESOLVED";

export interface BillResolverInput {
  paidCardId: string;
  billingPeriodIntent?: BillingPeriodIntent;
  explicitBillingMonth?: number; // 1-12
  explicitDueDate?: number;       // epoch timestamp
  referenceDate?: Date;
}

export interface ResolvedBillCandidate {
  billId: string;
  cardId: string;
  cardLabel: string;
  periodLabel: string;
  statementStartDate: number;
  statementEndDate: number;
  dueDate: number;
  totalAmountDue: number;
  totalPaid: number;
  remainingAmountDue: number;
  minimumAmountDue: number;
  paymentRule: PaymentRuleType;
  hasMinimumPaymentOption: boolean;
  installmentConfig?: FixedInstallmentConfig;
  status: "OPEN" | "DUE" | "PARTIALLY_PAID" | "OVERDUE";
}

export interface BillResolutionResult {
  resolutionStatus: "RESOLVED" | "REQUIRES_SELECTION" | "NOT_FOUND";
  selectedBill: ResolvedBillCandidate | null;
  candidateBills: ResolvedBillCandidate[];
  amount: number | null;
  amountSource: AmountSource;
  errorMessage?: string;
}

// ─────────────────────────────────────────────────────────────
// PAYMENT RULES ENGINE (SHARED CORE LOGIC & REVOLVING LOGIC)
// ─────────────────────────────────────────────────────────────

/**
 * Shared Core Implementation: full_due_this_cycle (BASE untuk fixed_installment & pay_full)
 * Sesuai POJK 32/2025 (PayLater/BNPL TIDAK MEMILIKI minimum payment).
 * - Partial payment boleh dicatat, sisa due periode ini tetap ditagih.
 * - Minimum payment = remainingAmountDue (TIDAK ADA OPSI MINIMUM REVOLVING 5%).
 * - Status BELUM_LUNAS / PARTIALLY_PAID sampai sisa due periode ini = 0.
 */
export function calculateFullDueCycleState(
  totalAmountDue: number,
  totalPaid: number
) {
  const remainingAmountDue = Math.max(0, totalAmountDue - totalPaid);
  // PayLater / BNPL TIDAK MEMILIKI Minimum Payment (POJK 32/2025)
  const minimumAmountDue = remainingAmountDue;
  const isFullyPaid = remainingAmountDue === 0;

  return {
    remainingAmountDue,
    minimumAmountDue,
    hasMinimumPaymentOption: false, // UI menyembunyikan tombol 'Bayar Minimum'
    status: isFullyPaid ? ("OPEN" as const) : (totalPaid > 0 ? ("PARTIALLY_PAID" as const) : ("DUE" as const)),
  };
}

/**
 * Rule Logic: minimum_payment (Kartu Kredit / Revolving Credit)
 * Sesuai SE BI 14/17/DASP (Relaksasi BI: 5% atau Rp 50.000 mana lebih besar, s.d. 30 Juni 2026).
 * - Memiliki OPSI MINIMUM PAYMENT.
 * - Partial payment boleh dicatat, sisa tagihan menjadi revolving debt.
 */
export function calculateMinimumPaymentState(
  totalAmountDue: number,
  totalPaid: number,
  config: MinimumPaymentConfig = { minimumPercentage: 0.05, minimumNominal: 50000 }
) {
  const remainingAmountDue = Math.max(0, totalAmountDue - totalPaid);
  
  let minimumAmountDue = 0;
  if (remainingAmountDue > 0) {
    const rawMin = Math.max(config.minimumNominal, Math.round(totalAmountDue * config.minimumPercentage));
    minimumAmountDue = Math.min(remainingAmountDue, rawMin);
  }

  const isFullyPaid = remainingAmountDue === 0;

  return {
    remainingAmountDue,
    minimumAmountDue,
    hasMinimumPaymentOption: true, // UI menampilkan tombol 'Bayar Minimum'
    status: isFullyPaid ? ("OPEN" as const) : (totalPaid > 0 ? ("PARTIALLY_PAID" as const) : ("DUE" as const)),
  };
}

/**
 * Shared Bill Resolver SSOT:
 * Menghitung tagihan Kartu Kredit & PayLater secara presisi dari dashboard data
 * berdasarkan Payment Rule masing-masing akun.
 */
export async function resolveCardBill(input: BillResolverInput): Promise<BillResolutionResult> {
  const { paidCardId, billingPeriodIntent = "CURRENT_DUE", referenceDate = new Date() } = input;

  if (!paidCardId) {
    return {
      resolutionStatus: "NOT_FOUND",
      selectedBill: null,
      candidateBills: [],
      amount: null,
      amountSource: "UNRESOLVED",
      errorMessage: "Pilih kartu kredit atau PayLater terlebih dahulu",
    };
  }

  const profile = (await db.userProfile.get("current")) || ({} as UserProfile);
  const billingCycles = profile.billingCycles || {};

  // Find account instance and retrieve paymentRule (with fallback to provider default suggestion)
  const allInstances = await db.paymentMethods.toArray();
  const matchedInst = allInstances.find((i) => i.id === paidCardId);
  const cardCategory = matchedInst?.category || (paidCardId.toLowerCase().includes("paylater") || paidCardId.toLowerCase().includes("kredivo") || paidCardId.toLowerCase().includes("akulaku") ? "PayLater / Limit Kredit" : "Kartu Kredit");
  const cardLabel = matchedInst ? matchedInst.label : paidCardId;
  const paymentRule: PaymentRuleType = matchedInst?.paymentRule || getDefaultPaymentRuleForInstance(paidCardId, cardCategory);
  const ruleConfig = matchedInst?.paymentRuleConfig;

  // Calculate statement window & due date for referenceDate
  const statementInfo = getStatementInfo(paidCardId, billingCycles, referenceDate);
  const { start, end, due, status: statementStatus } = statementInfo;

  // 1. Regular non-installment purchases in this statement window
  const regularTxs = await db.transactions
    .filter((tx) => {
      if (tx.isInstallment) return false;
      // Pembayaran tagihan kartu ini wajib lolos filter agar bisa mengurangi tagihan
      if (tx.isCcPayment === true && tx.paidCardId === paidCardId) return true;
      if (tx.aiDetails?.fundingSource !== paidCardId) return false;
      if (tx.timestamp < start || tx.timestamp >= end) return false;
      return true;
    })
    .toArray();

  let regularDebt = 0;
  let totalPaid = 0;

  regularTxs.forEach((tx) => {
    if (tx.isCcPayment === true && tx.paidCardId === paidCardId) {
      totalPaid += tx.amount;
    } else if (tx.isCcPayment !== true) {
      regularDebt += tx.amount;
    }
  });

  // 2. Active installment plan commitments for this cycle
  const activePlans = await getActiveInstallmentPlans();
  let installmentDue = 0;
  let activeInstallmentConfig: FixedInstallmentConfig | undefined = undefined;

  activePlans.forEach((plan) => {
    if (plan.cardId !== paidCardId) return;
    if ((plan.paidCycles || 0) < plan.tenor) {
      installmentDue += plan.monthlyAmount || 0;
      if (!activeInstallmentConfig) {
        activeInstallmentConfig = {
          installmentNumber: (plan.paidCycles || 0) + 1,
          totalInstallments: plan.tenor,
          nextDueSchedule: due,
        };
      }
    }
  });

  const totalAmountDue = Math.max(0, regularDebt + installmentDue);

  // 3. Execute Rule Engine Based on Account's paymentRule
  let ruleResult: { remainingAmountDue: number; minimumAmountDue: number; hasMinimumPaymentOption: boolean; status: "OPEN" | "DUE" | "PARTIALLY_PAID" };

  if (paymentRule === "minimum_payment") {
    ruleResult = calculateMinimumPaymentState(totalAmountDue, totalPaid, ruleConfig?.minimumConfig);
  } else {
    // Both fixed_installment and pay_full use shared calculateFullDueCycleState (full_due_this_cycle base)
    ruleResult = calculateFullDueCycleState(totalAmountDue, totalPaid);
  }

  let billStatus: "OPEN" | "DUE" | "PARTIALLY_PAID" | "OVERDUE" = ruleResult.status;
  if (ruleResult.remainingAmountDue > 0 && statementStatus === "overdue") {
    billStatus = "OVERDUE";
  }

  // Formatting period label (e.g. "Periode Jun–Jul 2026")
  const startD = new Date(start);
  const endD = new Date(end);
  const startStr = startD.toLocaleDateString("id-ID", { month: "short" });
  const endStr = endD.toLocaleDateString("id-ID", { month: "short", year: "numeric" });
  const periodLabel = `Periode ${startStr}–${endStr}`;

  const candidate: ResolvedBillCandidate = {
    billId: `bill_${paidCardId.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${startD.getFullYear()}_${startD.getMonth() + 1}`,
    cardId: paidCardId,
    cardLabel,
    periodLabel,
    statementStartDate: start,
    statementEndDate: end,
    dueDate: due,
    totalAmountDue,
    totalPaid,
    remainingAmountDue: ruleResult.remainingAmountDue,
    minimumAmountDue: ruleResult.minimumAmountDue,
    paymentRule,
    hasMinimumPaymentOption: ruleResult.hasMinimumPaymentOption,
    installmentConfig: activeInstallmentConfig || ruleConfig?.installmentConfig,
    status: billStatus,
  };

  if (ruleResult.remainingAmountDue === 0 && totalAmountDue === 0) {
    return {
      resolutionStatus: "NOT_FOUND",
      selectedBill: candidate,
      candidateBills: [candidate],
      amount: 0,
      amountSource: "DASHBOARD_REMAINING_AMOUNT_DUE",
      errorMessage: `Tidak ada tagihan aktif untuk ${cardLabel}`,
    };
  }

  return {
    resolutionStatus: "RESOLVED",
    selectedBill: candidate,
    candidateBills: [candidate],
    amount: ruleResult.remainingAmountDue,
    amountSource: "DASHBOARD_REMAINING_AMOUNT_DUE",
  };
}

/** Generate automatic description for Bill Payment */
export function generateBillPaymentDescription(
  cardLabel: string,
  periodLabel: string,
  intent: PaymentAmountIntent
): string {
  const cleanLabel = cardLabel.replace(/^[^\w\s]+\s*/, "").trim(); // strip leading emoji
  if (intent === "MINIMUM_DUE") {
    return `Pembayaran Minimum ${cleanLabel} - ${periodLabel}`;
  }
  if (intent === "USER_SPECIFIED") {
    return `Pembayaran Sebagian ${cleanLabel} - ${periodLabel}`;
  }
  return `Pelunasan ${cleanLabel} - ${periodLabel}`;
}
