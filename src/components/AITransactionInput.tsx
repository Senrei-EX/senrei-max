import React, { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { 
  Sparkles, 
  Loader2, 
  CheckCircle2, 
  Info, 
  ChevronDown, 
  ChevronUp, 
  Zap, 
  Tag, 
  CreditCard,
  ShoppingBag,
  PiggyBank,
  Wallet
} from "lucide-react";
import { TransactionCategory, PaymentMethod } from "../types";
import { db, getPersonalFundingInstances } from "../lib/db";
import { parseTransaction } from "../lib/parser";
import { ParsedTransaction } from "../lib/parser/types";
import { applyParserResultToStore } from "../lib/draftAdapter";
import { MerchantHabit, getMerchantHabit } from "../lib/habitSuggestions";
import { AiOverride } from "../types";
import { toastMessages, uiLabels } from "../design";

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

const SAMPLE_CHIPS = [
  { label: "🍚 nasi padang 38k cash", text: "nasi padang 38k cash" },
  { label: "☕ kopi kenangan 35k qris bca", text: "kopi kenangan 35k qris bca" },
  { label: "⚡ pln 420rb", text: "pln 420rb" },
];

export default function AITransactionInput({ onParsedResult, activeStageId }: AITransactionInputProps) {
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [debugInfo, setDebugInfo] = useState<any>(null);
  const [habitDecision, setHabitDecision] = useState<"apply" | "skip" | null>(null);

  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const personalInstances = useLiveQuery(() => getPersonalFundingInstances(), []) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray(), []) || [];

  // Real-time live parse preview badges as user types
  const liveParsed = useMemo(() => {
    const trimmed = inputText.trim();
    if (!trimmed) return null;
    try {
      const res = parseTransaction(trimmed, {
        userCards: personalInstances,
        preferredFunding: profile?.preferredFundingSources,
      });
      applyParserResultToStore(res, personalInstances);
      return res;
    } catch {
      return null;
    }
  }, [inputText, personalInstances, profile?.preferredFundingSources]);

  const getHabitForText = (text: string): MerchantHabit | null => {
    const trimmed = text.trim();
    if (!trimmed) return null;
    try {
      const p = parseTransaction(trimmed, {
        userCards: personalInstances,
        preferredFunding: profile?.preferredFundingSources,
      });
      const m = p.merchant.value?.trim().toLowerCase();
      return m ? getMerchantHabit(transactions, m) : null;
    } catch {
      return null;
    }
  };

  // Deteksi kebiasaan LANGSUNG saat mengetik (banner muncul otomatis, tanpa klik)
  const liveHabit = useMemo(() => {
    const m = liveParsed?.merchant.value?.trim().toLowerCase();
    return m ? getMerchantHabit(transactions, m) : null;
  }, [liveParsed, transactions]);

  const DETAIL_TO_ENUM: Record<string, PaymentMethod> = {
    "Cash": PaymentMethod.Cash,
    "QRIS": PaymentMethod.QRIS,
    "Bank Transfer": PaymentMethod.Transfer,
    "Debit Card": PaymentMethod.Transfer,
    "Credit Card": PaymentMethod.Transfer,
    "E-Wallet": PaymentMethod.EWallet,
    "PayLater": PaymentMethod.BNPL,
    "Voucher / Gift Card": PaymentMethod.EWallet,
    "Balance": PaymentMethod.EWallet,
    "Auto Debit": PaymentMethod.Transfer,
    "Paid by Someone Else": PaymentMethod.Cash,
    "Unpaid / Debt": PaymentMethod.Pinjol,
  };

  const hasExplicitAmount = (text: string) => /\d/.test(text);
  const hasExplicitPayment = (text: string) =>
    /\b(?:qris|\bqr\b|cash|tunai|kontan|gopay|ovo|\bdana\b|shopeepay|shopeepaylater|transfer|\btf\b|debit|kartu|paylater|spaylater|bnpl)\b/i.test(text);
  const hasExplicitFunding = (text: string) =>
    /\b(?:bca|mandiri|bri|\bbni\b|cimb|bca visa|bsi|jenius|jago|sea ?bank|permata|danamon)\b/i.test(text);

  /**
   * Bangun payload hasil parse. Prioritas nilai:
   *  1) teks eksplisit (nominal/cara bayar/sumber dana yang ditulis)
   *  2) habit merchant (jika dipakai) — hanya untuk field yang tidak eksplisit
   *  3) hasil parser
   * aiOverride memory tetap jadi hint untuk field yang disimpannya.
   */
  const buildParsedPayload = (
    parsed: ParsedTransaction,
    habitToUse: MerchantHabit | null,
    text: string,
    override?: AiOverride | null
  ) => {
    const o = override?.overrides;

    let finalCategory = TransactionCategory.Keinginan;
    const catStr = String(o?.category || parsed.category.value).toLowerCase();
    if (catStr === "kebutuhan") finalCategory = TransactionCategory.Kebutuhan;
    else if (catStr === "tabungan") finalCategory = TransactionCategory.Tabungan;

    const isTabungan = finalCategory === TransactionCategory.Tabungan;

    const amount =
      o?.amount ??
      (hasExplicitAmount(text) ? parsed.amount.value : (habitToUse?.typicalAmount ?? parsed.amount.value));

    const paymentMethodDetail =
      hasExplicitPayment(text)
        ? parsed.paymentMethodDetail.value
        : (habitToUse?.paymentMethodDetail ?? parsed.paymentMethodDetail.value);

    const fundingSource =
      hasExplicitFunding(text)
        ? parsed.fundingSource.value
        : (habitToUse?.fundingSource ?? parsed.fundingSource.value);

    return {
      amount,
      category: finalCategory,
      subCategory: (o?.subCategory as any) || (parsed.subCategory.value as any) || (isTabungan ? "cash" : undefined),
      investmentType: (o?.investmentType as any) || (parsed.investmentType.value as any) || undefined,
      description: o?.description || parsed.description.value || "Transaksi Baru",
      paymentMethod: DETAIL_TO_ENUM[paymentMethodDetail] || parsed.paymentMethod.value,
      stageLink: o?.stageLink || parsed.stageLink.value || (isTabungan ? activeStageId : undefined),
      isFixedExpense: o?.isFixedExpense ?? parsed.isFixedExpense.value,
      isInstallment: parsed.isInstallment.value,
      tenor: parsed.tenor.value,
      isCcPayment: parsed.isCcPayment.value,
      paidCardId: parsed.paidCardId.value,
      source: "ai_parsed" as const,
      rawInput: text,
      aiDetails: {
        activity: parsed.activity.value,
        item: parsed.description.value,
        location: parsed.location.value || undefined,
        explanation: o ? "Berdasarkan koreksi memori pengguna" : parsed.category.reason,
        paymentMethodDetail: isTabungan ? undefined : paymentMethodDetail,
        fundingSource,
        merchantChannel: isTabungan ? undefined : (parsed.merchantChannel.value || undefined),
        merchant: isTabungan ? undefined : (parsed.merchant.value || undefined),
        merchantCategory: isTabungan ? undefined : (parsed.merchantCategory.value || undefined),
        resolvedBy: o ? "local-fallback" as const : "local-confident" as const,
      },
    };
  };

  const handleSubmit = async (textToSubmit: string) => {
    const trimmed = textToSubmit.trim();
    if (!trimmed) return;

    setIsLoading(true);
    setDebugInfo(null);

    // Memori koreksi user — HANYA hint field, bukan pengganti parser
    let override: AiOverride | null = null;
    try {
      override = (await db.aiOverrides.get(trimmed)) || null;
    } catch (_) { /* ignore */ }

    try {
      const parsed = parseTransaction(trimmed, {
        userCards: personalInstances,
        preferredFunding: profile?.preferredFundingSources,
      });

      const habitToUse = habitDecision === "apply" ? getHabitForText(trimmed) : null;

      setDebugInfo({ ...parsed, overrideUsed: Boolean(override), habitUsed: Boolean(habitToUse) });

      onParsedResult(buildParsedPayload(parsed, habitToUse, trimmed, override));

      if (override) {
        await db.aiOverrides.put({ ...override, hitCount: (override.hitCount || 0) + 1, updatedAt: Date.now() });
      }

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 1500);
    } catch (e) {
      console.error("Local parse error:", e);
    } finally {
      setIsLoading(false);
      setInputText("");
      setHabitDecision(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(inputText);
    }
  };

  const handleChipClick = (chipText: string) => {
    setHabitDecision(null);
    const h = getHabitForText(chipText);
    setInputText(chipText);
    // Ada habit? Biarkan banner muncul dulu. Tidak ada? Langsung kirim.
    if (!h) handleSubmit(chipText);
  };

  return (
    <div className="space-y-3.5">
      {/* 1. Interactive Glassmorphic Input Area */}
      <div className="relative rounded-2xl bg-gradient-to-br from-emerald-500/10 via-slate-500/5 to-teal-500/10 p-0.5 border border-emerald-500/20 shadow-sm focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/30 transition-all">
        <textarea
          value={inputText}
          onChange={(e) => {
            setInputText(e.target.value);
            setHabitDecision(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Ketik santai: misal 'jajan kopi susu 25rb di Kenangan via GoPay'"
          rows={2}
          className="w-full rounded-[14px] bg-[var(--card)]/90 backdrop-blur-md p-3.5 pr-14 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none resize-none transition-all"
          disabled={isLoading}
        />
        <button
          onClick={() => handleSubmit(inputText)}
          disabled={isLoading || !inputText.trim()}
          className="absolute right-3 bottom-3 p-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white hover:from-emerald-600 hover:to-teal-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-md cursor-pointer flex items-center justify-center"
          title="Catat Transaksi"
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

      {/* 2. Interactive Sample Quick Chips (1-Tap Fill) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider shrink-0 flex items-center gap-1">
          <Zap className="h-3 w-3 text-amber-500" /> Contoh:
        </span>
        {SAMPLE_CHIPS.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleChipClick(chip.text)}
            className="px-2.5 py-1 rounded-xl bg-[var(--tab-bar)] hover:bg-[var(--accent-light)] hover:text-[var(--accent)] text-[var(--text-secondary)] border border-[var(--border)] text-[11px] font-medium shrink-0 transition-all cursor-pointer shadow-2xs"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* 3. Live Preview Tag Badges (Visual Instant Feedback as User Types) */}
      {liveParsed && (
        <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-slate-500/5 border border-[var(--border-light)] text-xs animate-fadeIn">
          {liveParsed.amount.value > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-extrabold border border-emerald-500/20 flex items-center gap-1 text-[11px]">
              <Tag className="h-3 w-3" /> Rp {liveParsed.amount.value.toLocaleString("id-ID")}
            </span>
          )}

          <span className={`px-2 py-0.5 rounded-lg font-bold border text-[11px] flex items-center gap-1 ${
            liveParsed.category.value === "kebutuhan"
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
              : liveParsed.category.value === "tabungan"
              ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"
              : "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20"
          }`}>
            {liveParsed.category.value === "kebutuhan" ? <ShoppingBag className="h-3 w-3" /> : liveParsed.category.value === "tabungan" ? <PiggyBank className="h-3 w-3" /> : <Wallet className="h-3 w-3" />}
            {String(liveParsed.category.value).toUpperCase()}
          </span>

          {liveParsed.paymentMethodDetail.value && (
            <span className="px-2 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 font-semibold border border-cyan-500/20 text-[11px] flex items-center gap-1">
              <CreditCard className="h-3 w-3" /> {liveParsed.paymentMethodDetail.value} • {liveParsed.fundingSource.value}
            </span>
          )}
        </div>
      )}

      {/* 3.5 Kebiasaan merchant — muncul OTOMATIS saat mengetik, tanpa klik tombol */}
      {liveHabit && habitDecision === null && (
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border)] text-xs animate-fadeIn">
          <p className="min-w-0 text-[11px] text-[var(--text-secondary)] leading-tight">
            <span className="font-bold text-[var(--text-primary)]">Kebiasaan:</span> {liveHabit.merchant} · {liveHabit.count}× · ±Rp {liveHabit.typicalAmount.toLocaleString("id-ID")} · {liveHabit.paymentMethodDetail} · {liveHabit.fundingSource}
          </p>
          <span className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setHabitDecision("skip")}
              className="px-2.5 py-1 rounded-lg bg-[var(--tab-bar)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border)] text-[10px] font-bold transition-colors cursor-pointer"
            >
              Nanti
            </button>
            <button
              type="button"
              onClick={() => setHabitDecision("apply")}
              className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] text-[10px] font-bold transition-colors cursor-pointer"
            >
              Pakai
            </button>
          </span>
        </div>
      )}

      {/* 3.6 Konfirmasi habit terpilih — tetap bisa dibatalkan sebelum kirim */}
      {liveHabit && habitDecision === "apply" && (
        <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] animate-fadeIn">
          <p className="text-emerald-800 dark:text-emerald-300">
            Akan pakai kebiasaan <strong>{liveHabit.merchant}</strong> (±Rp {liveHabit.typicalAmount.toLocaleString("id-ID")} · {liveHabit.paymentMethodDetail} · {liveHabit.fundingSource})
          </p>
          <button
            type="button"
            onClick={() => setHabitDecision(null)}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline text-[10px] font-bold cursor-pointer shrink-0"
          >
            Batalkan
          </button>
        </div>
      )}

      {/* 4. Explanation / Rincian Info Accordion */}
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
