import React, { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { TransactionCategory, PaymentMethod, Stage, Goal } from "../types";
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

interface TransactionFormProps {
  stages: Stage[];
  goals?: Goal[];
  activeStageId: string;
  initialData?: any;
  initialTimestamp?: number | null;
  defaultAllocationLink?: string | null;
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

export const ALL_PAYMENT_METHODS = [
  { id: "Cash", label: "💵 Cash / Tunai" },
  { id: "QRIS", label: "📱 QRIS Scan" },
  { id: "Bank Transfer", label: "🏦 Bank Transfer" },
  { id: "Debit Card", label: "💳 Debit Card" },
  { id: "Credit Card", label: "💳 Credit Card" },
  { id: "E-Wallet", label: "📲 E-Wallet" },
  { id: "PayLater", label: "💸 PayLater / BNPL" },
  { id: "Voucher / Gift Card", label: "🎁 Voucher" },
  { id: "Balance", label: "🪙 Saldo Akun" },
  { id: "Auto Debit", label: "🧾 Auto Debit" },
  { id: "Paid by Someone Else", label: "👤 Dibayarin Teman" },
  { id: "Unpaid / Debt", label: "⏳ Utang / Bon" }
];

export const ALL_FUNDING_SOURCES = [
  { id: "Cash Wallet", label: "💵 Dompet Tunai", category: "Tunai / Kas Kecil" },
  { id: "Petty Cash", label: "🪙 Petty Cash / Laci", category: "Tunai / Kas Kecil" },
  { id: "BCA", label: "🏦 BCA", category: "Bank Account" },
  { id: "Mandiri", label: "🏦 Mandiri", category: "Bank Account" },
  { id: "BNI", label: "🏦 BNI", category: "Bank Account" },
  { id: "BRI", label: "🏦 BRI", category: "Bank Account" },
  { id: "CIMB Niaga", label: "🏦 CIMB Niaga", category: "Bank Account" },
  { id: "Permata", label: "🏦 Permata", category: "Bank Account" },
  { id: "Danamon", label: "🏦 Danamon", category: "Bank Account" },
  { id: "OCBC", label: "🏦 OCBC", category: "Bank Account" },
  { id: "Maybank", label: "🏦 Maybank", category: "Bank Account" },
  { id: "Jago", label: "🏦 Bank Jago", category: "Bank Account" },
  { id: "SeaBank", label: "🏦 SeaBank", category: "Bank Account" },
  { id: "blu by BCA Digital", label: "🏦 blu by BCA Digital", category: "Bank Account" },
  { id: "Bank Neo Commerce", label: "🏦 Bank Neo Commerce", category: "Bank Account" },
  { id: "Bank Syariah Indonesia", label: "🕌 Bank Syariah Indonesia", category: "Bank Account" },
  { id: "BCA Visa", label: "💳 BCA Visa", category: "Kartu Kredit" },
  { id: "Mandiri Mastercard", label: "💳 Mandiri Mastercard", category: "Kartu Kredit" },
  { id: "BRI Tokopedia Card", label: "💳 BRI Tokopedia Card", category: "Kartu Kredit" },
  { id: "CIMB JCB", label: "💳 CIMB JCB", category: "Kartu Kredit" },
  { id: "GoPay", label: "📲 GoPay", category: "E-Wallet" },
  { id: "OVO", label: "📲 OVO", category: "E-Wallet" },
  { id: "DANA", label: "📲 DANA", category: "E-Wallet" },
  { id: "ShopeePay", label: "📲 ShopeePay", category: "E-Wallet" },
  { id: "LinkAja", label: "📲 LinkAja", category: "E-Wallet" },
  { id: "AstraPay", label: "📲 AstraPay", category: "E-Wallet" },
  { id: "Sakuku", label: "📲 Sakuku", category: "E-Wallet" },
  { id: "SPayLater", label: "💸 SPayLater", category: "PayLater / Limit Kredit" },
  { id: "GoPay Later", label: "💸 GoPay Later", category: "PayLater / Limit Kredit" },
  { id: "Kredivo", label: "💸 Kredivo", category: "PayLater / Limit Kredit" },
  { id: "Akulaku", label: "💸 Akulaku", category: "PayLater / Limit Kredit" },
  { id: "Indodana", label: "💸 Indodana", category: "PayLater / Limit Kredit" },
  { id: "Traveloka PayLater", label: "💸 Traveloka PayLater", category: "PayLater / Limit Kredit" },
  { id: "OVO PayLater", label: "💸 OVO PayLater", category: "PayLater / Limit Kredit" }
];

export default function TransactionForm({ 
  stages, 
  goals = [], 
  activeStageId, 
  initialData = null, 
  initialTimestamp = null, 
  defaultAllocationLink = null, 
  onSubmit 
}: TransactionFormProps) {
  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const preferredPaymentMethods = profile?.preferredPaymentMethods || ["Cash", "QRIS", "Bank Transfer", "E-Wallet"];
  const preferredFundingSources = profile?.preferredFundingSources || ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"];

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

  const [allocationLink, setAllocationLink] = useState<string>(`stage:${activeStageId}`);
  const [subCategory, setSubCategory] = useState<"cash" | "investasi">("cash");
  const [investmentType, setInvestmentType] = useState<"reksadana" | "saham" | "obligasi" | "emas">("reksadana");

  const [isInstallment, setIsInstallment] = useState(false);
  const [tenor, setTenor] = useState<number>(12);
  const [isCcPayment, setIsCcPayment] = useState(false);
  const [paidCardId, setPaidCardId] = useState<string>("SPayLater");
  const [transactionDate, setTransactionDate] = useState("");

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
      const combined = [
        ...ALL_FUNDING_SOURCES,
        ...(profile?.customFundingSources || [])
      ];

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
          : `stage:${activeStageId}`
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
      setCategory(defaultAllocationLink ? TransactionCategory.Tabungan : TransactionCategory.Kebutuhan);
      setIsFixedExpense(false);
      const ts = initialTimestamp || new Date().getTime();
      setTransactionDate(formatDateForInput(ts));
      if (defaultAllocationLink) {
        setAllocationLink(defaultAllocationLink);
        setSubCategory("cash");
        setMerchantChannel("Offline Store");
        setMerchantCategory("Investasi");
      }
    }
  }, [initialData, initialTimestamp, defaultAllocationLink, profile]);

  // Sync default primary paymentMethod and fundingSource depending on category
  const [showAdvanced, setShowAdvanced] = useState(true);

  // Ensure current selections are valid preferred options
  useEffect(() => {
    if (preferredPaymentMethods.length > 0 && !preferredPaymentMethods.includes(paymentMethodDetail)) {
      setPaymentMethodDetail(preferredPaymentMethods[0]);
    }
  }, [preferredPaymentMethods]);

  useEffect(() => {
    const combined = [
      ...ALL_FUNDING_SOURCES,
      ...(profile?.customFundingSources || [])
    ];
    const isPrefOrValid = preferredFundingSources.includes(fundingSource) || combined.some(s => s.id === fundingSource);
    
    if (!isPrefOrValid) {
      setFundingSource(preferredFundingSources[0] || "Cash Wallet");
    }
  }, [preferredFundingSources, fundingSource, profile]);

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
    const activity = isCcPayment ? "Bayar Tagihan" : (category === TransactionCategory.Tabungan ? "Nabung" : 
                     (/makan|kopi|cemilan/i.test(merchantCategory)) ? "Makan" : "Bayar");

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
      isFixedExpense: finalCategory !== TransactionCategory.Tabungan ? isFixedExpense : undefined,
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
    setAllocationLink(`stage:${activeStageId}`);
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

  return (
    <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-100">
            <PlusCircle className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 tracking-tight">
              Catat Transaksi Manual
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Input data finansial secara akurat
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Toggle Pembayaran CC / PayLater */}
        <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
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
              } else {
                setDescription("");
              }
            }}
            className="rounded text-emerald-800 focus:ring-emerald-850 cursor-pointer h-4 w-4"
          />
          <label htmlFor="isCcPayment" className="text-xs font-bold text-slate-700 cursor-pointer select-none">
            Ini Pembayaran Tagihan CC / PayLater (Pelunasan Utang)
          </label>
        </div>

        {/* Basic Information section */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="space-y-1 col-span-2">
            <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Tanggal Transaksi</label>
            <input
              type="date"
              required
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850 cursor-pointer"
            />
          </div>

          {isCcPayment ? (
            <div className="col-span-2 space-y-1">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Pilih CC / PayLater Yang Dilunasi</label>
              <select
                value={paidCardId}
                onChange={(e) => {
                  const val = e.target.value;
                  setPaidCardId(val);
                  setDescription(`Bayar Tagihan ${val}`);
                }}
                className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850 cursor-pointer"
              >
                {[
                  { id: "BCA Visa", label: "💳 BCA Visa", category: "Kartu Kredit" },
                  { id: "Mandiri Mastercard", label: "💳 Mandiri Mastercard", category: "Kartu Kredit" },
                  { id: "BRI Tokopedia Card", label: "💳 BRI Tokopedia Card", category: "Kartu Kredit" },
                  { id: "CIMB JCB", label: "💳 CIMB JCB", category: "Kartu Kredit" },
                  { id: "SPayLater", label: "💸 SPayLater", category: "PayLater / Limit Kredit" },
                  { id: "GoPay Later", label: "💸 GoPay Later", category: "PayLater / Limit Kredit" },
                  { id: "Kredivo", label: "💸 Kredivo", category: "PayLater / Limit Kredit" },
                  { id: "Akulaku", label: "💸 Akulaku", category: "PayLater / Limit Kredit" },
                  { id: "Indodana", label: "💸 Indodana", category: "PayLater / Limit Kredit" },
                  { id: "Traveloka PayLater", label: "💸 Traveloka PayLater", category: "PayLater / Limit Kredit" },
                  { id: "OVO PayLater", label: "💸 OVO PayLater", category: "PayLater / Limit Kredit" },
                  ...(profile?.customFundingSources || [])
                ].filter(s => preferredFundingSources.includes(s.id) && (s.category === "Kartu Kredit" || s.category === "PayLater / Limit Kredit")).map(s => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>
          ) : (
            <div className="col-span-2 space-y-1">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Deskripsi</label>
              <input
                type="text"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Misal: Makan sate di RM Sederhana"
                className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-850 text-[16px]"
              />
            </div>
          )}

          <div className="space-y-1 col-span-2 md:col-span-1">
            <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Nominal</label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 font-bold">Rp</span>
              <input
                type="text"
                inputMode="numeric"
                required
                value={amount === "" ? "" : formatNumberWithDots(amount)}
                onChange={(e) => setAmount(e.target.value === "" ? "" : Math.max(0, parseNumberFromDots(e.target.value)))}
                onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                placeholder="0"
                className="w-full text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 p-2.5 pl-8 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850 text-[16px]"
              />
            </div>
          </div>

          <div className="space-y-1 col-span-2 md:col-span-1">
            <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Kategori Utama</label>
            {isCcPayment ? (
              <div className="w-full text-xs rounded-xl bg-slate-100 border border-slate-200 p-2.5 text-slate-600 font-semibold leading-normal">
                Pokok (Pelunasan Tagihan)
              </div>
            ) : (
              <select
                value={category}
                onChange={(e) => {
                  const cat = e.target.value as TransactionCategory;
                  setCategory(cat);
                  if (cat === TransactionCategory.Tabungan) {
                    setAllocationLink(`stage:${activeStageId}`);
                    setMerchantCategory("Investasi");
                  } else {
                    setMerchantCategory("Umum");
                  }
                }}
                className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850 cursor-pointer"
              >
                <option value={TransactionCategory.Kebutuhan}>Pokok</option>
                <option value={TransactionCategory.Keinginan}>Jajan</option>
                <option value={TransactionCategory.Tabungan}>Tabungan</option>
              </select>
            )}
          </div>
        </div>

        {/* Deep Semantics - Integrated Advanced Section */}
        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-150 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" />
              Detail Aliran Keuangan (Kriteria Pengisian)
            </span>
            <button
              type="button"
              onClick={() => setIsPersonalizing(!isPersonalizing)}
              className="text-[10px] flex items-center gap-1 text-emerald-805 hover:text-emerald-850 font-bold underline cursor-pointer"
            >
              <Settings className="h-3 w-3" />
              {isPersonalizing ? "Selesai Edit" : "⚙️ Atur Pilihan"}
            </button>
          </div>

          {isPersonalizing ? (
            <div className="space-y-4 p-3 rounded-xl bg-white border border-slate-200 animate-fadeIn text-[11px]">
              <div>
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block mb-1.5">Edit Cara Pembayaran Aktif</span>
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {ALL_PAYMENT_METHODS.map((item) => {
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
                            ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold" 
                            : "bg-slate-50 border-slate-150 text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        <span className="truncate">{item.label}</span>
                        <span className={`w-3 h-3 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-emerald-850 border-emerald-700 text-white" : "border-slate-300"}`}>
                          {isChecked && "✓"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block mb-1.5">Edit Bank & E-Wallet Aktif</span>
                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {ALL_FUNDING_SOURCES.map((item) => {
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
                            ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold" 
                            : "bg-slate-50 border-slate-150 text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        <span className="truncate mr-1">{item.label}</span>
                        <span className={`w-3 h-3 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-emerald-850 border-emerald-700 text-white" : "border-slate-300"}`}>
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
                  className="px-2.5 py-1.5 rounded-lg bg-emerald-800 text-white font-bold text-[10px] hover:bg-emerald-750 transition-all cursor-pointer"
                >
                  Selesai Atur
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-xs">
              {/* 1. paymentMethodDetail (Cara Bayar) */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Cara Bayar</label>
                <select
                  value={paymentMethodDetail}
                  onChange={(e) => setPaymentMethodDetail(e.target.value)}
                  className="w-full text-[11px] rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850"
                >
                  {ALL_PAYMENT_METHODS.filter(m => {
                    const isPreferred = preferredPaymentMethods.includes(m.id) || m.id === paymentMethodDetail;
                    if (isCcPayment) {
                      // You cannot pay CC/PayLater debt using a CC or PayLater card!
                      return isPreferred && m.id !== "Credit Card" && m.id !== "PayLater";
                    }
                    return isPreferred;
                  }).map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>

                {/* Checkbox Cicilan (Hanya jika bayar pakai CC / PayLater dan bukan pelunasan tagihan) */}
                {!isCcPayment && (paymentMethodDetail === "Credit Card" || paymentMethodDetail === "PayLater") && (
                  <div className="space-y-1.5 mt-2 p-2 bg-amber-50/50 border border-amber-100 rounded-lg">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        id="isInstallment"
                        checked={isInstallment}
                        onChange={(e) => setIsInstallment(e.target.checked)}
                        className="rounded text-emerald-805 focus:ring-emerald-850 cursor-pointer h-3.5 w-3.5"
                      />
                      <label htmlFor="isInstallment" className="text-[10px] font-bold text-slate-700 cursor-pointer select-none">
                        Ini pembayaran cicilan
                      </label>
                    </div>

                    {isInstallment && (
                      <div className="space-y-1 mt-1.5 animate-fadeIn">
                        <span className="text-[9px] text-slate-500 font-bold block">Pilih Tenor (Bulan)</span>
                        <select
                          value={tenor}
                          onChange={(e) => setTenor(parseInt(e.target.value, 10) || 12)}
                          className="w-full text-[10px] font-mono rounded-lg bg-white border border-slate-250 p-1 focus:outline-none focus:ring-1 focus:ring-emerald-800"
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
              </div>

              {/* 2. fundingSource (Sumber Dana) */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                  {isCcPayment ? "Sumber Dana Pembayar" : "Sumber Dana"}
                </label>
                <select
                  value={fundingSource}
                  onChange={(e) => setFundingSource(e.target.value)}
                  className="w-full text-[11px] rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850"
                >
                  {["Tunai / Kas Kecil", "Bank Account", "Kartu Kredit", "E-Wallet", "PayLater / Limit Kredit"].filter(catName => {
                    if (isCcPayment) {
                      // Hapus kartu kredit dan paylater dari daftar sumber dana jika untuk membayar tagihan
                      return catName !== "Kartu Kredit" && catName !== "PayLater / Limit Kredit";
                    }
                    return true;
                  }).map(catName => {
                    const combinedSources = [
                      ...ALL_FUNDING_SOURCES,
                      ...(profile?.customFundingSources || [])
                    ];
                    const sourcesInCat = combinedSources.filter(s => 
                      s.category === catName && 
                      (preferredFundingSources.includes(s.id) || s.id === fundingSource)
                    );
                    if (sourcesInCat.length === 0) return null;
                    return (
                      <optgroup key={catName} label={catName}>
                        {sourcesInCat.map(s => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              {category !== TransactionCategory.Tabungan && (
              <>
              {/* 3. merchantChannel */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Channel Merchant</label>
                <select
                  value={merchantChannel}
                  onChange={(e) => setMerchantChannel(e.target.value)}
                  className="w-full text-[11px] rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850"
                >
                  <option value="Offline Store">🏪 Offline Store</option>
                  <option value="Online Store">🌐 Online Store / App</option>
                  <option value="Marketplace">🛍️ Marketplace</option>
                  <option value="Subscription">🔁 Subscription / Bulanan</option>
                  <option value="Tidak Ada">Tidak Ada</option>
                </select>
              </div>

              {/* 4. merchantCategory */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Kategori Merchant</label>
                <select
                  value={merchantCategory}
                  onChange={(e) => setMerchantCategory(e.target.value)}
                  className="w-full text-[11px] rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850"
                >
                  <option value="Umum">Umum</option>
                  <option value="Makanan Pokok">Makanan Pokok</option>
                  <option value="Kopi & Cemilan">Kopi & Cemilan</option>
                  <option value="Pakaian & Fashion">Pakaian & Fashion</option>
                  <option value="Gaya Hidup">Gaya Hidup / Hiburan</option>
                  <option value="Transportasi">Transportasi / Ojek</option>
                  <option value="Tagihan Bulanan">Tagihan Bulanan</option>
                  <option value="Belanja Harian">Belanja Harian</option>
                  <option value="Investasi">Investasi / Tabungan</option>
                  <option value="Kesehatan">Kesehatan</option>
                  <option value="Pendidikan">Pendidikan</option>
                  <option value="Layanan Digital">Layanan Digital</option>
                </select>
              </div>

              {/* 5. merchant (Nama Merchant) */}
              <div className="col-span-2 space-y-1">
                <label className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Nama Merchant / Toko (Opsional)</label>
                <input
                  type="text"
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  placeholder="Misal: RM Sederhana, Starbucks, Tokopedia, Netflix"
                  className="w-full text-[11px] rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-850 placeholder:text-slate-400"
                />
              </div>
              </>
              )}
            </div>
          )}
        </div>

        {/* Allocation Selection (Only visible if category is Tabungan) */}
        {category === TransactionCategory.Tabungan && (
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-emerald-50/40 border border-emerald-100/60 text-xs">
            <div className="space-y-1">
              <label className="text-[10px] text-emerald-850 uppercase tracking-wider font-bold">Target Alokasi</label>
              <select
                value={allocationLink}
                onChange={(e) => {
                  const nextLink = e.target.value;
                  setAllocationLink(nextLink);
                  if (nextLink === "stage:dana_darurat") {
                    setSubCategory("cash");
                  }
                }}
                className="w-full text-xs rounded-xl bg-white border border-emerald-250 p-2.5 text-emerald-850 focus:outline-none focus:ring-1 focus:ring-emerald-850 cursor-pointer"
              >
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
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-emerald-850 uppercase tracking-wider font-semibold">Tipe Tabungan</label>
              {isDanaDaruratSelected ? (
                <div className="w-full text-xs rounded-xl bg-slate-100 border border-slate-200 p-2.5 text-slate-500 font-medium select-none">
                  Cash Likuid 🏦
                </div>
              ) : (
                <select
                  value={subCategory}
                  onChange={(e) => setSubCategory(e.target.value as "cash" | "investasi")}
                  className="w-full text-xs rounded-xl bg-white border border-emerald-250 p-2.5 text-emerald-850 focus:outline-none focus:ring-1 focus:ring-emerald-850 cursor-pointer"
                >
                  <option value="cash">Tabungan Cash</option>
                  <option value="investasi">Investasi / Portofolio</option>
                </select>
              )}
            </div>

            {/* Investment Instrument Type (Only if subCategory is investasi and not Dana Darurat) */}
            {!isDanaDaruratSelected && subCategory === "investasi" && (
              <div className="col-span-2 space-y-1 animate-scaleIn">
                <label className="text-[10px] text-cyan-800 uppercase tracking-wider font-bold">Instrumen Investasi</label>
                <select
                  value={investmentType}
                  onChange={(e) => setInvestmentType(e.target.value as any)}
                  className="w-full text-xs rounded-xl bg-white border border-cyan-200 p-2.5 text-cyan-800 focus:outline-none focus:ring-1 focus:ring-cyan-550 cursor-pointer"
                >
                  <option value="reksadana">Reksa Dana</option>
                  <option value="saham">Saham</option>
                  <option value="obligasi">Obligasi Negara / SBN</option>
                  <option value="emas">Emas Fisik / Digital</option>
                </select>
              </div>
            )}

            {isDanaDaruratSelected && (
              <div className="col-span-2 p-2 rounded-xl bg-emerald-50 border border-emerald-100 text-[9px] text-emerald-800 flex items-center gap-1.5 animate-fadeIn">
                💡 Dana Darurat (Tahap 1) wajib disimpan dalam cash likuid (tabungan/deposito) demi keamanan mutlak.
              </div>
            )}
          </div>
        )}

        {/* Dynamic warning if leapfrogging */}
        {isLeapfrogging && targetStage && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[10px] text-amber-800 flex items-start gap-2 animate-scaleIn">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <strong className="block font-semibold">Peringatan: Melompati Anak Tangga!</strong>
              Kamu sedang menabung ke <strong className="text-amber-900">{targetStage.name}</strong> yang saat ini berstatus <span className="uppercase text-[9px] font-bold px-1.5 py-0.2 bg-white rounded text-slate-600 border border-slate-200">{targetStage.status}</span>.
            </div>
          </div>
        )}

        {/* Educational warning nudge if saving to Goal before Dana Darurat is completed */}
        {showGoalWarning && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-[10px] text-amber-800 flex items-start gap-2 animate-scaleIn">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 font-bold" />
            <div>
              <strong className="block font-semibold text-amber-900">Nudge Finansial: Amankan Fondasi Terlebih Dahulu!</strong>
              Senrei menyarankan untuk menyelesaikan <strong className="text-emerald-850">Dana Darurat (Tangga 1)</strong> sampai 100% sebelum mulai mengisi Target Finansial kustom. Ini penting demi ketahanan keuangan Anda dari risiko darurat.
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={!description.trim() || !amount}
          className="w-full h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm tracking-wide disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer border border-emerald-900/10"
        >
          {category === TransactionCategory.Kebutuhan ? (
            <Wallet className="h-4 w-4 text-amber-600" />
          ) : category === TransactionCategory.Keinginan ? (
            <ShoppingBag className="h-4 w-4 text-rose-600" />
          ) : (
            <PiggyBank className="h-4 w-4 text-white" />
          )}
          Simpan Transaksi Manual
        </button>
      </form>
    </div>
  );
}
