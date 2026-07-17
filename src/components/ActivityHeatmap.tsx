import React, { useState } from "react";
import { Transaction, TransactionCategory } from "../types";
import { Calendar, Wallet, ShoppingBag, PiggyBank } from "lucide-react";

interface ActivityHeatmapProps {
  transactions: Transaction[];
  onSelectDayTransactions?: (txs: Transaction[], dateStr: string) => void;
  onAddTransactionAtTimestamp?: (timestamp: number) => void;
  onEditTransaction?: (tx: Transaction) => void;
  onDeleteTransaction?: (txId: number) => void;
}

export default function ActivityHeatmap({ 
  transactions,
  onAddTransactionAtTimestamp,
  onEditTransaction,
  onDeleteTransaction
}: ActivityHeatmapProps) {
  const [selectedDayInfo, setSelectedDayInfo] = useState<{
    dateStr: string;
    dayNum: number;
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
    if (amount === 0) return "bg-slate-50 text-slate-450 hover:bg-slate-100 border-slate-100";
    if (amount < 50000) return "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-100/50";
    if (amount < 200000) return "bg-emerald-100/70 text-emerald-900 hover:bg-emerald-200/50 border-emerald-200/30";
    if (amount < 750000) return "bg-emerald-700 text-white hover:bg-emerald-850 border-emerald-800/30";
    return "bg-emerald-850 text-white font-bold hover:bg-emerald-900 border-emerald-900";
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
      dayNum,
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
    <div className="flex flex-col gap-4 p-5 bg-white rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-emerald-700" /> Kalender Aliran Dana
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Grafik aktivitas transaksi bulan {monthNames[month]}
          </p>
        </div>
        
        {/* Heatmap Legend */}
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
                className={`relative aspect-square rounded-lg flex flex-col items-center justify-center text-xs font-mono border transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-emerald-800/50 cursor-pointer ${intensityClass} ${
                  isToday ? "ring-2 ring-emerald-800 font-extrabold" : ""
                }`}
                title={`Tanggal ${dayNum}: Total ${formatIDR(amount)}`}
              >
                <span>{dayNum}</span>
                {hasTxs && amount > 0 && (
                  <span className={`absolute bottom-1 w-1 h-1 rounded-full ${isToday ? "bg-white" : "bg-emerald-700/80 opacity-80"}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Rincian Transaksi per Hari (Tap Tanggal Detail) */}
      {selectedDayInfo && (
        <div className="mt-2 bg-slate-50 p-4 rounded-2xl border border-slate-200 animate-fadeIn">
          <div className="flex justify-between items-center mb-3 pb-1.5 border-b border-slate-100">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-emerald-800" /> Detail: {selectedDayInfo.dateStr}
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const targetTimestamp = new Date(year, month, selectedDayInfo.dayNum, 12, 0, 0).getTime();
                  onAddTransactionAtTimestamp?.(targetTimestamp);
                }}
                className="text-[9px] bg-emerald-800 text-white px-2 py-1 rounded-lg font-bold hover:bg-emerald-900 transition-all cursor-pointer flex items-center gap-0.5"
              >
                <span>➕ Tambah di Hari Ini</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedDayInfo(null)}
                className="text-[10px] text-slate-400 hover:text-slate-655 underline cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>

          {selectedDayInfo.txs.length === 0 ? (
            <div className="py-4 text-center space-y-2">
              <p className="text-xs text-slate-550 italic">
                Tidak ada riwayat transaksi pada tanggal ini.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
              {selectedDayInfo.txs.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-150 gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className={`p-1.5 rounded-lg shrink-0 border ${
                      tx.category === TransactionCategory.Kebutuhan
                        ? "bg-emerald-50 text-emerald-800 border-emerald-100/50"
                        : tx.category === TransactionCategory.Keinginan
                        ? "bg-amber-50 text-amber-800 border-amber-150"
                        : "bg-indigo-50 text-indigo-850 border-indigo-100"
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
                      <p className="text-xs font-medium text-slate-800 truncate">{tx.description}</p>
                      <p className="text-[9px] text-slate-500 uppercase font-mono tracking-wider">
                        {tx.paymentMethod} • {tx.category}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className={`text-xs font-mono font-bold shrink-0 ${
                      tx.category === TransactionCategory.Tabungan ? "text-emerald-700" : "text-rose-600"
                    }`}>
                      {tx.category === TransactionCategory.Tabungan ? "+" : "-"} {formatIDR(tx.amount)}
                    </span>
                    
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditTransaction?.(tx)}
                        className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
                        title="Edit Transaksi"
                      >
                        <span className="text-[10px] block">✏️</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Hapus transaksi "${tx.description}"?`)) {
                            onDeleteTransaction?.(tx.id!);
                            setSelectedDayInfo({
                              ...selectedDayInfo,
                              txs: selectedDayInfo.txs.filter(x => x.id !== tx.id)
                            });
                          }
                        }}
                        className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-500 hover:text-rose-700 transition-colors cursor-pointer"
                        title="Hapus Transaksi"
                      >
                        <span className="text-[10px] block">🗑️</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
