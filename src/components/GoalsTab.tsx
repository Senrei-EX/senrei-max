import React, { useState } from "react";
import { Goal, TransactionCategory, PaymentMethod, Stage } from "../types";
import { db, syncStagesProgress } from "../lib/db";
import { confirmAsync } from "./ui/Toast";
import { formatIDR } from "../lib/formatters";
import CustomSelect from "./ui/CustomSelect";
import {
  Target, 
  CalendarDays, 
  TrendingUp, 
  Trash2, 
  Plus, 
  CheckCircle2, 
  AlertTriangle, 
  Coins, 
  PiggyBank, 
  Info,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  ArrowRight,
  Edit2
} from "lucide-react";

interface GoalsTabProps {
  goals: Goal[];
  incomeMonthly: number;
  stages: Stage[];
  monthlySavingsContribution?: number;
}

export default function GoalsTab({ goals = [], incomeMonthly, stages = [], monthlySavingsContribution = 0 }: GoalsTabProps) {
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [newGoalName, setNewGoalName] = useState("");
  const [newGoalTarget, setNewGoalTarget] = useState("");
  const [newGoalDate, setNewGoalDate] = useState("");
  const [newGoalCurrent, setNewGoalCurrent] = useState("");
  const [newGoalSubCategory, setNewGoalSubCategory] = useState<"cash" | "investasi">("cash");

  // Quick Nabung State per Goal ID
  const [activeDepositGoalId, setActiveDepositGoalId] = useState<number | null>(null);
  const [depositAmount, setDepositAmount] = useState("");
  const [depositPayment, setDepositPayment] = useState<PaymentMethod>(PaymentMethod.Cash);
  const [depositSubCategory, setDepositSubCategory] = useState<"cash" | "investasi">("cash");
  const [depositInvestType, setDepositInvestType] = useState<"reksadana" | "saham" | "obligasi" | "emas">("reksadana");


  // Edit Goal State
  const [editingGoalId, setEditingGoalId] = useState<number | null>(null);
  const [editGoalName, setEditGoalName] = useState("");
  const [editGoalTarget, setEditGoalTarget] = useState("");
  const [editGoalDate, setEditGoalDate] = useState("");

  const handleStartEdit = (goal: Goal) => {
    if (!goal.id) return;
    setEditingGoalId(goal.id);
    setEditGoalName(goal.name);
    setEditGoalTarget(formatIDR(goal.targetAmount));
    setEditGoalDate(goal.targetDate || "");
  };

  const handleSaveEdit = async (id: number) => {
    if (!editGoalName.trim() || !editGoalTarget) return;
    const targetNum = parseFloat(editGoalTarget.replace(/[^0-9]/g, ""));
    if (isNaN(targetNum) || targetNum <= 0) return;

    await db.goals.update(id, {
      name: editGoalName.trim(),
      targetAmount: targetNum,
      targetDate: editGoalDate || undefined,
    });
    await syncStagesProgress();
    setEditingGoalId(null);
  };

  const handleAddGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalName.trim() || !newGoalTarget) return;

    const targetNum = parseFloat(newGoalTarget.replace(/[^0-9]/g, ""));
    if (isNaN(targetNum) || targetNum <= 0) return;

    const currentNum = parseFloat(newGoalCurrent.replace(/[^0-9]/g, "")) || 0;

    const newGoal: Goal = {
      name: newGoalName.trim(),
      targetAmount: targetNum,
      currentAmount: currentNum,
      targetDate: newGoalDate || undefined,
      subCategory: newGoalSubCategory,
      fundingSources: {
        cashContribution: newGoalSubCategory === "cash" ? currentNum : 0,
        investmentContribution: newGoalSubCategory === "investasi" ? currentNum : 0,
      },
      status: "active",
    };

    await db.goals.add(newGoal);
    // S1: simpanan awal dicatat sebagai transaksi tabungan (goalLink) agar
    // syncStagesProgress (SSOT dari transaksi) tidak menimpanya jadi 0.
    if (currentNum > 0 && newGoal.id !== undefined) {
      await db.transactions.add({
        amount: currentNum,
        category: TransactionCategory.Tabungan,
        subCategory: newGoalSubCategory,
        investmentType: newGoalSubCategory === "investasi" ? "reksadana" : undefined,
        description: `Nabung awal: ${newGoal.name}`,
        goalLink: newGoal.id,
        timestamp: Date.now(),
        paymentMethod: PaymentMethod.Transfer,
        source: "manual",
      });
    }
    await syncStagesProgress();

    // Reset Form
    setNewGoalName("");
    setNewGoalTarget("");
    setNewGoalDate("");
    setNewGoalCurrent("");
    setShowAddGoal(false);
  };

  const handleDeleteGoal = async (id?: number) => {
    if (!id) return;
    if (await confirmAsync("Apakah kamu yakin ingin menghapus target tabungan ini? Riwayat tabungan yang sudah masuk ke target ini akan tetap tersimpan di riwayat umum.")) {
      await db.goals.delete(id);
      // Clean up goalLinks on transactions
      await db.transactions.where("goalLink").equals(id).modify({ goalLink: undefined });
      await syncStagesProgress();
    }
  };

  const handleQuickDepositSubmit = async (goal: Goal) => {
    if (!goal.id) return;
    const amountNum = parseFloat(depositAmount.replace(/[^0-9]/g, ""));
    if (isNaN(amountNum) || amountNum <= 0) return;

    // Save transaction
    await db.transactions.add({
      amount: amountNum,
      category: TransactionCategory.Tabungan,
      subCategory: depositSubCategory,
      investmentType: depositSubCategory === "investasi" ? depositInvestType : undefined,
      description: `Nabung: ${goal.name}`,
      goalLink: goal.id,
      timestamp: Date.now(),
      paymentMethod: depositPayment,
      source: "manual",
    });

    await syncStagesProgress();

    // Reset Deposit State
    setDepositAmount("");
    setActiveDepositGoalId(null);
  };

  // Check if Emergency Fund (Tangga 1) is complete to issue educational warnings
  const isEmergencyFundCompleted = stages.find(s => s.id === "dana_darurat")?.status === "completed";

  // Savings advisor calculator ("Hitung Cara Terbaik Nabungnya")
  const getSavingsRecommendation = (goal: Goal) => {
    const needed = Math.max(0, goal.targetAmount - goal.currentAmount);
    
    // Cross-check with existing monthly savings commitment
    const existingSavingsPct = incomeMonthly > 0 ? (monthlySavingsContribution / incomeMonthly) * 100 : 0;
    
    if (needed === 0) {
      return {
        status: "success",
        headline: "Target Tercapai! 🎉",
        details: `Selamat, target finansial Anda untuk "${goal.name}" sudah terpenuhi sepenuhnya. Dana siap digunakan!`,
        recommendation: "Pertahankan kebiasaan menabung yang luar biasa ini untuk target-target Anda selanjutnya."
      };
    }

    if (goal.targetDate) {
      const today = new Date();
      const target = new Date(goal.targetDate);
      const diffMs = target.getTime() - today.getTime();
      const diffDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      const months = Math.max(1, Math.ceil(diffDays / 30.4));
      
      const monthlySaving = Math.round(needed / months);
      const totalMonthlySaving = monthlySaving + monthlySavingsContribution;
      const isOverBudget = monthlySaving > incomeMonthly * 0.3;
      const isCombinedOverBudget = !isOverBudget && totalMonthlySaving > incomeMonthly * 0.3;

      let instrument = "";
      let rationale = "";

      if (months <= 6) {
        instrument = "Tabungan Bank Biasa / Deposito Berjangka Likuid";
        rationale = "Dikarenakan jangka waktu sangat pendek (< 6 Bulan), Anda wajib memprioritaskan keamanan modal mutlak agar dana tidak berkurang ketika ingin dibelanjakan.";
      } else if (months <= 18) {
        instrument = "Reksa Dana Pasar Uang (RDPU)";
        rationale = "Sangat ideal untuk jangka pendek (6 - 18 Bulan). RDPU memberikan imbal hasil di atas bunga bank biasa (sekitar 4-6% p.a.) dengan tingkat fluktuasi hampir nol.";
      } else if (months <= 36) {
        instrument = "Emas Fisik/Digital & Reksa Dana Pendapatan Tetap (RDPT)";
        rationale = "Durasi menengah (1.5 - 3 Tahun) cocok untuk kombinasi RDPT berbasis surat utang negara (SBN) serta emas sebagai lindung nilai inflasi.";
      } else {
        instrument = "Reksa Dana Saham / Saham Blue-Chip / SBN Negara";
        rationale = "Jangka waktu panjang (> 3 Tahun) memberi Anda kesempatan memanfaatkan potensi pertumbuhan tinggi pasar modal. Risiko jangka pendek diredam oleh lamanya horizon investasi.";
      }

      return {
        status: isOverBudget ? "warning" : isCombinedOverBudget ? "warning" : "info",
        headline: `${formatIDR(monthlySaving)} / bulan selama ${months} bulan`,
        details: (isCombinedOverBudget ? `⚠️ Dengan komitmen tabungan existing ${formatIDR(monthlySavingsContribution)}/bln, total alokasi tabungan mencapai ${Math.round((totalMonthlySaving / incomeMonthly) * 100)}% dari pendapatan. ` : "") + rationale,
        recommendation: `Instrumen Terbaik: ${instrument}`,
        isOverBudget,
        monthlySaving
      };
    } else {
      // No specific date - Recommend timeline alternatives
      const aggSaving = Math.round(incomeMonthly * 0.2);
      const aggMonths = aggSaving > 0 ? Math.ceil(needed / aggSaving) : 1;

      const consSaving = Math.round(incomeMonthly * 0.1);
      const consMonths = consSaving > 0 ? Math.ceil(needed / consSaving) : 1;

      const easySaving = Math.round(incomeMonthly * 0.05);
      const easyMonths = easySaving > 0 ? Math.ceil(needed / easySaving) : 1;

      let bestPath = "";
      if (consMonths <= 6) {
        bestPath = "Ambil jalur santai (5%) menggunakan Reksa Dana Pasar Uang.";
      } else if (consMonths <= 18) {
        bestPath = "Ambil jalur konsisten (10%) lalu simpan di Deposito / RDPU.";
      } else {
        bestPath = "Gunakan jalur agresif (20%) dengan instrumen Reksa Dana Pendapatan Tetap / SBN.";
      }

      return {
        status: "info",
        headline: "Tidak ada tenggat waktu spesifik",
        details: `Rekomendasi Jalur Nabung dari Pendapatan Anda (${formatIDR(incomeMonthly)}):
- Agresif (20%): ${formatIDR(aggSaving)}/bln — Tercapai dlm ± ${aggMonths} bln
- Konsisten (10%): ${formatIDR(consSaving)}/bln — Tercapai dlm ± ${consMonths} bln
- Santai (5%): ${formatIDR(easySaving)}/bln — Tercapai dlm ± ${easyMonths} bln`,
        recommendation: `Strategi Terbaik: ${bestPath}`,
        isOverBudget: false
      };
    }
  };

  return (
    <div className="space-y-4.5">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-black tracking-tight text-[var(--text-primary)] flex items-center gap-2">
            <Target className="h-5 w-5 text-[var(--accent)]" />
            Tabungan
          </h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Kelola & pantau progres tabungan kustom Anda
          </p>
        </div>

        <button
          onClick={() => setShowAddGoal(!showAddGoal)}
          className="px-3.5 py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0"
        >
          {showAddGoal ? "Tutup" : <><Plus className="h-3.5 w-3.5 stroke-[3]" /> Tambah Tabungan</>}
        </button>
      </div>

      {/* CREATE NEW GOAL CONTAINER */}
      {showAddGoal && (
        <form 
          onSubmit={handleAddGoalSubmit}
          className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm space-y-4 animate-scaleIn"
        >
          <div className="space-y-1">
            <h4 className="text-sm font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" /> Buat Tabungan Baru
            </h4>
            <p className="text-xs text-[var(--text-secondary)]">
              Buat tabungan untuk tujuan tertentu dan pantau progresnya hingga tercapai.
            </p>
          </div>

          <div className="space-y-3.5 pt-1">
            <div>
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block mb-1">NAMA TABUNGAN</label>
              <input
                type="text"
                required
                placeholder="Contoh: HP Baru, Liburan ke Bali, Nikah"
                value={newGoalName}
                onChange={(e) => setNewGoalName(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-medium"
              />
            </div>

            <div>
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block mb-1">TARGET TABUNGAN (RP)</label>
              <input
                type="text"
                required
                placeholder="Contoh: Rp 20.000.000"
                value={newGoalTarget}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9]/g, "");
                  setNewGoalTarget(cleaned ? formatIDR(parseInt(cleaned)) : "");
                }}
                className="w-full text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block mb-1">TARGET TANGGAL</label>
              <input
                type="date"
                placeholder="Opsional"
                value={newGoalDate}
                onChange={(e) => setNewGoalDate(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-sans"
              />
            </div>

            <div>
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block mb-1">SUDAH TERKUMPUL (OPSIONAL)</label>
              <input
                type="text"
                placeholder="Contoh: Rp 0"
                value={newGoalCurrent}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/[^0-9]/g, "");
                  setNewGoalCurrent(cleaned ? formatIDR(parseInt(cleaned)) : "");
                }}
                className="w-full text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-3 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-bold"
              />
            </div>

            <div>
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block mb-1">SUMBER DANA</label>
              <CustomSelect
                value={newGoalSubCategory}
                onChange={(v) => setNewGoalSubCategory(v as "cash" | "investasi")}
                buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-3 pr-8 text-[var(--text-primary)] font-medium"
              >
                <option value="cash">Tabungan Tunai</option>
                <option value="investasi">Investasi / Portofolio</option>
              </CustomSelect>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-extrabold text-xs tracking-wider uppercase transition-all shadow-md active:scale-95 cursor-pointer mt-2"
          >
            Simpan Tabungan
          </button>
        </form>
      )}

      {/* GOALS LIST */}
      <div className="space-y-4">
        {goals.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[var(--card)] border border-[var(--border)] text-center space-y-3 shadow-sm">
            <div className="h-12 w-12 rounded-full bg-[var(--tab-bar)] flex items-center justify-center text-[var(--text-muted)] mx-auto">
              <Target className="h-6 w-6 stroke-[1.5]" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-[var(--text-secondary)]">Belum ada tabungan.</p>
              <p className="text-[10px] text-[var(--text-muted)] max-w-[260px] mx-auto leading-normal">
                Mulai menabung untuk tujuanmu, seperti HP baru, liburan, kendaraan, atau impian lainnya.
              </p>
            </div>
          </div>
        ) : (
          goals.map((g) => {
            const pct = g.targetAmount > 0 ? Math.min(Math.round((g.currentAmount / g.targetAmount) * 100), 100) : 0;
            const strategy = getSavingsRecommendation(g);
            const isCompleted = g.status === "completed" || pct >= 100;

            return (
              <div 
                key={g.id}
                className={`p-5 rounded-2xl bg-[var(--card)] border shadow-sm space-y-4 relative overflow-hidden transition-all duration-300 ${
                  isCompleted 
                    ? "border-[var(--accent)]/20 bg-[var(--accent-light)]/10" 
                    : "border-[var(--border)]"
                }`}
              >
                {editingGoalId === g.id ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-1">
                      <Edit2 className="h-4 w-4 text-[var(--accent)] animate-pulse" />
                      <span className="text-xs font-bold text-[var(--text-primary)] font-mono uppercase tracking-wider">
                        Edit Goal Impian
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold block mb-1">Nama Goal</label>
                        <input
                          type="text"
                          value={editGoalName}
                          onChange={(e) => setEditGoalName(e.target.value)}
                          placeholder="Nama Goal (misal: Beli Laptop)"
                          className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] font-sans focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold block mb-1">Nominal Goal</label>
                          <input
                            type="text"
                            value={editGoalTarget}
                            onChange={(e) => {
                              const cleaned = e.target.value.replace(/[^0-9]/g, "");
                              setEditGoalTarget(cleaned ? formatIDR(parseInt(cleaned)) : "");
                            }}
                            placeholder="Nominal Goal"
                            className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] font-mono focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold block mb-1">Target Tanggal (Opsional)</label>
                          <input
                            type="date"
                            value={editGoalDate}
                            onChange={(e) => setEditGoalDate(e.target.value)}
                            className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] font-sans focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => handleSaveEdit(g.id!)}
                        className="flex-1 py-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-black text-[10px] uppercase tracking-wider transition-all cursor-pointer"
                      >
                        Simpan
                      </button>
                      <button
                        onClick={() => setEditingGoalId(null)}
                        className="flex-1 py-2 rounded-xl bg-[var(--tab-bar)] border border-[var(--border)] hover:bg-slate-150 text-[var(--text-secondary)] font-bold text-[10px] uppercase tracking-wider transition-all cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Header info */}
                    <div className="flex items-start justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-mono font-bold text-[var(--text-secondary)] tracking-wider flex items-center gap-1.5">
                          <Coins className="h-3 w-3 text-[var(--accent)]" />
                          {isCompleted ? "Tercapai 🎉" : "Goal Aktif"}
                        </span>
                        <h4 className="text-base font-black tracking-tight text-[var(--text-primary)]">
                          {g.name}
                        </h4>
                        {g.targetDate && (
                          <span className="text-[10px] text-[var(--text-secondary)] font-medium flex items-center gap-1 mt-1">
                            <CalendarDays className="h-3.5 w-3.5 text-[var(--accent)]" />
                            Target Tanggal: {new Date(g.targetDate).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-mono font-bold border ${
                          isCompleted 
                            ? "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20" 
                            : "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20"
                        }`}>
                          {pct}%
                        </div>
                        <button
                          onClick={() => handleStartEdit(g)}
                          className="p-2 rounded-lg bg-[var(--card)] border border-[var(--border)] hover:bg-emerald-55 hover:text-[var(--accent)] text-[var(--text-secondary)] transition-colors cursor-pointer"
                          title="Edit Goal"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteGoal(g.id)}
                          className="p-2 rounded-lg bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-text)] text-[var(--text-secondary)] transition-colors cursor-pointer"
                          title="Hapus Goal"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="space-y-1">
                      <div className="h-2 w-full bg-[var(--tab-bar)] rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-[var(--accent)] transition-all duration-700"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] text-[var(--text-secondary)] font-mono">
                        <span>{formatIDR(g.currentAmount)}</span>
                        <span className="text-[var(--text-muted)]">Target: {formatIDR(g.targetAmount)}</span>
                      </div>
                    </div>

                    {/* Contribution details */}
                    <div className="grid grid-cols-2 gap-2 text-[10px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border-light)]">
                      <div className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-750" />
                        <span>Cash: <strong className="text-[var(--text-primary)] font-mono font-medium">{formatIDR(g.fundingSources?.cashContribution || 0)}</strong></span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-600" />
                        <span>Investasi: <strong className="text-[var(--text-primary)] font-mono font-medium">{formatIDR(g.fundingSources?.investmentContribution || 0)}</strong></span>
                      </div>
                    </div>
                  </>
                )}

                {/* SAVINGS ADVISOR REPORT ("cara terbaik nabungnya") */}
                <div className={`p-3 rounded-2xl border text-[10px] leading-relaxed space-y-1.5 ${
                  isCompleted 
                    ? "bg-[var(--accent-light)]/50 border-[var(--accent)]/20 text-[var(--accent)]" 
                    : strategy.isOverBudget 
                      ? "bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger-text)]" 
                      : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)]"
                }`}>
                  <div className="flex items-center gap-1.5 font-bold text-[var(--accent)]">
                    <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                    <span>Analisis Strategi Menabung</span>
                  </div>
                  <div className="font-sans font-bold text-[var(--text-primary)] text-xs flex items-center gap-1">
                    {strategy.isOverBudget && <ShieldAlert className="h-3.5 w-3.5 text-[var(--danger-text)]" />}
                    {strategy.headline}
                  </div>
                  <p className="whitespace-pre-line text-[var(--text-secondary)]">{strategy.details}</p>
                  <p className="font-bold text-[var(--accent)]">{strategy.recommendation}</p>

                  {strategy.isOverBudget && (
                    <div className="mt-2 p-2 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)] font-medium">
                      Peringatan: Nominal bulanan ini menyerap &gt;30% gaji bulanan Anda. Sebaiknya geser target tanggal lebih jauh ke depan agar cashflow Anda tetap aman!
                    </div>
                  )}
                </div>

                {/* QUICK TABUNGAN ENTRY */}
                {!isCompleted && (
                  <div className="border-t border-[var(--border-light)] pt-3">
                    {activeDepositGoalId === g.id ? (
                      <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3 animate-fadeIn">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] uppercase font-bold text-[var(--accent)]">Catat Tabungan ke Goal Ini</span>
                          <button 
                            type="button"
                            onClick={() => setActiveDepositGoalId(null)}
                            className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text-secondary)] underline"
                          >
                            Batal
                          </button>
                        </div>

                        {/* Nudge if emergency fund is incomplete */}
                        {!isEmergencyFundCompleted && (
                          <div className="p-3 rounded-xl bg-[var(--warning-text)]/10 border border-amber-200 text-[9px] text-[var(--warning-text)] flex items-start gap-1.5 animate-fadeIn">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warning-text)] font-bold" />
                            <div>
                              <strong className="block font-semibold text-[var(--warning-text)]">Nudge Finansial: Amankan Fondasi!</strong>
                              Senrei menyarankan untuk melunasi Dana Darurat (Tangga 1) terlebih dahulu agar kondisi keuangan Anda aman sebelum menabung ke target lain.
                            </div>
                          </div>
                        )}

                        <div className="space-y-2.5">
                          <div>
                            <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Nominal (Rp)</label>
                            <input
                              type="text"
                              required
                              placeholder="Rp 500.000"
                              value={depositAmount}
                              onChange={(e) => {
                                const cleaned = e.target.value.replace(/[^0-9]/g, "");
                                setDepositAmount(cleaned ? formatIDR(parseInt(cleaned)) : "");
                              }}
                              className="w-full text-xs rounded-xl bg-[var(--card)] border border-slate-250 p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-bold"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Metode</label>
                              <CustomSelect
                                value={depositPayment}
                                onChange={(v) => setDepositPayment(v as PaymentMethod)}
                                buttonClassName="text-[11px] rounded-xl bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)]"
                              >
                                <option value="cash">Cash 💵</option>
                                <option value="transfer">Transfer Bank 🏦</option>
                                <option value="e-wallet">E-Wallet 📱</option>
                                <option value="QRIS">QRIS 📲</option>
                              </CustomSelect>
                            </div>

                            <div>
                              <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Tipe Tabungan</label>
                              <CustomSelect
                                value={depositSubCategory}
                                onChange={(v) => setDepositSubCategory(v as "cash" | "investasi")}
                                buttonClassName="text-[11px] rounded-xl bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)]"
                              >
                                <option value="cash">Tabungan Cash</option>
                                <option value="investasi">Investasi / Portofolio</option>
                              </CustomSelect>
                            </div>
                          </div>

                          {depositSubCategory === "investasi" && (
                            <div className="space-y-1 animate-scaleIn">
                              <label className="text-[9px] text-cyan-800 uppercase tracking-wider font-bold">Instrumen Investasi</label>
                              <CustomSelect
                                value={depositInvestType}
                                onChange={(v) => setDepositInvestType(v as any)}
                                buttonClassName="text-[11px] rounded-xl bg-[var(--card)] border border-cyan-200 p-2 pr-8 text-cyan-800"
                              >
                                <option value="reksadana">Reksa Dana</option>
                                <option value="saham">Saham</option>
                                <option value="obligasi">Obligasi Negara / SBN</option>
                                <option value="emas">Emas Fisik/Digital</option>
                              </CustomSelect>
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleQuickDepositSubmit(g)}
                            className="w-full py-2.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-extrabold text-[10px] tracking-wider uppercase transition-all shadow-md cursor-pointer"
                          >
                            Setor Tabungan Sekarang
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setActiveDepositGoalId(g.id || null);
                          setDepositAmount("");
                        }}
                        className="w-full py-2.5 rounded-2xl bg-[var(--accent-light)] hover:bg-[var(--accent-light)] text-[var(--accent)] border border-[var(--accent)]/20 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <PiggyBank className="h-4 w-4 text-[var(--accent)]" />
                        Nabung Sekarang
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
