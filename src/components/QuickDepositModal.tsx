import React, { useState } from "react";
import { PiggyBank, X } from "lucide-react";
import { PaymentMethod, TransactionCategory } from "../types";
import { ALL_FUNDING_SOURCES } from "./TransactionForm";
import { db } from "../lib/db";

interface QuickDepositModalProps {
  stageId: string;
  stageName: string;
  profile: any;
  onClose: () => void;
  onDepositComplete: () => void;
}

export default function QuickDepositModal({ stageId, stageName, profile, onClose, onDepositComplete }: QuickDepositModalProps) {
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("BCA");
  const [saving, setSaving] = useState(false);

  const formatNumber = (num: number): string => {
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseNumber = (str: string): number => {
    return parseInt(str.replace(/[^\d]/g, ""), 10) || 0;
  };

  const handleNominalChange = (val: string) => {
    const parsed = parseNumber(val);
    setAmount(parsed > 0 ? formatNumber(parsed) : "");
  };

  const cleanAmount = parseNumber(amount);

  const handleSubmit = async () => {
    if (cleanAmount <= 0) return;
    setSaving(true);
    try {
      await db.transactions.add({
        amount: cleanAmount,
        category: TransactionCategory.Tabungan,
        subCategory: "cash",
        description: `Setor tabungan ${stageName}`,
        paymentMethod: PaymentMethod.Transfer,
        timestamp: Date.now(),
        stageLink: stageId,
        source: "manual",
        aiDetails: {
          item: `Tabungan ${stageName}`,
          merchant: null,
          location: "Dompet Senrei",
          merchantChannel: null,
          activity: "menabung",
          explanation: "Setoran tabungan mandiri dari menu pintasan setor cepat",
          fundingSource: source,
          paymentMethodDetail: null,
          merchantCategory: null,
        },
      });
      onDepositComplete();
    } catch (err) {
      console.error("Quick deposit failed:", err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-3xl p-5 space-y-4 shadow-xl relative animate-scaleIn text-left">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <span className="text-xs font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1">
            <PiggyBank className="h-4 w-4" /> Setor Tabungan Cepat
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          <span className="text-[10px] text-slate-655 font-bold uppercase tracking-wider block">Target Tangga</span>
          <div className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xs">
            {stageName}
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[10px] text-slate-655 font-bold uppercase tracking-wider block">Nominal Tabungan</span>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-505 font-bold">Rp</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="Masukkan nominal setoran..."
              value={amount}
              onChange={(e) => handleNominalChange(e.target.value)}
              className="w-full text-xs font-mono font-bold rounded-2xl bg-white border border-slate-250 p-3 pl-8 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-800/40"
            />
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[10px] text-slate-655 font-bold uppercase tracking-wider block">Sumber Dana</span>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full text-xs rounded-2xl bg-white border border-slate-250 p-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/40 cursor-pointer font-medium"
          >
            {["Tunai / Kas Kecil", "Bank Account", "E-Wallet"].map((catName) => {
              const combinedSources = [
                ...ALL_FUNDING_SOURCES,
                ...(profile?.customFundingSources || []),
              ];
              const sourcesInCat = combinedSources.filter((s) => s.category === catName);
              if (sourcesInCat.length === 0) return null;
              return (
                <optgroup key={catName} label={catName}>
                  {sourcesInCat.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>

        <div className="pt-2">
          <button
            onClick={handleSubmit}
            disabled={cleanAmount <= 0 || saving}
            className="w-full h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-850 hover:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-md"
          >
            {saving ? "Menyimpan..." : "Setor Sekarang"}
          </button>
        </div>
      </div>
    </div>
  );
}
