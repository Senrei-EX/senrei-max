import React, { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Sparkles, Loader2, CheckCircle2, RefreshCw, ShoppingBag, MapPin, Lightbulb, Info, CreditCard, Wallet, Store, ChevronDown, ChevronUp } from "lucide-react";
import { TransactionCategory, PaymentMethod } from "../types";
import { db, getPersonalFundingInstances, learnMerchant } from "../lib/db";
import { fallbackLocalParser, calculateParseConfidence } from "../lib/localParser";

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
  const [notification, setNotification] = useState<string | null>(null);

  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const personalInstances = useLiveQuery(() => getPersonalFundingInstances(), []) || [];

  const handleParse = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setDebugInfo(null);
    setNotification(null);

    const useLocalResult = (localData: any) => {
      let finalCategory = TransactionCategory.Keinginan;
      if (localData.category === "kebutuhan") finalCategory = TransactionCategory.Kebutuhan;
      else if (localData.category === "tabungan") finalCategory = TransactionCategory.Tabungan;

      let finalPayment = PaymentMethod.QRIS;
      if (Object.values(PaymentMethod).includes(localData.paymentMethod)) {
        finalPayment = localData.paymentMethod as PaymentMethod;
      }

      setDebugInfo({ ...localData });

      try { onParsedResult({
        amount: localData.amount || 0,
        category: finalCategory,
        subCategory: (localData.subCategory as any) || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
        investmentType: (localData.investmentType as any) || undefined,
        description: localData.description || "Transaksi Baru",
        paymentMethod: finalPayment,
        stageLink: localData.stageLink || (finalCategory === TransactionCategory.Tabungan ? activeStageId : undefined),
        isFixedExpense: localData.isFixedExpense,
        source: "ai_parsed",
        rawInput: trimmed,
        aiDetails: {
          activity: localData.aiDetails?.activity || "Bayar",
          item: localData.aiDetails?.item || "",
          location: localData.aiDetails?.location || null,
          explanation: localData.aiDetails?.explanation || "",
          paymentMethodDetail: finalCategory === TransactionCategory.Tabungan ? null : (localData.aiDetails?.paymentMethodDetail || "QRIS"),
          fundingSource: localData.aiDetails?.fundingSource || "BCA",
          merchantChannel: finalCategory === TransactionCategory.Tabungan ? null : (localData.aiDetails?.merchantChannel || "Offline Store"),
          merchant: finalCategory === TransactionCategory.Tabungan ? null : (localData.aiDetails?.merchant || null),
          merchantCategory: finalCategory === TransactionCategory.Tabungan ? null : (localData.aiDetails?.merchantCategory || "Umum"),
          resolvedBy: "local-confident" as const,
        },
      }); } catch (e) {
        console.error("onParsedResult error (local):", e);
      }
    };

    // Check for stored AI override learning
    try {
      const override = await db.aiOverrides.get(trimmed);
      if (override) {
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
    } catch (_) { /* ignore override lookup errors */ }

    try {
      // Confidence-based routing (local duluan untuk SEMUA input).
      const localData = await fallbackLocalParser(trimmed);
      const conf = calculateParseConfidence(trimmed, localData, { gazetteerHit: !!localData.aiDetails?.merchant });
      const aiMode = profile?.aiMode || "local";

      // Short-circuit: mode lokal tidak pernah panggil AI apapun confidence-nya
      if (aiMode === "local" || conf.aboveThreshold) {
        useLocalResult(localData);
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 1500);
        setIsLoading(false);
        setInputText("");
        return;
      }

      // Confidence rendah: tampilkan hasil local dulu (optimistic),
      // lalu escalate ke AI di background.
      useLocalResult(localData);
      setNotification("Memproses lebih akurat…");
      setTimeout(() => setNotification(null), 8000);

      // Otherwise, prepare network payload
      const parseWithPayload = async (p: Record<string, any>): Promise<any> => {
        const resp = await fetch("/api/parse-transaction", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(p),
        });
        if (!resp.ok) throw new Error("Gagal menghubungi server pengurai AI.");
        return resp.json();
      };

      const applyResult = (data: any) => {
        let finalCategory = TransactionCategory.Keinginan;
        if (data.category === "kebutuhan") finalCategory = TransactionCategory.Kebutuhan;
        else if (data.category === "tabungan") finalCategory = TransactionCategory.Tabungan;

        let finalPayment = PaymentMethod.QRIS;
        const validPayments = Object.values(PaymentMethod);
        if (validPayments.includes(data.paymentMethod)) {
          finalPayment = data.paymentMethod as PaymentMethod;
        }

        setDebugInfo(data);

        try { onParsedResult({
          amount: data.amount || 0,
          category: finalCategory,
          subCategory: data.subCategory || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
          investmentType: data.investmentType || undefined,
          description: data.description || "Transaksi Baru",
          paymentMethod: finalPayment,
          stageLink: data.stageLink || (finalCategory === TransactionCategory.Tabungan ? activeStageId : undefined),
          isFixedExpense: data.isFixedExpense || (finalCategory !== TransactionCategory.Tabungan && /\b(?:kos|sewa|kontrakan|listrik|pln|pdam|wifi|indihome|internet|laundry|spp|langganan|netflix|spotify|youtube)\b/.test(trimmed.toLowerCase())),
          isInstallment: data.isInstallment,
          tenor: data.tenor,
          isCcPayment: data.isCcPayment,
          paidCardId: data.paidCardId,
          source: "ai_parsed",
          rawInput: trimmed,
          aiDetails: {
            activity: data.aiDetails?.activity || "Bayar",
            item: data.aiDetails?.item || "",
            location: data.aiDetails?.location || null,
            explanation: data.aiDetails?.explanation || "",
            paymentMethodDetail: finalCategory === TransactionCategory.Tabungan ? null : (data.aiDetails?.paymentMethodDetail || "QRIS"),
            fundingSource: data.aiDetails?.fundingSource || "BCA",
            merchantChannel: finalCategory === TransactionCategory.Tabungan ? null : (data.aiDetails?.merchantChannel || "Offline Store"),
            merchant: finalCategory === TransactionCategory.Tabungan ? null : (data.aiDetails?.merchant || null),
            merchantCategory: finalCategory === TransactionCategory.Tabungan ? null : (data.aiDetails?.merchantCategory || "Umum"),
            resolvedBy: "ai" as const,
          },
        });
        // Self-learning: simpan token merchant dari AI ke learnedMerchants
        if (data.aiDetails?.merchant && !finalCategory) {
          const token = trimmed.toLowerCase().replace(data.aiDetails.item?.toLowerCase() || "", "").trim().split(/\s+/)[0] || trimmed.toLowerCase();
          learnMerchant(token, data.aiDetails.merchant);
        }
      } catch (e) {
          console.error("onParsedResult error (network):", e);
        }

        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 1500);
        setIsLoading(false);
        setInputText("");
      };

      // Default to LOCAL parser unless user explicitly selected "gemini" or "custom" in profile
      const effectiveAiMode = profile?.aiMode || "local";

      if (effectiveAiMode === "local") {
        const localData = await fallbackLocalParser(trimmed);
        useLocalResult(localData);
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 1500);
        setIsLoading(false);
        setInputText("");
        return;
      }

      if (effectiveAiMode === "gemini" && profile.customAiEndpoint) {
        // Try Gemini first, fallback to custom AI
        const geminiPayload: Record<string, any> = { text: trimmed, aiMode: "gemini", personalInstances };
        if (profile.geminiApiKey) geminiPayload.customAiKey = profile.geminiApiKey;

        try {
          const data = await parseWithPayload(geminiPayload);
          if (data.isFallback) throw new Error(data.aiError || "Gemini parse failed");
          applyResult(data);
          return;
        } catch (geminiErr: any) {
          setNotification("Gemini gagal, fallback ke Custom AI.");
          setTimeout(() => setNotification(null), 4000);
          // Fallback to custom AI
          try {
            const customPayload: Record<string, any> = { text: trimmed, aiMode: "custom", personalInstances };
            if (profile.customAiEndpoint) customPayload.customAiEndpoint = profile.customAiEndpoint;
            if (profile.customAiKey) customPayload.customAiKey = profile.customAiKey;
            if (profile.customAiModel) customPayload.customAiModel = profile.customAiModel;
            const data = await parseWithPayload(customPayload);
            if (data.isFallback) throw new Error(data.aiError || "Custom AI parse failed");
            applyResult(data);
            return;
          } catch (customErr: any) {
            console.warn("Gemini & Custom AI both failed, using local fallback:", customErr.message);
            setNotification("Gemini & Custom AI gagal, pakai parser lokal.");
            setTimeout(() => setNotification(null), 4000);
            const localData = await fallbackLocalParser(trimmed);
            useLocalResult(localData);
            setShowSuccess(true);
            setTimeout(() => setShowSuccess(false), 1500);
            setIsLoading(false);
            setInputText("");
          }
        }
      } else {
        // Single AI mode (gemini or custom)
        const payload: Record<string, any> = { text: trimmed, aiMode: effectiveAiMode, personalInstances };
        if (effectiveAiMode === "gemini") {
          if (profile?.geminiApiKey) payload.customAiKey = profile.geminiApiKey;
        } else {
          if (profile?.customAiEndpoint) payload.customAiEndpoint = profile.customAiEndpoint;
          if (profile?.customAiKey) payload.customAiKey = profile.customAiKey;
          if (profile?.customAiModel) payload.customAiModel = profile.customAiModel;
        }
        try {
          const data = await parseWithPayload(payload);
          if (data.isFallback) throw new Error(data.aiError || "AI parse failed");
          applyResult(data);
          return;
        } catch (err: any) {
          console.warn("AI parsing failed, using local fallback:", err.message);
          const localData = await fallbackLocalParser(trimmed);
          useLocalResult(localData);
          setShowSuccess(true);
          setTimeout(() => setShowSuccess(false), 1500);
          setIsLoading(false);
          setInputText("");
        }
      }
    } catch (err: any) {
      console.warn("Unexpected error, using local fallback:", err.message);
      const localData = fallbackLocalParser(trimmed);
      useLocalResult(localData);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 1500);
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
          placeholder="Contoh: jajan kopi susu 25rb di starbucks pakai qris bca"
          rows={2}
          className="w-full rounded-2xl bg-[var(--card)] border border-[var(--border)] p-3.5 pr-12 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] resize-none transition-all shadow-sm"
          disabled={isLoading}
        />
        <button
          onClick={handleParse}
          disabled={isLoading || !inputText.trim()}
          className="absolute right-2.5 bottom-2.5 h-9 w-9 rounded-xl bg-[var(--accent)] text-white flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed active:scale-90 transition-all cursor-pointer hover:bg-[var(--accent-hover)]"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : showSuccess ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Notification banner */}
      {notification && (
        <div className="px-3 py-2 rounded-xl bg-[var(--warning-text)]/10 border border-[var(--border)] text-[11px] text-[var(--warning-text)] font-medium flex items-center gap-2">
          <Info className="h-3.5 w-3.5 shrink-0" />
          {notification}
        </div>
      )}

      {/* Mode indicator */}
      <div className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)] font-medium">
        <Sparkles className="h-3 w-3 shrink-0" />
        <span>
          {profile?.aiMode === "local"
            ? "Parser lokal offline — cepat & privat."
            : profile?.aiMode === "gemini"
            ? "Menggunakan Gemini AI — pastikan API Key aktif."
            : profile?.aiMode === "custom"
            ? `Custom AI: ${profile.customAiEndpoint || "..."}`
            : "Parser lokal offline — cepat & privat."}
        </span>
      </div>

      {/* Debug Info (collapsible) */}
      {debugInfo && (
        <div className="p-3 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[10px] text-[var(--text-secondary)] font-mono space-y-1">
          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="flex items-center gap-1.5 text-[var(--text-secondary)] font-bold uppercase tracking-wider cursor-pointer"
          >
            {showAdvanced ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            Detail Hasil Parser
          </button>
          {showAdvanced && (
            <pre className="whitespace-pre-wrap text-[10px] text-[var(--text-secondary)] leading-relaxed mt-1.5">
              {JSON.stringify(debugInfo, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Quick Examples */}
      <div className="flex flex-wrap gap-1.5">
        {["jajan kopi 25rb", "bayar kos 1.5jt", "beli nasi padang 20rb", "nabung 100rb"].map((example) => (
          <button
            key={example}
            onClick={() => setInputText(example)}
            className="text-[10px] px-2.5 py-1 rounded-full bg-[var(--card)] border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] hover:bg-[var(--accent-light)] transition-all active:scale-95 cursor-pointer"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  );
}
