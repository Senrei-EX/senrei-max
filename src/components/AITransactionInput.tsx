import React, { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Sparkles, Loader2, CheckCircle2, RefreshCw, ShoppingBag, MapPin, Lightbulb, Info, CreditCard, Wallet, Store, ChevronDown, ChevronUp } from "lucide-react";
import { TransactionCategory, PaymentMethod } from "../types";
import { db } from "../lib/db";
import { fallbackLocalParser } from "../lib/localParser";
import { ALL_PAYMENT_METHODS, ALL_FUNDING_SOURCES } from "./TransactionForm";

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
    };
  }) => void;
  activeStageId: string;
}

export default function AITransactionInput({ onParsedResult, activeStageId }: AITransactionInputProps) {
  const [inputText, setInputText] = useState("");
  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const preferredPaymentMethods = profile?.preferredPaymentMethods || ["Cash", "QRIS", "Bank Transfer", "E-Wallet"];
  const preferredFundingSources = profile?.preferredFundingSources || ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"];
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const handleParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const profile = await db.userProfile.get("current");
      
      // 1. If local offline mode is selected, run parser client-side directly
      if (profile && profile.aiMode === "local") {
        const localData = fallbackLocalParser(inputText);
        
        let finalCategory = TransactionCategory.Keinginan;
        if (localData.category === "kebutuhan") finalCategory = TransactionCategory.Kebutuhan;
        else if (localData.category === "tabungan") finalCategory = TransactionCategory.Tabungan;

        let finalPayment = PaymentMethod.QRIS;
        const validPayments = Object.values(PaymentMethod);
        if (validPayments.includes(localData.paymentMethod as any)) {
          finalPayment = localData.paymentMethod as any as PaymentMethod;
        }

        onParsedResult({
          amount: localData.amount || 0,
          category: finalCategory,
          subCategory: (localData.subCategory as any) || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
          investmentType: (localData.investmentType as any) || undefined,
          description: localData.description || "Transaksi Baru",
          paymentMethod: finalPayment,
          stageLink: localData.stageLink || (finalCategory === TransactionCategory.Tabungan ? activeStageId : undefined),
          isFallback: true,
          isFixedExpense: localData.isFixedExpense,
          source: "ai_parsed",
          rawInput: inputText,
          aiDetails: {
            activity: localData.aiDetails?.activity || "Bayar",
            item: localData.aiDetails?.item || "",
            location: localData.aiDetails?.location || null,
            explanation: localData.aiDetails?.explanation || "",
            paymentMethodDetail: localData.aiDetails?.paymentMethodDetail || "QRIS",
            fundingSource: localData.aiDetails?.fundingSource || "BCA",
            merchantChannel: localData.aiDetails?.merchantChannel || "Offline Store",
            merchant: localData.aiDetails?.merchant || null,
            merchantCategory: localData.aiDetails?.merchantCategory || "Umum",
          },
        });
        
        setInputText("");
        setIsLoading(false);
        return;
      }

      // Otherwise, prepare network payload
      const payload: Record<string, any> = { text: inputText };
      if (profile) {
        if (profile.customAiEndpoint) payload.customAiEndpoint = profile.customAiEndpoint;
        // Use geminiApiKey for gemini mode, and customAiKey for custom/other modes
        const activeKey = profile.aiMode === "gemini" ? profile.geminiApiKey : profile.customAiKey;
        if (activeKey) payload.customAiKey = activeKey;
        if (profile.customAiModel) payload.customAiModel = profile.customAiModel;
        if (profile.aiMode) payload.aiMode = profile.aiMode;
      }

      const response = await fetch("/api/parse-transaction", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Gagal menghubungi server pengurai AI.");
      }

      const data = await response.json();
      
      // Map to correct enums
      let finalCategory = TransactionCategory.Keinginan;
      if (data.category === "kebutuhan") finalCategory = TransactionCategory.Kebutuhan;
      else if (data.category === "tabungan") finalCategory = TransactionCategory.Tabungan;

      let finalPayment = PaymentMethod.QRIS;
      const validPayments = Object.values(PaymentMethod);
      if (validPayments.includes(data.paymentMethod)) {
        finalPayment = data.paymentMethod as PaymentMethod;
      }

      onParsedResult({
        amount: data.amount || 0,
        category: finalCategory,
        subCategory: data.subCategory || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
        investmentType: data.investmentType || undefined,
        description: data.description || "Transaksi Baru",
        paymentMethod: finalPayment,
        stageLink: data.stageLink || (finalCategory === TransactionCategory.Tabungan ? activeStageId : undefined),
        isFallback: data.isFallback,
        isFixedExpense: data.isFixedExpense || (finalCategory !== TransactionCategory.Tabungan && /\b(?:kos|sewa|kontrakan|listrik|pln|pdam|wifi|indihome|internet|laundry|spp|langganan|netflix|spotify|youtube)\b/.test(inputText.toLowerCase())),
        isInstallment: data.isInstallment,
        tenor: data.tenor,
        isCcPayment: data.isCcPayment,
        paidCardId: data.paidCardId,
        source: "ai_parsed",
        rawInput: inputText,
        aiDetails: {
          activity: data.aiDetails?.activity || "Bayar",
          item: data.aiDetails?.item || "",
          location: data.aiDetails?.location || null,
          explanation: data.aiDetails?.explanation || "",
          paymentMethodDetail: data.aiDetails?.paymentMethodDetail || "QRIS",
          fundingSource: data.aiDetails?.fundingSource || "BCA",
          merchantChannel: data.aiDetails?.merchantChannel || "Offline Store",
          merchant: data.aiDetails?.merchant || null,
          merchantCategory: data.aiDetails?.merchantCategory || "Umum",
        },
      });
      setInputText("");
    } catch (err: any) {
      console.error(err);
      setError("Koneksi gagal atau terputus. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4 pt-1">
      <form onSubmit={handleParse} className="space-y-4">
        <div className="space-y-2">
          <label className="text-[11px] uppercase font-extrabold tracking-widest text-emerald-800 block font-mono">
            Tulis pengeluaranmu disini:
          </label>
          <textarea
            rows={3}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Contoh: kopi susu 25ribu pakai qris, atau beli bensin 30rb cash"
            className="w-full text-sm rounded-2xl bg-slate-55 border border-slate-200 p-3.5 text-slate-900 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#065f46]/30 focus:border-[#065f46]/30 resize-none font-sans text-[16px]"
            disabled={isLoading}
          />
        </div>

        {error && <p className="text-xs text-rose-450 font-sans italic">{error}</p>}

        <button
          type="submit"
          disabled={isLoading || !inputText.trim()}
          className="w-full h-11 flex items-center justify-center gap-2 rounded-2xl bg-[#065f46] text-white font-black text-xs uppercase tracking-wider hover:bg-[#065f46]/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Menganalisis...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4 fill-white text-white" />
              Proses dengan AI
            </>
          )}
        </button>
      </form>
    </div>
  );
}
