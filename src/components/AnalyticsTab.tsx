import React, { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Transaction, TransactionCategory, PaymentMethod, UserProfile } from "../types";
import { getCycleInfo, getEffectiveCycle } from "../lib/dailyBudget";
import { db } from "../lib/db";
import { formatIDR } from "../lib/formatters";
import { resolveMerchantCategory } from "../lib/categoryLabels";
import { 
  TrendingUp, 
  Wallet, 
  CreditCard, 
  ShoppingBag, 
  ArrowRight, 
  AlertCircle, 
  Percent, 
  Calendar, 
  Compass, 
  Zap, 
  Clock, 
  Activity,
  Award,
  BookOpen,
  TrendingDown,
  Sparkles,
  CheckCircle2,
  PiggyBank,
  BadgeAlert,
  CalendarRange,
  PieChart,
  BarChart2,
  FileSpreadsheet,
  Plus,
  ArrowRightLeft,
  ChevronRight,
  Info,
  DollarSign,
  Download,
  Filter,
  Check,
  ChevronDown,
  Sliders,
  ShieldAlert,
  ListFilter
} from "lucide-react";

interface AnalyticsTabProps {
  transactions: Transaction[];
  monthlyIncome: number;
  profile?: UserProfile;
}

type MainTab = "ringkasan" | "pengeluaran" | "anggaran" | "rencana";
type SiklusSubTab = "pacing" | "proyeksi";
type PerencanaanSubTab = "darurat" | "tagihan" | "target" | "cashflow" | "riwayat";
type RiwayatSubTab = "perbandingan" | "bulanan" | "tahunan" | "export";

