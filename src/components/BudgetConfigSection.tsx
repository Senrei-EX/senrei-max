import React, { useState } from "react";
import { UserProfile, DailyBudgetMode } from "../types";
import { formatIDR } from "../lib/formatters";
import { db } from "../lib/db";
import { validateCustomDailyBudget } from "../lib/dailyBudget";
import { Calendar, AlertCircle, Check, Info } from "lucide-react";

interface BudgetConfigSectionProps {
  profile: UserProfile;
  onSave: () => void;
}

export default function BudgetConfigSection({ profile, onSave }: BudgetConfigSectionProps) {
  const [mode, setMode] = useState<DailyBudgetMode>(profile.dailyBudgetMode || "flat");
  const [weekdayMax, setWeekdayMax] = useState<number>(profile.weekdayDailyMax || 0);
  const [weekendMax, setWeekendMax] = useState<number>(profile.weekendDailyMax || 0);
  const [customMax, setCustomMax] = useState<Record<number, number>>(profile.customDailyMax || {});
  const [saving, setSaving] = useState(false);

  const DAYS = [
    { idx: 1, label: "Senin" },
    { idx: 2, label: "Selasa" },
    { idx: 3, label: "Rabu" },
    { idx: 4, label: "Kamis" },
    { idx: 5, label: "Jumat" },
    { idx: 6, label: "Sabtu" },
    { idx: 0, label: "Minggu" },
  ];

  const formatNumberWithDots = (num: number): string => {
    if (!num || num === 0) return "";
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseNumberFromDots = (str: string): number => {
    const clean = str.replace(/[^\d]/g, "");
    return parseInt(clean, 10) || 0;
  };

  // Hitung spendable ideal bulanan untuk guardrail
  const income = profile.incomeMonthly || 0;
  const fixedRent = profile.fixedRentAmount || 0;
  const savings = profile.monthlySavingsContribution || Math.round(income * 0.2);
  const bufferRatio = profile.bufferRatio ?? 0.10;

  const bufferAmount = Math.round(income * bufferRatio);
  const budgetBersih = Math.max(0, income - bufferAmount - fixedRent);
  const monthlySpendable = Math.max(0, budgetBersih - savings);

  const { valid, warning } = validateCustomDailyBudget(
    {
      dailyBudgetMode: mode,
      weekdayDailyMax: weekdayMax,
      weekendDailyMax: weekendMax,
      customDailyMax: customMax,
    },
    monthlySpendable,
    30
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      const updates: Partial<UserProfile> = {
        dailyBudgetMode: mode,
        weekdayDailyMax: mode === "weekday_weekend" ? weekdayMax : profile.weekdayDailyMax,
        weekendDailyMax: mode === "weekday_weekend" ? weekendMax : profile.weekendDailyMax,
        customDailyMax: mode === "custom" ? customMax : profile.customDailyMax,
      };

      await db.userProfile.update("current", updates);
      onSave();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 text-left animate-fadeIn">
      {/* Header Info */}
      <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl space-y-1">
        <div className="flex items-center gap-1.5 font-bold text-[var(--accent)] text-xs">
          <Calendar className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <span>Mode Budget Harian</span>
        </div>
        <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
          Pilih pola alokasi harian sesuai gaya hidupmu. Batas ideal harian dasar Anda saat ini adalah <span className="font-mono font-bold text-[var(--text-primary)]">{formatIDR(Math.round(monthlySpendable / 30))}</span>.
        </p>
      </div>

      {/* Mode Selector */}
      <div className="space-y-2">
        <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider block">
          Pola Alokasi
        </label>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-[var(--tab-bar)] border border-[var(--border)] rounded-xl">
          {[
            { id: "flat" as DailyBudgetMode, label: "Flat", desc: "Sama setiap hari" },
            { id: "weekday_weekend" as DailyBudgetMode, label: "Weekday/End", desc: "Beda akhir pekan" },
            { id: "custom" as DailyBudgetMode, label: "Kustom", desc: "Atur per hari" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`p-2 rounded-lg text-center transition-all cursor-pointer ${
                mode === item.id
                  ? "bg-[var(--accent)] text-white shadow-sm font-bold"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="text-xs block font-bold leading-tight">{item.label}</span>
              <span className="text-[8.5px] opacity-80 block leading-tight mt-0.5">{item.desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Form Content Berdasarkan Mode */}
      {mode === "flat" && (
        <div className="p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)] text-xs">
            <Info className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span>Mode Flat (Default Standard 50/30/20)</span>
          </div>
          <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">
            Batas pengeluaran harian dihitung otomatis terbagi rata setiap hari sepanjang siklus billing (<span className="font-mono font-bold text-[var(--text-primary)]">{formatIDR(Math.round(monthlySpendable / 30))}/hari</span>). Porsi Tabungan Tangga Prioritas 100% terlindungi secara otomatis.
          </p>
        </div>
      )}

      {mode === "weekday_weekend" && (
        <div className="p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-3">
          <span className="text-[10px] font-bold text-[var(--text-primary)] uppercase tracking-wide block border-b border-[var(--border)] pb-1.5">
            Alokasi Hari Kerja & Akhir Pekan
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <span className="text-[9.5px] text-[var(--text-secondary)] font-bold block">Senin–Jumat (Weekday)</span>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9.5px] font-bold text-[var(--text-secondary)] font-mono">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatNumberWithDots(weekdayMax)}
                  onChange={(e) => setWeekdayMax(parseNumberFromDots(e.target.value))}
                  placeholder={formatNumberWithDots(Math.round(monthlySpendable / 30))}
                  className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-7 pr-2 py-2 text-[var(--text-primary)] font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[9.5px] text-[var(--text-secondary)] font-bold block">Sabtu–Minggu (Weekend)</span>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[9.5px] font-bold text-[var(--text-secondary)] font-mono">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatNumberWithDots(weekendMax)}
                  onChange={(e) => setWeekendMax(parseNumberFromDots(e.target.value))}
                  placeholder={formatNumberWithDots(Math.round(monthlySpendable / 30))}
                  className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-7 pr-2 py-2 text-[var(--text-primary)] font-mono font-semibold focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {mode === "custom" && (
        <div className="p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-3">
          <span className="text-[10px] font-bold text-[var(--text-primary)] uppercase tracking-wide block border-b border-[var(--border)] pb-1.5">
            Batas Belanja per Hari
          </span>
          <div className="grid grid-cols-2 gap-2">
            {DAYS.map((day) => (
              <div key={day.idx} className="space-y-1">
                <span className="text-[9px] text-[var(--text-secondary)] font-bold block">{day.label}</span>
                <div className="relative">
                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-[var(--text-secondary)] font-mono">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customMax[day.idx] || 0)}
                    onChange={(e) => {
                      const val = parseNumberFromDots(e.target.value);
                      setCustomMax((prev) => ({ ...prev, [day.idx]: val }));
                    }}
                    placeholder={formatNumberWithDots(Math.round(monthlySpendable / 30))}
                    className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-6 pr-2 py-1.5 text-[var(--text-primary)] font-mono font-medium focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Guardrail Warning */}
      {!valid && warning && (
        <div className="p-3 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl text-[10px] text-[var(--danger-text)] flex items-start gap-2 leading-relaxed">
          <AlertCircle className="h-4 w-4 shrink-0 text-[var(--danger-text)] mt-0.5" />
          <span>{warning}</span>
        </div>
      )}

      {/* Simpan Button */}
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="w-full h-11 flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-sm tracking-wide disabled:opacity-50 transition-all cursor-pointer shadow-sm active:scale-98"
      >
        <Check className="h-4 w-4" />
        <span>{saving ? "Menyimpan..." : "Simpan Pengaturan Budget"}</span>
      </button>
    </div>
  );
}
