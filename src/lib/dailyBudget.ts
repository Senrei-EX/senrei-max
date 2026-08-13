import { CC_PAYLATER_IDS, isCcOrPaylaterSource } from "./paymentRegistry";
import { Transaction, TransactionCategory, PaymentMethod, UserProfile, DailyBudgetMode } from "../types";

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
 * Menghitung tanggal mulai siklus berjalan untuk suatu tanggal.
 */
export function getCycleStartDate(date: Date, cycleStartDay: number = 1): Date {
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  let cycleStartMonth = day >= cycleStartDay ? month : month - 1;
  let cycleStartYear = year;
  if (cycleStartMonth < 0) {
    cycleStartMonth = 11;
    cycleStartYear--;
  }

  const clampedStartDay = Math.min(cycleStartDay, new Date(cycleStartYear, cycleStartMonth + 1, 0).getDate());
  const start = new Date(cycleStartYear, cycleStartMonth, clampedStartDay);
  start.setHours(0, 0, 0, 0);
  return start;
}

/**
 * Memeriksa apakah dua tanggal berada di dalam siklus yang sama.
 */
export function isSameCycle(dateA: Date, dateB: Date, cycleStartDay: number = 1): boolean {
  const startA = getCycleStartDate(dateA, cycleStartDay);
  const startB = getCycleStartDate(dateB, cycleStartDay);
  return startA.getTime() === startB.getTime();
}

/**
 * Menghitung batas harian berdasarkan profil user.
 * Urutan: kurangi tabungan -> kurangi fixed_rent_amount (kos only) ->
 * kurangi buffer -> split 62.5/37.5 sisanya.
 * fixed_rent_amount & buffer_ratio STATIS sepanjang siklus.
 */
export function calculateDailyBudget(
  incomeMonthly: number,
  totalDays: number,
  fixedRentAmount: number = 0,
  monthlySavingsContribution?: number,
  bufferRatio: number = 0.10,
  onboardingRemainingCash?: number | null,
  onboardingCycleDay?: number,
  isFirstCyclePartial?: boolean
): number {
  if (isFirstCyclePartial && onboardingRemainingCash !== undefined && onboardingRemainingCash !== null && onboardingCycleDay !== undefined) {
    const effectiveLength = totalDays - onboardingCycleDay + 1;
    if (effectiveLength <= 0) return 0;

    // Opsi 1: basis = sisa semua uang pas onboard (SUDAH bersih kos yang lewat).
    // Buffer 10% dari SISA (dinamis). Tabungan = nominal slider / basis.
    const basis = onboardingRemainingCash || 0;
    const partialBuffer = Math.round(basis * bufferRatio);   // 200rb dari 2jt (10% sisa)
    const budgetBersih = Math.max(0, basis - partialBuffer);
    // monthlySavingsContribution = nominal (misal 800rb dari slider 10% × 8jt).
    // Bagi dengan incomeMonthly (gaji penuh), BUKAN basis (sisa partial).
    const tabPct = (monthlySavingsContribution !== undefined && monthlySavingsContribution > 0)
      ? Math.min(1, monthlySavingsContribution / Math.max(1, incomeMonthly))
      : 0.20;
    const partialSavings = Math.round(budgetBersih * tabPct);
    const spendable = Math.max(0, basis - partialBuffer - partialSavings);
    return Math.round(spendable / effectiveLength);
  }

  if (incomeMonthly <= 0 || totalDays <= 0) return 0;
  
  // Model 50/30/20 DINAMIS dari BUDGET BERSIH. Buffer 10% gross, Tabungan % slider.
  const buffer = Math.round(incomeMonthly * bufferRatio); // 10% dari gross
  const budgetBersih = Math.max(0, incomeMonthly - fixedRentAmount - buffer);
  const tabPct = (monthlySavingsContribution !== undefined && monthlySavingsContribution > 0)
    ? Math.min(1, monthlySavingsContribution / Math.max(1, incomeMonthly))
    : 0.20;
  const savingsPortion = Math.round(budgetBersih * tabPct); // % dari slider
  const spendable = Math.max(0, budgetBersih - savingsPortion);
  return Math.round(spendable / totalDays);
}

