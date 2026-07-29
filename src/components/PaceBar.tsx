import React from "react";
import { motion } from "motion/react";
import { CheckCircle2, AlertTriangle, AlertOctagon, TrendingDown, Wallet, ShoppingBag, CalendarDays } from "lucide-react";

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
  cycleBasis?: number;
}

export default function PaceBar({ categories, cycleDay, cycleLength, moneyPersonality, fixedExpenses = 0, activeStageId, onQuickDeposit, incomeMonthly = 0, bufferTotal = 0, bufferSpent = 0, cycleBasis = 0 }: PaceBarProps) {

  // Pace calculations
  const calculatePace = (spent: number, allocated: number, isJajan = false) => {
    const expectedPace = (cycleDay / cycleLength) * allocated;
    
    let status: "safe" | "warn" | "over" = "safe";
    let statusText = "Aman";
    let statusDesc = "Pengeluaran seimbang dengan hari.";
    let icon = <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" />;
    let colorClass = "bg-[var(--accent)]";
    let textClass = "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20 text-[var(--accent)]";

    if (spent > allocated) {
      status = "over";
      statusText = "Overbudget";
      statusDesc = "Melebihi budget bulan ini.";
      icon = <AlertOctagon className="h-4 w-4 text-[var(--danger-text)]" />;
      colorClass = "bg-[var(--danger-text)]";
      textClass = "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]";
    } else if (spent > expectedPace) {
      status = "warn";
      statusText = "Waspada";
      statusDesc = "Pengeluaran lebih cepat dari sisa hari.";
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
  
  // % dihitung dari cycleBasis (budget bersih, tanpa buffer & kos yang terpisah).
  const incomeBasis = cycleBasis > 0 ? cycleBasis : (
    categories.kebutuhan.allocated + categories.keinginan.allocated + categories.tabungan.allocated
  );
  const kebutuhanPct = incomeBasis > 0 ? Math.round((categories.kebutuhan.allocated / incomeBasis) * 100) : 50;
  const keinginanPct = incomeBasis > 0 ? Math.round((categories.keinginan.allocated / incomeBasis) * 100) : 30;
  const tabunganPct = incomeBasis > 0
    ? Math.round((categories.tabungan.allocated / incomeBasis) * 100)
    : 0;

  // Tabungan is tracked positively (higher is better!)
  const sPercentage = categories.tabungan.allocated > 0 
    ? Math.min(Math.round((categories.tabungan.spent / categories.tabungan.allocated) * 100), 100) 
    : 0;

  return (
    <div className="flex flex-col gap-5 p-5 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm">
      {/* 1. Compact Cycle Info Header */}
      {(() => {
        const totalSpent = categories.kebutuhan.spent + categories.keinginan.spent;
        const totalBudget = categories.kebutuhan.allocated + categories.keinginan.allocated;
        const usedPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
        const dayProgress = cycleLength > 0 ? Math.round((cycleDay / cycleLength) * 100) : 0;
        const statusColor = usedPct > 100 ? "var(--danger-text)" : usedPct > dayProgress ? "var(--warning-text)" : "var(--accent)";
        return (
          <div className="flex items-center gap-3 px-0.5">
            <div className="flex items-center gap-1.5 shrink-0">
              <CalendarDays className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span className="text-[11px] text-[var(--text-secondary)] font-semibold tabular-nums">
                {cycleDay}<span className="text-[var(--text-muted)] font-normal">/{cycleLength}</span>
              </span>
            </div>
            <div className="flex-1 h-1.5 rounded-full bg-[var(--tab-bar)] overflow-hidden border border-[var(--border)]">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: statusColor }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(usedPct, 100)}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </div>
            <span className="text-[11px] font-bold font-mono tabular-nums shrink-0" style={{ color: statusColor }}>
              {usedPct}%
            </span>
          </div>
        );
      })()}

      {/* 2. Progress Bars */}
      <div className="flex flex-col gap-4">
        {/* Kategori 1: Pokok */}
        <div className="bg-[var(--card)] p-3.5 rounded-2xl border border-[var(--border)]">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-[var(--accent)]" />
                Kebutuhan ({kebutuhanPct}%)
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Makan, belanja harian, tagihan</p>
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
              title="Garis target hari ini"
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
                Keinginan ({keinginanPct}%)
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Kopi, belanja opsional, hiburan</p>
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
                Target: <strong className="text-[var(--accent)] font-semibold">{categories.tabungan.activeStageName}</strong>
              </p>
            </div>
            <div className="flex items-center gap-0.5 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-[var(--text-secondary)]/10 text-[var(--accent)] border border-teal-500/20 shrink-0">
              <TrendingDown className="h-3 w-3 rotate-180" /> Prioritas
            </div>
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className="text-[var(--accent)] font-bold">{formatIDR(categories.tabungan.spent)}</span>
            <span className="text-[var(--text-secondary)]">Target: {formatIDR(categories.tabungan.allocated)}</span>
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
            <span>Progress: <strong className="text-[var(--accent)] font-mono font-bold">{sPercentage}%</strong></span>
            {sPercentage >= 100 ? (
              <span className="text-[var(--accent)] font-bold">🎯 Target Bulanan Tercapai!</span>
            ) : (
              <span>Kurang {formatIDR(Math.max(categories.tabungan.allocated - categories.tabungan.spent, 0))} lagi</span>
            )}
          </div>
        </div>

        {/* Kategori 4: Buffer (Cadangan Biaya Tetap) */}
        {(() => {
          const sisaBuffer = Math.max(0, bufferTotal - bufferSpent);
          const bufferPct = bufferTotal > 0 ? Math.round((sisaBuffer / bufferTotal) * 100) : 0;
          const isDeficit = bufferSpent > bufferTotal;

          let statusText = "Sehat";
          let badgeClass = "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20";
          let barColor = "bg-[var(--accent)]";

          if (isDeficit) {
            statusText = "Defisit";
            badgeClass = "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)]";
            barColor = "bg-[var(--danger-text)]";
          } else if (bufferPct <= 20) {
            statusText = "Kritis";
            badgeClass = "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)]";
            barColor = "bg-[var(--danger-text)]";
          } else if (bufferPct <= 50) {
            statusText = "Waspada";
            badgeClass = "text-[var(--warning-text)] bg-[var(--warning-text)]/10 border-amber-200";
            barColor = "bg-[var(--warning-text)]";
          }

          return (
            <div className={`bg-[var(--card)] p-3.5 rounded-2xl border ${isDeficit ? "border-[var(--danger-border)]" : "border-[var(--border)]"}`}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h4 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Wallet className="h-4 w-4 text-[var(--accent)]" />
                    Buffer Cadangan ({bufferPct}%)
                  </h4>
                  <p className="text-[10px] text-[var(--text-secondary)] mt-0.5">Biaya rutin dan tidak terduga</p>
                </div>
                <div className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${badgeClass}`}>
                  {isDeficit ? <AlertOctagon className="h-3.5 w-3.5" /> : bufferPct <= 50 ? <AlertTriangle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                  <span>{statusText}</span>
                </div>
              </div>
              
              <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
                <span className={isDeficit ? "text-[var(--danger-text)] font-bold" : "text-[var(--text-primary)] font-bold"}>{formatIDR(bufferSpent)}</span>
                <span className="text-[var(--text-secondary)]">dari {formatIDR(bufferTotal)} (sisa {formatIDR(sisaBuffer)})</span>
              </div>

              <div className="relative w-full h-3 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]">
                <motion.div
                  className={`h-full rounded-full ${barColor}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${bufferTotal > 0 ? Math.min((bufferSpent / bufferTotal) * 100, 100) : 0}%` }}
                  transition={{ duration: 0.8 }}
                />
              </div>
              {isDeficit ? (
                <p className="text-[9px] text-[var(--danger-text)] mt-1.5 italic font-sans">Buffer defisit! Kelebihan {formatIDR(bufferSpent - bufferTotal)} diambil dari sisa budget.</p>
              ) : bufferPct <= 30 ? (
                <p className="text-[9px] text-[var(--warning-text)] mt-1.5 font-sans font-medium">⚠️ Buffer menipis — pertimbangkan hemat pengeluaran rutin.</p>
              ) : null}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
