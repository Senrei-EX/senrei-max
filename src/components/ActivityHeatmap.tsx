import React from "react";
import { Transaction } from "../types";
import { Calendar } from "lucide-react";

interface ActivityHeatmapProps {
  transactions: Transaction[];
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
}

export default function ActivityHeatmap({ 
  transactions,
  selectedDate,
  onSelectDate,
}: ActivityHeatmapProps) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-indexed

  const firstDayOfMonth = new Date(year, month, 1);
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  
  let firstDayIndex = firstDayOfMonth.getDay() - 1;
  if (firstDayIndex < 0) firstDayIndex = 6; // Sunday = 6

  const dailyTotalSpent: Record<number, number> = {};
  transactions.forEach((tx) => {
    const txDate = new Date(tx.timestamp);
    if (txDate.getFullYear() === year && txDate.getMonth() === month) {
      const dayNum = txDate.getDate();
      dailyTotalSpent[dayNum] = (dailyTotalSpent[dayNum] || 0) + tx.amount;
    }
  });

  const getIntensityClass = (amount: number) => {
    if (amount === 0) return "bg-slate-50 text-slate-450 hover:bg-slate-100 border-slate-100";
    if (amount < 50000) return "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-100/50";
    if (amount < 200000) return "bg-emerald-100/70 text-emerald-900 hover:bg-emerald-200/50 border-emerald-200/30";
    if (amount < 750000) return "bg-emerald-700 text-white hover:bg-emerald-850 border-emerald-800/30";
    return "bg-emerald-850 text-white font-bold hover:bg-emerald-900 border-emerald-900";
  };

  const daysArray = Array.from({ length: totalDaysInMonth }, (_, i) => i + 1);
  const emptyBoxes = Array.from({ length: firstDayIndex }, (_, i) => i);

  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const formatIDR = (num: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);

  return (
    <div className="flex flex-col gap-4 p-5 bg-white rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-emerald-700" /> Kalender Dana
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Grafik aktivitas transaksi bulan {monthNames[month]}
          </p>
        </div>
        
        {/* Legend */}
        <div className="flex items-center gap-1 text-[9px] text-slate-500 font-mono">
          <span>0</span>
          <div className="w-2.5 h-2.5 rounded bg-slate-50 border border-slate-100" />
          <div className="w-2.5 h-2.5 rounded bg-emerald-50 border border-emerald-100/50" />
          <div className="w-2.5 h-2.5 rounded bg-emerald-100/70 border border-emerald-200/30" />
          <div className="w-2.5 h-2.5 rounded bg-emerald-700" />
          <div className="w-2.5 h-2.5 rounded bg-emerald-850" />
          <span>750k+</span>
        </div>
      </div>

      {/* Grid Kalender */}
      <div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-slate-655 uppercase tracking-wider mb-2">
          <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {emptyBoxes.map((_, idx) => (
            <div key={`empty-${idx}`} className="aspect-square rounded-lg bg-transparent" />
          ))}

          {daysArray.map((dayNum) => {
            const amount = dailyTotalSpent[dayNum] || 0;
            const hasTxs = amount > 0;
            const intensityClass = getIntensityClass(amount);

            const isSelected =
              selectedDate.getDate() === dayNum &&
              selectedDate.getMonth() === month &&
              selectedDate.getFullYear() === year;

            const isToday =
              today.getDate() === dayNum && today.getMonth() === month;

            return (
              <button
                key={`day-${dayNum}`}
                onClick={() => onSelectDate(new Date(year, month, dayNum))}
                className={`relative aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-mono border transition-all duration-150 focus:outline-none cursor-pointer ${intensityClass} ${
                  isSelected
                    ? "ring-2 ring-emerald-800 scale-105 shadow-sm z-10 font-extrabold"
                    : isToday
                    ? "ring-2 ring-dashed ring-slate-300 font-bold"
                    : ""
                }`}
                title={`Tanggal ${dayNum}: Total ${formatIDR(amount)}`}
              >
                <span>{dayNum}</span>
                {hasTxs && (
                  <span className={`absolute bottom-1 w-1 h-1 rounded-full ${(isSelected || isToday) ? "bg-white" : "bg-emerald-700/80 opacity-80"}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
