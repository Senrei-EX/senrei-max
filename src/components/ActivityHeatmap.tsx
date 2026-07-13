import React, { useState } from "react";
import { Transaction, TransactionCategory } from "../types";
import { Calendar, Wallet, ShoppingBag, PiggyBank } from "lucide-react";

interface ActivityHeatmapProps {
  transactions: Transaction[];
  onSelectDayTransactions?: (txs: Transaction[], dateStr: string) => void;
}

export default function ActivityHeatmap({ transactions }: ActivityHeatmapProps) {
  const [selectedDayInfo, setSelectedDayInfo] = useState<{
    dateStr: string;
    txs: Transaction[];
  } | null>(null);

  // Helper to get days in the current month
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth(); // 0-indexed

  const firstDayOfMonth = new Date(year, month, 1);
  const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
  
  // Day of week for the 1st of month (0 = Sunday, 1 = Monday, etc.)
  // Let's adjust to starting with Monday (0 = Monday, 6 = Sunday)
  let firstDayIndex = firstDayOfMonth.getDay() - 1;
  if (firstDayIndex < 0) firstDayIndex = 6; // Sunday is 6

  // Group transactions by date day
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
      dailyTotalSpent[dayNum] += tx.amount;
    }
  });

  // Calculate intensity levels
  const getIntensityClass = (amount: number) => {
    if (amount === 0) return "bg-slate-950/60 text-slate-500 hover:bg-slate-900 border-transparent";
    if (amount < 50000) return "bg-teal-950/20 text-teal-300 hover:bg-teal-950/40 border-teal-950";
    if (amount < 200000) return "bg-teal-900/40 text-teal-200 hover:bg-teal-900/60 border-teal-900/50";
    if (amount < 750000) return "bg-teal-800/60 text-teal-100 hover:bg-teal-800/80 border-teal-700/50";
    return "bg-teal-500 text-slate-950 font-bold hover:bg-teal-400 border-teal-300";
  };

  // Generate days array
  const daysArray = Array.from({ length: totalDaysInMonth }, (_, i) => i + 1);
  const emptyBoxes = Array.from({ length: firstDayIndex }, (_, i) => i);

  // Month names
  const monthNames = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  ];

  const handleDayClick = (dayNum: number) => {
    const txs = dailyTransactions[dayNum] || [];
    const dateString = `${dayNum} ${monthNames[month]} ${year}`;
    setSelectedDayInfo({
      dateStr: dateString,
      txs,
    });
  };

  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  return (
    <div className="flex flex-col gap-4 p-5 bg-slate-900/40 rounded-3xl border border-slate-800/80 backdrop-blur-md">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-100 tracking-tight flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-teal-400" /> Kalender Aliran Dana
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Grafik aktivitas transaksi bulan {monthNames[month]}
          </p>
        </div>
        
        {/* Heatmap Legend */}
        <div className="flex items-center gap-1 text-[9px] text-slate-500 font-mono">
          <span>0</span>
          <div className="w-2.5 h-2.5 rounded bg-slate-950/60" />
          <div className="w-2.5 h-2.5 rounded bg-teal-950/30" />
          <div className="w-2.5 h-2.5 rounded bg-teal-900/50" />
          <div className="w-2.5 h-2.5 rounded bg-teal-800/70" />
          <div className="w-2.5 h-2.5 rounded bg-teal-500" />
          <span>750k+</span>
        </div>
      </div>

      {/* Grid Kalender */}
      <div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
          <span>Sen</span>
          <span>Sel</span>
          <span>Rab</span>
          <span>Kam</span>
          <span>Jum</span>
          <span>Sab</span>
          <span>Min</span>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {/* Empty spacer boxes for offset days */}
          {emptyBoxes.map((_, idx) => (
            <div key={`empty-${idx}`} className="aspect-square rounded-lg bg-transparent" />
          ))}

          {/* Actual days */}
          {daysArray.map((dayNum) => {
            const hasTxs = !!dailyTransactions[dayNum]?.length;
            const amount = dailyTotalSpent[dayNum] || 0;
            const intensityClass = getIntensityClass(amount);
            const isToday = dayNum === today.getDate() && month === today.getMonth();

            return (
              <button
                key={`day-${dayNum}`}
                onClick={() => handleDayClick(dayNum)}
                className={`relative aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-mono border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-teal-400/50 cursor-pointer ${intensityClass} ${
                  isToday ? "ring-2 ring-teal-400 font-extrabold" : ""
                }`}
                title={`Tanggal ${dayNum}: Total ${formatIDR(amount)}`}
              >
                <span>{dayNum}</span>
                {hasTxs && amount > 0 && (
                  <span className={`absolute bottom-1 w-1 h-1 rounded-full ${isToday ? "bg-slate-950" : "bg-teal-300 opacity-80"}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rincian Transaksi per Hari (Tap Tanggal Detail) */}
      {selectedDayInfo && (
        <div className="mt-2 bg-slate-950/50 p-4 rounded-2xl border border-slate-800/60 animate-fadeIn">
          <div className="flex justify-between items-center mb-3 pb-1.5 border-b border-slate-800/40">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-teal-400" /> Detail: {selectedDayInfo.dateStr}
            </span>
            <button
              onClick={() => setSelectedDayInfo(null)}
              className="text-[10px] text-slate-500 hover:text-slate-300 underline"
            >
              Tutup
            </button>
          </div>

          {selectedDayInfo.txs.length === 0 ? (
            <p className="text-xs text-slate-500 italic text-center py-2">
              Tidak ada riwayat transaksi pada tanggal ini.
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
              {selectedDayInfo.txs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-slate-900/60 border border-slate-800/40"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`p-1.5 rounded-lg shrink-0 ${
                      tx.category === TransactionCategory.Kebutuhan
                        ? "bg-amber-500/10 text-amber-400"
                        : tx.category === TransactionCategory.Keinginan
                        ? "bg-rose-500/10 text-rose-400"
                        : "bg-teal-500/10 text-teal-400"
                    }`}>
                      {tx.category === TransactionCategory.Kebutuhan ? (
                        <Wallet className="h-3.5 w-3.5" />
                      ) : tx.category === TransactionCategory.Keinginan ? (
                        <ShoppingBag className="h-3.5 w-3.5" />
                      ) : (
                        <PiggyBank className="h-3.5 w-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-200 truncate">{tx.description}</p>
                      <p className="text-[9px] text-slate-500 uppercase font-mono tracking-wider">
                        {tx.paymentMethod} • {tx.category}
                      </p>
                    </div>
                  </div>
                  <span className={`text-xs font-mono font-bold shrink-0 ${
                    tx.category === TransactionCategory.Tabungan ? "text-teal-400" : "text-rose-400"
                  }`}>
                    {tx.category === TransactionCategory.Tabungan ? "+" : "-"} {formatIDR(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
