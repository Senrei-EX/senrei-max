import React, { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getPersonalFundingInstances, getMonthlyInstallmentCommitment, getCardOutstanding, getStatementInfo, learnMerchant } from "../lib/db";
import { TransactionCategory, PaymentMethod, Stage, Goal } from "../types";
import {
  PAYMENT_METHOD_CATEGORIES,
  getFundingSources,
  getFundingSourcesByCategory,
  getValidFundingCategoriesForPaymentMethod,
  FUNDING_CATEGORY_NAMES,
  FUNDING_CASCADE_RULES,
  type FundingSourceInstance,
} from "../lib/paymentRegistry";
import { MERCHANT_CHANNELS, MERCHANT_CATEGORIES, getDynamicActivityFromCategory } from "../lib/categoryLabels";
import { learnMerchant as learnMerchantSSOT } from "../lib/learnedMerchants";
import { validateTransactionForm } from "../hooks/useTransactionFormValidation";
import { InstallmentPreview } from "./InstallmentPreview";
import { 
  PlusCircle, 
  Wallet, 
  ShoppingBag, 
  PiggyBank, 
  AlertTriangle, 
  CreditCard, 
  Layers, 
  Compass, 
  HelpCircle,
  Tag,
  Settings,
  Sliders,
  Check
} from "lucide-react";
import CustomSelect from "./ui/CustomSelect";
import { formatIDR } from "../lib/formatters";
import { getEffectiveCycle, getDailyMaxForDate } from "../lib/dailyBudget";

interface TransactionFormProps {
  stages: Stage[];
  goals?: Goal[];
  activeStageId: string;
  initialData?: any;
  initialTimestamp?: number | null;
  onSubmit: (transaction: {
    id?: number;
    amount: number;
    category: TransactionCategory;
    subCategory?: "cash" | "investasi";
    investmentType?: "reksadana" | "saham" | "obligasi" | "emas";
    description: string;
    paymentMethod: PaymentMethod;
    stageLink?: string;
    goalLink?: number;
    isFixedExpense?: boolean;
    isInstallment?: boolean;
    tenor?: number;
    installmentIndex?: number;
    isCcPayment?: boolean;
    paidCardId?: string;
    timestamp?: number;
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
    rawInput?: string;
    source?: "manual" | "ai_parsed";
  }) => void;
}