export default function AnalyticsTab({ transactions, monthlyIncome, profile }: AnalyticsTabProps) {
  // Main and sub tab states
  const [activeMainTab, setActiveMainTab] = useState<MainTab>("ringkasan");
  const [trenFilter, setTrenFilter] = useState<"harian" | "mingguan" | "siklus">("harian");
  const [periodFilterPengeluaran, setPeriodFilterPengeluaran] = useState<"harian" | "mingguan">("harian");
  const [subTabAnggaran, setSubTabAnggaran] = useState<SiklusSubTab>("pacing");
  const [subTabRencana, setSubTabRencana] = useState<PerencanaanSubTab>("darurat");
  const [subTabRiwayat, setSubTabRiwayat] = useState<RiwayatSubTab>("perbandingan");

  // Configurable compliance threshold limits
  const [limitAman, setLimitAman] = useState<number>(70);
  const [limitPerhatian, setLimitPerhatian] = useState<number>(90);


  const [selectedMonth, setSelectedMonth] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [showMonthPicker, setShowMonthPicker] = useState<boolean>(false);

  const INDONESIAN_MONTHS = useMemo(() => [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ], []);

  const availableMonths = useMemo(() => {
    const list: Date[] = [];
    const now = new Date();
    // Show 6 months: from 1 month ahead to 4 months back, keeping current month in focus
    for (let i = -1; i <= 4; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push(d);
    }
    return list.sort((a, b) => b.getTime() - a.getTime());
  }, []);

  // -------------------------------------------------------------
  // DATA COMPUTATIONS & DERIVATIONS
  // -------------------------------------------------------------
  const realToday = useMemo(() => new Date(), []);

  // Real data: subscriptions & goals from DB
  const subscriptions = useLiveQuery(() => db.subscriptions.toArray(), []) || [];
  const goals = useLiveQuery(() => db.goals.toArray(), []) || [];

  const outstandingDebt = useMemo(() => {
    let debt = 0;
    const CC_PAYLATER_IDS = [
      "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB",
      "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana",
      "Traveloka PayLater", "OVO PayLater"
    ];
    transactions.forEach(tx => {
      const isCardFunding = CC_PAYLATER_IDS.includes(tx.aiDetails?.fundingSource || "");
      const isCcOrPaylater = tx.paymentMethod === "BNPL" || 
                             tx.aiDetails?.paymentMethodDetail === "Credit Card" || 
                             tx.aiDetails?.paymentMethodDetail === "PayLater" ||
                             isCardFunding;
      if (isCcOrPaylater && !tx.isCcPayment) {
        // Find total purchases minus total payments
        // For simplicity inside Analytics Tab, we can approximate CC liabilities by summing up unpaid transactions of this category
        debt += tx.amount;
      }
    });
    return debt;
  }, [transactions]);

  const isCurrentMonth = useMemo(() => {
    return selectedMonth.getFullYear() === realToday.getFullYear() && 
           selectedMonth.getMonth() === realToday.getMonth();
  }, [selectedMonth, realToday]);

  const totalDaysInMonth = useMemo(() => {
    return new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 0).getDate();
  }, [selectedMonth]);

  const currentDay = useMemo(() => {
    if (isCurrentMonth) {
      return realToday.getDate();
    }
    // If the selected cycle is in the past, consider it complete (use total days). If in the future, use 1.
    return selectedMonth.getTime() < realToday.getTime() ? totalDaysInMonth : 1;
  }, [isCurrentMonth, realToday, selectedMonth, totalDaysInMonth]);

  const dailyLimit = useMemo(() => {
    return getEffectiveCycle(profile, realToday).dailyMax;
  }, [profile, realToday, totalDaysInMonth]);

  // Current month filter
  const currentMonthTransactions = useMemo(() => {
    const startOfSelectedMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), 1).getTime();
    const endOfSelectedMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1).getTime() - 1;
    return transactions.filter(tx => tx.timestamp >= startOfSelectedMonth && tx.timestamp <= endOfSelectedMonth);
  }, [transactions, selectedMonth]);

  // 1. HARIAN REPORT CALCULATION
  const harianStats = useMemo(() => {
    const reportDay = isCurrentMonth ? realToday.getDate() : totalDaysInMonth;
    const startOfToday = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), reportDay).getTime();
    const endOfToday = startOfToday + 24 * 60 * 60 * 1000 - 1;
    const todayTxs = transactions.filter(tx => tx.timestamp >= startOfToday && tx.timestamp <= endOfToday);
    
    let spentToday = 0;
    let kebutuhanToday = 0;
    let keinginanToday = 0;
    let maxTx: Transaction | null = null;

    todayTxs.forEach(tx => {
      if (tx.category === TransactionCategory.Tabungan) return;
      spentToday += tx.amount;
      if (tx.category === TransactionCategory.Kebutuhan) kebutuhanToday += tx.amount;
      else if (tx.category === TransactionCategory.Keinginan) keinginanToday += tx.amount;
      
      if (!maxTx || tx.amount > maxTx.amount) {
        maxTx = tx;
      }
    });

    const pctUsed = dailyLimit > 0 ? (spentToday / dailyLimit) * 100 : 0;
    const remainingToday = Math.max(0, dailyLimit - spentToday);

    let status: "Aman" | "Perlu Perhatian" | "Melebihi Batas" = "Aman";
    if (pctUsed > 100) status = "Melebihi Batas";
    else if (pctUsed > 75) status = "Perlu Perhatian";

    return {
      spentToday,
      dailyLimit,
      remainingToday,
      pctUsed: Math.round(pctUsed),
      txCount: todayTxs.length,
      kebutuhanToday,
      keinginanToday,
      status,
      maxTx
    };
  }, [transactions, dailyLimit, selectedMonth, isCurrentMonth, realToday, totalDaysInMonth]);

  // 2. MINGGUAN REPORT CALCULATION (Last 7 Days)
  const mingguanStats = useMemo(() => {
    const baseDate = isCurrentMonth 
      ? realToday 
      : new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), totalDaysInMonth);
    const sevenDaysAgo = baseDate.getTime() - 7 * 24 * 60 * 60 * 1000;
    const pastSevenDaysTxs = transactions.filter(tx => tx.timestamp >= sevenDaysAgo && tx.timestamp <= baseDate.getTime());
    
    // Previous week (days 8-14 ago) for comparison
    const fourteenDaysAgo = baseDate.getTime() - 14 * 24 * 60 * 60 * 1000;
    const prevWeekTxs = transactions.filter(tx => tx.timestamp >= fourteenDaysAgo && tx.timestamp < sevenDaysAgo);

    const totalSpentThisWeek = pastSevenDaysTxs
      .filter(tx => tx.category !== TransactionCategory.Tabungan)
      .reduce((sum, tx) => sum + tx.amount, 0);
    const totalSpentPrevWeek = prevWeekTxs
      .filter(tx => tx.category !== TransactionCategory.Tabungan)
      .reduce((sum, tx) => sum + tx.amount, 0);

    const avgSpentPerDay = totalSpentThisWeek / 7;
    const diffPct = totalSpentPrevWeek > 0 ? ((totalSpentThisWeek - totalSpentPrevWeek) / totalSpentPrevWeek) * 100 : 0;

    // Daily distribution of last 7 days
    const dailySpending: Record<string, number> = {};
    const daysName = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    
    // Initialize last 7 days
    for (let i = 6; i >= 0; i--) {
      const d = new Date(baseDate.getTime() - i * 24 * 60 * 60 * 1000);
      dailySpending[daysName[d.getDay()]] = 0;
    }

    pastSevenDaysTxs.forEach(tx => {
      if (tx.category === TransactionCategory.Tabungan) return;
      const dayName = daysName[new Date(tx.timestamp).getDay()];
      if (dayName in dailySpending) {
        dailySpending[dayName] += tx.amount;
      }
    });

    const dailyArray = Object.entries(dailySpending).map(([day, amount]) => ({ day, amount }));
    
    let highestDay = "-";
    let highestAmount = 0;
    let lowestDay = "-";
    let lowestAmount = Infinity;

    dailyArray.forEach(item => {
      if (item.amount > highestAmount) {
        highestAmount = item.amount;
        highestDay = item.day;
      }
      if (item.amount < lowestAmount) {
        lowestAmount = item.amount;
        lowestDay = item.day;
      }
    });

    if (lowestAmount === Infinity) lowestAmount = 0;

    const kebutuhanWeek = pastSevenDaysTxs.filter(t => t.category === TransactionCategory.Kebutuhan).reduce((sum, t) => sum + t.amount, 0);
    const keinginanWeek = pastSevenDaysTxs.filter(t => t.category === TransactionCategory.Keinginan).reduce((sum, t) => sum + t.amount, 0);
    
    // Number of days over standard dailyLimit in the past 7 days
    let daysOverLimit = 0;
    const dailySums: Record<string, number> = {};
    pastSevenDaysTxs.forEach(tx => {
      if (tx.category === TransactionCategory.Tabungan) return;
      const dateStr = new Date(tx.timestamp).toDateString();
      dailySums[dateStr] = (dailySums[dateStr] || 0) + tx.amount;
    });
    Object.values(dailySums).forEach(sum => {
      if (sum > dailyLimit) daysOverLimit++;
    });

    const weeklyLimit = dailyLimit * 7;
    const weeklyRemaining = Math.max(0, weeklyLimit - totalSpentThisWeek);

    return {
      totalSpentThisWeek,
      avgSpentPerDay: Math.round(avgSpentPerDay),
      diffPct: Math.round(diffPct),
      highestDay,
      highestAmount,
      lowestDay,
      lowestAmount,
      kebutuhanWeek,
      keinginanWeek,
      daysOverLimit,
      weeklyRemaining,
      dailyArray
    };
  }, [transactions, dailyLimit, selectedMonth, isCurrentMonth, realToday, totalDaysInMonth]);

  // 3. SIKLUS BERJALAN REPORT CALCULATION
  const siklusStats = useMemo(() => {
    const eff = getEffectiveCycle(profile, realToday);
    const cycleBudget = eff.cycleBudget;

    // Partial: only count spending since onboarding
    const spendStartConstraint = eff.isPartial ? (profile?.onboardedAt || 0) : 0;
    const cycleSpent = currentMonthTransactions
      .filter(tx => tx.category !== TransactionCategory.Tabungan && tx.timestamp >= spendStartConstraint)
      .reduce((sum, tx) => sum + tx.amount, 0);
    const cycleRemaining = Math.max(0, cycleBudget - cycleSpent);

    const pctBudgetUsed = cycleBudget > 0 ? (cycleSpent / cycleBudget) * 100 : 0;
    const pctTimeElapsed = totalDaysInMonth > 0 ? (currentDay / totalDaysInMonth) * 100 : 0;

    const cycleAvgDailySpent = currentDay > 0 ? cycleSpent / currentDay : 0;

    // Updated safe daily budget based on remaining
    const daysLeft = Math.max(1, totalDaysInMonth - currentDay);
    const updatedSafeDailyBudget = cycleRemaining / daysLeft;

    // Projection at end of cycle
    const projectedEndSpend = cycleAvgDailySpent * totalDaysInMonth;
    const isProjectedOverBudget = projectedEndSpend > cycleBudget;

    return {
      currentDay,
      totalDaysInMonth,
      cycleBudget,
      cycleSpent,
      cycleRemaining,
      pctBudgetUsed: Math.round(pctBudgetUsed),
      pctTimeElapsed: Math.round(pctTimeElapsed),
      cycleAvgDailySpent: Math.round(cycleAvgDailySpent),
      updatedSafeDailyBudget: Math.round(updatedSafeDailyBudget),
      projectedEndSpend: Math.round(projectedEndSpend),
      isProjectedOverBudget,
      daysLeft
    };
  }, [currentMonthTransactions, monthlyIncome, dailyLimit, totalDaysInMonth, currentDay, profile, realToday]);

  // 4. KEPATUHAN TERHADAP BATAS HARIAN CALCULATION
  const kepatuhanStats = useMemo(() => {
    // Collect all daily totals for current month
    const dailyTotals: Record<number, number> = {};
    for (let i = 1; i <= currentDay; i++) {
      dailyTotals[i] = 0;
    }
    
    currentMonthTransactions.forEach(tx => {
      if (tx.category === TransactionCategory.Tabungan) return;
      const dateNum = new Date(tx.timestamp).getDate();
      if (dateNum in dailyTotals) {
        dailyTotals[dateNum] += tx.amount;
      }
    });

    let daysUnder = 0;
    let daysNear = 0;
    let daysOver = 0;
    let totalExcess = 0;

    Object.entries(dailyTotals).forEach(([dayNum, total]) => {
      const pct = dailyLimit > 0 ? (total / dailyLimit) * 100 : 0;
      if (pct > 100) {
        daysOver++;
        totalExcess += (total - dailyLimit);
      } else if (pct >= limitAman) {
        daysNear++;
      } else {
        daysUnder++;
      }
    });

    const complianceRate = currentDay > 0 ? (daysUnder / currentDay) * 100 : 100;
    
    // Find longest consecutive days streak under limit in this month
    let maxStreak = 0;
    let currentStreak = 0;
    for (let i = 1; i <= currentDay; i++) {
      if ((dailyTotals[i] || 0) <= dailyLimit) {
        currentStreak++;
        if (currentStreak > maxStreak) maxStreak = currentStreak;
      } else {
        currentStreak = 0;
      }
    }

    return {
      daysUnder,
      daysNear,
      daysOver,
      complianceRate: Math.round(complianceRate),
      totalExcess,
      maxStreak,
      dailyTotals
    };
  }, [currentMonthTransactions, dailyLimit, currentDay, limitAman]);

  // 5. EXTREMELY ACCURATE KATEGORI STATS BROKEN DOWN BY POKOK VS JAJAN
  const detailedBreakdown = useMemo(() => {
    const pokokSums: Record<string, number> = {};
    const jajanSums: Record<string, number> = {};

    currentMonthTransactions.forEach(tx => {
      let subCat = tx.aiDetails?.merchantCategory || "Lainnya";
      
      // Clean/standardize subcategories (SSOT: MERCHANT_CATEGORY_KEYWORDS)
      subCat = resolveMerchantCategory(subCat);

      if (tx.category === TransactionCategory.Kebutuhan) {
        pokokSums[subCat] = (pokokSums[subCat] || 0) + tx.amount;
      } else if (tx.category === TransactionCategory.Keinginan) {
        jajanSums[subCat] = (jajanSums[subCat] || 0) + tx.amount;
      }
    });

    const totalPokok = Object.values(pokokSums).reduce((a, b) => a + b, 0);
    const totalJajan = Object.values(jajanSums).reduce((a, b) => a + b, 0);

    const pokokList = Object.entries(pokokSums).map(([name, amount]) => ({
      name,
      amount,
      percentage: totalPokok > 0 ? Math.round((amount / totalPokok) * 100) : 0,
    })).sort((a, b) => b.amount - a.amount);

    const jajanList = Object.entries(jajanSums).map(([name, amount]) => ({
      name,
      amount,
      percentage: totalJajan > 0 ? Math.round((amount / totalJajan) * 100) : 0,
    })).sort((a, b) => b.amount - a.amount);

    return { pokokList, jajanList, totalPokok, totalJajan };
  }, [currentMonthTransactions]);

  // 6. DANA DARURAT (real, from db.stages dana_darurat)
  const stages = useLiveQuery(() => db.stages.toArray(), []) || [];
  const emergencyFundStats = useMemo(() => {
    const stage = stages.find((s) => s.id === "dana_darurat");
    const target = stage?.targetAmount || (monthlyIncome > 0 ? monthlyIncome : 5000000) * 3;
    const accumulated = stage?.currentAmount || 0;
    const percentage = target > 0 ? Math.round((accumulated / target) * 100) : 0;
    const shortfall = Math.max(0, target - accumulated);
    const contributionThisMonth = currentMonthTransactions
      .filter(tx => tx.category === TransactionCategory.Tabungan)
      .reduce((sum, tx) => sum + tx.amount, 0);

    const avgMonthlyContribution = contributionThisMonth > 0 ? contributionThisMonth : 0;
    const estimatedMonths = avgMonthlyContribution > 0 ? Math.ceil(shortfall / avgMonthlyContribution) : 0;

    return {
      target,
      accumulated,
      percentage,
      shortfall,
      contributionThisMonth,
      avgMonthlyContribution,
      estimatedMonths
    };
  }, [monthlyIncome, currentMonthTransactions, stages]);

  // 7. BILLS & RECURRING (real data from db.subscriptions)
  const { cycleStartDay } = { cycleStartDay: profile?.cycleStartDay || 1 };
  const recurringBills = useMemo(() => {
    const cycleInfo = getCycleInfo(realToday, cycleStartDay);
    const cycleStart = new Date(realToday.getFullYear(), realToday.getMonth(), 1);
    // cycle window start (same logic as getCycleStartDate)
    let csMonth = realToday.getDate() >= cycleStartDay ? realToday.getMonth() : realToday.getMonth() - 1;
    let csYear = realToday.getFullYear();
    if (csMonth < 0) { csMonth = 11; csYear--; }
    const cycleStartDate = new Date(csYear, csMonth, cycleStartDay, 0, 0, 0, 0).getTime();
    const cycleEndDate = new Date(csYear, csMonth + 1, cycleStartDay, 0, 0, 0, 0).getTime();

    return (subscriptions || [])
      .filter((s) => s.isActive)
      .map((s) => {
        // status: already posted this cycle?
        const postedThisCycle = (transactions || []).some(
          (t) =>
            t.isFixedExpense &&
            t.description === `Langganan ${s.name}` &&
            t.timestamp >= cycleStartDate &&
            t.timestamp < cycleEndDate
        );
        return {
          id: s.id,
          name: s.name,
          amount: s.amount,
          due: `Tiap tanggal ${s.billingDay}`,
          status: postedThisCycle ? "Sudah Dibayar" : "Belum Dibayar",
          type: s.category === TransactionCategory.Tabungan ? "Tabungan" : "Langganan",
        };
      });
  }, [subscriptions, transactions, cycleStartDay, realToday]);

  const totalUpcomingBillsInNext7Days = useMemo(() => {
    const now = realToday.getTime();
    const in7 = now + 7 * 24 * 60 * 60 * 1000;
    return (recurringBills || [])
      .filter((b) => {
        if (b.status === "Sudah Dibayar") return false;
        // approximate next due date in current cycle window
        const d = new Date(realToday.getFullYear(), realToday.getMonth(), parseInt(b.due.replace(/\D/g, ""), 10));
        const t = d.getTime();
        return t >= now && t <= in7;
      })
      .reduce((sum, b) => sum + b.amount, 0);
  }, [recurringBills, realToday]);

  // -------------------------------------------------------------
  // RENDER SECTIONS
  // -------------------------------------------------------------

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* 1. HEADER SECTION (Mobile-optimized, clean, no hero banner) */}
      <div className="flex justify-between items-start pt-2">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl font-black text-[var(--text-primary)] tracking-tight">Laporan Keuangan</h2>
          <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
            <span>Siklus berjalan</span>
            <span className="text-[var(--text-secondary)] font-bold">•</span>
            <span className="text-[var(--text-primary)] font-mono">
              1–{totalDaysInMonth} {INDONESIAN_MONTHS[selectedMonth.getMonth()]} {selectedMonth.getFullYear()}
            </span>
            <button 
              onClick={() => setShowMonthPicker(true)}
              className="text-[#065f46] hover:text-[#065f46]/80 text-[10px] font-bold ml-1 cursor-pointer"
            >
              [Ubah]
            </button>
          </div>
        </div>

        {/* Info Icon Tooltip */}
        <div className="relative group">
          <button className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-2 rounded-xl bg-[var(--card)] border border-[var(--border)] transition-colors cursor-pointer">
            <Info className="h-4.5 w-4.5" />
          </button>
          <div className="absolute right-0 top-9 w-60 p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-2xl text-[10.5px] text-[var(--text-secondary)] leading-relaxed hidden group-hover:block z-50 animate-fadeIn">
            Laporan Keuangan memproyeksikan seluruh arus kas harian, kepatuhan batas harian, kategori pengeluaran, serta estimasi pencapaian rencana finansial Anda.
          </div>
        </div>
      </div>

      {/* 2. MAIN NAVIGATION PILLS (Single row of 4 tabs) */}
      <div className="grid grid-cols-4 bg-[var(--tab-bar)] p-1 rounded-xl border border-[var(--border)] shadow-lg">
        {(["ringkasan", "pengeluaran", "anggaran", "rencana"] as MainTab[]).map((tab) => {
          const isActive = activeMainTab === tab;
          const labels: Record<MainTab, string> = {
            ringkasan: "Ringkasan",
            pengeluaran: "Pengeluaran",
            anggaran: "Anggaran",
            rencana: "Rencana"
          };
          const tabIcons: Record<MainTab, React.ReactNode> = {
            ringkasan: <Compass className={`h-4 w-4 transition-all ${isActive ? "scale-110 text-[#065f46]" : "text-[var(--text-secondary)]"}`} />,
            pengeluaran: <Activity className={`h-4 w-4 transition-all ${isActive ? "scale-110 text-[#065f46]" : "text-[var(--text-secondary)]"}`} />,
            anggaran: <CalendarRange className={`h-4 w-4 transition-all ${isActive ? "scale-110 text-[#065f46]" : "text-[var(--text-secondary)]"}`} />,
            rencana: <Sliders className={`h-4 w-4 transition-all ${isActive ? "scale-110 text-[#065f46]" : "text-[var(--text-secondary)]"}`} />
          };

          return (
            <button
              key={tab}
              onClick={() => setActiveMainTab(tab)}
              className={`flex flex-col items-center justify-center py-2 rounded-lg transition-all cursor-pointer text-center space-y-0.5 ${
                isActive ? "bg-[var(--card)] text-[#065f46]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tabIcons[tab]}
              <span className={`text-[10px] font-bold tracking-wider transition-colors duration-300 ${
                isActive ? "text-[#065f46]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}>
                {labels[tab]}
              </span>
            </button>
          );
        })}
      </div>

      {/* ========================================================= */}
      {/* TAB 1: RINGKASAN */}
      {/* ========================================================= */}
      {activeMainTab === "ringkasan" && (
        <div className="space-y-6">
          {/* Metrik Utama Row */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-0.5">
              <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Total Pengeluaran</span>
              <p className="text-xl font-mono font-black text-[var(--text-primary)]">{formatIDR(siklusStats.cycleSpent)}</p>
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Sisa Anggaran</span>
              <p className="text-xl font-mono font-black text-[#065f46]">{formatIDR(siklusStats.cycleRemaining)}</p>
            </div>
          </div>

          {/* Status Anggaran */}
          <div className="pt-1.5 pb-2.5 border-b border-[var(--border)]">
            <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block mb-1">Status Anggaran</span>
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-emerald-705 animate-pulse" />
              <strong className="text-[var(--accent)] font-bold text-sm">Aman</strong>
              <span className="text-[var(--text-secondary)]">•</span>
              <span className="text-[var(--text-secondary)]">{kepatuhanStats.complianceRate}% hari sesuai batas</span>
            </div>
          </div>

          {/* Tren Pengeluaran */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h3 className="font-serif text-sm font-bold text-[var(--text-primary)]">Tren Pengeluaran</h3>
              {/* Filter Kecil */}
              <div className="flex bg-[var(--card)] p-0.5 rounded-md border border-[var(--border)] text-[8px] font-bold">
                {(["harian", "mingguan", "siklus"] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setTrenFilter(p)}
                    className={`py-0.5 px-1.5 rounded transition-all uppercase cursor-pointer ${
                      trenFilter === p ? "bg-[var(--card)] text-[#065f46] font-black" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {p === "harian" ? "Harian" : p === "mingguan" ? "Minggu" : "Siklus"}
                  </button>
                ))}
              </div>
            </div>

            {/* Sparkline chart cumulative */}
            <div className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-2xl">
              <div className="h-24 w-full bg-[var(--card)] rounded-xl border border-[var(--border)] flex items-end p-2 relative overflow-hidden">
                <svg className="absolute inset-0 w-full h-full p-2" viewBox="0 0 100 100" preserveAspectRatio="none">
                  {trenFilter === "harian" && (() => {
                    const maxVal = Math.max(...currentMonthTransactions.map(t => t.amount), 50000);
                    const points = currentMonthTransactions.map((tx, idx) => {
                      const x = currentMonthTransactions.length > 1 ? (idx / (currentMonthTransactions.length - 1)) * 100 : 50;
                      const y = 100 - (tx.amount / maxVal) * 80;
                      return `${x},${y}`;
                    }).join(" ");

                    return currentMonthTransactions.length > 1 ? (
                      <>
                        <polyline fill="none" stroke="#065f46" strokeWidth="2" points={points} />
                        <polyline fill="url(#grad-tren)" stroke="none" points={`0,100 ${points} 100,100`} />
                        <defs>
                          <linearGradient id="grad-tren" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#065f46" stopOpacity="0.1" />
                            <stop offset="100%" stopColor="#065f46" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                      </>
                    ) : null;
                  })()}

                  {trenFilter === "mingguan" && (() => {
                    const maxVal = Math.max(...mingguanStats.dailyArray.map(d => d.amount), 50000);
                    const points = mingguanStats.dailyArray.map((d, idx) => {
                      const x = (idx / 6) * 100;
                      const y = 100 - (d.amount / maxVal) * 80;
                      return `${x},${y}`;
                    }).join(" ");

                    return (
                      <>
                        <polyline fill="none" stroke="#065f46" strokeWidth="2" points={points} />
                        <polyline fill="url(#grad-tren)" stroke="none" points={`0,100 ${points} 100,100`} />
                      </>
                    );
                  })()}

                  {trenFilter === "siklus" && (() => {
                    const cycleBudget = getEffectiveCycle(profile, realToday).cycleBudget;
                    const pointsActual: string[] = [];
                    let sum = 0;
                    const dailyTotalsArr = Object.entries(kepatuhanStats.dailyTotals).sort((a,b) => Number(a[0]) - Number(b[0]));
                    dailyTotalsArr.forEach(([day, total], idx) => {
                      sum += total as number;
                      const x = (idx / 30) * 100;
                      const y = 100 - (sum / cycleBudget) * 80;
                      pointsActual.push(`${x},${y}`);
                    });
                    const actualPoly = pointsActual.join(" ");
                    return (
                      <>
                        <line x1="0" y1="100" x2="100" y2="20" stroke="#ef4444" strokeWidth="0.75" strokeDasharray="3 3" opacity="0.4" />
                        <polyline fill="none" stroke="#22c55e" strokeWidth="2" points={actualPoly} />
                      </>
                    );
                  })()}
                </svg>
                <div className="absolute top-1 right-2 text-[7.5px] font-mono text-[var(--text-secondary)] font-bold uppercase">
                  {trenFilter} Spending
                </div>
              </div>
            </div>
          </div>

          {/* Insight Card */}
          {(() => {
            const totalDebt = (profile?.existing_debt_balance || 0) + outstandingDebt;
            const debtRatio = monthlyIncome > 0 ? totalDebt / monthlyIncome : 0;
            if (debtRatio > 0.3) {
              const percentage = Math.round(debtRatio * 100);
              return (
                <div className="p-3 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-2xl animate-fadeIn">
                  <span className="text-[9px] text-[var(--danger-text)] font-bold uppercase tracking-wider block mb-0.5">⚠️ Alert Insight (Trigger #4)</span>
                  <p className="text-xs text-[var(--danger-text)] font-medium leading-relaxed">
                    Total kewajiban utang/cicilan aktif Anda (<strong>{formatIDR(totalDebt)}</strong>) telah mencapai <strong>{percentage}%</strong> dari penghasilan bulanan. Batas aman cicilan bulanan adalah maksimal 30%. Harap kurangi belanja non-esensial dan hindari penambahan cicilan baru!
                  </p>
                </div>
              );
            }
            return (
              <div className="p-3 bg-[var(--accent)]/15 border border-emerald-500/20 rounded-2xl">
                <span className="text-[9px] text-[var(--accent)] font-bold uppercase tracking-wider block mb-0.5">Insight</span>
                <p className="text-xs text-[var(--text-primary)] font-serif leading-relaxed">
                  Pengeluaran masih terkendali. Total pengeluaran masih berada di bawah batas periode.
                </p>
              </div>
            );
          })()}

          {/* Pengeluaran berdasarkan Kategori */}
          {/* Detailed Breakdown: Pokok & Jajan */}
          <div className="grid grid-cols-1 gap-4 pt-1 border-t border-[var(--border)]">
            {/* Section 1: Pokok */}
            <div className="bg-[var(--accent-light)]/10 border border-[var(--accent)]/20 p-4 rounded-2xl space-y-3">
              <h3 className="font-display text-xs font-black text-[var(--accent)] flex items-center gap-1.5 uppercase tracking-wider">
                <Wallet className="h-3.5 w-3.5" /> Rincian Kategori Pokok
              </h3>
              {detailedBreakdown.pokokList.length > 0 ? (
                <div className="space-y-2.5">
                  {detailedBreakdown.pokokList.map((item) => {
                    const maxAmt = detailedBreakdown.pokokList[0]?.amount || 1;
                    const barPct = (item.amount / maxAmt) * 100;
                    return (
                      <div key={item.name} className="space-y-1">
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-[var(--text-primary)] font-medium">{item.name}</span>
                          <div className="text-right font-mono">
                            <span className="text-[var(--text-primary)] font-bold">{formatIDR(item.amount)}</span>
                            <span className="text-[var(--text-secondary)] ml-1.5 text-[10px]">({item.percentage}%)</span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--tab-bar)] rounded-full overflow-hidden">
                          <div className="h-full bg-[var(--accent)] rounded-full" style={{ width: `${barPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[10px] text-[var(--text-secondary)] italic">Belum ada pengeluaran Pokok bulan ini.</p>
              )}
            </div>

            {/* Section 2: Jajan */}
            <div className="bg-[var(--warning-text)]/10 border border-[var(--warning-text)]/20 p-4 rounded-2xl space-y-3">
              <h3 className="font-display text-xs font-black text-[var(--warning-text)] flex items-center gap-1.5 uppercase tracking-wider">
                <ShoppingBag className="h-3.5 w-3.5" /> Rincian Kategori Jajan
              </h3>
              {detailedBreakdown.jajanList.length > 0 ? (
                <div className="space-y-2.5">
                  {detailedBreakdown.jajanList.map((item) => {
                    const maxAmt = detailedBreakdown.jajanList[0]?.amount || 1;
                    const barPct = (item.amount / maxAmt) * 100;
                    return (
                      <div key={item.name} className="space-y-1">
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-[var(--text-primary)] font-medium">{item.name}</span>
                          <div className="text-right font-mono">
                            <span className="text-[var(--text-primary)] font-bold">{formatIDR(item.amount)}</span>
                            <span className="text-[var(--text-secondary)] ml-1.5 text-[10px]">({item.percentage}%)</span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--tab-bar)] rounded-full overflow-hidden">
                          <div className="h-full bg-[var(--warning-text)] rounded-full" style={{ width: `${barPct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[10px] text-[var(--text-secondary)] italic">Belum ada pengeluaran Jajan bulan ini.</p>
              )}
            </div>
          </div>

          {/* Kebutuhan vs Keinginan */}
          <div className="space-y-3 pt-3 border-t border-[var(--border)]">
            <h3 className="font-serif text-sm font-bold text-[var(--text-primary)]">Pokok vs Jajan</h3>
            {(() => {
              const needsAmt = currentMonthTransactions.filter(t => t.category === TransactionCategory.Kebutuhan).reduce((sum, t) => sum + t.amount, 0);
              const wantsAmt = currentMonthTransactions.filter(t => t.category === TransactionCategory.Keinginan).reduce((sum, t) => sum + t.amount, 0);
              const savingsAmt = currentMonthTransactions.filter(t => t.category === TransactionCategory.Tabungan).reduce((sum, t) => sum + t.amount, 0);
              const total = needsAmt + wantsAmt + savingsAmt;
              const needsPct = total > 0 ? Math.round((needsAmt / total) * 100) : 50;
              const wantsPct = total > 0 ? Math.round((wantsAmt / total) * 100) : 30;
              const savingsPct = total > 0 ? Math.round((savingsAmt / total) * 100) : 20;

              return (
                <div className="space-y-2">
                  <div className="h-2 w-full bg-[var(--card)] rounded-full overflow-hidden flex">
                    <div className="h-full bg-[var(--warning-text)]/100" style={{ width: `${needsPct}%` }} />
                    <div className="h-full bg-[var(--danger-bg)]0" style={{ width: `${wantsPct}%` }} />
                    <div className="h-full bg-[var(--text-secondary)] flex-1" style={{ width: `${savingsPct}%` }} />
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[9px] text-[var(--text-secondary)] font-mono text-center">
                    <span className="truncate">Pokok: {needsPct}%</span>
                    <span className="truncate">Jajan: {wantsPct}%</span>
                    <span className="truncate">Tabungan: {savingsPct}%</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Kepatuhan Anggaran */}
          <div className="space-y-3 pt-3 border-t border-[var(--border)] pb-4">
            <h3 className="font-serif text-sm font-bold text-[var(--text-primary)]">Kepatuhan Anggaran</h3>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="bg-[var(--card)] p-2.5 rounded-xl border border-[var(--border)]">
                <span className="text-[8px] text-[var(--accent)] font-bold block uppercase mb-0.5">AMAN</span>
                <span className="text-xs font-mono font-bold text-[var(--accent)]">{kepatuhanStats.daysUnder} Hari</span>
              </div>
              <div className="bg-[var(--card)] p-2.5 rounded-xl border border-[var(--border)]">
                <span className="text-[8px] text-[var(--warning-text)] font-bold block uppercase mb-0.5">WASPADA</span>
                <span className="text-xs font-mono font-bold text-[var(--warning-text)]">{kepatuhanStats.daysNear} Hari</span>
              </div>
              <div className="bg-[var(--card)] p-2.5 rounded-xl border border-[var(--border)]">
                <span className="text-[8px] text-[var(--danger-text)] font-bold block uppercase mb-0.5">MELEBIHI</span>
                <span className="text-xs font-mono font-bold text-[var(--danger-text)]">{kepatuhanStats.daysOver} Hari</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: PENGELUARAN */}
      {/* ========================================================= */}
      {activeMainTab === "pengeluaran" && (
        <div className="space-y-5 animate-fadeIn">
          {/* Sub period filter pills */}
          <div className="flex bg-[var(--card)] p-0.5 rounded-lg border border-[var(--border)] text-xs gap-1">
            {(["harian", "mingguan"] as const).map((period) => (
              <button
                key={period}
                onClick={() => setPeriodFilterPengeluaran(period)}
                className={`flex-1 py-1 px-3 whitespace-nowrap text-[10px] font-bold rounded transition-all cursor-pointer text-center ${
                  periodFilterPengeluaran === period ? "bg-[var(--card)] text-[#065f46]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {period === "harian" ? "Harian" : "Mingguan"}
              </button>
            ))}
          </div>

          {periodFilterPengeluaran === "harian" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Hari Ini</span>
                  <p className="text-lg font-mono font-black text-[var(--text-primary)]">{formatIDR(harianStats.spentToday)}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Sisa Hari Ini</span>
                  <p className="text-lg font-mono font-black text-[#065f46]">{formatIDR(harianStats.remainingToday)}</p>
                </div>
              </div>

              <div className="h-1.5 w-full bg-[var(--card)] rounded-full overflow-hidden">
                <div className="h-full bg-[#065f46] rounded-full" style={{ width: `${Math.min(harianStats.pctUsed, 100)}%` }} />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="bg-[var(--card)] p-2.5 rounded-xl border border-[var(--border)] text-xs">
                  <span className="text-[9px] text-[var(--text-secondary)] block">Pokok</span>
                  <span className="font-mono text-[var(--warning-text)] font-bold text-sm block mt-0.5">{formatIDR(harianStats.kebutuhanToday)}</span>
                </div>
                <div className="bg-[var(--card)] p-2.5 rounded-xl border border-[var(--border)] text-xs">
                  <span className="text-[9px] text-[var(--text-secondary)] block">Jajan</span>
                  <span className="font-mono text-[var(--danger-text)] font-bold text-sm block mt-0.5">{formatIDR(harianStats.keinginanToday)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Minggu Ini</span>
                  <p className="text-lg font-mono font-black text-[var(--text-primary)]">{formatIDR(mingguanStats.totalSpentThisWeek)}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Rata-rata</span>
                  <p className="text-lg font-mono font-black text-[var(--text-primary)]">{formatIDR(mingguanStats.avgSpentPerDay)}</p>
                </div>
              </div>

              <div className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Terboros:</span>
                  <strong className="text-[var(--text-primary)] font-bold">{mingguanStats.highestDay} ({formatIDR(mingguanStats.highestAmount)})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Terhemat:</span>
                  <strong className="text-[var(--text-primary)] font-bold">{mingguanStats.lowestDay} ({formatIDR(mingguanStats.lowestAmount)})</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Siklus Lalu:</span>
                  <strong className={mingguanStats.diffPct > 0 ? "text-[var(--danger-text)]" : "text-[var(--accent)]"}>
                    {mingguanStats.diffPct > 0 ? `+${mingguanStats.diffPct}%` : `${mingguanStats.diffPct}%`}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: ANGGARAN */}
      {/* ========================================================= */}
      {activeMainTab === "anggaran" && (
        <div className="space-y-5 animate-fadeIn">
          {/* Sub Navigation pills */}
          <div className="flex bg-[var(--card)] p-0.5 rounded-lg border border-[var(--border)] text-xs gap-1">
            {(["pacing", "proyeksi"] as const).map((sub) => (
              <button
                key={sub}
                onClick={() => setSubTabAnggaran(sub)}
                className={`flex-1 py-1 px-3 whitespace-nowrap text-[10px] font-bold rounded transition-all cursor-pointer text-center ${
                  subTabAnggaran === sub ? "bg-[var(--card)] text-[#065f46]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {sub === "pacing" ? "Analisis Pacing" : "Proyeksi"}
              </button>
            ))}
          </div>

          {subTabAnggaran === "pacing" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-0.5">
                  <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Anggaran Bulanan</span>
                  <p className="text-lg font-mono font-black text-[var(--text-primary)]">{formatIDR(siklusStats.cycleBudget)}</p>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Sisa Anggaran</span>
                  <p className="text-lg font-mono font-black text-[#065f46]">{formatIDR(siklusStats.cycleRemaining)}</p>
                </div>
              </div>

              <div className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Rekomendasi Batas Baru:</span>
                  <strong className="text-[#065f46] font-mono">{formatIDR(siklusStats.updatedSafeDailyBudget)}/hari</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Rata-rata Penggunaan:</span>
                  <strong className="text-[var(--text-primary)] font-mono">{formatIDR(siklusStats.cycleAvgDailySpent)}/hari</strong>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Proyeksi Pengeluaran Akhir Siklus</span>
                <p className="text-xl font-mono font-black text-[var(--text-primary)]">{formatIDR(siklusStats.projectedEndSpend)}</p>
              </div>

              <div className={`p-3.5 rounded-xl border ${
                siklusStats.isProjectedOverBudget 
                  ? "bg-[var(--danger-bg)]/50 border-[var(--danger-border)] text-[var(--danger-text)]" 
                  : "bg-[var(--accent)]/15 border-emerald-500/20 text-[#065f46]"
              } text-xs space-y-1`}>
                <strong className="uppercase tracking-wider">Peluang Defisit: {siklusStats.isProjectedOverBudget ? "Tinggi 🚨" : "Rendah 🌲"}</strong>
                <p className="leading-relaxed">
                  {siklusStats.isProjectedOverBudget 
                    ? `Berdasarkan rata-rata, pengeluaran akhir diproyeksikan melebihi budget sebesar ${formatIDR(Math.abs(siklusStats.cycleBudget - siklusStats.projectedEndSpend))}.`
                    : `Berdasar tren saat ini, anggaran masih akan tersisa ${formatIDR(Math.max(0, siklusStats.cycleBudget - siklusStats.projectedEndSpend))} di akhir periode.`
                  }
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: RENCANA */}
      {/* ========================================================= */}
      {activeMainTab === "rencana" && (
        <div className="space-y-5 animate-fadeIn">
          {/* Sub Navigation pills */}
          <div className="flex bg-[var(--card)] p-0.5 rounded-lg border border-[var(--border)] text-xs overflow-x-auto scrollbar-none gap-1">
            {(["darurat", "tagihan", "target", "cashflow", "riwayat"] as PerencanaanSubTab[]).map((sub) => {
              const isSubActive = subTabRencana === sub;
              const subLabels: Record<PerencanaanSubTab, string> = {
                darurat: "Dana Darurat",
                tagihan: "Tagihan Rutin",
                target: "Target Keuangan",
                cashflow: "Proyeksi Cashflow",
                riwayat: "Riwayat & Ekspor"
              };

              return (
                <button
                  key={sub}
                  onClick={() => setSubTabRencana(sub)}
                  className={`flex-1 py-1.5 px-2 text-[9.5px] font-bold rounded transition-all cursor-pointer text-center whitespace-nowrap ${
                    isSubActive ? "bg-[var(--card)] text-[#065f46]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {subLabels[sub]}
                </button>
              );
            })}
          </div>

          {subTabRencana === "darurat" && (
            <div className="space-y-3">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-[var(--text-secondary)]">PROGRES DANA DARURAT</span>
                <span className="text-[#065f46] font-bold">{emergencyFundStats.percentage}%</span>
              </div>
              <div className="h-1.5 w-full bg-[var(--card)] rounded-full overflow-hidden">
                <div className="h-full bg-[#065f46]" style={{ width: `${emergencyFundStats.percentage}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <span className="text-[9px] text-[var(--text-secondary)] block uppercase">Terkumpul</span>
                  <span className="font-mono text-[var(--text-primary)] font-bold">{formatIDR(emergencyFundStats.accumulated)}</span>
                </div>
                <div>
                  <span className="text-[9px] text-[var(--text-secondary)] block uppercase">Target</span>
                  <span className="font-mono text-[var(--text-primary)] font-bold">{formatIDR(emergencyFundStats.target)}</span>
                </div>
              </div>
            </div>
          )}

          {subTabRencana === "tagihan" && (
            <div className="space-y-2">
              {recurringBills.map((bill) => (
                <div key={bill.name} className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] flex justify-between items-center text-xs">
                  <div>
                    <strong className="text-[var(--text-primary)] block">{bill.name}</strong>
                    <span className="text-[9px] text-[var(--text-secondary)] block mt-0.5 font-mono">{bill.due}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-[var(--text-primary)] block">{formatIDR(bill.amount)}</span>
                    <span className={`text-[9px] font-bold block ${bill.status === "Sudah Dibayar" ? "text-[#065f46]" : "text-[var(--warning-text)]"}`}>
                      {bill.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {subTabRencana === "target" && (
            <div className="space-y-3">
              {goals.length === 0 ? (
                <p className="text-[10px] text-[var(--text-secondary)] italic p-2">
                  Belum ada target keuangan. Tambah lewat tab <strong>Goals</strong> (menu navigasi bawah).
                </p>
              ) : (
                goals.map((g) => {
                  const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
                  return (
                    <div key={g.id} className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-1.5 text-xs">
                      <div className="flex justify-between font-bold text-[var(--text-primary)]">
                        <span>{g.name}</span>
                        <span className="font-mono text-[#065f46]">{pct}%</span>
                      </div>
                      <div className="h-1 w-full bg-[var(--card)] rounded-full overflow-hidden">
                        <div className="h-full bg-[#065f46]" style={{ width: pct + "%" }} />
                      </div>
                      <div className="flex justify-between text-[9px] text-[var(--text-secondary)] font-mono">
                        <span>Terkumpul {formatIDR(g.currentAmount)}</span>
                        <span>Target {formatIDR(g.targetAmount)}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {subTabRencana === "cashflow" && (() => {
            const eff = getEffectiveCycle(profile, realToday);
            const cycleInfo = getCycleInfo(realToday, profile?.cycleStartDay || 1);
            const totalDays = cycleInfo.totalDays;
            const daysElapsed = cycleInfo.cycleDay;
            const daysLeft = Math.max(1, totalDays - daysElapsed);

            // CC/PL bills that fall due within this cycle (statement already posted or upcoming)
            const ccPaylaterBills = (transactions || []).filter((t) => {
              const isCc = t.paymentMethod === PaymentMethod.BNPL ||
                t.aiDetails?.paymentMethodDetail === "Credit Card" ||
                t.aiDetails?.paymentMethodDetail === "PayLater" ||
                ["BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB", "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana", "Traveloka PayLater", "OVO PayLater"].includes(t.aiDetails?.fundingSource || "");
              return isCc && !t.isCcPayment && t.timestamp >= (eff.isPartial ? (profile?.onboardedAt || 0) : 0);
            }).reduce((s, t) => s + t.amount, 0);

            const spentSoFar = siklusStats.cycleSpent;
            const avgDaily = daysElapsed > 0 ? spentSoFar / daysElapsed : 0;
            const projectedTotalSpend = avgDaily * totalDays;
            const projectedRemaining = Math.max(0, eff.cycleBudget - projectedTotalSpend);
            const netCashflow = eff.cycleBudget - spentSoFar - ccPaylaterBills;

            // Kelebihan uang di HARI TERAKHIR siklus = sisa buffer + sisa budget (bisa dialihkan ke tabungan/lain)
            const isLastDay = daysElapsed >= totalDays;
            const bufferTotal = eff.bufferAmount;
            const bufferSpentSoFar = (transactions || []).filter((t) =>
              t.isFixedExpense && t.timestamp >= (eff.isPartial ? (profile?.onboardedAt || 0) : 0) && t.timestamp <= realToday.getTime()
            ).reduce((s, t) => s + t.amount, 0);
            const bufferRemaining = Math.max(0, bufferTotal - bufferSpentSoFar);
            const kelebihanUang = isLastDay ? (bufferRemaining + Math.max(0, netCashflow)) : 0;

            return (
              <div className="space-y-2 text-xs text-[var(--text-secondary)]">
                <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]">
                  <span>Anggaran Siklus:</span>
                  <span className="font-mono text-[var(--text-primary)] font-bold">{formatIDR(eff.cycleBudget)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]">
                  <span>Terpakai ({daysElapsed} hr):</span>
                  <span className="font-mono text-[var(--text-primary)] font-bold">{formatIDR(spentSoFar)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]">
                  <span>Tagihan CC/PL dlm siklus:</span>
                  <span className="font-mono text-[var(--warning-text)] font-bold">{formatIDR(ccPaylaterBills)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]">
                  <span>Proyeksi total akhir:</span>
                  <span className="font-mono text-[var(--text-primary)] font-bold">{formatIDR(projectedTotalSpend)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-[var(--border)]">
                  <span>Sisa proyeksi ({daysLeft} hr):</span>
                  <span className="font-mono text-[#065f46] font-bold">{formatIDR(projectedRemaining)}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-[var(--border)] font-bold">
                  <span className="text-[var(--text-primary)]">Net Arus Kas:</span>
                  <span className="font-mono text-[#065f46]">{formatIDR(netCashflow)}</span>
                </div>
                {isLastDay && (
                  <div className="flex flex-col gap-1.5 pt-2 pb-2 border-b border-[var(--border)] bg-[var(--accent-light)]/40 rounded-xl p-2.5">
                    <span className="text-[var(--accent)] font-bold text-[11px] uppercase tracking-wide">💡 Kelebihan Uang Bulan Ini</span>
                    <div className="flex justify-between items-center">
                      <span>Sisa Buffer:</span>
                      <span className="font-mono text-[var(--accent)] font-bold">{formatIDR(bufferRemaining)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Sisa Budget:</span>
                      <span className="font-mono text-[var(--accent)] font-bold">{formatIDR(Math.max(0, netCashflow))}</span>
                    </div>
                    <div className="flex justify-between items-center font-bold border-t border-[var(--accent)]/20 pt-1.5">
                      <span className="text-[var(--accent)]">Total Kelebihan:</span>
                      <span className="font-mono text-[var(--accent)]">{formatIDR(kelebihanUang)}</span>
                    </div>
                    <p className="text-[9px] leading-relaxed text-[var(--text-muted)] pt-1">
                      Uang ini bebas dialokasikan: tabungan tambahan, cicilan dipercepat, atau dana darurat. Direset saat gaji masuk.
                    </p>
                  </div>
                )}
                <p className="text-[9px] leading-relaxed pt-1 text-[var(--text-muted)]">
                  Proyeksi berdasar rata-rata harian riil × sisa hari. Net arus kas = anggaran − terpakai − tagihan CC/PL yang jatuh tempo di siklus ini.
                </p>
              </div>
            );
          })()}

          {subTabRencana === "riwayat" && (
            <div className="space-y-3 text-xs">
              <p className="text-[var(--text-secondary)]">Unduh data laporan keuangan dan transaksi dalam format standar (.csv).</p>
              <button 
                onClick={() => alert("Mengunduh ekspor berkas data transaksi Senrei...")}
                className="w-full bg-[#065f46] hover:bg-[#065f46]/95 text-white font-black py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>EKSPOR DATA (.CSV)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Month Picker Modal */}
      {showMonthPicker && (
        <div className="fixed inset-0 bg-[var(--card)] backdrop-blur-md flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 w-full max-w-sm space-y-4 shadow-2xl relative animate-scaleUp">
            <div className="space-y-1">
              <h3 className="font-serif text-lg font-black text-[var(--text-primary)]">Pilih Siklus Bulanan</h3>
              <p className="text-xs text-[var(--text-secondary)]">Pilih siklus laporan keuangan yang ingin Anda analisis:</p>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {availableMonths.map((monthDate) => {
                const isSelected = selectedMonth.getFullYear() === monthDate.getFullYear() && 
                                   selectedMonth.getMonth() === monthDate.getMonth();
                const isCurrent = realToday.getFullYear() === monthDate.getFullYear() &&
                                  realToday.getMonth() === monthDate.getMonth();
                
                return (
                  <button
                    key={monthDate.getTime()}
                    onClick={() => {
                      setSelectedMonth(monthDate);
                      setShowMonthPicker(false);
                    }}
                    className={`w-full p-3.5 rounded-2xl border text-left flex justify-between items-center transition-all cursor-pointer ${
                      isSelected 
                        ? "bg-[#065f46]/10 border-[#065f46] text-[#065f46]" 
                        : "bg-[var(--card)] border-[var(--border)] hover:border-[var(--text-primary)] text-[var(--text-primary)]"
                    }`}
                  >
                    <div className="flex flex-col">
                      <span className="text-xs font-bold font-mono">
                        {INDONESIAN_MONTHS[monthDate.getMonth()]} {monthDate.getFullYear()}
                      </span>
                      <span className="text-[10px] text-[var(--text-secondary)] mt-0.5 font-mono">
                        1–{new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()} {INDONESIAN_MONTHS[monthDate.getMonth()]}
                      </span>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 text-[#065f46]" />
                    )}
                    {!isSelected && isCurrent && (
                      <span className="text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[var(--accent-hover)] text-[var(--text-secondary)]">Siklus Aktif</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => setShowMonthPicker(false)}
                className="flex-1 bg-[var(--card)] border border-[var(--border)] text-[var(--text-primary)] hover:text-[var(--text-primary)] hover:bg-[var(--card)] font-bold py-2.5 rounded-xl text-xs text-center cursor-pointer transition-all"
              >
                Kembali
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

