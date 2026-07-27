import React, { useState } from "react";
import { motion } from "framer-motion";
import { triggerHaptic } from "../lib/haptics";
import { Transaction, TransactionCategory, PaymentMethod } from "../types";
import { Wallet, PiggyBank, Trash2, Pencil, Calendar, X, Check, AlertCircle, Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { confirmAsync } from "./ui/Toast";
import CustomSelect from "./ui/CustomSelect";
import { Overlay } from "./ui/Overlay";
import { formatIDR } from "../lib/formatters";
import { MERCHANT_CHANNELS, getMerchantChannelMeta, getCategoryBadgeStyle } from "../lib/categoryLabels";
import { ALL_PAYMENT_METHODS, getFundingSources, resolvePaymentAndFunding, getValidFundingCategoriesForPaymentMethod, type FundingSourceInstance } from "../lib/paymentRegistry";
import { useLiveQuery } from "dexie-react-hooks";
import { db, getPersonalFundingInstances } from "../lib/db";

interface TransactionListProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: number) => void;
  onUpdateTransaction: (transaction: Transaction) => void;
  selectedDay?: number;
  onResetToToday?: () => void;
  onAddTransaction?: (timestamp: number) => void;
  onQuickDeposit?: (stageId: string) => void;
}

export default function TransactionList({ transactions, onDeleteTransaction, onUpdateTransaction, selectedDay, onResetToToday, onAddTransaction, onQuickDeposit }: TransactionListProps) {
  // State for Edit Modal
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editDescription, setEditDescription] = useState("");
  const [editAmount, setEditAmount] = useState(0);
  const [editCategory, setEditCategory] = useState<TransactionCategory>(TransactionCategory.Kebutuhan);
  const [editPaymentMethod, setEditPaymentMethod] = useState<PaymentMethod>(PaymentMethod.QRIS);
  const [editPaymentMethodDetail, setEditPaymentMethodDetail] = useState<string>("QRIS");
  const [editFundingSource, setEditFundingSource] = useState<string>("BCA");
  const userProfile = useLiveQuery(() => db.userProfile.toCollection().first());
  const personalInstances = useLiveQuery(() => getPersonalFundingInstances(), []) || [];
  const allFundingSources: FundingSourceInstance[] = getFundingSources(personalInstances, false);
  const [editStageLink, setEditStageLink] = useState<string>("dana_darurat");
  const [editSubCategory, setEditSubCategory] = useState<"cash" | "investasi">("cash");
  const [editInvestmentType, setEditInvestmentType] = useState<"reksadana" | "saham" | "obligasi" | "emas" | undefined>(undefined);
  const [editDate, setEditDate] = useState("");

  // aiDetails edit states
  const [editAiItem, setEditAiItem] = useState("");
  const [editAiMerchant, setEditAiMerchant] = useState("");
  const [editAiLocation, setEditAiLocation] = useState("");
  const [editAiMerchantChannel, setEditAiMerchantChannel] = useState("");
  const [editAiActivity, setEditAiActivity] = useState("");
  const [editAiExplanation, setEditAiExplanation] = useState("");
  const [showAiEditAccordion, setShowAiEditAccordion] = useState(false);
  const [expandedTxId, setExpandedTxId] = useState<number | null>(null);

  const getMetadataText = (tx: Transaction): string => {
    const timeStr = new Date(tx.timestamp).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const parts: string[] = [];
    const isTabungan = tx.category === TransactionCategory.Tabungan;

    // 1. Payment Method (not for tabungan)
    if (!isTabungan) {
      const payMethod = tx.aiDetails?.paymentMethodDetail || tx.paymentMethod;
      if (payMethod) {
        if (payMethod === "Bank Transfer") parts.push("Transfer Bank");
        else if (payMethod === "Credit Card") parts.push("Kartu Kredit");
        else if (payMethod === "Debit Card") parts.push("Debit");
        else parts.push(payMethod);
      }
    }

    // 2. Funding Source
    if (tx.aiDetails?.fundingSource) {
      parts.push(tx.aiDetails.fundingSource);
    }

    // 3. Time
    parts.push(timeStr);

    return parts.join(" \u2022 ");
  };


  const formatNumberWithDots = (num: number): string => {
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseNumberFromDots = (str: string): number => {
    const clean = str.replace(/[^\d]/g, "");
    return parseInt(clean, 10) || 0;
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const handleStartEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setEditDescription(tx.description);
    setEditAmount(tx.amount);
    setEditCategory(tx.category);
    setEditPaymentMethod(tx.paymentMethod);

    // Resolving SSOT Cara Bayar & Sumber Dana tanpa hardcode
    const resolved = resolvePaymentAndFunding(
      tx.aiDetails?.fundingSource,
      tx.paymentMethod,
      userProfile?.preferredFundingSources || [],
      personalInstances
    );

    setEditPaymentMethodDetail(resolved.paymentMethodDetail);
    setEditFundingSource(resolved.fundingSourceId);
    setEditStageLink(tx.stageLink || "dana_darurat");
    setEditSubCategory(tx.subCategory || "cash");
    setEditInvestmentType(tx.investmentType);
    
    // Load AI details
    setEditAiItem(tx.aiDetails?.item || "");
    setEditAiMerchant(tx.aiDetails?.merchant || "");
    setEditAiLocation(tx.aiDetails?.location || "");
    setEditAiMerchantChannel(tx.aiDetails?.merchantChannel || "Offline Store");
    setEditAiActivity(tx.aiDetails?.activity || "");
    setEditAiExplanation(tx.aiDetails?.explanation || "");
    setShowAiEditAccordion(false);
    
    // Format timestamp as YYYY-MM-DDTHH:MM for datetime-local input
    const d = new Date(tx.timestamp);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    setEditDate(`${year}-${month}-${day}T${hours}:${minutes}`);
  };

  const handleSaveEdit = () => {
    if (!editingTx) return;
    if (!editDescription.trim()) {
      alert("Deskripsi transaksi tidak boleh kosong!");
      return;
    }
    if (editAmount <= 0) {
      alert("Nominal transaksi harus lebih dari Rp 0!");
      return;
    }

    // Map paymentMethodDetail (registry) → enum PaymentMethod (Transaction.paymentMethod)
    const detailToEnum: Record<string, PaymentMethod> = {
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
    const resolvedEnum = detailToEnum[editPaymentMethodDetail] || editPaymentMethod;

    const updatedTx: Transaction = {
      ...editingTx,
      description: editDescription.trim(),
      amount: editAmount,
      category: editCategory,
      paymentMethod: resolvedEnum,
      timestamp: editDate ? new Date(editDate).getTime() : Date.now(),
    };

    if (updatedTx.aiDetails || editFundingSource || editPaymentMethodDetail) {
      updatedTx.aiDetails = {
        ...(updatedTx.aiDetails || {}),
        paymentMethodDetail: editPaymentMethodDetail,
        fundingSource: editFundingSource,
      };
    }

    if (editCategory === TransactionCategory.Tabungan) {
      updatedTx.stageLink = editStageLink;
      
      // Dana Darurat Rule 3c: Wajib Cash, tidak boleh investasi
      if (editStageLink === "dana_darurat") {
        updatedTx.subCategory = "cash";
        updatedTx.investmentType = undefined;
      } else {
        updatedTx.subCategory = editSubCategory;
        updatedTx.investmentType = editSubCategory === "investasi" ? editInvestmentType : undefined;
      }
    } else {
      updatedTx.stageLink = undefined;
      updatedTx.subCategory = undefined;
      updatedTx.investmentType = undefined;
    }

    // Save edited AI details if they exist or were edited
    if (editingTx.aiDetails || editAiItem || editAiMerchant || editAiLocation) {
      updatedTx.aiDetails = {
        ...(editingTx.aiDetails || {}),
        item: editAiItem.trim() || undefined,
        merchant: editAiMerchant.trim() || undefined,
        location: editAiLocation.trim() || undefined,
        merchantChannel: editAiMerchantChannel || undefined,
        activity: editAiActivity.trim() || undefined,
        explanation: editAiExplanation.trim() || undefined,
      };
    }

    onUpdateTransaction(updatedTx);
    setEditingTx(null);
  };

  const today = new Date();
  const todayLocal = today.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const yesterdayLocal = yesterday.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  const effectiveDay = selectedDay ?? today.getDate();
  const filteredTxs = transactions
    .filter(tx => {
      const d = new Date(tx.timestamp);
      return d.getDate() === effectiveDay && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    })
    .sort((a, b) => b.timestamp - a.timestamp);

  const isCustomDay = selectedDay != null;

  const dayTotal = filteredTxs.reduce((sum, tx) => sum + (tx.amount || 0), 0);

  let dateLabel: string;
  const targetDate = new Date(today.getFullYear(), today.getMonth(), effectiveDay);
  const targetLocal = targetDate.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  if (targetLocal === todayLocal) dateLabel = "Hari Ini";
  else if (targetLocal === yesterdayLocal) dateLabel = "Kemarin";
  else dateLabel = targetLocal;

  return (
    <div className="p-5 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm relative">
      <div className="mb-4 pb-3 border-b border-[var(--border-light)]">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)] tracking-tight leading-tight flex items-center gap-2">
            Riwayat Transaksi
            <span className="text-[12px] font-mono font-bold bg-[rgba(255,255,255,0.1)] text-[var(--text-secondary)] px-2 py-0.5 rounded-full shrink-0">
              {filteredTxs.length}
            </span>
          </h3>
          {isCustomDay && (
            <span className="flex gap-2 shrink-0">
              <button
                onClick={() => {
                  const ts = new Date(today.getFullYear(), today.getMonth(), effectiveDay, 12, 0, 0, 0).getTime();
                  onAddTransaction?.(ts);
                }}
                className="h-7 px-3 text-[10px] font-bold text-white bg-[var(--warning-text)] hover:bg-[var(--warning-text)]/100 rounded-lg transition-all active:scale-95 cursor-pointer"
              >
                + Tambah
              </button>
              <button
                onClick={onResetToToday}
                className="h-7 px-3 text-[10px] font-bold text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-all active:scale-95 cursor-pointer"
              >
                Hari Ini
              </button>
            </span>
          )}
        </div>
        <p className="text-[11px] text-[var(--text-secondary)] mt-1">
          {dateLabel} {filteredTxs.length > 0 && <span className="font-mono">• Total {formatIDR(dayTotal)}</span>}
        </p>
      </div>

      {filteredTxs.length === 0 ? (
        <div className="text-center py-8 bg-[var(--card)] rounded-xl border border-[var(--border)] border-dashed">
          <Calendar className="h-8 w-8 text-[var(--text-muted)] mx-auto mb-2.5" />
          <p className="text-xs text-[var(--text-secondary)] font-medium">Belum ada catatan transaksi.</p>
          <p className="text-[10px] text-[var(--text-secondary)] mt-0.5 font-sans">
            Yuk catat pengeluaran atau pemasukanmu lewat (+)
          </p>
        </div>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          <div className="flex flex-col">
            {filteredTxs.map((tx) => {
                  const isTabungan = tx.category === TransactionCategory.Tabungan;
                  const hasId = tx.id !== undefined;
                  const isExpanded = expandedTxId === tx.id;

                  return (
                    <div key={tx.id || Math.random()} className="relative overflow-hidden rounded-xl border-b border-[var(--border-light)] last:border-b-0 group">
                      {/* Swipe Action Background Indicators */}
                      <div className="absolute inset-0 flex items-center justify-between px-4 bg-[var(--border-light)] pointer-events-none rounded-xl">
                        <div className="flex items-center text-[var(--accent)] font-bold text-xs gap-1">
                          <Pencil className="h-4 w-4" />
                          <span>Edit</span>
                        </div>
                        <div className="flex items-center text-[var(--danger-text)] font-bold text-xs gap-1">
                          <span>Hapus</span>
                          <Trash2 className="h-4 w-4" />
                        </div>
                      </div>

                      <motion.div
                        drag="x"
                        dragSnapToOrigin
                        dragConstraints={{ left: -70, right: 70 }}
                        onDragEnd={(_, info) => {
                          if (info.offset.x < -60 && hasId) {
                            triggerHaptic("warning");
                            confirmAsync("Hapus transaksi ini?").then(ok => {
                              if (ok) onDeleteTransaction(tx.id!);
                            });
                          } else if (info.offset.x > 60) {
                            triggerHaptic("medium");
                            handleStartEdit(tx);
                          }
                        }}
                        onClick={() => {
                          if (hasId) {
                            triggerHaptic("light");
                            setExpandedTxId(isExpanded ? null : tx.id!);
                          }
                        }}
                        className="flex flex-col p-3 rounded-xl bg-[var(--card)] hover:bg-[var(--tab-bar)]/50 transition-colors duration-150 cursor-pointer relative z-10 select-none touch-pan-y"
                      >
                      {/* Default row view */}
                      <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3">
                        {/* Category icon (SSOT styling) */}
                        {(() => {
                          const badgeStyle = getCategoryBadgeStyle(tx.category);
                          return (
                            <div className={`p-2.5 rounded-xl shrink-0 border ${badgeStyle.iconBgClass}`}>
                              {isTabungan ? (
                                <PiggyBank className="h-4 w-4" />
                              ) : (
                                <Wallet className="h-4 w-4" />
                              )}
                            </div>
                          );
                        })()}

                        {/* Metadata: [Metode] • [Bank] • [Jam] — truncate CSS, konten tetap */}
                        <p className="min-w-0 truncate text-[10px] font-normal text-[var(--text-secondary)] leading-tight font-mono">
                          {getMetadataText(tx)}
                        </p>

                        {/* Amount aligned to right */}
                        <span className={`text-xs font-mono font-bold text-right shrink-0 ${
                          isTabungan ? "text-[var(--accent)]" : "text-[var(--danger-text)]"
                        }`}>
                          {isTabungan ? "+" : "-"} {formatIDR(tx.amount)}
                        </span>
                        {hasId && (
                          <ChevronDown className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform duration-200 shrink-0 ${isExpanded ? "rotate-180" : ""}`} />
                        )}
                      </div>

                      {/* Accordion panel details (shown on tap) */}
                      {isExpanded && (
                        <div 
                          className="mt-3 pt-3 border-t border-[var(--border-light)] space-y-3 animate-slideDown"
                          onClick={(e) => e.stopPropagation()} // prevent toggle collapse when tapping inside panel
                        >
                          {/* Detailed Grid */}
                          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[10px] text-[var(--text-secondary)] bg-[var(--card)]/70 p-3 rounded-xl border border-[var(--border-light)]">
                            <div>
                              <span className="font-bold text-[var(--text-muted)] block uppercase tracking-wider text-[8px] font-mono">Waktu Transaksi</span>
                              <span className="text-[var(--text-primary)] font-bold font-mono">{new Date(tx.timestamp).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</span>
                            </div>
                            <div>
                              <span className="font-bold text-[var(--text-muted)] block uppercase tracking-wider text-[8px] font-mono">Aktivitas</span>
                              <span className="text-[var(--text-primary)] font-bold">{tx.aiDetails?.activity || "-"}</span>
                            </div>
                            {tx.aiDetails?.item && (
                              <div>
                                <span className="font-bold text-[var(--text-muted)] block uppercase tracking-wider text-[8px] font-mono">Barang / Item</span>
                                <span className="text-[var(--text-primary)] font-semibold">{tx.aiDetails.item}</span>
                              </div>
                            )}
                            {tx.aiDetails?.merchant && tx.category !== TransactionCategory.Tabungan && (
                              <div>
                                <span className="font-bold text-[var(--text-muted)] block uppercase tracking-wider text-[8px] font-mono">Merchant</span>
                                <span className="text-[var(--text-primary)] font-semibold">{tx.aiDetails.merchant}</span>
                              </div>
                            )}
                            {tx.aiDetails?.merchantChannel && tx.category !== TransactionCategory.Tabungan && (
                            <div>
                              <span className="font-bold text-[var(--text-muted)] block uppercase tracking-wider text-[8px] font-mono">Channel</span>
                              <span className="text-[var(--text-primary)] font-semibold">
                                {getMerchantChannelMeta(tx.aiDetails?.merchantChannel).emoji} {getMerchantChannelMeta(tx.aiDetails?.merchantChannel).label}
                              </span>
                            </div>
                            )}
                            {tx.aiDetails?.location && (
                              <div className="col-span-2">
                                <span className="font-bold text-[var(--text-muted)] block uppercase tracking-wider text-[8px] font-mono">Lokasi</span>
                                <span className="text-[var(--text-primary)] font-semibold">📍 {tx.aiDetails.location}</span>
                              </div>
                            )}
                          </div>

                          {/* Action Buttons inside detail view */}
                          <div className="flex items-center justify-end gap-2 pt-1">
                            {isTabungan && tx.stageLink && onQuickDeposit && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onQuickDeposit(tx.stageLink!);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold border border-[var(--accent)]/20 hover:border-emerald-600 hover:text-[var(--accent)] bg-[var(--accent-light)] hover:bg-[var(--accent-light)] transition-all cursor-pointer"
                              >
                                <PiggyBank className="h-3 w-3" /> Setor Lagi
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartEdit(tx);
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold border border-[var(--border)] hover:border-emerald-600 hover:text-[var(--accent)] bg-[var(--card)] hover:bg-[var(--accent-light)]/50 transition-all cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" /> Edit Transaksi
                            </button>
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (await confirmAsync("Apakah Anda yakin ingin menghapus transaksi ini?")) {
                                  onDeleteTransaction(tx.id!);
                                }
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold border border-transparent text-[var(--danger-text)] hover:text-[var(--danger-text)] bg-[var(--danger-bg)] hover:bg-[var(--danger-bg)] transition-all cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" /> Hapus
                            </button>
                          </div>
                        </div>
                      )}
                      </motion.div>
                    </div>
                  );
                })}
              </div>
        </div>
      )}

      {/* EDIT MODAL DIALOG */}
      {editingTx && (
        <Overlay onClick={() => setEditingTx(null)}>
          <div className="w-full max-w-sm bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 space-y-4 shadow-xl relative animate-scaleIn max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-[var(--border-light)] pb-2.5 shrink-0">
              <h3 className="text-xs font-mono font-bold text-[var(--accent)] uppercase tracking-widest flex items-center gap-1.5">
                <Pencil className="h-4 w-4 text-emerald-855" /> Edit Catatan Transaksi
              </h3>
              <button
                onClick={() => setEditingTx(null)}
                className="p-1.5 rounded-lg bg-[var(--card)] hover:bg-[var(--tab-bar)] text-[var(--text-secondary)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3.5 overflow-y-auto pr-1 flex-1 min-h-0">
              {/* Description */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Deskripsi</label>
                <input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-medium"
                />
              </div>

              {/* Amount */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-555 font-bold uppercase tracking-wider">Jumlah (IDR)</label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[var(--text-secondary)] font-mono">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(editAmount)}
                    onChange={(e) => setEditAmount(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] pl-8 pr-3 py-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-semibold"
                  />
                </div>
              </div>

              {/* Category */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Kategori</label>
                <CustomSelect
                  value={editCategory}
                  onChange={(v) => setEditCategory(v as TransactionCategory)}
                  buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  <option value={TransactionCategory.Kebutuhan}>Pokok (50%)</option>
                  <option value={TransactionCategory.Keinginan}>Jajan (30%)</option>
                  <option value={TransactionCategory.Tabungan}>Tabungan (20%)</option>
                </CustomSelect>
              </div>

              {/* Conditional Saving link if Tabungan selected */}
              {editCategory === TransactionCategory.Tabungan && (
                <div className="p-3 bg-[var(--card)] rounded-2xl border border-[var(--border)] space-y-3 animate-slideDown">
                  <div className="space-y-1">
                    <label className="text-[9px] text-slate-555 font-bold uppercase tracking-wider">Hubungkan ke Tahap Tangga</label>
                    <CustomSelect
                      value={editStageLink}
                      onChange={(v) => setEditStageLink(v)}
                      buttonClassName="text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)] font-medium"
                    >
                      <option value="dana_darurat">Tahap 1: Dana Darurat</option>
                      <option value="tempat_tinggal">Tahap 2: Tempat Tinggal</option>
                      <option value="dana_anak">Tahap 3: Dana Masa Depan Anak</option>
                      <option value="dana_pensiun">Tahap 4: Dana Pensiun</option>
                    </CustomSelect>
                  </div>

                  {/* Funding Type selector (Only if not Emergency Fund) */}
                  {editStageLink === "dana_darurat" ? (
                    <div className="flex items-start gap-1.5 text-[9px] text-[var(--warning-text)] bg-[var(--warning-text)]/10 p-2 rounded-lg border border-amber-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--warning-text)]" />
                      <span>Aturan Senrei: Dana Darurat WAJIB berupa cash likuid (tidak boleh investasi).</span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[9px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Instrumen Menabung</label>
                      <CustomSelect
                        value={editSubCategory}
                        onChange={(v) => setEditSubCategory(v as any)}
                        buttonClassName="text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)] font-medium"
                      >
                        <option value="cash">Tabungan Cash / Saldo Bank</option>
                        <option value="investasi">Portofolio Investasi (Saham/Emas/Reksadana/dst)</option>
                      </CustomSelect>
                    </div>
                  )}

                  {/* Investment Type Selector if Instrument is Investasi */}
                  {editStageLink !== "dana_darurat" && editSubCategory === "investasi" && (
                    <div className="space-y-1 animate-slideDown">
                      <label className="text-[9px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Jenis Instrumen</label>
                      <CustomSelect
                        value={editInvestmentType || "reksadana"}
                        onChange={(v) => setEditInvestmentType(v as any)}
                        buttonClassName="text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)] font-medium"
                      >
                        <option value="reksadana">📈 Reksadana / Pasar Uang</option>
                        <option value="saham">📊 Saham / Sekuritas</option>
                        <option value="obligasi">🏦 Obligasi / SBN / Sukuk</option>
                        <option value="emas">🪙 Emas / Logam Mulia</option>
                      </CustomSelect>
                    </div>
                  )}
                </div>
              )}

              {/* Payment Method — dari registry (SSOT P1) */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Cara Bayar</label>
                <CustomSelect
                  value={editPaymentMethodDetail}
                  onChange={(v) => {
                    setEditPaymentMethodDetail(v);
                    const validCats = getValidFundingCategoriesForPaymentMethod(v);
                    const preferred = userProfile?.preferredFundingSources || [];
                    const preferredFilter = preferred.length > 0
                      ? allFundingSources.filter(s => preferred.includes(s.id))
                      : allFundingSources;
                    const filtered = preferredFilter.filter(s => validCats.includes(s.category));
                    if (filtered.length > 0) {
                      setEditFundingSource(filtered[0].id);
                    }
                  }}
                  buttonClassName="text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  {ALL_PAYMENT_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </CustomSelect>
              </div>

              {/* Sumber Dana — dari registry (P2 / BUG-04 fix) */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Sumber Dana</label>
                <CustomSelect
                  value={editFundingSource}
                  onChange={(v) => setEditFundingSource(v)}
                  buttonClassName="text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
                >
                  {(() => {
                    const preferred = userProfile?.preferredFundingSources || [];
                    const preferredFilter = preferred.length > 0
                      ? allFundingSources.filter(s => preferred.includes(s.id))
                      : allFundingSources;
                    const validCats = getValidFundingCategoriesForPaymentMethod(editPaymentMethodDetail);
                    const filtered = preferredFilter.filter(s => validCats.includes(s.category));
                    const displaySources = filtered.length > 0 ? filtered : preferredFilter;

                    return displaySources.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ));
                  })()}
                </CustomSelect>
              </div>

              {/* Accordion: Edit Detail AI (Hanya untuk transaksi AI) */}
              {(editingTx.source === "ai_parsed" || editingTx.aiDetails) && (
                <div className="border border-[var(--border)] rounded-xl overflow-hidden bg-[var(--card)] mt-1">
                  <button
                    type="button"
                    onClick={() => setShowAiEditAccordion(!showAiEditAccordion)}
                    className="w-full p-2.5 bg-[var(--tab-bar)] flex items-center justify-between text-left hover:bg-slate-150 transition-colors"
                  >
                    <span className="text-[9px] uppercase font-bold text-[var(--text-muted)] tracking-wider flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Debug Struktur AI (klik untuk buka)
                    </span>
                    {showAiEditAccordion ? (
                      <ChevronUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    )}
                  </button>

                  {showAiEditAccordion && (
                    <div className="p-3 border-t border-[var(--border)] space-y-3 animate-scaleIn text-[11px]">
                      {/* Item */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block">Nama Barang (Item)</label>
                        <input
                          type="text"
                          value={editAiItem}
                          onChange={(e) => setEditAiItem(e.target.value)}
                          className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {/* Merchant */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block">Nama Toko (Merchant)</label>
                          <input
                            type="text"
                            value={editAiMerchant}
                            onChange={(e) => setEditAiMerchant(e.target.value)}
                            className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </div>

                        {/* Location */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block">Lokasi / Cabang</label>
                          <input
                            type="text"
                            value={editAiLocation}
                            onChange={(e) => setEditAiLocation(e.target.value)}
                            className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {/* Merchant Channel */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block">Channel Toko</label>
                          <CustomSelect
                            value={editAiMerchantChannel}
                            onChange={(v) => setEditAiMerchantChannel(v)}
                            buttonClassName="text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)]"
                          >
                            {MERCHANT_CHANNELS.map((c) => (
                              <option key={c.id} value={c.id}>{c.emoji} {c.label}</option>
                            ))}
                          </CustomSelect>
                        </div>

                        {/* Activity */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block">Aktivitas</label>
                          <input
                            type="text"
                            value={editAiActivity}
                            onChange={(e) => setEditAiActivity(e.target.value)}
                            className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </div>
                      </div>

                      {/* Explanation */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block">Alasan Kategori</label>
                        <textarea
                          value={editAiExplanation}
                          onChange={(e) => setEditAiExplanation(e.target.value)}
                          rows={2}
                          className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] resize-none font-sans"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Transaction Date */}
              <div className="space-y-1">
                <label className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-wider">Tanggal & Waktu</label>
                <input
                  type="datetime-local"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-medium cursor-pointer"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="sticky bottom-0 z-10 flex gap-2.5 pt-2 bg-[var(--card)] -mx-1 px-1">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="flex-1 h-10 rounded-xl bg-[var(--tab-bar)] text-[var(--text-secondary)] hover:bg-slate-150 border border-[var(--border)] font-bold text-xs transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 h-10 rounded-xl bg-[var(--accent)] text-white font-bold text-xs hover:bg-[var(--accent-hover)] transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Check className="h-4 w-4" /> Simpan ✓
              </button>
            </div>
          </div>
        </Overlay>
      )}
    </div>
  );
}
