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

export interface DailyBudgetResult {
  spentToday: number; // total_today = Pokok + Jajan + Tetap
  paceToday: number; // pace_today = Pokok + Jajan
  dailyMax: number;
  status: "AMAN" | "PERLU DIREM" | "KELEBIHAN";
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
  isFirstCyclePartial?: boolean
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

  // Accrual vs cash-flow split (per prompt-spend-tracker-revised-1 line 102)
  let directToday = 0;        // cash / debit / qris (langsung)
  let ccPaylaterToday = 0;    // CC / PayLater (cicilan + non-cicilan, full di hari jatuh tempo masing-masing)
  let ccPaylaterUnpaid = 0;   // portion CC/PL non-cicilan yg BELUM cair (belum dibayar tagihannya)
  let cashOutToday = 0;       // uang benar-benar keluar: direct + debt_payment + cicilan yg cair hari ini

  const CC_PAYLATER_IDS = [
    "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB",
    "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana",
    "Traveloka PayLater", "OVO PayLater"
  ];

  transactions.forEach((tx) => {
    const isToday = tx.timestamp >= startOfTodayTime && tx.timestamp <= endOfTodayTime;
    if (!isToday) return;

    // Skip tabungan — savings are not spending
    if (tx.category === TransactionCategory.Tabungan) return;

    const isCardFunding = CC_PAYLATER_IDS.includes(tx.aiDetails?.fundingSource || "");
    const isCcOrPaylater = tx.paymentMethod === "BNPL" || 
                           tx.paymentMethod === "pinjol" || 
                           tx.aiDetails?.paymentMethodDetail === "Credit Card" || 
                           tx.aiDetails?.paymentMethodDetail === "PayLater" ||
                           isCardFunding;

    // debt_payment (pelunasan tagihan CC/PL non-cicilan) -> masuk cash-out, TIDAK ke kategori manapun
    if (tx.isCcPayment) {
      cashOutToday += tx.amount;
      return;
    }

    // Expense hari ini
    if (isCcOrPaylater) {
      // CC/PayLater (cicilan + non-cicilan) -> accrual penuh hari ini
      ccPaylaterToday += tx.amount;
      if (!tx.isInstallment) {
        // non-cicilan: belum cair (tagihan belum dibayar) -> tidak masuk cash-out
        ccPaylaterUnpaid += tx.amount;
      } else {
        // cicilan yang jatuh tempo hari ini -> sudah cair
        cashOutToday += tx.amount;
      }
    } else {
      // cash / debit / qris -> langsung cair
      directToday += tx.amount;
      cashOutToday += tx.amount;
    }

    // Kategori budget: CC/PL non-cicilan TETAP masuk pengeluaran hari itu (akrual),
    // cicilan juga masuk. Semua kategori dihitung tanpa kecuali kartu.
    if (tx.category === TransactionCategory.Kebutuhan) {
      spentKebutuhanToday += tx.amount;
    } else if (tx.category === TransactionCategory.Keinginan) {
      spentKeinginanToday += tx.amount;
    } else if (tx.category === TransactionCategory.Tetap) {
      spentTetapToday += tx.amount;
    }
  });

  const paceToday = directToday + ccPaylaterToday;
  const spentToday = directToday + ccPaylaterToday + spentTetapToday;
  const dailyMax = calculateDailyBudget(
    incomeMonthly,
    totalDays,
    fixedRentAmount,
    monthlySavingsContribution,
    bufferRatio,
    onboardingRemainingCash,
    onboardingCycleDay,
    isFirstCyclePartial
  );

  let status: "AMAN" | "PERLU DIREM" | "KELEBIHAN" = "AMAN";
  if (paceToday > dailyMax) {
    status = "KELEBIHAN";
  } else if (paceToday > dailyMax * 0.75) {
    status = "PERLU DIREM";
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