export interface DefaultBudgetPlan {
  incomeMonthly: number;
  needsAllocation: number;     // 50% Kebutuhan
  wantsAllocation: number;     // 30% Keinginan
  savingsAllocation: number;   // 20% Tabungan
  emergencyFundTarget: number; // 3x pengeluaran pokok
  dailyMax: number;
}

export function calculateDefaultBudgetPlan(incomeMonthly: number, fixedRentAmount: number = 0): DefaultBudgetPlan {
  const needs = Math.round(incomeMonthly * 0.5);
  const wants = Math.round(incomeMonthly * 0.3);
  const savings = Math.round(incomeMonthly * 0.2);
  const emergencyTarget = Math.round(3 * (incomeMonthly - savings) * 0.625);
  const dailyMax = calculateDailyBudget(incomeMonthly, 30, fixedRentAmount, savings);

  return {
    incomeMonthly,
    needsAllocation: needs,
    wantsAllocation: wants,
    savingsAllocation: savings,
    emergencyFundTarget: emergencyTarget,
    dailyMax,
  };
}

export interface DailyBudgetResult {
  spentToday: number; // total_today = Pokok + Jajan + Tetap
  paceToday: number; // pace_today = Pokok + Jajan
  dailyMax: number;
  status: "Aman" | "Nyaris" | "Over";
  spentKebutuhanToday: number;
  spentKeinginanToday: number;
  spentTetapToday: number;
  directToday: number;     // cash/debit/qris langsung
  ccPaylaterToday: number; // CC/PayLater (cicilan + non-cicilan) full di hari ini
  ccPaylaterUnpaid: number; // portion CC/PL non-cicilan yg belum cair (tagihan)
  cashOutToday: number;     // uang benar-benar keluar hari ini
}

export interface CategoryBreakdown {
  kebutuhan: number;
  keinginan: number;
  tetap: number;
}

/**
 * Menghitung ringkasan pengeluaran harian berjalan.
 */
export function computeDailySpendingSummary(
  incomeMonthly: number,
  totalDays: number,
  transactions: Transaction[],
  today: Date = new Date(),
  fixedRentAmount: number = 0,
  monthlySavingsContribution?: number,
  bufferRatio: number = 0.10,
  onboardingRemainingCash?: number | null,
  onboardingCycleDay?: number,
  isFirstCyclePartial?: boolean,
  profile?: Partial<UserProfile>
): DailyBudgetResult & { breakdown: CategoryBreakdown } {
  const startOfToday = new Date(today);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfTodayTime = startOfToday.getTime();
  
  const endOfToday = new Date(today);
  endOfToday.setHours(23, 59, 59, 999);
  const endOfTodayTime = endOfToday.getTime();

  let spentKebutuhanToday = 0;
  let spentKeinginanToday = 0;
  let spentTetapToday = 0;

  // Accrual vs cash-flow split
  let directToday = 0;        // cash / debit / qris (langsung)
  let ccPaylaterToday = 0;    // CC / PayLater (cicilan + non-cicilan, full di hari jatuh tempo masing-masing)
  let ccPaylaterUnpaid = 0;   // portion CC/PL non-cicilan yg BELUM cair (belum dibayar tagihannya)
  let cashOutToday = 0;       // uang benar-benar keluar: direct + debt_payment + cicilan yg cair hari ini

  transactions.forEach((tx) => {
    const isToday = tx.timestamp >= startOfTodayTime && tx.timestamp <= endOfTodayTime;
    if (!isToday) return;

    // Skip tabungan — savings are not spending
    if (tx.category === TransactionCategory.Tabungan) return;

    const isCardFunding = isCcOrPaylaterSource(tx.aiDetails?.fundingSource);
    const isCcOrPaylater = tx.paymentMethod === PaymentMethod.BNPL || 
                           tx.paymentMethod === PaymentMethod.Pinjol ||
                           tx.aiDetails?.paymentMethodDetail === "Credit Card" || 
                           tx.aiDetails?.paymentMethodDetail === "PayLater" ||
                           isCardFunding;

    if (tx.isFixedExpense) {
      spentTetapToday += tx.amount;
    } else {
      if (tx.category === TransactionCategory.Kebutuhan) spentKebutuhanToday += tx.amount;
      else if (tx.category === TransactionCategory.Keinginan) spentKeinginanToday += tx.amount;
    }

    if (isCcOrPaylater) {
      ccPaylaterToday += tx.amount;
      if (!tx.isCcPayment) {
        ccPaylaterUnpaid += tx.amount;
      }
    } else {
      directToday += tx.amount;
    }

    cashOutToday += tx.amount;
  });

  const spentToday = spentKebutuhanToday + spentKeinginanToday + spentTetapToday;
  const paceToday = spentToday;
  const baseDailyMax = calculateDailyBudget(
    incomeMonthly,
    totalDays,
    fixedRentAmount,
    monthlySavingsContribution,
    bufferRatio,
    onboardingRemainingCash,
    onboardingCycleDay,
    isFirstCyclePartial
  );
  const dailyMax = getDailyMaxForDate(today, baseDailyMax, profile);

  let status: "Aman" | "Nyaris" | "Over" = "Aman";
  if (spentToday > dailyMax) {
    status = "Over";
  } else if (spentToday > dailyMax * 0.75) {
    status = "Nyaris";
  }

  return {
    spentToday,
    paceToday,
    dailyMax,
    status,
    spentKebutuhanToday,
    spentKeinginanToday,
    spentTetapToday,
    directToday,
    ccPaylaterToday,
    ccPaylaterUnpaid,
    cashOutToday,
    breakdown: {
      kebutuhan: spentKebutuhanToday,
      keinginan: spentKeinginanToday,
      tetap: spentTetapToday
    },
  };
}

