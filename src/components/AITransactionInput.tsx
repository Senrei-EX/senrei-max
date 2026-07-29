import React, { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Sparkles, Loader2, CheckCircle2, ShoppingBag, MapPin, Lightbulb, Info, CreditCard, Wallet, Store, ChevronDown, ChevronUp } from "lucide-react";
import { TransactionCategory, PaymentMethod } from "../types";
import { db, getPersonalFundingInstances } from "../lib/db";
import { parseTransaction } from "../lib/parser";

interface AITransactionInputProps {
  onParsedResult: (transaction: {
    amount: number;
    category: TransactionCategory;
    subCategory?: "cash" | "investasi";
    investmentType?: "reksadana" | "saham" | "obligasi" | "emas";
    description: string;
    paymentMethod: PaymentMethod;
    stageLink?: string;
    isFixedExpense?: boolean;
    isInstallment?: boolean;
    tenor?: number;
    isCcPayment?: boolean;
    paidCardId?: string;
    source: "ai_parsed";
    rawInput: string;
    aiDetails?: {
      activity?: string;
      item?: string;
      location?: string;
      explanation?: string;
      paymentMethodDetail?: string;
      fundingSource?: string;
      merchantChannel?: string;
      merchant?: string;
      merchantCategory?: string;
      resolvedBy?: "local-confident" | "local-fallback" | "ai";
    };
  }) => void;
  activeStageId: string;
}

