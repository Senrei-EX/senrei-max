import React, { useState, useEffect, useMemo } from "react";
import { formatIDR } from "../lib/formatters";
import { 
  BookOpen, 
  TrendingUp, 
  ShieldCheck, 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  CheckCircle2, 
  HelpCircle, 
  ArrowRight,
  TrendingDown,
  Info,
  DollarSign,
  Flame
} from "lucide-react";

interface EdukasiTabProps {
  monthlyIncome: number;
  moneyPersonality: string;
}

export default function EdukasiTab({ monthlyIncome, moneyPersonality }: EdukasiTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<"lessons" | "triangle" | "staircase">("lessons");
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  
  // Interactive Simulation states
  const [compoundPrincipal, setCompoundPrincipal] = useState<number>(1000000); // 1 Million IDR
  const [compoundYears, setCompoundYears] = useState<number>(10);
  const [compoundRate, setCompoundRate] = useState<number>(8); // 8% p.a.
  const [compoundMonthly, setCompoundMonthly] = useState<number>(500000); // setoran bulanan
  const [compoundMode, setCompoundMode] = useState<"lump" | "berkala">("lump");
  
  // Interactive Triangle Vertex State
  const [selectedVertex, setSelectedVertex] = useState<"active" | "portfolio" | "productive">("active");

  // Streak & Progress — Tier 3 #10
  const STREAK_KEY = "senrei_edukasi_streak";
  const PROGRESS_KEY = "senrei_edukasi_progress";
  const todayStr = new Date().toISOString().slice(0, 10);

  const streakData = useMemo(() => {
    try {
      const raw = localStorage.getItem(STREAK_KEY);
      return raw ? JSON.parse(raw) : { lastDate: null, count: 0 };
    } catch { return { lastDate: null, count: 0 }; }
  }, []);

  const [streak, setStreak] = useState(streakData);
  const [completedLessons, setCompletedLessons] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });

  useEffect(() => {
    if (completedLessons.includes(activeLessonIdx)) return;
    const updated = [...completedLessons, activeLessonIdx];
    setCompletedLessons(updated);
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated));

    // Update streak
    let newStreak = { ...streak };
    if (streak.lastDate === todayStr) {
      // already counted today
    } else if (streak.lastDate) {
      const diff = (new Date(todayStr).getTime() - new Date(streak.lastDate).getTime()) / 86400000;
      if (diff === 1) {
        newStreak = { lastDate: todayStr, count: streak.count + 1 };
      } else {
        newStreak = { lastDate: todayStr, count: 1 };
      }
    } else {
      newStreak = { lastDate: todayStr, count: 1 };
    }
    setStreak(newStreak);
    localStorage.setItem(STREAK_KEY, JSON.stringify(newStreak));
  }, [activeLessonIdx]);


  // Pelajaran Finansial Lessons List
  const lessons = [
    {
      title: "Memutus Rantai Sandwich Generation",
      icon: "⛓️",
      subtitle: "Fokus pada Hari Tua demi Kemerdekaan Anak",
      content: (
        <div className="space-y-3.5 text-xs text-[var(--text-primary)] leading-relaxed">
          <p>
            Di Indonesia, banyak dari kita terjebak sebagai <strong>Sandwich Generation</strong>—harus membiayai anak sekaligus menyokong orang tua yang memasuki masa pensiun tanpa dana mandiri. Ini adalah beban ganda yang menghambat kemajuan finansial.
          </p>
          <div className="p-3.5 bg-[var(--warning-text)]/10 border border-amber-100 rounded-2xl space-y-2">
            <h5 className="font-bold text-[var(--warning-text)] flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--warning-text)]" /> Mengapa Tangga ke-4 Begitu Krusial?
            </h5>
            <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
              Senrei menempatkan <strong>Dana Pensiun</strong> di Tangga ke-4 (sebelum impian konsumtif lainnya) agar Anda terdorong untuk mandiri di hari tua. Ketika Anda pensiun dengan dana yang cukup, Anda telah resmi memutus rantai tersebut: anak-anak Anda kelak tidak perlu memikul beban finansial Anda.
            </p>
          </div>
          <div className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl italic text-[10px] text-[var(--text-secondary)]">
            “Hadiah terbaik yang bisa diberikan orang tua kepada anaknya bukanlah warisan harta berlimpah, melainkan kemandirian finansial mereka sendiri di masa tua.”
          </div>
        </div>
      )
    },
    {
      title: "Keajaiban Compounding Interest",
      icon: "📈",
      subtitle: "Bagaimana Uang Anda Bekerja Sendiri (Bunga Berbunga)",
      content: (
        <div className="space-y-4 text-xs text-[var(--text-primary)] leading-relaxed">
          <p>
            Albert Einstein menyebut <em>compound interest</em> (bunga majemuk) sebagai keajaiban dunia kedelapan. Siapa saja yang memahaminya akan menghasilkan uang; siapa yang tidak memahaminya akan membayarnya (dalam bentuk utang).
          </p>

          {/* Interactive Calculator Simulator inside Lesson */}
          <div className="p-4 bg-[var(--accent-light)]/60 border border-[var(--accent)]/20/80 rounded-2xl space-y-4">
            <h5 className="font-bold text-[var(--accent)] text-xs flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[var(--accent)] animate-pulse" /> Simulator Bunga Majemuk
            </h5>
            
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-bold text-[var(--text-secondary)]">
                  <span>Investasi Awal</span>
                  <span className="font-mono text-[var(--accent)]">{formatIDR(compoundPrincipal)}</span>
                </div>
                <input 
                  type="range" 
                  min={100000} 
                  max={10000000} 
                  step={100000}
                  value={compoundPrincipal}
                  onChange={(e) => setCompoundPrincipal(Number(e.target.value))}
                  className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-emerald-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-[var(--text-secondary)]">
                    <span>Waktu: {compoundYears} Tahun</span>
                  </div>
                  <input 
                    type="range" 
                    min={1} 
                    max={30} 
                    value={compoundYears}
                    onChange={(e) => setCompoundYears(Number(e.target.value))}
                    className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-emerald-800"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-[var(--text-secondary)]">
                    <span>Imbal Hasil: {compoundRate}%/Thn</span>
                  </div>
                  <input 
                    type="range" 
                    min={3} 
                    max={15} 
                    value={compoundRate}
                    onChange={(e) => setCompoundRate(Number(e.target.value))}
                    className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-emerald-800"
                  />
                </div>
              </div>
            </div>

            {/* Calculations Result */}
            {(() => {
              const r = compoundRate / 100;
              const t = compoundYears;
              let result: number;
              let monthlyLabel: string | null = null;
              if (compoundMode === "berkala") {
                // Future value of annuity: PMT * ((1+r)^t - 1) / r + P * (1+r)^t
                const annualContribution = compoundMonthly * 12;
                const fvAnnuity = annualContribution * ((Math.pow(1 + r, t) - 1) / r);
                const fvLump = compoundPrincipal * Math.pow(1 + r, t);
                result = fvLump + fvAnnuity;
                monthlyLabel = formatIDR(compoundMonthly);
              } else {
                result = compoundPrincipal * Math.pow(1 + r, t);
              }
              const interestEarned = result - compoundPrincipal - (compoundMode === "berkala" ? compoundMonthly * 12 * compoundYears : 0);
              return (
                <div className="pt-3 border-t border-[var(--accent)]/20 flex justify-between items-center gap-3">
                  <div>
                    <span className="text-[9px] text-slate-455 font-bold uppercase tracking-wider block">{compoundMode === "berkala" ? "Nilai Akhir (Total)" : "Nilai Akhir Uang"}</span>
                    <span className="text-sm font-mono font-black text-[var(--accent)] block">{formatIDR(Math.round(result))}</span>
                    {monthlyLabel && <span className="text-[9px] text-[var(--text-muted)] font-mono">Setoran {monthlyLabel}/bln</span>}
                  </div>
                  <div className="text-right">
                    <span className="text-[9px] text-slate-455 font-bold uppercase tracking-wider block">Total Tumbuh</span>
                    <span className="text-xs font-mono font-bold text-[var(--text-primary)] block text-[var(--accent)]">+{formatIDR(Math.round(interestEarned))}</span>
                  </div>
                </div>
              );
            })()}
          </div>
          <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">
            *Hasil di atas disimulasikan berdasarkan investasi awal tunggal tanpa tambahan setoran bulanan. Bayangkan jika Anda rutin menabung setiap bulan!
          </p>
        </div>
      )
    },
    {
      title: "Siklus Budgeting & Modifikasi Senrei",
      icon: "⚙️",
      subtitle: "Alokasi Kas Proporsional untuk Ketenangan Pikiran",
      content: (
        <div className="space-y-3.5 text-xs text-[var(--text-primary)] leading-relaxed">
          <p>
            Metode budgeting tradisional (seperti 50/30/20) seringkali sulit diterapkan secara riil di lapangan. Senrei mengadopsi modifikasi cerdas yang ramah arus kas:
          </p>
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2.5 bg-[var(--card)] border border-[var(--border)] rounded-xl text-center space-y-1">
              <span className="text-sm block">🏠</span>
              <span className="text-[9px] font-bold text-[var(--text-primary)] uppercase block">50% Pokok</span>
              <p className="text-[8px] text-[var(--text-secondary)] leading-tight">Pengeluaran wajib harian, transportasi, & cicilan terhutang.</p>
            </div>
            <div className="p-2.5 bg-[var(--card)] border border-[var(--border)] rounded-xl text-center space-y-1">
              <span className="text-sm block">☕</span>
              <span className="text-[9px] font-bold text-[var(--text-primary)] uppercase block">30% Jajan</span>
              <p className="text-[8px] text-[var(--text-secondary)] leading-tight">Gaya hidup, ngopi, nonton, & self reward non-esensial.</p>
            </div>
            <div className="p-2.5 bg-[var(--card)] border border-[var(--border)] rounded-xl text-center space-y-1">
              <span className="text-sm block">🛡️</span>
              <span className="text-[9px] font-bold text-[var(--text-primary)] uppercase block">20% Tabungan</span>
              <p className="text-[8px] text-[var(--text-secondary)] leading-tight">Alokasi berurutan langsung ke Tangga Prioritas Anda.</p>
            </div>
          </div>
          <div className="p-3 bg-[var(--accent-light)]/50 border border-[var(--accent)]/20 rounded-2xl flex gap-2">
            <Info className="h-4 w-4 text-[var(--accent)] shrink-0 mt-0.5" />
            <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
              <strong>Tips Senrei:</strong> Setiap kali gajian, potong 20% tabungan terlebih dahulu secara otomatis. Sisanya (80%) barulah dipotong pengeluaran tetap bulanan (seperti sewa rumah & listrik) sebelum dibagi rata menjadi batas belanja harian Anda.
            </p>
          </div>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-4">
      {/* Academy Title Header */}
      <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-800 to-teal-900 text-white shadow-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-24 h-24 bg-[var(--card)]/5 rounded-full translate-x-4 -translate-y-4 blur-xl" />
        <div className="relative z-10 space-y-1">
          <span className="px-2 py-0.5 rounded-full bg-[var(--card)]/10 text-[9px] font-extrabold uppercase tracking-widest border border-white/15">
            Academy
          </span>
          <h2 className="font-display text-xl font-black tracking-tight mt-1.5 flex items-center gap-1.5">
            <BookOpen className="h-5 w-5 text-emerald-350" />
            Senrei Academy
          </h2>
          <p className="text-[11px] text-[var(--accent)] leading-relaxed font-sans max-w-[270px]">
            Tingkatkan literasi finansial Anda dengan simulasi interaktif, artikel, dan visualisasi tangga prioritas.
          </p>
              </div>

              {/* Mode toggle: Lump Sum vs Berkala */}
              <div className="flex gap-2">
                <button
                  onClick={() => setCompoundMode("lump")}
                  className={`flex-1 py-1.5 text-[10px] font-bold rounded-xl border transition-all cursor-pointer ${compoundMode === "lump" ? "bg-[var(--accent)] text-white border-[var(--accent)]" : "bg-[var(--card)] text-[var(--text-secondary)] border-[var(--border)]"}`}
                >
                  Sekali (Lump Sum)
                </button>
                <button
                  onClick={() => setCompoundMode("berkala")}
                  className={`flex-1 py-1.5 text-[10px] font-bold rounded-xl border transition-all cursor-pointer ${compoundMode === "berkala" ? "bg-[var(--accent)] text-white border-[var(--accent)]" : "bg-[var(--card)] text-[var(--text-secondary)] border-[var(--border)]"}`}
                >
                  Berkala (Anuitas)
                </button>
              </div>

              {compoundMode === "berkala" && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-bold text-[var(--text-secondary)]">
                    <span>Setoran Bulanan</span>
                    <span className="font-mono text-[var(--accent)]">{formatIDR(compoundMonthly)}</span>
                  </div>
                  <input 
                    type="range" 
                    min={10000} 
                    max={5000000} 
                    step={50000}
                    value={compoundMonthly}
                    onChange={(e) => setCompoundMonthly(Number(e.target.value))}
                    className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-emerald-800"
                  />
                </div>
              )}
            </div>

      {/* Navigation Subtabs */}
      <div className="flex p-1 bg-[var(--tab-bar)] border border-slate-205 rounded-2xl">
        <button
          onClick={() => setActiveSubTab("lessons")}
          className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeSubTab === "lessons"
              ? "bg-[var(--card)] text-[var(--accent)] shadow-sm border border-[var(--border)]/50"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          📖 Pelajaran
        </button>
        <button
          onClick={() => setActiveSubTab("triangle")}
          className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeSubTab === "triangle"
              ? "bg-[var(--card)] text-[var(--accent)] shadow-sm border border-[var(--border)]/50"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          📐 Segitiga Income
        </button>
        <button
          onClick={() => setActiveSubTab("staircase")}
          className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
            activeSubTab === "staircase"
              ? "bg-[var(--card)] text-[var(--accent)] shadow-sm border border-[var(--border)]/50"
              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          🪜 Tangga Panduan
        </button>
      </div>

      {/* Content Area */}
      <div className="min-h-[300px]">
        {/* SUBTAB 1: LESSONS CAROUSEL */}
        {activeSubTab === "lessons" && (
          <div className="space-y-4 animate-fadeIn">
            {/* Streak & Progress Bar — Tier 3 #10 */}
            <div className="flex items-center gap-3 px-1">
              <div className="flex items-center gap-1.5 text-xs bg-[var(--card)] px-3 py-1.5 rounded-xl border border-[var(--border)] shadow-sm">
                <Flame className={`h-4 w-4 ${streak.count > 0 ? "text-orange-500" : "text-[var(--text-muted)]"}`} />
                <span className={`font-mono font-bold ${streak.count > 0 ? "text-orange-500" : "text-[var(--text-muted)]"}`}>{streak.count}</span>
                <span className="text-[9px] text-[var(--text-secondary)] font-sans">hari streak</span>
              </div>
              <div className="flex-1 h-1.5 bg-[var(--tab-bar)] rounded-full overflow-hidden">
                <div className="h-full bg-[var(--accent)] rounded-full transition-all" style={{ width: `${(completedLessons.length / lessons.length) * 100}%` }} />
              </div>
              <span className="text-[9px] font-mono font-bold text-[var(--text-secondary)]">{completedLessons.length}/{lessons.length} pelajaran</span>
            </div>

            <div className="bg-[var(--card)] rounded-3xl border border-[var(--border)] shadow-sm overflow-hidden flex flex-col">
              {/* Card Header */}
              <div className="p-5 border-b border-[var(--border-light)] bg-[var(--card)]/50 flex justify-between items-center gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-2xl bg-[var(--card)] p-2 rounded-2xl shadow-sm border border-[var(--border)] inline-block">
                    {lessons[activeLessonIdx].icon}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-850 tracking-tight leading-tight">
                      {lessons[activeLessonIdx].title}
                    </h3>
                    <p className="text-[10px] text-slate-455 mt-0.5 leading-tight">
                      {lessons[activeLessonIdx].subtitle}
                    </p>
                  </div>
                </div>
                {/* Lesson progress dots */}
                <div className="flex gap-1">
                  {lessons.map((_, i) => (
                    <span
                      key={i}
                      className={`w-1.5 h-1.5 rounded-full transition-all ${
                        i === activeLessonIdx
                          ? "bg-[var(--accent)] scale-125"
                          : completedLessons.includes(i)
                            ? "bg-[var(--accent)]/50"
                            : "bg-[var(--border)]"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5">
                {lessons[activeLessonIdx].content}
              </div>

              {/* Card Footer Navigation */}
              <div className="p-4 bg-[var(--card)] border-t border-[var(--border-light)] flex justify-between items-center gap-3">
                <button
                  disabled={activeLessonIdx === 0}
                  onClick={() => setActiveLessonIdx(activeLessonIdx - 1)}
                  className="px-3 py-1.5 rounded-xl border border-[var(--border)] text-xs font-bold text-[var(--text-secondary)] bg-[var(--card)] hover:bg-[var(--tab-bar)] disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" /> Kembali
                </button>
                <span className="text-[10px] font-mono font-bold text-[var(--text-muted)]">
                  {activeLessonIdx + 1} / {lessons.length}
                </span>
                <button
                  disabled={activeLessonIdx === lessons.length - 1}
                  onClick={() => setActiveLessonIdx(activeLessonIdx + 1)}
                  className="px-3 py-1.5 rounded-xl bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1 cursor-pointer text-xs font-bold"
                >
                  Lanjut <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 2: INTERACTIVE TRIANGLE OF INCOME */}
        {activeSubTab === "triangle" && (
          <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-3xl shadow-sm space-y-5 animate-fadeIn">
            <div>
              <h3 className="font-display text-sm font-black text-slate-850 tracking-tight uppercase leading-none">
                📐 Sandbox: Triangle of Income
              </h3>
              <p className="text-[10px] text-slate-455 mt-1">
                Visualisasi interaktif komposisi pendapatan ideal berdasarkan gaji bulanan Anda.
              </p>
            </div>

            {/* Interactive SVG Triangle */}
            <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex flex-col items-center justify-center relative overflow-hidden">
              <svg viewBox="0 0 200 180" className="w-48 h-40 filter drop-shadow-sm">
                {/* Connection lines */}
                <polygon 
                  points="100,30 40,140 160,140" 
                  fill="rgba(16, 185, 129, 0.05)" 
                  stroke="rgba(16, 185, 129, 0.15)" 
                  strokeWidth="2" 
                />

                {/* Vertex 1: Active */}
                <circle 
                  cx="100" 
                  cy="30" 
                  r={selectedVertex === "active" ? "12" : "8"} 
                  fill={selectedVertex === "active" ? "#065f46" : "#10b981"} 
                  onClick={() => setSelectedVertex("active")}
                  className="cursor-pointer transition-all duration-300 hover:scale-125"
                />
                <text x="100" y="15" textAnchor="middle" className="text-[8px] font-mono font-bold fill-slate-700">ACTIVE</text>

                {/* Vertex 2: Portfolio */}
                <circle 
                  cx="40" 
                  cy="140" 
                  r={selectedVertex === "portfolio" ? "12" : "8"} 
                  fill={selectedVertex === "portfolio" ? "#0891b2" : "#06b6d4"} 
                  onClick={() => setSelectedVertex("portfolio")}
                  className="cursor-pointer transition-all duration-300 hover:scale-125"
                />
                <text x="40" y="155" textAnchor="middle" className="text-[8px] font-mono font-bold fill-slate-700">PORTFOLIO</text>

                {/* Vertex 3: Productive */}
                <circle 
                  cx="160" 
                  cy="140" 
                  r={selectedVertex === "productive" ? "12" : "8"} 
                  fill={selectedVertex === "productive" ? "#4f46e5" : "#6366f1"} 
                  onClick={() => setSelectedVertex("productive")}
                  className="cursor-pointer transition-all duration-300 hover:scale-125"
                />
                <text x="160" y="155" textAnchor="middle" className="text-[8px] font-mono font-bold fill-slate-700">PRODUCTIVE</text>
              </svg>
              <span className="text-[9px] text-slate-455 font-bold animate-pulse mt-2 block text-center">💡 Klik titik sudut segitiga di atas untuk menjelajah!</span>
            </div>

            {/* Interactive calculation card */}
            <div className="transition-all duration-300">
              {selectedVertex === "active" && (
                <div className="p-4 bg-[var(--accent-light)]/50 border border-[var(--accent)]/20 rounded-2xl space-y-2 animate-fadeIn">
                  <div className="flex justify-between items-center">
                    <span className="px-2 py-0.5 bg-[var(--accent-light)] text-[var(--accent)] font-bold rounded-lg text-[9px] uppercase tracking-wider">Pilar 1</span>
                    <span className="font-mono text-xs font-black text-[var(--accent)]">{formatIDR(monthlyIncome)}</span>
                  </div>
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Active Income (Gaji Kerja)</h4>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                    Pilar utama penopang keuangan Anda saat ini. Seluruh pemasukan aktif dari pekerjaan utama harus dikelola untuk membiayai pengeluaran rutin Anda dan membangun dana untuk pilar-pilar pasif berikutnya.
                  </p>
                </div>
              )}

              {selectedVertex === "portfolio" && (
                <div className="p-4 bg-cyan-50/50 border border-cyan-100 rounded-2xl space-y-2 animate-fadeIn">
                  <div className="flex justify-between items-center">
                    <span className="px-2 py-0.5 bg-cyan-100 text-cyan-800 font-bold rounded-lg text-[9px] uppercase tracking-wider">Pilar 2</span>
                    <span className="font-mono text-xs font-black text-cyan-800">Min. {formatIDR(monthlyIncome * 0.1)} / bln</span>
                  </div>
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Portfolio Income (Aset & Investasi)</h4>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                    Pendapatan yang dihasilkan oleh uang Anda sendiri (seperti dividen saham, kupon obligasi, atau imbal hasil reksa dana). Idealnya, Anda menyisihkan minimal <strong>10% hingga 20%</strong> dari gaji bulanan Anda untuk dimasukkan ke pilar ini secara konsisten.
                  </p>
                </div>
              )}

              {selectedVertex === "productive" && (
                <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl space-y-2 animate-fadeIn">
                  <div className="flex justify-between items-center">
                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 font-bold rounded-lg text-[9px] uppercase tracking-wider">Pilar 3</span>
                    <span className="font-mono text-xs font-black text-indigo-850">Target: {formatIDR(monthlyIncome * 0.2)} / bln</span>
                  </div>
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Productive Income (Bisnis Sampingan)</h4>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                    Pendapatan dari aset produktif yang Anda miliki di luar jam kerja (seperti royalti tulisan, bisnis dropship, menyewakan studio, atau jasa konsultasi independen). Target sehatnya adalah menghasilkan tambahan pendapatan sebesar <strong>20% dari gaji utama Anda</strong>.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SUBTAB 3: PRIORITAS STAIRCASE GUIDE */}
        {activeSubTab === "staircase" && (
          <div className="p-5 bg-[var(--card)] border border-[var(--border)] rounded-3xl shadow-sm space-y-5 animate-fadeIn">
            <div>
              <h3 className="font-display text-sm font-black text-slate-850 tracking-tight uppercase leading-none">
                🪜 Panduan 4 Tangga Prioritas
              </h3>
              <p className="text-[10px] text-slate-455 mt-1">
                Mengapa Anda harus menempuh prioritas secara berurutan dan tidak melompat.
              </p>
            </div>

            {/* Staircase Steps list */}
            <div className="space-y-3">
              {/* Step 1 */}
              <div className="p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-2xl flex gap-3">
                <div className="w-7 h-7 rounded-xl bg-[var(--accent)] text-white font-mono font-black flex items-center justify-center text-xs shrink-0 shadow-sm">
                  1
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-black text-[var(--text-primary)] block">Dana Darurat (Fase Proteksi)</span>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                    Tujuan pertama Anda adalah menuntaskan dana darurat (minimal 3-6 kali pengeluaran bulanan). Tanpa pilar ini, Anda akan mudah terjerat utang atau pinjaman saat menghadapi kebutuhan mendesak yang tak terduga.
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-2xl flex gap-3">
                <div className="w-7 h-7 rounded-xl bg-[var(--accent-hover)]/80 text-white font-mono font-black flex items-center justify-center text-xs shrink-0 shadow-sm">
                  2
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-black text-[var(--text-primary)] block">Tempat Tinggal (Fase Stabilitas)</span>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                    Memiliki atau menyewa tempat tinggal yang stabil adalah kebutuhan dasar manusia (*physiological needs*). Sebelum memikirkan gaya hidup mewah, pastikan Anda telah memiliki rencana cicilan/dana sewa hunian yang aman.
                  </p>
                </div>
              </div>

              {/* Step 3 */}
              <div className="p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-2xl flex gap-3">
                <div className="w-7 h-7 rounded-xl bg-[var(--accent)]/75 text-white font-mono font-black flex items-center justify-center text-xs shrink-0 shadow-sm">
                  3
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-black text-[var(--text-primary)] block">Dana Anak (Fase Regenerasi)</span>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                    Bagi Anda yang berkeluarga, mendanai masa depan dan pendidikan anak adalah prioritas berikutnya. Namun bagi Anda yang lajang, tahap ini dapat dilewati (*skipped*) untuk berfokus langsung ke masa pensiun.
                  </p>
                </div>
              </div>

              {/* Step 4 */}
              <div className="p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-2xl flex gap-3">
                <div className="w-7 h-7 rounded-xl bg-[var(--accent-light)]0/70 text-white font-mono font-black flex items-center justify-center text-xs shrink-0 shadow-sm">
                  4
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-black text-[var(--text-primary)] block">Dana Pensiun (Fase Kemerdekaan)</span>
                  <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                    Tahapan akhir untuk memutus rantai *Sandwich Generation*. Dengan melunasi dana hari tua secara mandiri, Anda tidak akan menyusahkan atau membebani anak-anak Anda secara finansial di hari tua kelak.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
