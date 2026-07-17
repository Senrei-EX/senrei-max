import React, { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Sparkles, Loader2, CheckCircle2, RefreshCw, ShoppingBag, MapPin, Lightbulb, Info, CreditCard, Wallet, Store, ChevronDown, ChevronUp } from "lucide-react";
import { TransactionCategory, PaymentMethod } from "../types";
import { db } from "../lib/db";
import { fallbackLocalParser } from "../lib/localParser";
import { ALL_PAYMENT_METHODS, ALL_FUNDING_SOURCES } from "./TransactionForm";

interface AITransactionInputProps {
  onConfirmTransaction: (transaction: {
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

export default function AITransactionInput({ onConfirmTransaction, activeStageId }: AITransactionInputProps) {
  const [inputText, setInputText] = useState("");
  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const preferredPaymentMethods = profile?.preferredPaymentMethods || ["Cash", "QRIS", "Bank Transfer", "E-Wallet"];
  const preferredFundingSources = profile?.preferredFundingSources || ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"];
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
    isFixedExpense?: boolean;
    isInstallment?: boolean;
    tenor?: number;
    isCcPayment?: boolean;
    paidCardId?: string;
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

  const [showAiDetailsEdit, setShowAiDetailsEdit] = useState(false);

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
          isFixedExpense: localData.isFixedExpense,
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
        isFixedExpense: data.isFixedExpense || (finalCategory !== TransactionCategory.Tabungan && /\b(?:kos|sewa|kontrakan|listrik|pln|pdam|wifi|indihome|internet|laundry|spp|langganan|netflix|spotify|youtube)\b/.test(inputText.toLowerCase())),
        isInstallment: data.isInstallment,
        tenor: data.tenor,
        isCcPayment: data.isCcPayment,
        paidCardId: data.paidCardId,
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
      isFixedExpense: parsedResult.isFixedExpense,
      isInstallment: parsedResult.isInstallment,
      tenor: parsedResult.tenor,
      isCcPayment: parsedResult.isCcPayment,
      paidCardId: parsedResult.paidCardId,
      source: "ai_parsed",
      rawInput: inputText,
      aiDetails: parsedResult.aiDetails,
    });

    // Reset form
    setInputText("");
    setParsedResult(null);
    setShowAiDetailsEdit(false);
  };

