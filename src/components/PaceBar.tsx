import React from "react";
import { motion } from "motion/react";
import { CheckCircle2, AlertTriangle, AlertOctagon, TrendingDown } from "lucide-react";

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
}

export default function PaceBar({ categories, cycleDay, cycleLength }: PaceBarProps) {
  // Helper to format currency to IDR
  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  // Pace calculations
  const calculatePace = (spent: number, allocated: number) => {
    const expectedPace = (cycleDay / cycleLength) * allocated;
    
    let status: "safe" | "warn" | "over" = "safe";
    let statusText = "Masih Aman";
    let statusDesc = "Pengeluaran seimbang dengan waktu berjalan.";
    let icon = <CheckCircle2 className="h-4 w-4 text-emerald-700" />;
    let colorClass = "bg-emerald-800";
    let textClass = "text-emerald-700 bg-emerald-50 border-emerald-100 text-emerald-800";

    if (spent > allocated) {
      status = "over";
      statusText = "Kelebihan";
      statusDesc = "Anggaran terlampaui! Kurangi belanja kategori ini.";
      icon = <AlertOctagon className="h-4 w-4 text-rose-600" />;
      colorClass = "bg-rose-600";
      textClass = "text-rose-600 bg-rose-50 border-rose-100 text-rose-700";
    } else if (spent > expectedPace) {
      status = "warn";
      statusText = "Perlu Direm";
      statusDesc = "Pengeluaran lebih cepat dari sisa hari siklus.";
      icon = <AlertTriangle className="h-4 w-4 text-amber-700" />;
      colorClass = "bg-amber-600";
      textClass = "text-amber-700 bg-amber-50 border-amber-100 text-amber-800";
    }

    const percentage = allocated > 0 ? Math.min(Math.round((spent / allocated) * 100), 100) : 0;
    
    return { status, statusText, statusDesc, icon, colorClass, textClass, percentage };
  };

  const kPace = calculatePace(categories.kebutuhan.spent, categories.kebutuhan.allocated);
  const wPace = calculatePace(categories.keinginan.spent, categories.keinginan.allocated);
  
  // Tabungan is tracked positively (higher is better!)
  const sPercentage = categories.tabungan.allocated > 0 
    ? Math.min(Math.round((categories.tabungan.spent / categories.tabungan.allocated) * 100), 100) 
    : 0;

  return (
    <div className="flex flex-col gap-5 p-5 bg-white rounded-2xl border border-slate-200 shadow-sm">
      <div>
        <h3 className="font-display text-lg font-bold text-slate-900 tracking-tight">
          Alokasi & Kecepatan Harian
        </h3>
        <p className="text-xs text-slate-550 mt-0.5">
          Pace tracking pengeluaran bulan ini agar tabungan tetap aman
        </p>
      </div>

      <div className="flex flex-col gap-4">
        {/* Kategori 1: Kebutuhan */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-150">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Kebutuhan (50%)</h4>
              <p className="text-[10px] text-slate-550">Belanja wajib, makan rutin, tagihan, bensin</p>
            </div>
            <div className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${kPace.textClass}`}>
              {kPace.icon}
              <span>{kPace.statusText}</span>
            </div>
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className="text-slate-700 font-semibold">{formatIDR(categories.kebutuhan.spent)}</span>
            <span className="text-slate-500">dari {formatIDR(categories.kebutuhan.allocated)} ({kPace.percentage}%)</span>
          </div>

          <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            {/* Draw a subtle indicator line for the expected cycle day pace */}
            <div 
              style={{ left: `${(cycleDay / cycleLength) * 100}%` }} 
              className="absolute top-0 bottom-0 w-0.5 bg-slate-600/80 z-10"
              title="Garis target kecepatan hari ini"
            />
            <motion.div
              className={`h-full rounded-full ${kPace.colorClass}`}
              initial={{ width: 0 }}
              animate={{ width: `${kPace.percentage}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          <p className="text-[9px] text-slate-500 mt-1.5 italic font-sans">{kPace.statusDesc}</p>
        </div>

        {/* Kategori 2: Keinginan */}
        <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-150">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-semibold text-slate-900">Keinginan (30%)</h4>
              <p className="text-[10px] text-slate-550">Gaya hidup, ngopi, jajan, nonton bioskop, jajan</p>
            </div>
            <div className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${wPace.textClass}`}>
              {wPace.icon}
              <span>{wPace.statusText}</span>
            </div>
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className="text-slate-700 font-semibold">{formatIDR(categories.keinginan.spent)}</span>
            <span className="text-slate-500">dari {formatIDR(categories.keinginan.allocated)} ({wPace.percentage}%)</span>
          </div>

          <div className="relative w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <div 
              style={{ left: `${(cycleDay / cycleLength) * 100}%` }} 
              className="absolute top-0 bottom-0 w-0.5 bg-slate-600/80 z-10"
              title="Garis target kecepatan hari ini"
            />
            <motion.div
              className={`h-full rounded-full ${wPace.colorClass}`}
              initial={{ width: 0 }}
              animate={{ width: `${wPace.percentage}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          <p className="text-[9px] text-slate-500 mt-1.5 italic font-sans">{wPace.statusDesc}</p>
        </div>

        {/* Kategori 3: Tabungan Aktif (Terikat ke Tangga Prioritas Aktif) */}
        <div className="bg-emerald-50/50 p-3.5 rounded-2xl border border-emerald-150">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div>
              <h4 className="text-sm font-bold text-emerald-800 flex items-center gap-1">
                Tabungan Aktif (20%)
              </h4>
              <p className="text-[10px] text-slate-550">
                Disalurkan langsung ke: <strong className="text-emerald-800 font-medium">{categories.tabungan.activeStageName}</strong>
              </p>
            </div>
            <div className="flex items-center gap-0.5 text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-teal-500/10 text-emerald-800 border border-teal-500/20 shrink-0">
              <TrendingDown className="h-3 w-3 rotate-180" /> Prioritas
            </div>
          </div>
          
          <div className="flex justify-between items-baseline text-xs font-mono mb-1.5">
            <span className="text-emerald-800 font-bold">{formatIDR(categories.tabungan.spent)}</span>
            <span className="text-slate-500">Target Alokasi: {formatIDR(categories.tabungan.allocated)}</span>
          </div>

          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
            <motion.div
              className="h-full rounded-full bg-emerald-800"
              initial={{ width: 0 }}
              animate={{ width: `${sPercentage}%` }}
              transition={{ duration: 0.8 }}
            />
          </div>
          <div className="flex justify-between items-center mt-1.5 text-[9px] text-slate-550">
            <span>Progress alokasi tabungan bulan ini: <strong className="text-emerald-800 font-mono font-bold">{sPercentage}%</strong></span>
            {sPercentage >= 100 ? (
              <span className="text-emerald-700 font-bold">🎯 Target Bulanan Tercapai!</span>
            ) : (
              <span>Rekomendasi sisihkan {formatIDR(Math.max(categories.tabungan.allocated - categories.tabungan.spent, 0))} lagi</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
