import { db, getStatementInfo, getActiveInstallmentPlans } from "./db";
import { getFundingSourcesByCategory, CC_PAYLATER_IDS } from "./paymentRegistry";
import { UserProfile } from "../types";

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

/**
 * Shared Bill Resolver SSOT:
 * Menghitung tagihan Kartu Kredit & PayLater secara presisi dari dashboard data:
 * - Belanja reguler non-cicilan di window statement -> regularDebt
 * - Porsi angsuran bulanan dari installmentPlans aktif -> installmentDue
 * - Pembayaran tagihan yang sudah dilakukan -> totalPaid
 * - Sisa tagihan jatuh tempo -> remainingAmountDue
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
  const cycleConfig = billingCycles[paidCardId] || { statementDay: 15, dueDay: 25 };

  // Calculate statement window & due date for referenceDate
  const statementInfo = getStatementInfo(paidCardId, billingCycles, referenceDate);
  const { start, end, due, status: statementStatus } = statementInfo;

  // 1. Regular non-installment purchases in this statement window
  const regularTxs = await db.transactions
    .filter((tx) => {
      if (tx.isInstallment) return false;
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

  activePlans.forEach((plan) => {
    if (plan.cardId !== paidCardId) return;
    // Porsi angsuran bulanan yang masuk ke tagihan periode ini
    if ((plan.paidCycles || 0) < plan.tenor) {
      installmentDue += plan.monthlyAmount || 0;
    }
  });

  const totalAmountDue = Math.max(0, regularDebt + installmentDue);
  const remainingAmountDue = Math.max(0, totalAmountDue - totalPaid);

  // Minimum amount due: 10% dari total, min 50.000, atau sisa tagihan jika lebih kecil
  let minimumAmountDue = Math.min(
    remainingAmountDue,
    Math.max(50000, Math.round(totalAmountDue * 0.10))
  );
  if (remainingAmountDue === 0) minimumAmountDue = 0;

  // Formatting period label (e.g. "Periode Jun–Jul 2026")
  const startD = new Date(start);
  const endD = new Date(end);
  const startStr = startD.toLocaleDateString("id-ID", { month: "short" });
  const endStr = endD.toLocaleDateString("id-ID", { month: "short", year: "numeric" });
  const periodLabel = `Periode ${startStr}–${endStr}`;

  // Find card label
  const allInstances = await db.paymentMethods.toArray();
  const matchedInst = allInstances.find((i) => i.id === paidCardId);
  const cardLabel = matchedInst ? matchedInst.label : paidCardId;

  let billStatus: "OPEN" | "DUE" | "PARTIALLY_PAID" | "OVERDUE" = "DUE";
  if (remainingAmountDue === 0) {
    // Fully paid
    billStatus = "OPEN";
  } else if (statementStatus === "overdue") {
    billStatus = "OVERDUE";
  } else if (totalPaid > 0) {
    billStatus = "PARTIALLY_PAID";
  }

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
    remainingAmountDue,
    minimumAmountDue,
    status: billStatus,
  };

  if (remainingAmountDue === 0 && totalAmountDue === 0) {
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
    amount: remainingAmountDue,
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