export default function TransactionForm({ 
  stages, 
  goals = [], 
  activeStageId, 
  initialData = null, 
  initialTimestamp = null, 
  onSubmit 
}: TransactionFormProps) {
  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const personalInstances = useLiveQuery(() => getPersonalFundingInstances(), []) || [];
  const currentMonthlyCommitment = useLiveQuery(() => getMonthlyInstallmentCommitment(), []) || 0;
  const preferredPaymentMethods = profile?.preferredPaymentMethods || ["Cash", "QRIS", "Bank Transfer", "E-Wallet"];
  const preferredFundingSources = profile?.preferredFundingSources || ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"];

  const allFundingSources: FundingSourceInstance[] = getFundingSources(personalInstances, false);

  // CC / PayLater yang DIDAFTARKAN user di Settings > Akun (preferredFundingSources)
  // bukan semua provider default sistem.
  const ownedCcPayLater: { id: string; label: string }[] = [
    ...getFundingSourcesByCategory("Kartu Kredit", personalInstances, false),
    ...getFundingSourcesByCategory("PayLater / Limit Kredit", personalInstances, false),
  ]
    .filter((s) => (profile?.preferredFundingSources || []).includes(s.id))
    .map((s) => ({
      id: s.id,
      label: s.label, // emoji sudah termasuk di s.label (hindari dobel)
    }));

  const formatNumberWithDots = (num: number): string => {
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseNumberFromDots = (str: string): number => {
    const clean = str.replace(/[^\d]/g, "");
    return parseInt(clean, 10) || 0;
  };

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState<number | "">("");
  const [category, setCategory] = useState<TransactionCategory>(TransactionCategory.Kebutuhan);
  const [isFixedExpense, setIsFixedExpense] = useState(false);
  
  // Advanced manual fields aligning with AI Deep Semantics schema
  const [paymentMethodDetail, setPaymentMethodDetail] = useState<string>("QRIS");
  const [fundingSource, setFundingSource] = useState<string>("BCA");
  const [merchantChannel, setMerchantChannel] = useState<string>("Offline Store");
  const [merchant, setMerchant] = useState<string>("");
  const [merchantCategory, setMerchantCategory] = useState<string>("Umum");

  const [allocationLink, setAllocationLink] = useState<string>("");
  const [subCategory, setSubCategory] = useState<"cash" | "investasi">("cash");
  const [investmentType, setInvestmentType] = useState<"reksadana" | "saham" | "obligasi" | "emas">("reksadana");

  const [isInstallment, setIsInstallment] = useState(false);
  const [tenor, setTenor] = useState<number>(12);
  const [isCcPayment, setIsCcPayment] = useState(false);
  const [paidCardId, setPaidCardId] = useState<string>("SPayLater");
  const [transactionDate, setTransactionDate] = useState("");

  // Outstanding (sisa tagihan) kartu yang sedang dilunasi — untuk auto-fill nominal.
  const [ccOutstanding, setCcOutstanding] = useState<number>(0);
  const [ccStatementInfo, setCcStatementInfo] = useState<{ start: number; end: number; due: number; status: "belum_terbit" | "aktif" | "overdue" } | null>(null);
  const loadOutstanding = async (cardId: string) => {
    const val = await getCardOutstanding(cardId);
    setCcOutstanding(val);
    const profile = await db.userProfile.get("current");
    const info = getStatementInfo(cardId, profile?.billingCycles || {}, new Date(transactionDate ? new Date(transactionDate) : new Date()));
    setCcStatementInfo(info);
    return val;
  };

  const [isPersonalizing, setIsPersonalizing] = useState(false);

  const formatDateForInput = (timestamp: number) => {
    const d = new Date(timestamp);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const year = d.getFullYear();
    return `${year}-${month}-${day}`;
  };

  useEffect(() => {
    if (initialData) {
      setDescription(initialData.description);
      setAmount(initialData.amount);
      setCategory(initialData.category);
      setIsFixedExpense(initialData.isFixedExpense || false);
      setPaymentMethodDetail(initialData.aiDetails?.paymentMethodDetail || "QRIS");

      const detectedSource = initialData.aiDetails?.fundingSource || "BCA";
      const combined = allFundingSources;

      const normalize = (s: string) => s.replace(/^bank\s+/i, "").replace(/[^a-z0-9]/g, "").toLowerCase().trim();
      const normDetected = normalize(detectedSource);

      const matched = combined.find(s =>
        s.id.toLowerCase() === detectedSource.toLowerCase() ||
        s.label.toLowerCase().includes(detectedSource.toLowerCase()) ||
        normalize(s.id) === normDetected ||
        normalize(s.label) === normDetected
      );

      const finalSrc = matched ? matched.id : detectedSource;
      setFundingSource(finalSrc);

      // Auto-add to preferred sources in database
      if (matched && profile) {
        const currentPreferred = profile.preferredFundingSources || ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"];
        if (!currentPreferred.includes(matched.id)) {
          const nextSources = [...currentPreferred, matched.id];
          db.userProfile.update("current", { preferredFundingSources: nextSources });
          console.log(`[Auto-Preferred Funding Source] Added ${matched.id} to preferred sources.`);
        }
      }

      setMerchantChannel(initialData.aiDetails?.merchantChannel || "Offline Store");
      setMerchant(initialData.aiDetails?.merchant || "");
      setMerchantCategory(initialData.aiDetails?.merchantCategory || "Umum");
      setAllocationLink(
        initialData.stageLink 
          ? `stage:${initialData.stageLink}` 
          : initialData.goalLink 
          ? `goal:${initialData.goalLink}` 
          : ""
      );
      setSubCategory(initialData.subCategory || "cash");
      setInvestmentType(initialData.investmentType || "reksadana");
      setIsInstallment(initialData.isInstallment || false);
      setTenor(initialData.tenor || 12);
      setIsCcPayment(initialData.isCcPayment || false);
      setPaidCardId(initialData.paidCardId || "SPayLater");
      setTransactionDate(formatDateForInput(initialData.timestamp || new Date().getTime()));
    } else {
      setDescription("");
      setAmount("");
      setCategory(TransactionCategory.Kebutuhan);
      setIsFixedExpense(false);
      const ts = initialTimestamp || new Date().getTime();
      setTransactionDate(formatDateForInput(ts));
    }
  }, [initialData, initialTimestamp, profile]);

  // Sync default primary paymentMethod and fundingSource depending on category
  const [showAdvanced, setShowAdvanced] = useState(true);

  // Ensure current selections are valid preferred options
  useEffect(() => {
    if (preferredPaymentMethods.length > 0 && !preferredPaymentMethods.includes(paymentMethodDetail)) {
      setPaymentMethodDetail(preferredPaymentMethods[0]);
    }
  }, [preferredPaymentMethods]);

  useEffect(() => {
    const combined = allFundingSources;
    const isPrefOrValid = preferredFundingSources.includes(fundingSource) || combined.some(s => s.id === fundingSource);
    
    if (!isPrefOrValid) {
      setFundingSource(preferredFundingSources[0] || "Cash Wallet");
    }
  }, [preferredFundingSources, fundingSource, profile, allFundingSources]);

  // P2: Reset Sumber Dana saat Cara Bayar (paymentMethodDetail) diganti,
  // supaya tidak nyangkut di kombinasi kontradiktif (BUG-07).
  // Mode pelunasan (isCcPayment): sumber dana = rekening pembayar, BUKAN kartu kredit/paylater.
  const validFundingCats = isCcPayment
    ? [FUNDING_CATEGORY_NAMES.BANK, FUNDING_CATEGORY_NAMES.CASH, FUNDING_CATEGORY_NAMES.EWALLET]
    : getValidFundingCategoriesForPaymentMethod(paymentMethodDetail);
  useEffect(() => {
    const valid = allFundingSources.filter((s) => validFundingCats.includes(s.category));
    if (valid.length === 0) {
      setFundingSource(""); // empty state akan tampil
      return;
    }
    const stillValid = valid.some((s) => s.id === fundingSource);
    if (!stillValid) {
      // pilih default: preferred di kategori valid, atau instance pertama
      const preferredInCat = valid.find((s) => preferredFundingSources.includes(s.id));
      setFundingSource(preferredInCat ? preferredInCat.id : valid[0].id);
    }
  }, [paymentMethodDetail]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-deduce smart defaults when description or category changes to assist manual logger
  useEffect(() => {
    const descLower = description.toLowerCase();
    
    // Auto category suggestion
    if (descLower.includes("makan") || descLower.includes("kopi") || descLower.includes("jajan") || descLower.includes("boba") || descLower.includes("bintang") || descLower.includes("cafe") || descLower.includes("donat") || descLower.includes("roti") || descLower.includes("cemilan") || descLower.includes("snack") || descLower.includes("padang") || descLower.includes("warteg")) {
      if (descLower.includes("kopi") || descLower.includes("boba") || descLower.includes("cafe") || descLower.includes("starbucks") || descLower.includes("donat") || descLower.includes("roti") || descLower.includes("cemilan") || descLower.includes("snack")) {
        setMerchantCategory("Kopi & Cemilan");
        setCategory(TransactionCategory.Keinginan);
      } else {
        setMerchantCategory("Makanan Pokok");
        setCategory(TransactionCategory.Kebutuhan);
      }
    } else if (descLower.includes("nonton") || descLower.includes("netflix") || descLower.includes("spotify") || descLower.includes("bioskop") || descLower.includes("game") || descLower.includes("steam")) {
      setCategory(TransactionCategory.Keinginan);
      setMerchantCategory("Gaya Hidup");
      if (descLower.includes("netflix") || descLower.includes("spotify")) {
        setMerchantChannel("Subscription");
      }
    } else if (descLower.includes("baju") || descLower.includes("sepatu") || descLower.includes("celana") || descLower.includes("kaos") || descLower.includes("jaket") || descLower.includes("jeans") || descLower.includes("tas") || descLower.includes("sneakers") || descLower.includes("fashion") || descLower.includes("uniqlo") || descLower.includes("zara") || descLower.includes("h&m") || descLower.includes("distro") || descLower.includes("pakaian")) {
      setCategory(TransactionCategory.Keinginan);
      setMerchantCategory("Pakaian & Fashion");
    } else if (descLower.includes("bensin") || descLower.includes("gojek") || descLower.includes("grab") || descLower.includes("ojek") || descLower.includes("parkir") || descLower.includes("mrt") || descLower.includes("krl")) {
      setCategory(TransactionCategory.Kebutuhan);
      setMerchantCategory("Transportasi");
    } else if (descLower.includes("listrik") || descLower.includes("air") || descLower.includes("wifi") || descLower.includes("token") || descLower.includes("tagihan") || descLower.includes("kos") || descLower.includes("sewa") || descLower.includes("kontrakan") || descLower.includes("pdam")) {
      setCategory(TransactionCategory.Kebutuhan);
      setMerchantCategory("Tagihan Bulanan");
    } else if (descLower.includes("supermarket") || descLower.includes("mart") || descLower.includes("alfa") || descLower.includes("indo") || descLower.includes("indomaret") || descLower.includes("alfamart") || descLower.includes("hypermart") || descLower.includes("carefour") || descLower.includes("sabun") || descLower.includes("shampoo")) {
      setCategory(TransactionCategory.Kebutuhan);
      setMerchantCategory("Belanja Harian");
    } else if (descLower.includes("reksadana") || descLower.includes("saham") || descLower.includes("emas") || descLower.includes("invest") || descLower.includes("tabung")) {
      setCategory(TransactionCategory.Tabungan);
      setMerchantCategory("Investasi");
    }

    // Auto payment details suggestion
    if (descLower.includes("qris") || descLower.includes("scan")) {
      setPaymentMethodDetail("QRIS");
    } else if (descLower.includes("cash") || descLower.includes("tunai") || descLower.includes("kembalian")) {
      setPaymentMethodDetail("Cash");
      setFundingSource("Cash Wallet");
    } else if (descLower.includes("transfer") || descLower.includes("tf") || descLower.includes("atm")) {
      setPaymentMethodDetail("Bank Transfer");
    } else if (descLower.includes("paylater") || descLower.includes("spaylater") || descLower.includes("kredivo")) {
      setPaymentMethodDetail("PayLater");
      if (descLower.includes("spaylater")) setFundingSource("SPayLater");
      if (descLower.includes("kredivo")) setFundingSource("Kredivo");
    }

    // Auto merchant suggestion
    const matchMerchant = description.match(/(?:di|at|ke|beli)\s+([A-Z][a-zA-Z0-9\s]+)/);
    if (matchMerchant && matchMerchant[1]) {
      setMerchant(matchMerchant[1].trim());
    }
  }, [description]);

  // Adjust funding source choices dynamically based on payment method for sanity pre-fills
  useEffect(() => {
    if (paymentMethodDetail === "Cash") {
      setFundingSource("Cash Wallet");
    } else if (paymentMethodDetail === "QRIS" || paymentMethodDetail === "E-Wallet") {
      if (fundingSource === "Cash Wallet" || fundingSource === "Petty Cash") {
        setFundingSource("GoPay");
      }
    } else if (paymentMethodDetail === "PayLater") {
      if (!["SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana"].includes(fundingSource)) {
        setFundingSource("Kredivo");
      }
    }
  }, [paymentMethodDetail]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount) return;
    if (category === TransactionCategory.Tabungan && !allocationLink) {
      alert("Pilih target alokasi tabungan terlebih dahulu.");
      return;
    }

    const isTabungan = category === TransactionCategory.Tabungan;
    
    let finalStageLink: string | undefined = undefined;
    let finalGoalLink: number | undefined = undefined;

    if (isTabungan) {
      if (allocationLink.startsWith("stage:")) {
        finalStageLink = allocationLink.replace("stage:", "");
      } else if (allocationLink.startsWith("goal:")) {
        finalGoalLink = parseInt(allocationLink.replace("goal:", ""), 10);
      }
    }

    // Force cash if stage is dana_darurat as per Rule 3c
    const finalSubCategory = isTabungan && finalStageLink === "dana_darurat" ? "cash" : subCategory;

    // Map high-level simplified PaymentMethod based on new precise detail
    let primaryPaymentMethod = PaymentMethod.QRIS;
    if (paymentMethodDetail === "Cash") primaryPaymentMethod = PaymentMethod.Cash;
    else if (paymentMethodDetail === "Bank Transfer") primaryPaymentMethod = PaymentMethod.Transfer;
    else if (paymentMethodDetail === "Debit Card") primaryPaymentMethod = PaymentMethod.Transfer;
    else if (paymentMethodDetail === "Credit Card") primaryPaymentMethod = PaymentMethod.Transfer;
    else if (paymentMethodDetail === "E-Wallet") primaryPaymentMethod = PaymentMethod.EWallet;
    else if (paymentMethodDetail === "PayLater") primaryPaymentMethod = PaymentMethod.BNPL;
    else if (paymentMethodDetail === "Unpaid / Debt") primaryPaymentMethod = PaymentMethod.Pinjol;

    // Deduce activity
    const activity = getDynamicActivityFromCategory(merchantCategory, category, isCcPayment);

    const finalDescription = isCcPayment ? `Bayar Tagihan ${paidCardId}` : description.trim();
    const finalCategory = isCcPayment ? TransactionCategory.Kebutuhan : category;

    const selectedDate = new Date(transactionDate);
    const now = new Date();
    if (initialData) {
      const origDate = new Date(initialData.timestamp);
      selectedDate.setHours(origDate.getHours(), origDate.getMinutes(), origDate.getSeconds(), origDate.getMilliseconds());
    } else {
      selectedDate.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
    }

    onSubmit({
      id: initialData?.id,
      timestamp: selectedDate.getTime(),
      description: finalDescription,
      amount: Number(amount),
      category: finalCategory,
      paymentMethod: primaryPaymentMethod,
      stageLink: finalStageLink,
      goalLink: finalGoalLink,
      subCategory: isTabungan ? finalSubCategory : undefined,
      investmentType: isTabungan && finalSubCategory === "investasi" ? investmentType : undefined,
      isFixedExpense: finalCategory === TransactionCategory.Tetap ? true : (finalCategory !== TransactionCategory.Tabungan ? isFixedExpense : undefined),
      isInstallment: !isCcPayment && (paymentMethodDetail === "Credit Card" || paymentMethodDetail === "PayLater") ? isInstallment : undefined,
      tenor: !isCcPayment && (paymentMethodDetail === "Credit Card" || paymentMethodDetail === "PayLater") && isInstallment ? tenor : undefined,
      isCcPayment: isCcPayment ? true : undefined,
      paidCardId: isCcPayment ? paidCardId : undefined,
      aiDetails: {
        activity,
        item: finalDescription,
        location: isCcPayment ? paidCardId : (merchant.trim() || null),
        explanation: isCcPayment 
          ? `Pembayaran tagihan kartu/PayLater ${paidCardId} menggunakan kas/bank.`
          : `Dicatat manual sebagai ${category} dengan metode ${paymentMethodDetail}.`,
        paymentMethodDetail: finalCategory === TransactionCategory.Tabungan ? null : paymentMethodDetail,
        fundingSource,
        merchantChannel: finalCategory === TransactionCategory.Tabungan ? null : (isCcPayment ? "Offline Store" : (merchantChannel === "Tidak Ada" ? null : merchantChannel)),
        merchant: finalCategory === TransactionCategory.Tabungan ? null : (isCcPayment ? paidCardId : (merchant.trim() || null)),
        merchantCategory: finalCategory === TransactionCategory.Tabungan ? null : (isCcPayment ? "Tagihan Bulanan" : merchantCategory)
      },
      rawInput: initialData?.rawInput,
      source: initialData?.source,
    });

    if (merchant && merchant.trim()) {
      learnMerchant(merchant.toLowerCase().trim(), merchant.trim()).catch(() => {});
      learnMerchantSSOT(
        merchant.toLowerCase().trim(),
        merchant.trim(),
        (merchantCategory as any) || "Umum",
        (merchantChannel as any) || "Offline Store",
        "user_correction"
      );
    }

    // Reset Form
    setDescription("");
    setAmount("");
    setCategory(TransactionCategory.Kebutuhan);
    setIsFixedExpense(false);
    setPaymentMethodDetail("QRIS");
    setFundingSource("BCA");
    setMerchantChannel("Offline Store");
    setMerchant("");
    setMerchantCategory("Umum");
    setAllocationLink("");
    setSubCategory("cash");
    setInvestmentType("reksadana");
    setIsInstallment(false);
    setTenor(12);
    setIsCcPayment(false);
  };

  const validStagesForSaving = stages.filter((stg) => stg.status !== "skipped");
  const isLeapfrogging = category === TransactionCategory.Tabungan && allocationLink.startsWith("stage:") && allocationLink !== `stage:${activeStageId}`;
  const targetStageId = allocationLink.startsWith("stage:") ? allocationLink.replace("stage:", "") : undefined;
  const targetStage = targetStageId ? stages.find((s) => s.id === targetStageId) : undefined;
  const isDanaDaruratSelected = allocationLink === "stage:dana_darurat";

  // Check if Emergency Fund (Tangga 1) is complete to issue educational warnings for goals savings
  const isEmergencyFundCompleted = stages.find(s => s.id === "dana_darurat")?.status === "completed";
  const isGoalSelected = category === TransactionCategory.Tabungan && allocationLink.startsWith("goal:");
  const showGoalWarning = isGoalSelected && !isEmergencyFundCompleted;
  const validation = validateTransactionForm({
    amount,
    description,
    category,
    paymentMethodDetail,
    fundingSource,
    stageLink: allocationLink,
    isInstallment,
    tenor,
    isCcPayment,
    paidCardId,
    merchant,
  }, { ownedCards: ownedCcPayLater });

  return (
    <div className="p-5 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-[var(--accent-light)] text-[var(--accent)] border border-[var(--accent)]/20">
            <PlusCircle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)] tracking-tight">
              Catat Transaksi
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Isi detail transaksimu
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" aria-live="polite">
        {/* Validation Error Summary Box */}
        {!validation.isValid && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-500 space-y-1">
            <p className="font-bold flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Harap periksa isian form:</span>
            </p>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] pl-1">
              {Object.values(validation.errors).map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Toggle Pembayaran CC / PayLater */}
        <div className="flex items-center gap-2 p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl">
          <input
            type="checkbox"
            id="isCcPayment"
            checked={isCcPayment}
            onChange={(e) => {
              const checked = e.target.checked;
              setIsCcPayment(checked);
              if (checked) {
                setCategory(TransactionCategory.Kebutuhan);
                setDescription(`Bayar Tagihan ${paidCardId}`);
                setPaymentMethodDetail("Bank Transfer");
                // Auto-fill nominal dari sisa tagihan kartu terpilih
                loadOutstanding(paidCardId).then((val) => {
                  if (val > 0) setAmount(val);
                });
              } else {
                setDescription("");
              }
            }}
            className="rounded text-[var(--accent)] focus:ring-emerald-850 cursor-pointer h-4 w-4"
          />
          <div className="min-w-0">
            <label htmlFor="isCcPayment" className="text-xs font-bold text-[var(--text-primary)] cursor-pointer select-none block">
              Bayar Tagihan
            </label>
            <p className="text-[9px] text-[var(--text-secondary)] leading-tight mt-0.5">
              Lunasi tagihan Kartu Kredit / PayLater
            </p>
          </div>
        </div>

        {/* Basic Information section */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="space-y-1 col-span-2">
            <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Tanggal</label>
            <input
              type="date"
              required
              aria-required="true"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-emerald-850 cursor-pointer"
            />
          </div>

          {isCcPayment ? (
            <div className="col-span-2 space-y-1">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Pilih Kartu <span className="text-red-500">*</span></label>
              <CustomSelect
                value={paidCardId}
                onChange={(v) => {
                  setPaidCardId(v);
                  setDescription(`Bayar Tagihan ${v}`);
                  // Auto-fill nominal dari sisa tagihan kartu baru
                  loadOutstanding(v).then((val) => {
                    if (val > 0) setAmount(val);
                  });
                }}
                buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
              >
                {ownedCcPayLater.length > 0 ? (
                  ownedCcPayLater.map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))
                ) : (
                  <option value="">Belum ada kartu aktif</option>
                )}
              </CustomSelect>
              {validation.errors.paidCardId && (
                <p className="text-[10px] text-red-500 mt-0.5">{validation.errors.paidCardId}</p>
              )}
              {ownedCcPayLater.length === 0 && (
                <p className="text-[9px] text-[var(--text-muted)] mt-1">
                  Aktifkan kartu kredit / PayLater Anda di menu Profile → Akun.
                </p>
              )}
              {isCcPayment && ccStatementInfo && (
                <div className="mt-1.5 text-[9px] leading-tight space-y-0.5">
                  {ccStatementInfo.status === "belum_terbit" && (
                    <p className="text-amber-600 font-semibold">
                      ⚠ Tagihan belum terbit (siklus {new Date(ccStatementInfo.start).toLocaleDateString("id-ID",{day:"numeric",month:"short"})} – {new Date(ccStatementInfo.end).toLocaleDateString("id-ID",{day:"numeric",month:"short"})}). Tidak ada outstanding untuk dilunasi.
                    </p>
                  )}
                  {ccStatementInfo.status === "aktif" && (
                    <p className="text-[var(--text-secondary)]">
                      Siklus {new Date(ccStatementInfo.start).toLocaleDateString("id-ID",{day:"numeric",month:"short"})} – {new Date(ccStatementInfo.end).toLocaleDateString("id-ID",{day:"numeric",month:"short"})}. Jatuh tempo {new Date(ccStatementInfo.due).toLocaleDateString("id-ID",{day:"numeric",month:"short"})}.
                    </p>
                  )}
                  {ccStatementInfo.status === "overdue" && (
                    <p className="text-red-600 font-semibold">
                      ⚠ Telat! Due date {new Date(ccStatementInfo.due).toLocaleDateString("id-ID",{day:"numeric",month:"short"})} sudah lewat. Bayar sekarang untuk hindari denda.
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="col-span-2 space-y-1">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Deskripsi <span className="text-red-500">*</span></label>
              <input
                type="text"
                required
                aria-required="true"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Makan sate di RM Sederhana"
                className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-emerald-850 text-[16px]"
              />
              {validation.errors.description && (
                <p className="text-[10px] text-red-500 mt-0.5">{validation.errors.description}</p>
              )}
            </div>
          )}

          <div className="space-y-1 col-span-2 md:col-span-1">
            <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Jumlah <span className="text-red-500">*</span></label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] font-bold">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                required
                aria-required="true"
                value={amount === "" ? "" : formatNumberWithDots(amount)}
                onChange={(e) => setAmount(e.target.value === "" ? "" : Math.max(0, parseNumberFromDots(e.target.value)))}
                onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                placeholder="Rp 0"
                className="w-full text-xs font-mono rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 pl-8 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-emerald-850 text-[16px]"
              />
            </div>
            {validation.errors.amount && (
              <p className="text-[10px] text-red-500 mt-0.5">{validation.errors.amount}</p>
            )}
            {isCcPayment && (
              <p className="text-[9px] text-[var(--text-secondary)] leading-tight mt-1">
                Otomatis diisi sisa tagihan. Bisa diubah kalau bayar sebagian.
              </p>
            )}
          </div>

          <div className="space-y-1 col-span-2 md:col-span-1">
            <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Kategori</label>
            {isCcPayment ? (
              <div className="w-full text-xs rounded-xl bg-[var(--tab-bar)] border border-[var(--border)] p-2.5 text-[var(--text-secondary)] font-semibold leading-normal">
                Kebutuhan (Bayar Tagihan)
              </div>
            ) : (
              <CustomSelect
                value={category}
                onChange={(v) => {
                  const cat = v as TransactionCategory;
                  setCategory(cat);
                  if (cat === TransactionCategory.Tabungan) {
                    setAllocationLink("");
                    setMerchantCategory("Investasi");
                  } else {
                    setMerchantCategory("Umum");
                  }
                }}
                buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
              >
                <option value={TransactionCategory.Kebutuhan}>Kebutuhan</option>
                <option value={TransactionCategory.Keinginan}>Keinginan</option>
                <option value={TransactionCategory.Tabungan}>Tabungan</option>
                <option value={TransactionCategory.Tetap}>Tetap (Tagihan & Langganan)</option>
              </CustomSelect>
            )}
          </div>
        </div>

        {/* Deep Semantics - Integrated Advanced Section */}
        <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-3">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <span className="text-[10px] text-[var(--accent)] font-bold uppercase tracking-wider flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" />
              Detail Transaksi
            </span>
            <button
              type="button"
              onClick={() => setIsPersonalizing(!isPersonalizing)}
              className="text-[10px] flex items-center gap-1 text-[var(--accent)] hover:text-[var(--accent)] font-bold underline cursor-pointer"
            >
              <Settings className="h-3 w-3" />
              {isPersonalizing ? "Selesai Edit" : "Informasi Transaksi"}
            </button>
          </div>

          {isPersonalizing ? (
            <div className="space-y-4 p-3 rounded-xl bg-[var(--card)] border border-[var(--border)] animate-fadeIn text-[11px]">
              <div>
                <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block mb-1.5">Edit Cara Pembayaran Aktif</span>
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {PAYMENT_METHOD_CATEGORIES.map((item) => {
                    const isChecked = preferredPaymentMethods.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={async () => {
                          const nextMethods = isChecked
                            ? preferredPaymentMethods.filter((x) => x !== item.id)
                            : [...preferredPaymentMethods, item.id];
                          if (nextMethods.length > 0) {
                            await db.userProfile.update("current", { preferredPaymentMethods: nextMethods });
                          }
                        }}
                        className={`p-1.5 rounded-lg text-left border text-[10px] transition-all flex items-center justify-between cursor-pointer ${
                          isChecked 
                            ? "bg-[var(--accent-light)] border-emerald-300 text-[var(--accent)] font-bold" 
                            : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span className={`w-3 h-3 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-[var(--accent)] border-emerald-700 text-white" : "border-[var(--border)]"}`}>
                          {isChecked && "✓"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)]">
                <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block mb-1.5">Edit Bank & E-Wallet Aktif</span>
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {allFundingSources.map((item) => {
                    const isChecked = preferredFundingSources.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={async () => {
                          const nextSources = isChecked
                            ? preferredFundingSources.filter((x) => x !== item.id)
                            : [...preferredFundingSources, item.id];
                          if (nextSources.length > 0) {
                            await db.userProfile.update("current", { preferredFundingSources: nextSources });
                          }
                        }}
                        className={`p-1.5 rounded-lg text-left border text-[10px] transition-all flex items-center justify-between cursor-pointer ${
                          isChecked 
                            ? "bg-[var(--accent-light)] border-emerald-300 text-[var(--accent)] font-bold" 
                            : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="truncate mr-1">{item.label}</span>
                        <span className={`w-3 h-3 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-[var(--accent)] border-emerald-700 text-white" : "border-[var(--border)]"}`}>
                          {isChecked && "✓"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setIsPersonalizing(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--accent)] text-white font-bold text-[10px] hover:bg-emerald-750 transition-all cursor-pointer"
                >
                  Selesai Atur
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-xs">
              {/* 1. paymentMethodDetail (Cara Bayar) */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Cara Bayar</label>
                <CustomSelect
                  value={paymentMethodDetail}
                  onChange={(v) => setPaymentMethodDetail(v)}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  {PAYMENT_METHOD_CATEGORIES.filter(m => {
                    const isPreferred = preferredPaymentMethods.includes(m.id) || m.id === paymentMethodDetail;
                    if (isCcPayment) {
                      return isPreferred && m.id !== "Credit Card" && m.id !== "PayLater";
                    }
                    return isPreferred;
                  }).map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </CustomSelect>

                {/* Checkbox Cicilan (Hanya jika bayar pakai CC / PayLater dan bukan pelunasan tagihan) */}
                {!isCcPayment && (paymentMethodDetail === "Credit Card" || paymentMethodDetail === "PayLater") && (
                  <div className="space-y-1.5 mt-2 p-2 bg-[var(--warning-text)]/10/50 border border-amber-100 rounded-lg">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        id="isInstallment"
                        checked={isInstallment}
                        onChange={(e) => setIsInstallment(e.target.checked)}
                        className="rounded text-[var(--accent)] focus:ring-emerald-850 cursor-pointer h-3.5 w-3.5"
                      />
                      <label htmlFor="isInstallment" className="text-[10px] font-bold text-[var(--text-primary)] cursor-pointer select-none">
                        Pembayaran Cicilan
                      </label>
                    </div>

                    {isInstallment && (
                      <div className="space-y-2 mt-1.5 animate-fadeIn">
                        <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Tenor (bulan)</span>
                        <CustomSelect
                          value={String(tenor)}
                          onChange={(v) => setTenor(parseInt(v, 10) || 12)}
                          buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                        >
                          <option value="3">3 Bulan</option>
                          <option value="6">6 Bulan</option>
                          <option value="12">12 Bulan</option>
                          <option value="24">24 Bulan</option>
                        </CustomSelect>

                        <InstallmentPreview amount={Number(amount)} tenor={tenor} />
                      </div>
                    )}
                    {/* P3c: Warning kalau komitmen cicilan mendekati/melebihi porsi */}
                    {isInstallment && Number(tenor) > 1 && Number(amount) > 0 && (() => {
                      const newMonthly = Math.round(Number(amount) / Number(tenor));
                      const projected = currentMonthlyCommitment + newMonthly;
                      const savingsRate = profile?.monthlySavingsContribution
                        ? profile.monthlySavingsContribution / (profile.incomeMonthly || 1)
                        : 0.2;
                      const kebutuhanPorsi = Math.round((profile?.incomeMonthly || 0) * (0.5 - savingsRate));
                      const ratio = kebutuhanPorsi > 0 ? projected / kebutuhanPorsi : 0;
                      if (ratio > 0.5) {
                        return (
                          <div className="mt-1.5 p-2 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-lg flex items-start gap-1.5">
                            <AlertTriangle className="h-3.5 w-3.5 text-[var(--danger-text)] shrink-0 mt-0.5" />
                            <p className="text-[9px] text-[var(--danger-text)] font-medium leading-tight">
                              Komitmen cicilan bulanan diproyeksi <strong>{formatIDR(projected)}</strong> (termasuk baru {formatIDR(newMonthly)}). Sudah &gt;50% porsi kebutuhan. Pertimbangkan tenor lebih panjang atau kurangi nominal.
                            </p>
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                )}
              </div>

              {/* 2. fundingSource (Sumber Dana) — P2: cascade filter dari Cara Bayar */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">
                  {isCcPayment ? "Sumber Dana Pembayar" : "Sumber Dana"}
                </label>
                <CustomSelect
                  value={fundingSource}
                  onChange={(v) => setFundingSource(v)}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  {validFundingCats.length === 0 ? (
                    <option value="">— Tidak ada sumber dana untuk Cara Bayar ini —</option>
                  ) : (
                    validFundingCats.map(catName => {
                      const sourcesInCat = allFundingSources.filter(s =>
                        s.category === catName &&
                        (preferredFundingSources.includes(s.id) || s.id === fundingSource)
                      );
                      if (sourcesInCat.length === 0) return null;
                      return (
                        <optgroup key={catName} label={FUNDING_CATEGORY_NAMES[catName] || catName}>
                          {sourcesInCat.map(s => (
                            <option key={s.id} value={s.label}>{s.label}</option>
                          ))}
                        </optgroup>
                      );
                    })
                  )}
                </CustomSelect>
                {validFundingCats.length > 0 && allFundingSources.filter(s => validFundingCats.includes(s.category) && (preferredFundingSources.includes(s.id) || s.id === fundingSource)).length === 0 && (
                  <p className="text-[9px] text-[var(--warning-text)] mt-0.5">
                    Belum ada rekening/kartu di kategori ini. Aktifkan di Profil → Akun.
                  </p>
                )}
              </div>

              {category !== TransactionCategory.Tabungan && (
              <>
              {/* 3. merchantChannel */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Source</label>
                <CustomSelect
                  value={merchantChannel}
                  onChange={(v) => setMerchantChannel(v)}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  {MERCHANT_CHANNELS.map((c) => (
                    <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>
                  ))}
                  <option value="Tidak Ada">Tidak Ada</option>
                </CustomSelect>
              </div>

              {/* 4. merchantCategory */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Kategori Merchant</label>
                <CustomSelect
                  value={merchantCategory}
                  onChange={(v) => setMerchantCategory(v)}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  {MERCHANT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>
                  ))}
                </CustomSelect>
              </div>

              {/* 5. merchant (Nama Merchant) */}
              <div className="col-span-2 space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-semibold">Nama Merchant (Opsional)</label>
                <input
                  type="text"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  placeholder="Misal: RM Sederhana, Starbucks, Tokopedia, Netflix"
                  className="w-full text-[11px] rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-emerald-850 placeholder:text-[var(--text-muted)]"
                />
              </div>
              </>
              )}
            </div>
          )}
        </div>

        {/* Allocation Selection (Only visible if category is Tabungan) */}
        {category === TransactionCategory.Tabungan && (
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-[var(--accent-light)]/40 border border-[var(--accent)]/20/60 text-xs">
            <div className="space-y-1">
              <label className="text-[10px] text-[var(--accent)] uppercase tracking-wider font-bold">Target Alokasi</label>
                <CustomSelect
                  value={allocationLink}
                  onChange={(v) => {
                    const nextLink = v;
                    setAllocationLink(nextLink);
                    if (nextLink === "stage:dana_darurat") {
                      setSubCategory("cash");
                    }
                  }}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  <option value="" disabled>-- Pilih Target Alokasi --</option>
                  <optgroup label="Tangga Prioritas">
                  {validStagesForSaving.map((stg) => (
                    <option key={stg.id} value={`stage:${stg.id}`}>
                      Tangga {stg.order}: {stg.name.split(" (")[0]}
                    </option>
                  ))}
                </optgroup>
                {goals && goals.length > 0 && (
                  <optgroup label="Target Kustom">
                    {goals.map((g) => (
                      <option key={g.id} value={`goal:${g.id}`}>
                        Target: {g.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </CustomSelect>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-[var(--accent)] uppercase tracking-wider font-semibold">Tipe Tabungan</label>
              {isDanaDaruratSelected ? (
                <div className="w-full text-xs rounded-xl bg-[var(--tab-bar)] border border-[var(--border)] p-2.5 text-[var(--text-secondary)] font-medium select-none">
                  Cash Likuid 🏦
                </div>
              ) : (
                <CustomSelect
                  value={subCategory}
                  onChange={(v) => setSubCategory(v as "cash" | "investasi")}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  <option value="cash">Tabungan Cash</option>
                  <option value="investasi">Investasi / Portofolio</option>
                </CustomSelect>
              )}
            </div>

            {/* Investment Instrument Type (Only if subCategory is investasi and not Dana Darurat) */}
            {!isDanaDaruratSelected && subCategory === "investasi" && (
              <div className="col-span-2 space-y-1 animate-scaleIn">
                <label className="text-[10px] text-cyan-800 uppercase tracking-wider font-bold">Instrumen Investasi</label>
                <CustomSelect
                  value={investmentType}
                  onChange={(v) => setInvestmentType(v as any)}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  <option value="reksadana">Reksa Dana</option>
                  <option value="saham">Saham</option>
                  <option value="obligasi">Obligasi Negara / SBN</option>
                  <option value="emas">Emas Fisik / Digital</option>
                </CustomSelect>
              </div>
            )}

            {isDanaDaruratSelected && (
              <div className="col-span-2 p-2 rounded-xl bg-[var(--accent-light)] border border-[var(--accent)]/20 text-[9px] text-[var(--accent)] flex items-center gap-1.5 animate-fadeIn">
                💡 Dana Darurat (Tahap 1) wajib disimpan dalam cash likuid (tabungan/deposito) demi keamanan mutlak.
              </div>
            )}
          </div>
        )}

        {/* Dynamic warning if leapfrogging */}
        {isLeapfrogging && targetStage && (
          <div className="p-3 rounded-2xl bg-[var(--warning-text)]/10 border border-amber-200 text-[10px] text-[var(--warning-text)] flex items-start gap-2 animate-scaleIn">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--warning-text)]" />
            <div>
              <strong className="block font-semibold">Peringatan: Melompati Anak Tangga!</strong>
              Kamu sedang menabung ke <strong className="text-[var(--warning-text)]">{targetStage.name}</strong> yang saat ini berstatus <span className="uppercase text-[9px] font-bold px-1.5 py-0.2 bg-[var(--card)] rounded text-[var(--text-secondary)] border border-[var(--border)]">{targetStage.status}</span>.
            </div>
          </div>
        )}

        {/* Educational warning nudge if saving to Goal before Dana Darurat is completed */}
        {showGoalWarning && (
          <div className="p-3 rounded-2xl bg-[var(--warning-text)]/10 border border-amber-200 text-[10px] text-[var(--warning-text)] flex items-start gap-2 animate-scaleIn">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[var(--warning-text)] font-bold" />
            <div>
              <strong className="block font-semibold text-[var(--warning-text)]">Nudge: Selesaikan Dana Darurat Dulu!</strong>
              Senrei menyarankan untuk menyelesaikan <strong className="text-[var(--accent)]">Tahap 1: Dana Darurat</strong> sampai 100% sebelum mulai mengisi Target Finansial kustom demi ketahanan keuanganmu dari risiko darurat.
            </div>
          </div>
        )}

        <div className="sticky bottom-0 z-10 -mx-1 px-1 pt-2 bg-[var(--card)]">
          <button
            type="submit"
            disabled={!description.trim() || !amount}
            className="w-full h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-sm tracking-wide disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer border border-[var(--accent)]/10 shadow-[0_-4px_12px_rgba(0,0,0,0.08)]"
          >
            {category === TransactionCategory.Kebutuhan ? (
              <Wallet className="h-4 w-4 text-[var(--warning-text)]" />
            ) : category === TransactionCategory.Keinginan ? (
              <ShoppingBag className="h-4 w-4 text-[var(--danger-text)]" />
            ) : (
              <PiggyBank className="h-4 w-4 text-white" />
            )}
            Simpan Transaksi Manual
          </button>
        </div>
      </form>
    </div>
  );
}