/**
 * Menghitung status batas harian.
 */
export function getDailyStatus(spentToday: number, dailyMax: number): "Aman" | "Nyaris" | "Over" {
  if (spentToday > dailyMax) return "Over";
  if (spentToday > dailyMax * 0.75) return "Nyaris";
  return "Aman";
}

/**
 * Menghitung kelas style dari status batas harian.
 */
export function getStatusStyle(status: "Aman" | "Nyaris" | "Over"): { textClass: string; bgClass: string } {
  if (status === "Over") {
    return { textClass: "text-rose-600", bgClass: "bg-rose-50 border-rose-100" };
  } else if (status === "Nyaris") {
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

  // Kredivo / Same date next month (0) — S3: clamp ke akhir bulan target
  if (statementDay === 0 || dueDay === 0) {
    const nextMonthLastDay = new Date(year, month + 2, 0).getDate();
    return new Date(year, month + 1, Math.min(date, nextMonthLastDay));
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

/**
 * Menghitung anggaran siklus & batas harian yang KONSISTEN untuk semua menu
 * (Dashboard, Analytics, Report). Logika:
 *  - Basis = sisa uang onboard (tengah periode) ATAU gaji penuh (siklus baru/fresh).
 *  - Dikurangi biaya tetap (kos), alokasi tabungan, lalu buffer 10%.
 * Menggunakan calculateDailyBudget() supaya sama persis dengan PaceBar.
 */
export function getEffectiveCycle(
  profile: { incomeMonthly?: number; onboardedAt?: number | string; onboarding_remaining_cash?: number | null; cycleStartDay?: number; fixedRentAmount?: number; monthlySavingsContribution?: number; bufferRatio?: number } | undefined,
  today: Date = new Date()
): { isPartial: boolean; cycleBudget: number; dailyMax: number; baseAmount: number; bufferAmount: number; kosAmount: number } {
  const cycleStartDay = profile?.cycleStartDay || 1;
  const income = profile?.incomeMonthly || 0;
  const fixedRent = profile?.fixedRentAmount || 0;
  const savings = profile?.monthlySavingsContribution;
  const buffer = profile?.bufferRatio ?? 0.10;

  const onboardedAt = profile?.onboardedAt ? new Date(profile.onboardedAt) : undefined;
  const isPartial = !!onboardedAt &&
    isSameCycle(today, onboardedAt, cycleStartDay) &&
    getCycleInfo(onboardedAt, cycleStartDay).cycleDay > 1 &&
    (profile?.onboarding_remaining_cash ?? null) !== null;

  const cycleInfo = getCycleInfo(today, cycleStartDay);
  const totalDays = cycleInfo.totalDays;
  const onboardingCycleDay = onboardedAt ? getCycleInfo(onboardedAt, cycleStartDay).cycleDay : 1;

  const baseAmount = isPartial ? (profile?.onboarding_remaining_cash || 0) : income;

  const dailyMax = calculateDailyBudget(
    income,
    totalDays,
    fixedRent,
    savings,
    buffer,
    isPartial ? profile?.onboarding_remaining_cash ?? null : null,
    isPartial ? onboardingCycleDay : undefined,
    isPartial
  );

  // Buffer dihitung dari GROSS basis (Opsi 1). Tabungan dihitung di App (20% budget bersih).
  const bufferAmount = Math.round(baseAmount * buffer);
  const kosAmount = fixedRent;

  // cycleBudget = dailyMax * sisa hari (atau totalDays kalau fresh)
  const cycleBudget = isPartial
    ? Math.round(dailyMax * (totalDays - onboardingCycleDay + 1))
    : Math.round(dailyMax * totalDays);

  return { isPartial, cycleBudget, dailyMax, baseAmount, bufferAmount, kosAmount };
}

/**
 * Resolve dailyMax untuk tanggal tertentu berdasarkan mode user.
 * Default: "flat" (kembalikan baseDailyMax).
 */
export function getDailyMaxForDate(
  date: Date,
  baseDailyMax: number,
  profile?: {
    dailyBudgetMode?: DailyBudgetMode;
    weekdayDailyMax?: number;
    weekendDailyMax?: number;
    customDailyMax?: Record<number, number>;
  }
): number {
  if (!profile || baseDailyMax <= 0) return baseDailyMax;
  const mode = profile.dailyBudgetMode || "flat";
  if (mode === "flat") return baseDailyMax;

  const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  if (mode === "weekday_weekend") {
    if (isWeekend && profile.weekendDailyMax && profile.weekendDailyMax > 0) {
      return profile.weekendDailyMax;
    }
    if (!isWeekend && profile.weekdayDailyMax && profile.weekdayDailyMax > 0) {
      return profile.weekdayDailyMax;
    }
    return baseDailyMax;
  }

  if (mode === "custom" && profile.customDailyMax) {
    const custom = profile.customDailyMax[dayOfWeek];
    if (custom !== undefined && custom > 0) return custom;
    return baseDailyMax;
  }

  return baseDailyMax;
}

/**
 * Validasi konsistensi custom budget vs monthly spendable.
 * Return { valid: boolean; warning?: string; projectedMonthly: number }
 */
export function validateCustomDailyBudget(
  profile: Partial<UserProfile>,
  monthlySpendable: number,
  totalDaysInCycle: number = 30
): { valid: boolean; warning?: string; projectedMonthly: number } {
  const mode = profile.dailyBudgetMode || "flat";
  if (mode === "flat" || monthlySpendable <= 0) {
    return { valid: true, projectedMonthly: monthlySpendable };
  }

  let projectedMonthly = 0;

  if (mode === "weekday_weekend") {
    const wd = profile.weekdayDailyMax || 0;
    const we = profile.weekendDailyMax || 0;
    const numWeekend = Math.round(totalDaysInCycle * (2 / 7));
    const numWeekday = totalDaysInCycle - numWeekend;
    projectedMonthly = (wd * numWeekday) + (we * numWeekend);
  } else if (mode === "custom" && profile.customDailyMax) {
    const weekSum = Object.values(profile.customDailyMax).reduce((a, b) => a + (b || 0), 0);
    projectedMonthly = Math.round(weekSum * (totalDaysInCycle / 7));
  }

  const tolerance = 0.15; // 15% tolerance guardrail
  const limitWithTolerance = monthlySpendable * (1 + tolerance);

  if (projectedMonthly > limitWithTolerance) {
    const projectedJt = (Math.round(projectedMonthly / 100000) / 10).toFixed(1);
    const spendableJt = (Math.round(monthlySpendable / 100000) / 10).toFixed(1);
    return {
      valid: false,
      projectedMonthly,
      warning: `⚠️ Budget custom (≈Rp ${projectedJt}jt/bln) melebihi batas ideal (Rp ${spendableJt}jt/bln). Porsi Tabungan bisa terganggu.`
    };
  }

  return { valid: true, projectedMonthly };
}
