import React, { useState } from "react";
import { Transaction, TransactionCategory } from "../types";
import { Calendar, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";

interface ActivityHeatmapProps {
  transactions: Transaction[];
  dailyBudget?: number;
  onSelectDayTransactions?: (timestamp: number) => void;
  onAddTransactionAtTimestamp?: (timestamp: number) => void;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (txId: number) => void;
}

const formatCompact = (amount: number): string => {
  if (amount < 1000) return "";
  if (amount < 1000000) return Math.round(amount / 1000) + "rb";
  return (amount / 1000000).toFixed(amount % 1000000 === 0 ? 0 : 2).replace(/\.?0+$/, "") + "jt";
};

export default function ActivityHeatmap({ 
  transactions,
  dailyBudget,
  onSelectDayTransactions,
  onAddTransactionAtTimestamp,
  onEditTransaction,
  onDeleteTransaction
}: ActivityHeatmapProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const today = new Date();
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const handlePrevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const handleResetToToday = () => {
    setCurrentDate(new Date());
  };

  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === month;

  const firstDayOfMonth = new Date(year, month, 1);
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();

  let firstDayIndex = firstDayOfMonth.getDay() - 1;
  if (firstDayIndex < 0) firstDayIndex = 6;

  const dailyTransactions: Record<number, Transaction[]> = {};
  const dailyTotalSpent: Record<number, number> = {};

  transactions.forEach((tx) => {
    const txDate = new Date(tx.timestamp);
    if (txDate.getFullYear() === year && txDate.getMonth() === month) {
      const dayNum = txDate.getDate();
      if (!dailyTransactions[dayNum]) {
        dailyTransactions[dayNum] = [];
        dailyTotalSpent[dayNum] = 0;
      }
      dailyTransactions[dayNum].push(tx);
      if (tx.category !== TransactionCategory.Tabungan && !tx.isCcPayment) {
        dailyTotalSpent[dayNum] += tx.amount;
      }
    }
  });

  const getIntensityClass = (amount: number) => {
    if (amount === 0) return "bg-[var(--card)] text-[var(--text-secondary)] hover:bg-[var(--tab-bar)] border-[var(--border-light)]";
    if (amount < 50000) return "bg-[var(--accent-light)] text-[var(--accent)] hover:bg-[var(--accent-light)] border-[var(--accent)]/20";
    if (amount < 200000) return "bg-[var(--accent-light)]/70 text-[var(--accent)] hover:bg-[var(--accent)]/20 border-[var(--accent)]/20/30";
    if (amount < 750000) return "bg-[var(--accent-hover)] text-white hover:bg-[var(--accent)] border-[var(--accent)]/30";
    return "bg-[var(--accent)] text-white font-bold hover:bg-[var(--accent-hover)] border-[var(--accent)]";
  };

  const daysArray = Array.from({ length: totalDaysInMonth }, (_, i) => i + 1);
  const emptyBoxes = Array.from({ length: firstDayIndex }, (_, i) => i);

  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const handleDayClick = (dayNum: number) => {
    const ts = new Date(year, month, dayNum, 12, 0, 0, 0).getTime();
    onSelectDayTransactions?.(ts);
  };

  return (
    <div className="flex flex-col gap-4 p-5 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)] tracking-tight flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-[var(--accent)]" /> Kalender Dana
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Aktivitas transaksi bulan {monthNames[month]} {year}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Navigation Controls */}
          <div className="flex items-center gap-1 bg-[var(--tab-bar)] p-1 rounded-xl border border-[var(--border)]">
            <button
              onClick={handlePrevMonth}
              className="p-1 rounded-lg hover:bg-[var(--card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
              title="Bulan Sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold px-2 text-[var(--text-primary)] min-w-[90px] text-center">
              {monthNames[month]} {year}
            </span>
            <button
              onClick={handleNextMonth}
              className="p-1 rounded-lg hover:bg-[var(--card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
              title="Bulan Berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {!isCurrentMonth && (
            <button
              onClick={handleResetToToday}
              className="p-1.5 rounded-xl bg-[var(--accent-light)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-all text-xs font-semibold flex items-center gap-1 cursor-pointer"
              title="Kembali ke Bulan Ini"
            >
              <RotateCcw className="h-3 w-3" /> Bulan Ini
            </button>
          )}

          <div className="flex items-center gap-1 text-[9px] text-[var(--text-secondary)] font-mono ml-1 hidden sm:flex">
            <span>0</span>
            <div className="w-2.5 h-2.5 rounded bg-[var(--card)] border border-[var(--border-light)]" />
            <div className="w-2.5 h-2.5 rounded bg-[var(--accent-light)] border border-[var(--accent)]/20" />
            <div className="w-2.5 h-2.5 rounded bg-[var(--accent-light)]/70 border border-[var(--accent)]/20/30" />
            <div className="w-2.5 h-2.5 rounded bg-[var(--accent-hover)]" />
            <div className="w-2.5 h-2.5 rounded bg-[var(--accent)]" />
            <span>750k+</span>
          </div>
        </div>
      </div>

      <div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
          <span>Sen</span>
          <span>Sel</span>
          <span>Rab</span>
          <span>Kam</span>
          <span>Jum</span>
          <span>Sab</span>
          <span>Min</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {emptyBoxes.map((_, idx) => (
            <div key={`empty-${idx}`} className="aspect-square rounded-lg bg-transparent" />
          ))}

          {daysArray.map((dayNum) => {
            const amount = dailyTotalSpent[dayNum] || 0;
            const intensityClass = getIntensityClass(amount);
            const isToday = dayNum === today.getDate() && month === today.getMonth();
            const compact = formatCompact(amount);

            return (
              <button
                key={`day-${dayNum}`}
                onClick={() => handleDayClick(dayNum)}
                className={`relative aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-mono border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/50 cursor-pointer ${intensityClass} ${
                  isToday ? "ring-2 ring-[var(--accent)] font-extrabold" : ""
                }`}
              >
                <span>{dayNum}</span>
                {compact && (
                  <span className={`text-[7px] px-1 py-0.5 rounded-full font-semibold leading-none mt-px ${
                    dailyBudget && dailyBudget > 0
                      ? amount > dailyBudget
                        ? "bg-[var(--danger-bg)] text-[var(--danger-text)]"
                        : amount > dailyBudget * 0.7
                        ? "bg-[var(--warning-text)]/20 text-[var(--warning-text)]"
                        : amount > dailyBudget * 0.3
                        ? "bg-[var(--accent-light)] text-[var(--accent)]"
                        : "bg-[var(--accent-light)] text-[var(--accent)]"
                      : "bg-[var(--accent-light)] text-[var(--accent)]"
                  }`}>{compact}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
