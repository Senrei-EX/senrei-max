import React, { useState } from "react";
import { PiggyBank, X } from "lucide-react";
import { PaymentMethod, TransactionCategory } from "../types";
import { getFundingSources, FUNDING_CATEGORY_NAMES, type FundingSourceInstance } from "../lib/paymentRegistry";
import { db, getPersonalFundingInstances } from "../lib/db";
import CustomSelect from "./ui/CustomSelect";
import { Overlay } from "./ui/Overlay";
import { useToast } from "./ui/Toast";
import { Button, Input, toastMessages } from "../design";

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
  const { showToast } = useToast();

  const formatNumber = (num: number): string => {
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseNumber = (str: string): number => {
    return parseInt(str.replace(/\./g, "").replace(/,/g, ""), 10) || 0;
  };

  const handleNominalChange = (val: string) => {
    const parsed = parseNumber(val);
    setAmount(parsed > 0 ? formatNumber(parsed) : "");
  };

  const cleanAmount = parseNumber(amount);

  const handleSubmit = async () => {
    if (cleanAmount <= 0) return;
    setSaving(true);
    let txId: number | undefined;
    try {
      txId = await db.transactions.add({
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
          merchant: undefined,
          location: "Dompet Senrei",
          merchantChannel: undefined,
          activity: "menabung",
          explanation: "Setoran tabungan mandiri dari menu pintasan setor cepat",
          fundingSource: source,
          paymentMethodDetail: undefined,
          merchantCategory: undefined,
        },
      });
      await onDepositComplete();
    } catch (err: any) {
      // S12: transaksi sudah masuk tapi sync gagal → rollback, agar pesan "gagal"
      // jujur dan user tidak menekan ulang (yang membuat duplikat).
      if (txId !== undefined) {
        try {
          await db.transactions.delete(txId);
        } catch {
          // abaikan — rollback best-effort
        }
      }
      console.error("Quick deposit failed:", err);
      showToast(err.message || "Gagal menyimpan setoran tabungan.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Overlay onClick={onClose}>
      <div className="w-full max-w-sm bg-[var(--card)] border border-[var(--border)] rounded-3xl p-5 space-y-4 shadow-xl relative animate-scaleIn text-left" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-[var(--border-light)] pb-2">
          <span className="text-xs font-black uppercase tracking-wider text-[var(--accent)] flex items-center gap-1">
            <PiggyBank className="h-4 w-4" /> Setor Tabungan
          </span>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-[var(--tab-bar)] hover:bg-[var(--border)] text-[var(--text-secondary)] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="space-y-1">
          <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Target Tangga</span>
          <div className="w-full p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--text-primary)] font-bold text-xs">
            {stageName}
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Nominal Tabungan</span>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)]5 font-bold">Rp</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={amount}
              onChange={(e) => handleNominalChange(e.target.value)}
              className="w-full text-xs font-mono font-bold rounded-2xl bg-[var(--card)] border border-slate-250 p-3 pl-8 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
            />
          </div>
        </div>

        <div className="space-y-1">
          <span className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider block">Sumber Dana</span>
          <CustomSelect
            value={source}
            onChange={(v) => setSource(v)}
          >
            {Object.values(FUNDING_CATEGORY_NAMES).map((catName) => {
              const personal = (profile?.customFundingSources || []).map((c: any) => ({
                id: c.id, label: c.label, category: c.category, isActive: true,
              } as FundingSourceInstance));
              const combinedSources = getFundingSources(personal, true);
              const preferred = profile?.preferredFundingSources || [];
              const sourcesInCat = combinedSources.filter(
                (s) => s.category === catName && preferred.includes(s.id) &&
                  s.category !== FUNDING_CATEGORY_NAMES.CREDIT &&
                  s.category !== FUNDING_CATEGORY_NAMES.PAYLATER
              );
              if (sourcesInCat.length === 0) return null;
              return (
                <optgroup key={catName} label={catName}>
                  {sourcesInCat.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </optgroup>
              );
            })}
          </CustomSelect>
        </div>

        <div className="pt-2">
          <button
            onClick={handleSubmit}
            disabled={cleanAmount <= 0 || saving}
            className="w-full h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent)] text-white font-bold text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-md"
          >
            {saving ? "Menyimpan..." : "Setor Sekarang"}
          </button>
        </div>
      </div>
    </Overlay>
  );
}
