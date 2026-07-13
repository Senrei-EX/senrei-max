import React, { useState } from "react";
import { Sparkles, Loader2, CheckCircle2, RefreshCw, ShoppingBag, MapPin, Lightbulb, Info, CreditCard, Wallet, Store } from "lucide-react";
import { TransactionCategory, PaymentMethod } from "../types";
import { db } from "../lib/db";
import { fallbackLocalParser } from "../lib/localParser";

interface AITransactionInputProps {
  onConfirmTransaction: (transaction: {
    amount: number;
    category: TransactionCategory;
    subCategory?: "cash" | "investasi";
    investmentType?: "reksadana" | "saham" | "obligasi" | "emas";
    description: string;
    paymentMethod: PaymentMethod;
    stageLink?: string;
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

export default function AITransactionInput({ onConfirmTransaction, activeStageId }: AITransactionInputProps) {
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Parsed result review state
  const [parsedResult, setParsedResult] = useState<{
    amount: number;
    category: TransactionCategory;
    subCategory?: "cash" | "investasi";
    investmentType?: "reksadana" | "saham" | "obligasi" | "emas";
    description: string;
    paymentMethod: PaymentMethod;
    stageLink?: string;
    isFallback?: boolean;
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
  } | null>(null);

  const handleParse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    setIsLoading(true);
    setError(null);
    setParsedResult(null);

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

        setParsedResult({
          amount: localData.amount || 0,
          category: finalCategory,
          subCategory: (localData.subCategory as any) || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
          investmentType: (localData.investmentType as any) || undefined,
          description: localData.description || "Transaksi Baru",
          paymentMethod: finalPayment,
          stageLink: localData.stageLink || (finalCategory === TransactionCategory.Tabungan ? activeStageId : undefined),
          isFallback: true,
          aiDetails: localData.aiDetails as any,
        });
        
        setIsLoading(false);
        return;
      }

      // Otherwise, prepare network payload
      const payload: Record<string, any> = { text: inputText };
      
      if (profile) {
        if (profile.customAiEndpoint) payload.customAiEndpoint = profile.customAiEndpoint;
        if (profile.customAiKey) payload.customAiKey = profile.customAiKey;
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

      setParsedResult({
        amount: data.amount || 0,
        category: finalCategory,
        subCategory: data.subCategory || (finalCategory === TransactionCategory.Tabungan ? "cash" : undefined),
        investmentType: data.investmentType || undefined,
        description: data.description || "Transaksi Baru",
        paymentMethod: finalPayment,
        stageLink: data.stageLink || (finalCategory === TransactionCategory.Tabungan ? activeStageId : undefined),
        isFallback: data.isFallback,
        aiDetails: data.aiDetails,
      });
    } catch (err: any) {
      console.error(err);
      setError("Koneksi gagal atau terputus. Silakan coba lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!parsedResult) return;
    
    onConfirmTransaction({
      amount: parsedResult.amount,
      category: parsedResult.category,
      subCategory: parsedResult.subCategory,
      investmentType: parsedResult.investmentType,
      description: parsedResult.description,
      paymentMethod: parsedResult.paymentMethod,
      stageLink: parsedResult.stageLink,
      source: "ai_parsed",
      rawInput: inputText,
      aiDetails: parsedResult.aiDetails,
    });

    // Reset form
    setInputText("");
    setParsedResult(null);
  };

  const handleReset = () => {
    setParsedResult(null);
    setInputText("");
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
    <div className="space-y-4 pt-1">
      {!parsedResult ? (
        <form onSubmit={handleParse} className="space-y-4">
          <div className="space-y-2">
            <label className="text-[11px] uppercase font-extrabold tracking-widest text-[#bef264] block font-mono">
              Tulis pengeluaranmu disini:
            </label>
            <textarea
              rows={3}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Contoh: kopi susu 25ribu pakai qris, atau beli bensin 30rb cash"
              className="w-full text-sm rounded-2xl bg-slate-950/80 border border-slate-800/80 p-3.5 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#bef264]/30 focus:border-[#bef264]/30 resize-none font-sans text-[16px]"
              disabled={isLoading}
            />
          </div>

          {error && <p className="text-xs text-rose-400 font-sans italic">{error}</p>}

          <button
            type="submit"
            disabled={isLoading || !inputText.trim()}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-2xl bg-[#bef264] text-slate-950 font-black text-xs uppercase tracking-wider hover:bg-[#bef264]/90 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menganalisis...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 fill-slate-950 text-slate-950" />
                Proses dengan AI
              </>
            )}
          </button>
        </form>
      ) : (
        /* Review Parsed Result form */
        <div className="space-y-4 bg-slate-950/40 p-4 rounded-2xl border border-teal-500/10 animate-scaleIn">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold tracking-wider text-teal-400 flex items-center gap-1 bg-teal-500/10 px-2 py-0.5 rounded-md border border-teal-500/20">
              <CheckCircle2 className="h-3 w-3" /> Hasil Uraian AI
            </span>
            {parsedResult.isFallback && (
              <span className="text-[9px] text-amber-400 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                Lokal Mode
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {/* Description */}
            <div className="col-span-2">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Deskripsi</label>
              <input
                type="text"
                value={parsedResult.description}
                onChange={(e) => setParsedResult({ ...parsedResult, description: e.target.value })}
                className="w-full text-xs rounded-xl bg-slate-900 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
              />
            </div>

            {/* Amount */}
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Nominal</label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 font-bold">Rp</span>
                <input
                  type="number"
                  value={parsedResult.amount}
                  onChange={(e) => setParsedResult({ ...parsedResult, amount: parseInt(e.target.value, 10) || 0 })}
                  className="w-full text-xs font-mono rounded-xl bg-slate-900 border border-slate-800 p-2.5 pl-8 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Kategori</label>
              <select
                value={parsedResult.category}
                onChange={(e) => {
                  const cat = e.target.value as TransactionCategory;
                  setParsedResult({
                    ...parsedResult,
                    category: cat,
                    // If switching to tabungan, prefill stageLink with activeStageId
                    stageLink: cat === TransactionCategory.Tabungan ? activeStageId : undefined
                  });
                }}
                className="w-full text-xs rounded-xl bg-slate-900 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
              >
                <option value={TransactionCategory.Kebutuhan}>Kebutuhan</option>
                <option value={TransactionCategory.Keinginan}>Keinginan</option>
                <option value={TransactionCategory.Tabungan}>Tabungan</option>
              </select>
            </div>

            {/* Payment Method */}
            <div>
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Metode Bayar</label>
              <select
                value={parsedResult.paymentMethod}
                onChange={(e) => setParsedResult({ ...parsedResult, paymentMethod: e.target.value as PaymentMethod })}
                className="w-full text-xs rounded-xl bg-slate-900 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
              >
                {Object.values(PaymentMethod).map((method) => (
                  <option key={method} value={method}>{method}</option>
                ))}
              </select>
            </div>

            {/* Stage Link (conditional on Tabungan) */}
            {parsedResult.category === TransactionCategory.Tabungan && (
              <>
                <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Target Tangga</label>
                  <select
                    value={parsedResult.stageLink || ""}
                    onChange={(e) => {
                      const nextLink = e.target.value;
                      setParsedResult({
                        ...parsedResult,
                        stageLink: nextLink,
                        // Force cash subcategory for Dana Darurat
                        subCategory: nextLink === "dana_darurat" ? "cash" : (parsedResult.subCategory || "cash"),
                        investmentType: nextLink === "dana_darurat" ? undefined : parsedResult.investmentType,
                      });
                    }}
                    className="w-full text-xs rounded-xl bg-slate-900 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
                  >
                    <option value="dana_darurat">Dana Darurat (1)</option>
                    <option value="tempat_tinggal">Tempat Tinggal (2)</option>
                    <option value="dana_anak">Dana Anak (3)</option>
                    <option value="dana_pensiun">Dana Pensiun (4)</option>
                  </select>
                </div>

                {/* Subcategory choice: Cash vs Investasi */}
                <div>
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Tipe Tabungan</label>
                  {parsedResult.stageLink === "dana_darurat" ? (
                    <div className="w-full text-xs rounded-xl bg-slate-900/60 border border-slate-800 p-2.5 text-slate-400 select-none font-medium">
                      Cash Likuid 🏦
                    </div>
                  ) : (
                    <select
                      value={parsedResult.subCategory || "cash"}
                      onChange={(e) => {
                        const subCat = e.target.value as "cash" | "investasi";
                        setParsedResult({
                          ...parsedResult,
                          subCategory: subCat,
                          investmentType: subCat === "investasi" ? (parsedResult.investmentType || "reksadana") : undefined
                        });
                      }}
                      className="w-full text-xs rounded-xl bg-slate-900 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
                    >
                      <option value="cash">Tabungan Cash</option>
                      <option value="investasi">Investasi / Portofolio</option>
                    </select>
                  )}
                </div>

                {/* Investment instrument selection */}
                {parsedResult.stageLink !== "dana_darurat" && parsedResult.subCategory === "investasi" && (
                  <div className="col-span-2 space-y-1 animate-scaleIn">
                    <label className="text-[10px] text-cyan-400 uppercase tracking-wider font-bold">Instrumen Investasi</label>
                    <select
                      value={parsedResult.investmentType || "reksadana"}
                      onChange={(e) => setParsedResult({ ...parsedResult, investmentType: e.target.value as any })}
                      className="w-full text-xs rounded-xl bg-slate-900 border border-cyan-800/30 p-2.5 text-cyan-300 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
                    >
                      <option value="reksadana">Reksa Dana</option>
                      <option value="saham">Saham</option>
                      <option value="obligasi">Obligasi Negara / SBN</option>
                      <option value="emas">Emas Fisik/Digital</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Warning if leapfrogging the staircase logic */}
          {parsedResult.category === TransactionCategory.Tabungan && parsedResult.stageLink !== activeStageId && (
            <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-300">
              ⚠️ Kamu memilih menabung untuk tahap locked. Sistem memperbolehkan, tapi disarankan fokus menyelesaikan tahap aktif terlebih dahulu ({activeStageId.replace("_", " ")}).
            </div>
          )}

          {/* AI Deep Semantics Breakdown Visualizer (Revisi 4.0) */}
          {parsedResult.aiDetails && (
            <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-3.5 animate-scaleIn text-xs">
              <div className="flex items-center justify-between border-b border-slate-900 pb-2">
                <div className="flex items-center gap-1.5 text-teal-400 font-bold">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Analisis Struktur Kalimat AI</span>
                </div>
                {parsedResult.aiDetails.merchantCategory && (
                  <span className="px-2 py-0.5 rounded-full bg-teal-500/10 border border-teal-500/20 text-[9px] text-teal-400 font-bold">
                    {parsedResult.aiDetails.merchantCategory}
                  </span>
                )}
              </div>

              {/* Grid 1: Basic Structure */}
              <div className="space-y-1">
                <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider mb-1">Struktur Dasar</span>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800/50">
                    <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Kegiatan</span>
                    <span className="font-semibold text-teal-300 flex items-center gap-1 mt-0.5">
                      <Info className="h-3 w-3 text-teal-400 shrink-0" />
                      {parsedResult.aiDetails.activity || "-"}
                    </span>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800/50">
                    <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Objek / Menu</span>
                    <span className="font-semibold text-slate-200 flex items-center gap-1 mt-0.5 truncate" title={parsedResult.aiDetails.item || undefined}>
                      <ShoppingBag className="h-3 w-3 text-slate-400 shrink-0" />
                      {parsedResult.aiDetails.item || "-"}
                    </span>
                  </div>
                  <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800/50">
                    <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Lokasi / Toko</span>
                    <span className="font-semibold text-cyan-300 flex items-center gap-1 mt-0.5 truncate" title={parsedResult.aiDetails.location || undefined}>
                      <MapPin className="h-3 w-3 text-cyan-400 shrink-0" />
                      {parsedResult.aiDetails.location || "Umum"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Grid 2: Semantic Dimensions */}
              {(parsedResult.aiDetails.paymentMethodDetail || parsedResult.aiDetails.fundingSource || parsedResult.aiDetails.merchantChannel) && (
                <div className="space-y-1 pt-1 border-t border-slate-900/60">
                  <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider mb-1">Dimensi Aliran Keuangan</span>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    {parsedResult.aiDetails.paymentMethodDetail && (
                      <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800/50">
                        <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Cara Bayar</span>
                        <span className="font-semibold text-amber-300 flex items-center gap-1 mt-0.5 truncate">
                          <CreditCard className="h-3 w-3 text-amber-400 shrink-0" />
                          {(() => {
                            const m = parsedResult.aiDetails.paymentMethodDetail;
                            if (m === "Cash") return "💵 Cash";
                            if (m === "QRIS") return "📱 QRIS";
                            if (m === "Bank Transfer") return "🏦 Transfer";
                            if (m === "Debit Card") return "💳 Debit";
                            if (m === "Credit Card") return "💳 Credit";
                            if (m === "E-Wallet") return "📲 E-Wallet";
                            if (m === "PayLater") return "💸 PayLater";
                            if (m === "Voucher / Gift Card") return "🎁 Voucher";
                            if (m === "Balance") return "🪙 Saldo";
                            if (m === "Auto Debit") return "🧾 Auto Debit";
                            if (m === "Paid by Someone Else") return "👤 Dibayarin";
                            if (m === "Unpaid / Debt") return "⏳ Utang";
                            return m;
                          })()}
                        </span>
                      </div>
                    )}
                    {parsedResult.aiDetails.fundingSource && (
                      <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800/50">
                        <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Sumber Dana</span>
                        <span className="font-semibold text-emerald-300 flex items-center gap-1 mt-0.5 truncate" title={parsedResult.aiDetails.fundingSource}>
                          <Wallet className="h-3 w-3 text-emerald-400 shrink-0" />
                          {parsedResult.aiDetails.fundingSource}
                        </span>
                      </div>
                    )}
                    {parsedResult.aiDetails.merchantChannel && (
                      <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-800/50">
                        <span className="block text-[9px] text-slate-500 font-bold uppercase tracking-wider">Channel Toko</span>
                        <span className="font-semibold text-fuchsia-300 flex items-center gap-1 mt-0.5 truncate">
                          <Store className="h-3 w-3 text-fuchsia-400 shrink-0" />
                          {(() => {
                            const c = parsedResult.aiDetails.merchantChannel;
                            if (c === "Offline Store") return "🏪 Offline";
                            if (c === "Online Store") return "🌐 Online";
                            if (c === "Marketplace") return "🛍️ Market";
                            if (c === "Subscription") return "Berlangganan";
                            return c;
                          })()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {parsedResult.aiDetails.explanation && (
                <div className="p-2.5 rounded-xl bg-slate-900/40 border border-slate-800/30 text-[10px] leading-relaxed text-slate-400 flex gap-2">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-300 block mb-0.5">Alasan Kategori:</span>
                    {parsedResult.aiDetails.explanation}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              onClick={handleReset}
              className="flex-1 h-9 rounded-xl border border-slate-700 hover:bg-slate-900/60 text-xs text-slate-300 font-medium flex items-center justify-center gap-1 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" /> Ulangi
            </button>
            <button
              onClick={handleConfirm}
              className="flex-[2] h-9 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400 flex items-center justify-center gap-1 cursor-pointer"
            >
              Simpan Transaksi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
