import { Transaction, TransactionCategory } from "../types";

export interface CycleInfo {
  cycleDay: number;
  totalDays: number;
}

/**
 * Menghitung hari ke berapa dalam siklus billing serta total hari siklus
 * berdasarkan cycleStartDay (default 1 = kalender).
 */
export function getCycleInfo(today: Date, cycleStartDay: number = 1): CycleInfo {
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();

  // Jika hari ini SEBELUM cycleStartDay, berarti masih siklus bulan lalu
  let cycleStartMonth = day >= cycleStartDay ? month : month - 1;
  let cycleStartYear = year;
  if (cycleStartMonth < 0) {
    cycleStartMonth = 11;
    cycleStartYear--;
  }

  // Clamp ke jumlah hari maksimal bulan tersebut (antisipasi tgl 31 di bulan 28 hari)
  const clampedStartDay = Math.min(cycleStartDay, new Date(cycleStartYear, cycleStartMonth + 1, 0).getDate());
  const clampedEndDay = Math.min(cycleStartDay, new Date(cycleStartYear, cycleStartMonth + 2, 0).getDate());
  const cycleStart = new Date(cycleStartYear, cycleStartMonth, clampedStartDay);
  const cycleEnd = new Date(cycleStartYear, cycleStartMonth + 1, clampedEndDay);
  
  const totalDays = Math.round((cycleEnd.getTime() - cycleStart.getTime()) / (1000 * 60 * 60 * 24));
  const cycleDay = Math.round((today.getTime() - cycleStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  return {
    cycleDay: Math.max(1, Math.min(cycleDay, totalDays)),
    totalDays,
  };
}

/**
 * Menghitung batas harian berdasarkan profil user.
 * Fixed monthly costs dipotong dari alokasi Kebutuhan (50%).
 */
export function calculateDailyBudget(
  incomeMonthly: number,
  totalDays: number,
  fixedMonthlyCosts: number = 0,
  monthlySavingsContribution?: number
): number {
  if (incomeMonthly <= 0 || totalDays <= 0) return 0;
  
  // Default to 20% of income if not explicitly set
  const savingsPortion = monthlySavingsContribution !== undefined 
    ? monthlySavingsContribution 
    : incomeMonthly * 0.2;

  const remainingVariable = Math.max(0, incomeMonthly - savingsPortion - fixedMonthlyCosts);
  return Math.round(remainingVariable / totalDays);
}

export interface DailyBudgetResult {
  spentToday: number;
  dailyMax: number;
  status: "AMAN" | "PERLU DIREM" | "KELEBIHAN";
  spentKebutuhanToday: number;
  spentKeinginanToday: number;
}

export interface CategoryBreakdown {
  kebutuhan: number;
  keinginan: number;
}

/**
 * Menghitung ringkasan pengeluaran harian berjalan.
 */
export function computeDailySpendingSummary(
  incomeMonthly: number,
  totalDays: number,
  transactions: Transaction[],
  today: Date = new Date(),
  fixedMonthlyCosts: number = 0,
  monthlySavingsContribution?: number
): DailyBudgetResult & { breakdown: CategoryBreakdown } {
  const startOfToday = new Date(today);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTodayTime = startOfToday.getTime();

  let spentKebutuhanToday = 0;
  let spentKeinginanToday = 0;

  const CC_PAYLATER_IDS = [
    "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB",
    "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana",
    "Traveloka PayLater", "OVO PayLater"
  ];

  transactions.forEach((tx) => {
    // Hanya hitung transaksi hari ini yang bukan merupakan pembayaran tagihan CC/PayLater
    // dan bukan fixed expense (jika ada flag pengecualian)
    if (tx.timestamp >= startOfTodayTime && !tx.isFixedExpense && !tx.isCcPayment) {
      const isCardFunding = CC_PAYLATER_IDS.includes(tx.aiDetails?.fundingSource || "");
      const isCcOrPaylater = tx.paymentMethod === "BNPL" || 
                             tx.paymentMethod === "pinjol" || 
                             tx.aiDetails?.paymentMethodDetail === "Credit Card" || 
                             tx.aiDetails?.paymentMethodDetail === "PayLater" ||
                             isCardFunding;

      // Belanja pakai CC/PayLater tidak langsung memotong disposable cash hari ini, kecuali berupa cicilan
      const countsInCashBudget = !isCcOrPaylater || tx.isInstallment === true;

      if (countsInCashBudget) {
        if (tx.category === TransactionCategory.Kebutuhan) {
          spentKebutuhanToday += tx.amount;
        } else if (tx.category === TransactionCategory.Keinginan) {
          spentKeinginanToday += tx.amount;
        }
      }
    }
  });

  const spentToday = spentKebutuhanToday + spentKeinginanToday;
  const dailyMax = calculateDailyBudget(incomeMonthly, totalDays, fixedMonthlyCosts, monthlySavingsContribution);

  let status: "AMAN" | "PERLU DIREM" | "KELEBIHAN" = "AMAN";
  if (spentToday > dailyMax) {
    status = "KELEBIHAN";
  } else if (spentToday > dailyMax * 0.75) {
    status = "PERLU DIREM";
  }

  return {
    spentToday,
    dailyMax,
    status,
    spentKebutuhanToday,
    spentKeinginanToday,
    breakdown: {
      kebutuhan: spentKebutuhanToday,
      keinginan: spentKeinginanToday,
    },
  };
}

/**
 * Menghitung status batas harian.
 */
export function getDailyStatus(spentToday: number, dailyMax: number): "AMAN" | "PERLU DIREM" | "KELEBIHAN" {
  if (spentToday > dailyMax) return "KELEBIHAN";
  if (spentToday > dailyMax * 0.75) return "PERLU DIREM";
  return "AMAN";
}

/**
 * Menghitung kelas style dari status batas harian.
 */
export function getStatusStyle(status: "AMAN" | "PERLU DIREM" | "KELEBIHAN"): { textClass: string; bgClass: string } {
  if (status === "KELEBIHAN") {
    return { textClass: "text-rose-600", bgClass: "bg-rose-50 border-rose-100" };
  } else if (status === "PERLU DIREM") {
    return { textClass: "text-amber-700", bgClass: "bg-amber-50 border-amber-100" };
  } else {
    return { textClass: "text-emerald-800", bgClass: "bg-emerald-50 border-emerald-100" };
  }
}

/**
 * Menghitung tanggal jatuh tempo tagihan CC/PayLater dinamis.
 */
export function getDueDate(
  txDate: Date,
  fundingSourceId: string,
  billingCycles: Record<string, { statementDay: number; dueDay: number }> = {}
): Date {
  const cycle = billingCycles[fundingSourceId];
  if (!cycle) {
    // Default 30 hari ke depan
    return new Date(txDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  }

  const { statementDay, dueDay } = cycle;
  const d = new Date(txDate);
  const year = d.getFullYear();
  const month = d.getMonth();
  const date = d.getDate();

  // Kredivo / Same date next month (0)
  if (statementDay === 0 || dueDay === 0) {
    return new Date(year, month + 1, date);
  }

  // Cari kapan statement bulan ini/depan terbit
  let stmtMonth = month;
  let stmtYear = year;
  if (date >= statementDay) {
    stmtMonth++;
    if (stmtMonth > 11) {
      stmtMonth = 0;
      stmtYear++;
    }
  }

  // Hitung jatuh tempo
  let dueMonth = stmtMonth;
  let dueYear = stmtYear;
  if (dueDay < statementDay) {
    dueMonth++;
    if (dueMonth > 11) {
      dueMonth = 0;
      dueYear++;
    }
  }

  const maxDays = new Date(dueYear, dueMonth + 1, 0).getDate();
  const finalDueDay = Math.min(dueDay, maxDays);

  return new Date(dueYear, dueMonth, finalDueDay);
}