export default function AITransactionInput({ onParsedResult, activeStageId }: AITransactionInputProps) {
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [debugInfo, setDebugInfo] = useState<any>(null);

  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const personalInstances = useLiveQuery(() => getPersonalFundingInstances(), []) || [];

  const handleParse = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setDebugInfo(null);

    // 1. Check for stored AI override learning memory
    try {
      const override = await db.aiOverrides.get(trimmed);
      if (override && override.overrides) {
        const o = override.overrides;
        let finalCategory = TransactionCategory.Keinginan;
        if (o.category === "kebutuhan") finalCategory = TransactionCategory.Kebutuhan;
        else if (o.category === "tabungan") finalCategory = TransactionCategory.Tabungan;

        let finalPayment = PaymentMethod.QRIS;
        if (o.paymentMethod && Object.values(PaymentMethod).includes(o.paymentMethod)) {
          finalPayment = o.paymentMethod as PaymentMethod;
        }

        onParsedResult({
          amount: o.amount || 0,
          category: finalCategory,
          subCategory: o.subCategory as any || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
          investmentType: o.investmentType as any || undefined,
          description: o.description || "Transaksi Baru",
          paymentMethod: finalPayment,
          stageLink: o.stageLink || undefined,
          isFixedExpense: o.isFixedExpense,
          source: "ai_parsed",
          rawInput: trimmed,
          aiDetails: {
            activity: finalCategory === TransactionCategory.Tabungan ? "Nabung" : "Beli",
            item: o.description || "",
            location: null,
            explanation: "Berdasarkan koreksi sebelumnya",
            paymentMethodDetail: "Override",
            fundingSource: "BCA",
            merchantChannel: null,
            merchant: null,
            merchantCategory: "Umum",
          },
        });

        await db.aiOverrides.put({ ...override, hitCount: (override.hitCount || 0) + 1, updatedAt: Date.now() });
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 1500);
        setIsLoading(false);
        setInputText("");
        return;
      }
    } catch (_) { /* ignore lookup errors */ }

    // 2. 100% Deterministic Local Parser Engine
    try {
      const parsed = parseTransaction(trimmed, {
        userCards: personalInstances,
        preferredFunding: profile?.preferredFundingSources,
      });

      let finalCategory = TransactionCategory.Keinginan;
      if (parsed.category.value === TransactionCategory.Kebutuhan || (parsed.category.value as any) === "kebutuhan") {
        finalCategory = TransactionCategory.Kebutuhan;
      } else if (parsed.category.value === TransactionCategory.Tabungan || (parsed.category.value as any) === "tabungan") {
        finalCategory = TransactionCategory.Tabungan;
      }

      setDebugInfo({ ...parsed });

      onParsedResult({
        amount: parsed.amount.value,
        category: finalCategory,
        subCategory: (parsed.subCategory.value as any) || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
        investmentType: (parsed.investmentType.value as any) || undefined,
        description: parsed.description.value || "Transaksi Baru",
        paymentMethod: parsed.paymentMethod.value,
        stageLink: parsed.stageLink.value || (finalCategory === TransactionCategory.Tabungan ? activeStageId : undefined),
        isFixedExpense: parsed.isFixedExpense.value,
        isInstallment: parsed.isInstallment.value,
        tenor: parsed.tenor.value,
        isCcPayment: parsed.isCcPayment.value,
        paidCardId: parsed.paidCardId.value,
        source: "ai_parsed",
        rawInput: trimmed,
        aiDetails: {
          activity: parsed.activity.value,
          item: parsed.description.value,
          location: parsed.location.value,
          explanation: parsed.category.reason,
          paymentMethodDetail: finalCategory === TransactionCategory.Tabungan ? null : parsed.paymentMethodDetail.value,
          fundingSource: parsed.fundingSource.value,
          merchantChannel: finalCategory === TransactionCategory.Tabungan ? null : parsed.merchantChannel.value,
          merchant: finalCategory === TransactionCategory.Tabungan ? null : parsed.merchant.value,
          merchantCategory: finalCategory === TransactionCategory.Tabungan ? null : parsed.merchantCategory.value,
          resolvedBy: "local-confident" as const,
        },
      });

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 1500);
    } catch (e) {
      console.error("Local parse error:", e);
    } finally {
      setIsLoading(false);
      setInputText("");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleParse();
    }
  };

  return (
    <div className="space-y-3">
      {/* Input Area */}
      <div className="relative">
        <textarea
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Contoh: jajan kopi susu 25rb di Kenangan via GoPay"
          rows={2}
          className="w-full rounded-2xl bg-[var(--card)] border border-[var(--border)] p-3.5 pr-12 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] resize-none transition-all shadow-sm"
          disabled={isLoading}
        />
        <button
          onClick={handleParse}
          disabled={isLoading || !inputText.trim()}
          className="absolute right-3 bottom-3.5 p-2 rounded-xl bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm cursor-pointer"
          title="Pengurai Lokal Otomatis"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : showSuccess ? (
            <CheckCircle2 className="h-4 w-4 text-white" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Explanation / Debug Info Accordion */}
      {debugInfo && (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border)] p-3 text-xs space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 text-[var(--accent)]" />
              Detail Hasil Penguraian Lokal
            </span>
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
            >
              {showAdvanced ? "Sembunyikan" : "Tampilkan Rincian"}
              {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
          </div>

          <p className="text-[11px] text-[var(--text-secondary)] bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 p-2 rounded-lg border border-emerald-500/20">
            💡 {debugInfo.category?.reason || "Penguraian deterministik 100% lokal di browser."}
          </p>

          {showAdvanced && (
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--border)] text-[10px] text-[var(--text-secondary)]">
              <div><strong className="text-[var(--text-primary)]">Kategori:</strong> {debugInfo.category?.value}</div>
              <div><strong className="text-[var(--text-primary)]">Nominal:</strong> Rp {debugInfo.amount?.value?.toLocaleString("id-ID")}</div>
              <div><strong className="text-[var(--text-primary)]">Metode:</strong> {debugInfo.paymentMethodDetail?.value}</div>
              <div><strong className="text-[var(--text-primary)]">Sumber Dana:</strong> {debugInfo.fundingSource?.value}</div>
              <div><strong className="text-[var(--text-primary)]">Channel:</strong> {debugInfo.merchantChannel?.value || "-"}</div>
              <div><strong className="text-[var(--text-primary)]">Merchant:</strong> {debugInfo.merchant?.value || "-"}</div>
              <div><strong className="text-[var(--text-primary)]">Kategori Merchant:</strong> {debugInfo.merchantCategory?.value}</div>
              <div><strong className="text-[var(--text-primary)]">Waktu Parse:</strong> {debugInfo.parseTimeMs}ms</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