  const handleReset = () => {
    setParsedResult(null);
    setInputText("");
    setShowAiDetailsEdit(false);
  };

  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatNumberWithDots = (num: number): string => {
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseNumberFromDots = (str: string): number => {
    const clean = str.replace(/[^\d]/g, "");
    return parseInt(clean, 10) || 0;
  };

  return (
    <div className="space-y-4 pt-1">
      {!parsedResult ? (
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
              className="w-full text-sm rounded-2xl bg-slate-50 border border-slate-200 p-3.5 text-slate-900 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#065f46]/30 focus:border-[#065f46]/30 resize-none font-sans text-[16px]"
              disabled={isLoading}
            />
          </div>

          {error && <p className="text-xs text-rose-400 font-sans italic">{error}</p>}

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
      ) : (
        /* Review Parsed Result form */
        <div className="space-y-4 bg-slate-50 p-4 rounded-2xl border border-slate-200 shadow-sm animate-scaleIn">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-850 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
              <CheckCircle2 className="h-3 w-3" /> Hasil Uraian AI
            </span>
            {parsedResult.isFallback && (
              <span className="text-[9px] text-amber-400 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                Lokal Mode
              </span>
            )}
          </div>

          {parsedResult.isFallback && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex gap-2 text-[11px] text-amber-800 animate-fadeIn">
              <Info className="h-4.5 w-4.5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block text-amber-900">Koneksi AI Terputus / Tidak Berfungsi</span>
                <span>Sistem secara otomatis beralih ke **Pengolah Lokal (Offline)**. Hasil uraian mungkin kurang akurat, silakan sesuaikan kolom-kolom di bawah sebelum menyimpan.</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3.5">
            {/* Description */}
            <div className="col-span-2">
              <label className="text-[10px] text-slate-600 uppercase tracking-wider font-semibold">Deskripsi</label>
              <input
                type="text"
                value={parsedResult.description}
                onChange={(e) => setParsedResult({ ...parsedResult, description: e.target.value })}
                className="w-full text-xs rounded-xl bg-white border border-slate-200 text-slate-800 p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800/40"
              />
            </div>

            {/* Amount */}
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider font-semibold">Nominal</label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-505 font-bold">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatNumberWithDots(parsedResult.amount)}
                  onChange={(e) => setParsedResult({ ...parsedResult, amount: parseNumberFromDots(e.target.value) })}
                  onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                  className="w-full text-xs font-mono rounded-xl bg-white border border-slate-200 text-slate-800 p-2.5 pl-8 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800/40"
                />
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider font-semibold">Kategori</label>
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
                className="w-full text-xs rounded-xl bg-white border border-slate-200 text-slate-800 p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800/40"
              >
                <option value={TransactionCategory.Kebutuhan}>Pokok</option>
                <option value={TransactionCategory.Keinginan}>Jajan</option>
                <option value={TransactionCategory.Tabungan}>Tabungan</option>
              </select>
            </div>

            {/* Cara Bayar */}
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider font-semibold">Cara Bayar</label>
              <select
                value={parsedResult.aiDetails?.paymentMethodDetail || "QRIS"}
                onChange={(e) => {
                  const detail = e.target.value;
                  let primaryPaymentMethod = PaymentMethod.QRIS;
                  if (detail === "Cash") primaryPaymentMethod = PaymentMethod.Cash;
                  else if (detail === "Bank Transfer") primaryPaymentMethod = PaymentMethod.Transfer;
                  else if (detail === "Debit Card") primaryPaymentMethod = PaymentMethod.Transfer;
                  else if (detail === "Credit Card") primaryPaymentMethod = PaymentMethod.Transfer;
                  else if (detail === "E-Wallet") primaryPaymentMethod = PaymentMethod.EWallet;
                  else if (detail === "PayLater") primaryPaymentMethod = PaymentMethod.BNPL;
                  else if (detail === "Unpaid / Debt") primaryPaymentMethod = PaymentMethod.Pinjol;

                  setParsedResult({
                    ...parsedResult,
                    paymentMethod: primaryPaymentMethod,
                    aiDetails: {
                      ...(parsedResult.aiDetails || {}),
                      paymentMethodDetail: detail,
                    }
                  });
                }}
                className="w-full text-xs rounded-xl bg-white border border-slate-200 text-slate-800 p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800/40"
              >
                {ALL_PAYMENT_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>

            {/* Sumber Dana */}
            <div>
              <label className="text-[10px] text-slate-600 uppercase tracking-wider font-semibold">Sumber Dana</label>
              <select
                value={parsedResult.aiDetails?.fundingSource || "BCA"}
                onChange={(e) => {
                  const source = e.target.value;
                  setParsedResult({
                    ...parsedResult,
                    aiDetails: {
                      ...(parsedResult.aiDetails || {}),
                      fundingSource: source,
                    }
                  });
                }}
                className="w-full text-xs rounded-xl bg-white border border-slate-200 text-slate-800 p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800/40 cursor-pointer"
              >
                {["Tunai / Kas Kecil", "Bank Account", "Kartu Kredit", "E-Wallet", "PayLater / Limit Kredit"].map((catName) => {
                  const combinedSources = [
                    ...ALL_FUNDING_SOURCES,
                    ...(profile?.customFundingSources || [])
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

            {/* Cicilan Section (Hanya jika bayar pakai CC / PayLater dan bukan pelunasan tagihan CC) */}
            {!parsedResult.isCcPayment && 
              (parsedResult.aiDetails?.paymentMethodDetail === "Credit Card" || 
               parsedResult.aiDetails?.paymentMethodDetail === "PayLater") && (
              <div className="col-span-2 space-y-1.5 p-3 bg-amber-50/50 border border-amber-100 rounded-xl animate-fadeIn">
                <div className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    id="aiIsInstallment"
                    checked={parsedResult.isInstallment || false}
                    onChange={(e) => {
                      const isChecked = e.target.checked;
                      setParsedResult({
                        ...parsedResult,
                        isInstallment: isChecked,
                        tenor: isChecked ? (parsedResult.tenor || 12) : undefined
                      });
                    }}
                    className="rounded text-emerald-800 focus:ring-emerald-850 cursor-pointer h-4 w-4"
                  />
                  <label htmlFor="aiIsInstallment" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
                    Ini pembayaran cicilan
                  </label>
                </div>

                {parsedResult.isInstallment && (
                  <div className="space-y-1 mt-1.5 animate-fadeIn">
                    <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold block">Pilih Tenor (Bulan)</label>
                    <select
                      value={parsedResult.tenor || 12}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10) || 12;
                        setParsedResult({
                          ...parsedResult,
                          tenor: val
                        });
                      }}
                      className="w-full text-xs rounded-xl bg-white border border-slate-200 p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 cursor-pointer"
                    >
                      <option value={3}>3 Bulan</option>
                      <option value={6}>6 Bulan</option>
                      <option value={12}>12 Bulan</option>
                      <option value={24}>24 Bulan</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Stage Link (conditional on Tabungan) */}
            {parsedResult.category === TransactionCategory.Tabungan && (
              <>
                <div>
                  <label className="text-[10px] text-slate-600 uppercase tracking-wider font-semibold">Target Tangga</label>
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
                    className="w-full text-xs rounded-xl bg-white border border-slate-200 text-slate-800 p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800/40 cursor-pointer"
                  >
                    <option value="dana_darurat">Dana Darurat (1)</option>
                    <option value="tempat_tinggal">Tempat Tinggal (2)</option>
                    <option value="dana_anak">Dana Anak (3)</option>
                    <option value="dana_pensiun">Dana Pensiun (4)</option>
                  </select>
                </div>

                {/* Subcategory choice: Cash vs Investasi */}
                <div>
                  <label className="text-[10px] text-slate-600 uppercase tracking-wider font-semibold">Tipe Tabungan</label>
                  {parsedResult.stageLink === "dana_darurat" ? (
                    <div className="w-full text-xs rounded-xl bg-slate-900/60 border border-slate-800 p-2.5 text-slate-600 select-none font-medium">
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
                      className="w-full text-xs rounded-xl bg-white border border-slate-200 text-slate-800 p-2.5 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800/40 cursor-pointer"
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
                      className="w-full text-xs rounded-xl bg-slate-900 border border-cyan-800/30 p-2.5 text-cyan-800 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer"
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
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[10px] text-amber-805">
              ⚠️ Kamu memilih menabung untuk tahap locked. Sistem memperbolehkan, tapi disarankan fokus menyelesaikan tahap aktif terlebih dahulu ({activeStageId.replace("_", " ")}).
            </div>
          )}

          {/* Accordion: Edit Detail Analisis Struktur Kalimat */}
          {parsedResult.aiDetails && (
            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
              <button
                type="button"
                onClick={() => setShowAiDetailsEdit(!showAiDetailsEdit)}
                className="w-full p-3 bg-slate-50 flex items-center justify-between text-left hover:bg-slate-100 transition-colors"
              >
                <span className="text-[10px] uppercase font-bold text-slate-700 tracking-wider flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-800" />
                  Edit Detail Uraian Struktur Kalimat (Opsional)
                </span>
                {showAiDetailsEdit ? (
                  <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                )}
              </button>

              {showAiDetailsEdit && (
                <div className="p-3.5 border-t border-slate-150 space-y-3 animate-scaleIn text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    {/* Item */}
                    <div className="col-span-2">
                      <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Nama Barang / Item</label>
                      <input
                        type="text"
                        value={parsedResult.aiDetails.item || ""}
                        onChange={(e) => setParsedResult({
                          ...parsedResult,
                          aiDetails: { ...(parsedResult.aiDetails || {}), item: e.target.value }
                        })}
                        placeholder="Contoh: Kopi Susu, Sepatu Converse"
                        className="w-full text-xs rounded-xl bg-slate-50 border border-slate-250 p-2 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                      />
                    </div>

                    {/* Merchant / Nama Toko */}
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Nama Toko (Merchant)</label>
                      <input
                        type="text"
                        value={parsedResult.aiDetails.merchant || ""}
                        onChange={(e) => setParsedResult({
                          ...parsedResult,
                          aiDetails: { ...(parsedResult.aiDetails || {}), merchant: e.target.value }
                        })}
                        placeholder="Contoh: Starbucks, Shopee"
                        className="w-full text-xs rounded-xl bg-slate-50 border border-slate-250 p-2 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                      />
                    </div>

                    {/* Location / Cabang */}
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Lokasi / Cabang</label>
                      <input
                        type="text"
                        value={parsedResult.aiDetails.location || ""}
                        onChange={(e) => setParsedResult({
                          ...parsedResult,
                          aiDetails: { ...(parsedResult.aiDetails || {}), location: e.target.value }
                        })}
                        placeholder="Contoh: Kota Kasablanka, Mall"
                        className="w-full text-xs rounded-xl bg-slate-50 border border-slate-250 p-2 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                      />
                    </div>

                    {/* Channel Toko (Merchant Channel) */}
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Channel Toko</label>
                      <select
                        value={parsedResult.aiDetails.merchantChannel || "Offline Store"}
                        onChange={(e) => setParsedResult({
                          ...parsedResult,
                          aiDetails: { ...(parsedResult.aiDetails || {}), merchantChannel: e.target.value }
                        })}
                        className="w-full text-xs rounded-xl bg-slate-50 border border-slate-250 p-2 focus:outline-none focus:ring-1 focus:ring-emerald-800 cursor-pointer"
                      >
                        <option value="Offline Store">🏪 Offline Store / Toko Fisik</option>
                        <option value="Online Store">🌐 Online Store / Web</option>
                        <option value="Marketplace">🛍️ Marketplace / E-commerce</option>
                        <option value="Subscription">🧾 Berlangganan / Rutin</option>
                      </select>
                    </div>

                    {/* Activity / Aktivitas */}
                    <div>
                      <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Aktivitas</label>
                      <input
                        type="text"
                        value={parsedResult.aiDetails.activity || ""}
                        onChange={(e) => setParsedResult({
                          ...parsedResult,
                          aiDetails: { ...(parsedResult.aiDetails || {}), activity: e.target.value }
                        })}
                        placeholder="Contoh: makan, jajan, belanja"
                        className="w-full text-xs rounded-xl bg-slate-50 border border-slate-250 p-2 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                      />
                    </div>

                    {/* Explanation */}
                    <div className="col-span-2">
                      <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block mb-1">Penjelasan Alasan Kategori</label>
                      <textarea
                        value={parsedResult.aiDetails.explanation || ""}
                        onChange={(e) => setParsedResult({
                          ...parsedResult,
                          aiDetails: { ...(parsedResult.aiDetails || {}), explanation: e.target.value }
                        })}
                        placeholder="Alasan mengapa AI menempatkan transaksi ini di kategori ini..."
                        rows={2}
                        className="w-full text-xs rounded-xl bg-slate-50 border border-slate-250 p-2 focus:outline-none focus:ring-1 focus:ring-emerald-800 resize-none font-sans"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AI Deep Semantics Breakdown Visualizer (Revisi 4.0) */}
          {parsedResult.aiDetails && (
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200 space-y-3.5 animate-scaleIn text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-1.5 text-emerald-855 font-bold">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Analisis Struktur Kalimat AI</span>
                </div>
                {parsedResult.aiDetails.merchantCategory && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-100 text-[9px] text-emerald-855 font-bold">
                    {parsedResult.aiDetails.merchantCategory}
                  </span>
                )}
              </div>

              {/* Grid 1: Basic Structure */}
              <div className="space-y-1">
                <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider mb-1">Struktur Dasar</span>
                <div className="grid grid-cols-3 gap-2 text-[11px]">
                  <div className="bg-slate-50 p-2 rounded-xl border border-slate-150">
                    <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider">Kegiatan</span>
                    <span className="font-semibold text-emerald-800 flex items-center gap-1 mt-0.5">
                      <Info className="h-3 w-3 text-emerald-855 shrink-0" />
                      {parsedResult.aiDetails.activity || "-"}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-xl border border-slate-150">
                    <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider">Objek / Menu</span>
                    <span className="font-semibold text-slate-800 flex items-center gap-1 mt-0.5 truncate" title={parsedResult.aiDetails.item || undefined}>
                      <ShoppingBag className="h-3 w-3 text-slate-600 shrink-0" />
                      {parsedResult.aiDetails.item || "-"}
                    </span>
                  </div>
                  <div className="bg-slate-50 p-2 rounded-xl border border-slate-150">
                    <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider">Lokasi / Toko</span>
                    <span className="font-semibold text-cyan-800 flex items-center gap-1 mt-0.5 truncate" title={parsedResult.aiDetails.location || undefined}>
                      <MapPin className="h-3 w-3 text-cyan-400 shrink-0" />
                      {parsedResult.aiDetails.location || "Umum"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Grid 2: Semantic Dimensions */}
              {(parsedResult.aiDetails.paymentMethodDetail || parsedResult.aiDetails.fundingSource || parsedResult.aiDetails.merchantChannel) && (
                <div className="space-y-1 pt-1 border-t border-slate-900/60">
                  <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider mb-1">Dimensi Aliran Keuangan</span>
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    {parsedResult.aiDetails.paymentMethodDetail && (
                      <div className="bg-slate-50 p-2 rounded-xl border border-slate-150">
                        <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider">Cara Bayar</span>
                        <span className="font-semibold text-amber-800 flex items-center gap-1 mt-0.5 truncate">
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
                      <div className="bg-slate-50 p-2 rounded-xl border border-slate-150">
                        <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider">Sumber Dana</span>
                        <span className="font-semibold text-emerald-800 flex items-center gap-1 mt-0.5 truncate" title={parsedResult.aiDetails.fundingSource}>
                          <Wallet className="h-3 w-3 text-emerald-400 shrink-0" />
                          {parsedResult.aiDetails.fundingSource}
                        </span>
                      </div>
                    )}
                    {parsedResult.aiDetails.merchantChannel && (
                      <div className="bg-slate-50 p-2 rounded-xl border border-slate-150">
                        <span className="block text-[9px] text-slate-600 font-bold uppercase tracking-wider">Channel Toko</span>
                        <span className="font-semibold text-fuchsia-800 flex items-center gap-1 mt-0.5 truncate">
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
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-150 text-[10px] leading-relaxed text-slate-600 flex gap-2">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-700 block mb-0.5">Alasan Kategori:</span>
                    {parsedResult.aiDetails.explanation}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              onClick={handleReset}
              className="flex-1 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 text-xs text-slate-700 font-medium flex items-center justify-center gap-1 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" /> Ulangi
            </button>
            <button
              onClick={handleConfirm}
              className="flex-[2] h-9 rounded-xl bg-emerald-800 text-white font-bold text-xs hover:bg-emerald-700 flex items-center justify-center gap-1 cursor-pointer"
            >
              Simpan Transaksi
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
