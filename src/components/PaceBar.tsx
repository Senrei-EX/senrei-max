import React from "react";
import { motion } from "motion/react";
import { CheckCircle2, AlertTriangle, AlertOctagon, TrendingDown, Wallet, ShoppingBag } from "lucide-react";
import CycleProgressRing from "./CycleProgressRing";
import { MoneyPersonality } from "../types";
import { getJajanMicrocopy } from "../lib/categoryLabels";
import { formatIDR } from "../lib/formatters";

interface CategoryStat {
  spent: number;
  allocated: number;
  label: string;
}

interface PaceBarProps {
  categories: {
    kebutuhan: CategoryStat;
    keinginan: CategoryStat;
    tabungan: CategoryStat & { activeStageName: string };
  };
  cycleDay: number;
  cycleLength: number;
  moneyPersonality?: MoneyPersonality;
  fixedExpenses?: number;
  activeStageId?: string;
  onQuickDeposit?: (stageId: string) => void;
  incomeMonthly?: number;
  bufferTotal?: number;
  bufferSpent?: number;
}

export default function PaceBar({ categories, cycleDay, cycleLength, moneyPersonality, fixedExpenses = 0, activeStageId, onQuickDeposit, incomeMonthly = 0, bufferTotal = 0, bufferSpent = 0 }: PaceBarProps) {

  // Pace calculations
  const calculatePace = (spent: number, allocated: number, isJajan = false) => {
    const expectedPace = (cycleDay / cycleLength) * allocated;
    
    let status: "safe" | "warn" | "over" = "safe";
    let statusText = "Masih Aman";
    let statusDesc = "Pengeluaran seimbang dengan waktu berjalan.";
    let icon = <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />;
    let colorClass = "bg-[var(--accent)]";
    let textClass = "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20 text-[var(--accent)]";

    if (spent > allocated) {
      status = "over";
      statusText = "Kelebihan";
      statusDesc = "Anggaran terlampaui! Kurangi belanja kategori ini.";
      icon = <AlertOctagon className="h-4 w-4 text-[var(--danger-text)]" />;
      colorClass = "bg-[var(--danger-text)]";
      textClass = "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]";
    } else if (spent > expectedPace) {
      status = "warn";
      statusText = "Perlu Direm";
      statusDesc = "Pengeluaran lebih cepat dari sisa hari siklus.";
      icon = <AlertTriangle className="h-4 w-4 text-[var(--warning-text)]" />;
      colorClass = "bg-[var(--warning-text)]";
      textClass = "text-[var(--warning-text)] bg-[var(--warning-text)]/10 border-[var(--warning-text)]/20 text-[var(--warning-text)]";
    }

    if (isJajan) {
      const jajanMicro = getJajanMicrocopy(status, moneyPersonality || MoneyPersonality.Focus);
      statusText = jajanMicro.statusText;
      statusDesc = jajanMicro.statusDesc;
      if (status === "over") {
        icon = <AlertOctagon className="h-4 w-4 text-[var(--danger-text)]" />;
        colorClass = "bg-[var(--danger-text)]";
        textClass = "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]";
      } else if (status === "warn") {
        icon = <AlertTriangle className="h-4 w-4 text-[var(--warning-text)]" />;
        colorClass = "bg-[var(--warning-text)]";
      textClass = "text-[var(--warning-text)] bg-[var(--warning-text)]/10 border-[var(--warning-text)]/20 text-[var(--warning-text)]";
      } else {
        icon = <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />;
        colorClass = "bg-[var(--accent)]";
        textClass = "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20 text-[var(--accent)]";
      }
    }

    const percentage = allocated > 0 ? Math.min(Math.round((spent / allocated) * 100), 100) : 0;
    
    return { status, statusText, statusDesc, icon, colorClass, textClass, percentage };
  };

  const kPace = calculatePace(categories.kebutuhan.spent, categories.kebutuhan.allocated, false);
  const wPace = calculatePace(categories.keinginan.spent, categories.keinginan.allocated, true);
  
  // Porsi DIKUNCI ke basis income penuh (declare di awal siklus).
  // Tabungan tetap persis monthlySavingsContribution/income (10% dari 8jt = 800rb),
  // gak dipengaruhi sisa kas partial. Kebutuhan/Keinginan = sisa 90%.
  const incomeBasis = incomeMonthly > 0 ? incomeMonthly : (
    categories.kebutuhan.allocated + categories.keinginan.allocated + categories.tabungan.allocated
  );
  const kebutuhanPct = incomeBasis > 0 ? Math.round((categories.kebutuhan.allocated / incomeBasis) * 100) : 50;
  const keinginanPct = incomeBasis > 0 ? Math.round((categories.keinginan.allocated / incomeBasis) * 100) : 30;
  const tabunganPct = categories.tabungan.allocated > 0 && incomeBasis > 0
    ? Math.round((categories.tabungan.allocated / incomeBasis) * 100)
    : 0;

  // Tabungan is tracked positively (higher is better!)
  const sPercentage = categories.tabungan.allocated > 0 
    ? Math.min(Math.round((categories.tabungan.spent / categories.tabungan.allocated) * 100), 100) 
    : 0;

  return (
    <div className="flex flex-col gap-5 p-5 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm">
      {/* 1. Cycle Progress Ring at the Top */}
      <CycleProgressRing
        totalSpent={categories.kebutuhan.spent + categories.keinginan.spent}
        monthlyBudget={categories.kebutuhan.allocated + categories.keinginan.allocated}
        cycleDay={cycleDay}
        cycleLength={cycleLength}
      />

      {/* Divider */}
      <hr className="border-t border-[var(--border-light)]" />

      {/* 2. Progress Bars */}
      <div className="flex flex-col gap-4">
        {/* Kategori 1: Pokok */}
        <div className="bg-[var(--card)] p-3.5 rounded-2xl border border-[var(--border)]">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-[var(--accent)]" />
                Pokok ({kebutuhanPct}%)
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Belanja wajib, makan rutin, tagihan, bensin</p>
              {fixedExpenses > 0 && (
                <p className="text-[9px] text-[var(--accent)] font-semibold mt-0.5 leading-none">
                  * Terpotong biaya tetap: {formatIDR(fixedExpenses)}
                </p>
              )}
            </div>
            <div className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${kPace.textClass}`}>
              {kPace.icon}
              <span>{kPace.statusText}</span>
            </div>
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className="text-[var(--text-secondary)] font-bold">{formatIDR(categories.kebutuhan.spent)}</span>
            <span className="text-[var(--text-secondary)]">dari {formatIDR(categories.kebutuhan.allocated)} ({kPace.percentage}%)</span>
          </div>

          <div className="relative w-full h-3 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]">
            {/* Draw a subtle indicator line for the expected cycle day pace */}
            <div 
              style={{ left: `${(cycleDay / cycleLength) * 100}%` }} 
              className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-secondary)]/80 z-10"
              title="Garis target kecepatan hari ini"
            />
            <motion.div
              className={`h-full rounded-full ${kPace.colorClass}`}
              initial={{ width: 0 }}
              animate={{ width: `${kPace.percentage}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          <p className="text-[9px] text-[var(--text-secondary)] mt-1.5 italic font-sans">{kPace.statusDesc}</p>
        </div>

        {/* Kategori 2: Jajan */}
        <div className="bg-[var(--card)] p-3.5 rounded-2xl border border-[var(--border)]">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <ShoppingBag className="h-4 w-4 text-[var(--warning-text)]" />
                Jajan ({keinginanPct}%)
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Ngopi, nonton, jajan, hiburan</p>
            </div>
            <div className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${wPace.textClass}`}>
              {wPace.icon}
              <span>{wPace.statusText}</span>
            </div>
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className="text-[var(--text-secondary)] font-bold">{formatIDR(categories.keinginan.spent)}</span>
            <span className="text-[var(--text-secondary)]">dari {formatIDR(categories.keinginan.allocated)} ({wPace.percentage}%)</span>
          </div>

          <div className="relative w-full h-3 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]">
            <div 
              style={{ left: `${(cycleDay / cycleLength) * 100}%` }} 
              className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-secondary)]/80 z-10"
              title="Garis target kecepatan hari ini"
            />
            <motion.div
              className={`h-full rounded-full ${wPace.colorClass}`}
              initial={{ width: 0 }}
              animate={{ width: `${wPace.percentage}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          <p className="text-[9px] text-[var(--text-secondary)] mt-1.5 italic font-sans">{wPace.statusDesc}</p>
        </div>

        {/* Kategori 3: Tabungan Aktif (Terikat ke Tangga Prioritas Aktif) */}
        <div
          onClick={() => {
            if (activeStageId && onQuickDeposit) {
              onQuickDeposit(activeStageId);
            }
          }}
          className={`bg-[var(--accent-light)]/50 p-3.5 rounded-2xl border border-[var(--accent)]/20 ${activeStageId && onQuickDeposit ? "cursor-pointer hover:bg-[var(--accent-light)]/50 transition-all active:scale-[0.98]" : ""}`}
        >
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-bold text-[var(--accent)] flex items-center gap-1">
                Tabungan Aktif ({tabunganPct}%)
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                Disalurkan langsung ke: <strong className="text-[var(--accent)] font-semibold">{categories.tabungan.activeStageName}</strong>
              </p>
              <p className="text-[9px] text-[var(--text-muted)] mt-0.5 italic">
                20% dari budget bersih (setelah biaya tetap & buffer)
              </p>
            </div>
            <div className="flex items-center gap-0.5 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[var(--text-secondary)]/10 text-[var(--accent)] border border-teal-500/20 shrink-0">
              <TrendingDown className="h-3 w-3 rotate-180" /> Prioritas
            </div>
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className="text-[var(--accent)] font-bold">{formatIDR(categories.tabungan.spent)}</span>
            <span className="text-[var(--text-secondary)]">Target Alokasi: {formatIDR(categories.tabungan.allocated)}</span>
          </div>

          <div className="w-full h-3 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]">
            <motion.div
              className="h-full rounded-full bg-[var(--accent)]"
              initial={{ width: 0 }}
              animate={{ width: `${sPercentage}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          <div className="flex justify-between items-center mt-1.5 text-[9px] text-[var(--text-secondary)]">
            <span>Progress alokasi tabungan bulan ini: <strong className="text-[var(--accent)] font-mono font-bold">{sPercentage}%</strong></span>
            {sPercentage >= 100 ? (
              <span className="text-[var(--accent)] font-bold">🎯 Target Bulanan Tercapai!</span>
            ) : (
              <span>Rekomendasi sisihkan {formatIDR(Math.max(categories.tabungan.allocated - categories.tabungan.spent, 0))} lagi</span>
            )}
          </div>
        </div>

        {/* Kategori 4: Buffer (Cadangan Biaya Tetap) */}
        <div className={`bg-[var(--card)] p-3.5 rounded-2xl border ${bufferSpent > bufferTotal ? "border-[var(--danger-border)]" : "border-[var(--border)]"}`}>
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-[var(--info-text)]" />
                Buffer Cadangan ({bufferTotal > 0 ? Math.round((Math.max(0, bufferTotal - bufferSpent) / bufferTotal) * 100) : 0}% sisa)
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Cadangan biaya tetap (langganan, listrik, lupa catat)</p>
            </div>
            {bufferSpent > bufferTotal && (
              <div className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)]">
                <AlertOctagon className="h-4 w-4" />
                <span>Defisit</span>
              </div>
            )}
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className={bufferSpent > bufferTotal ? "text-[var(--danger-text)] font-bold" : "text-[var(--text-secondary)] font-bold"}>{formatIDR(bufferSpent)}</span>
            <span className="text-[var(--text-secondary)]">dari {formatIDR(bufferTotal)} (sisa {formatIDR(Math.max(0, bufferTotal - bufferSpent))})</span>
          </div>

          <div className="relative w-full h-3 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]">
            <motion.div
              className={`h-full rounded-full ${bufferSpent > bufferTotal ? "bg-[var(--danger-text)]" : "bg-[var(--info-text)]"}`}
              initial={{ width: 0 }}
              animate={{ width: `${bufferTotal > 0 ? Math.min((bufferSpent / bufferTotal) * 100, 100) : 0}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          {bufferSpent > bufferTotal && (
            <p className="text-[9px] text-[var(--danger-text)] mt-1.5 italic font-sans">Buffer defisit! Kelebihan {formatIDR(bufferSpent - bufferTotal)} diambil dari sisa budget.</p>
          )}
        </div>
      </div>
    </div>
  );
}
