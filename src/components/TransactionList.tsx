import React, { useState } from "react";
import { Transaction, TransactionCategory, PaymentMethod } from "../types";
import { Wallet, ShoppingBag, PiggyBank, Trash2, Pencil, Calendar, X, Check, AlertCircle, Sparkles, ChevronDown, ChevronUp } from "lucide-react";
import { confirmAsync } from "./ui/Toast";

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

    const updatedTx: Transaction = {
      ...editingTx,
      description: editDescription.trim(),
      amount: editAmount,
      category: editCategory,
      paymentMethod: editPaymentMethod,
      timestamp: editDate ? new Date(editDate).getTime() : Date.now(),
    };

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

  let dateLabel: string;
  const targetDate = new Date(today.getFullYear(), today.getMonth(), effectiveDay);
  const targetLocal = targetDate.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  if (targetLocal === todayLocal) dateLabel = "Hari Ini";
  else if (targetLocal === yesterdayLocal) dateLabel = "Kemarin";
  else dateLabel = targetLocal;

  return (
    <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm relative">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Riwayat Transaksi
            <span className="text-xs font-mono font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full shrink-0">
              {filteredTxs.length}
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {dateLabel}
          </p>
        </div>
        {isCustomDay && (
          <div className="flex gap-2">
            <button
              onClick={() => {
                const ts = new Date(today.getFullYear(), today.getMonth(), effectiveDay, 12, 0, 0, 0).getTime();
                onAddTransaction?.(ts);
              }}
              className="h-7 px-3 text-[10px] font-bold text-white bg-amber-600 hover:bg-amber-500 rounded-lg transition-all active:scale-95 cursor-pointer shrink-0"
            >
              + Tambah
            </button>
            <button
              onClick={onResetToToday}
              className="h-7 px-3 text-[10px] font-bold text-white bg-emerald-800 hover:bg-emerald-700 rounded-lg transition-all active:scale-95 cursor-pointer shrink-0"
            >
              Hari Ini
            </button>
          </div>
        )}
      </div>

      {filteredTxs.length === 0 ? (
        <div className="text-center py-8 bg-slate-50 rounded-xl border border-slate-200 border-dashed">
          <Calendar className="h-8 w-8 text-slate-400 mx-auto mb-2.5" />
          <p className="text-xs text-slate-550">Belum ada transaksi pada tanggal ini.</p>
          <p className="text-[10px] text-slate-500 mt-0.5 font-sans">
            Gunakan input AI di atas atau formulir manual untuk memulai.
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
                    <div
                      key={tx.id || Math.random()}
                      onClick={() => {
                        if (hasId) {
                          setExpandedTxId(isExpanded ? null : tx.id!);
                        }
                      }}
                      className="flex flex-col p-3 rounded-xl hover:bg-slate-50/50 transition-all duration-150 cursor-pointer border-b border-slate-100 last:border-b-0"
                    >
                      {/* Default row view */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {/* Category icon with unified theme colors */}
                          <div className={`p-2.5 rounded-xl shrink-0 border ${
                            tx.category === TransactionCategory.Kebutuhan
                              ? "bg-emerald-50 text-emerald-800 border-emerald-100/50"
                              : tx.category === TransactionCategory.Keinginan
                              ? "bg-amber-50 text-amber-800 border-amber-150"
                              : "bg-indigo-50 text-indigo-850 border-indigo-100"
                          }`}>
                            {tx.category === TransactionCategory.Kebutuhan ? (
                              <Wallet className="h-4 w-4" />
                            ) : tx.category === TransactionCategory.Keinginan ? (
                              <ShoppingBag className="h-4 w-4" />
                            ) : (
                              <PiggyBank className="h-4 w-4" />
                            )}
                          </div>

                          {/* Description and metadata line */}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800 leading-tight break-words">
                              {tx.description}
                            </p>
                            <p className="text-[9px] text-slate-500 font-mono mt-1">
                              {getMetadataText(tx)}
                            </p>
                          </div>
                        </div>

                        {/* Amount aligned to right */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`text-xs font-mono font-bold ${
                            isTabungan ? "text-emerald-750" : "text-rose-600"
                          }`}>
                            {isTabungan ? "+" : "-"} {formatIDR(tx.amount)}
                          </span>
                          {hasId && (
                            <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 shrink-0 ${isExpanded ? "rotate-180" : ""}`} />
                          )}
                        </div>
                      </div>

                      {/* Accordion panel details (shown on tap) */}
                      {isExpanded && (
                        <div 
                          className="mt-3 pt-3 border-t border-slate-100 space-y-3 animate-slideDown"
                          onClick={(e) => e.stopPropagation()} // prevent toggle collapse when tapping inside panel
                        >
                          {/* Detailed Grid */}
                          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[10px] text-slate-500 bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                            <div>
                              <span className="font-bold text-slate-400 block uppercase tracking-wider text-[8px] font-mono">Aktivitas</span>
                              <span className="text-slate-850 font-bold">{tx.aiDetails?.activity || "-"}</span>
                            </div>
                            {tx.aiDetails?.item && (
                              <div>
                                <span className="font-bold text-slate-400 block uppercase tracking-wider text-[8px] font-mono">Barang / Item</span>
                                <span className="text-slate-850 font-semibold">{tx.aiDetails.item}</span>
                              </div>
                            )}
                            {tx.aiDetails?.merchant && tx.category !== TransactionCategory.Tabungan && (
                              <div>
                                <span className="font-bold text-slate-400 block uppercase tracking-wider text-[8px] font-mono">Merchant</span>
                                <span className="text-slate-850 font-semibold">{tx.aiDetails.merchant}</span>
                              </div>
                            )}
                            {tx.aiDetails?.merchantChannel && tx.category !== TransactionCategory.Tabungan && (
                            <div>
                              <span className="font-bold text-slate-400 block uppercase tracking-wider text-[8px] font-mono">Channel</span>
                              <span className="text-slate-850 font-semibold">
                                {tx.aiDetails.merchantChannel === "Offline Store" ? "🏪 Offline Store" : tx.aiDetails.merchantChannel === "Online Store" ? "🌐 Online Store" : tx.aiDetails.merchantChannel === "Marketplace" ? "🛍️ Marketplace" : "🔁 Subscription"}
                              </span>
                            </div>
                            )}
                            {tx.aiDetails?.location && (
                              <div className="col-span-2">
                                <span className="font-bold text-slate-400 block uppercase tracking-wider text-[8px] font-mono">Lokasi</span>
                                <span className="text-slate-850 font-semibold">📍 {tx.aiDetails.location}</span>
                              </div>
                            )}
                            {tx.aiDetails?.explanation && (
                              <div className="col-span-2 border-t border-slate-100 pt-2">
                                <span className="font-bold text-slate-400 block uppercase tracking-wider text-[8px] font-mono">Asumsi AI</span>
                                <span className="text-slate-700 italic font-sans">{tx.aiDetails.explanation}</span>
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
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold border border-emerald-200 hover:border-emerald-600 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 transition-all cursor-pointer"
                              >
                                <PiggyBank className="h-3 w-3" /> Setor Lagi
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStartEdit(tx);
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold border border-slate-200 hover:border-emerald-600 hover:text-emerald-800 bg-white hover:bg-emerald-50/50 transition-all cursor-pointer"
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
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold border border-transparent text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 transition-all cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" /> Hapus
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
        </div>
      )}

      {/* EDIT MODAL DIALOG */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-fadeIn">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xl relative animate-scaleIn">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-xs font-mono font-bold text-emerald-850 uppercase tracking-widest flex items-center gap-1.5">
                <Pencil className="h-4 w-4 text-emerald-855" /> Edit Catatan Transaksi
              </h3>
              <button
                onClick={() => setEditingTx(null)}
                className="p-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
              {/* Description */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-550 font-bold uppercase tracking-wider">Deskripsi</label>
                <input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
                />
              </div>

              {/* Amount */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-555 font-bold uppercase tracking-wider">Jumlah (IDR)</label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-450 font-mono">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(editAmount)}
                    onChange={(e) => setEditAmount(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 pl-8 pr-3 py-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono font-semibold"
                  />
                </div>
              </div>

              {/* Category */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-550 font-bold uppercase tracking-wider">Kategori</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as TransactionCategory)}
                  className="w-full text-xs rounded-xl bg-slate-55 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
                >
                  <option value={TransactionCategory.Kebutuhan}>Pokok (50%)</option>
                  <option value={TransactionCategory.Keinginan}>Jajan (30%)</option>
                  <option value={TransactionCategory.Tabungan}>Tabungan (20%)</option>
                </select>
              </div>

              {/* Conditional Saving link if Tabungan selected */}
              {editCategory === TransactionCategory.Tabungan && (
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 animate-slideDown">
                  <div className="space-y-1">
                    <label className="text-[9px] text-slate-555 font-bold uppercase tracking-wider">Hubungkan ke Tahap Tangga</label>
                    <select
                      value={editStageLink}
                      onChange={(e) => setEditStageLink(e.target.value)}
                      className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
                    >
                      <option value="dana_darurat">Tahap 1: Dana Darurat</option>
                      <option value="tempat_tinggal">Tahap 2: Tempat Tinggal</option>
                      <option value="dana_anak">Tahap 3: Dana Masa Depan Anak</option>
                      <option value="dana_pensiun">Tahap 4: Dana Pensiun</option>
                    </select>
                  </div>

                  {/* Funding Type selector (Only if not Emergency Fund) */}
                  {editStageLink === "dana_darurat" ? (
                    <div className="flex items-start gap-1.5 text-[9px] text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>Aturan Senrei: Dana Darurat WAJIB berupa cash likuid (tidak boleh investasi).</span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Instrumen Menabung</label>
                      <select
                        value={editSubCategory}
                        onChange={(e) => setEditSubCategory(e.target.value as any)}
                        className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
                      >
                        <option value="cash">Tabungan Cash / Saldo Bank</option>
                        <option value="investasi">Portofolio Investasi (Saham/Emas/Reksadana/dst)</option>
                      </select>
                    </div>
                  )}

                  {/* Investment Type Selector if Instrument is Investasi */}
                  {editStageLink !== "dana_darurat" && editSubCategory === "investasi" && (
                    <div className="space-y-1 animate-slideDown">
                      <label className="text-[9px] text-slate-550 font-bold uppercase tracking-wider">Jenis Instrumen</label>
                      <select
                        value={editInvestmentType || "reksadana"}
                        onChange={(e) => setEditInvestmentType(e.target.value as any)}
                        className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
                      >
                        <option value="reksadana">📈 Reksadana / Pasar Uang</option>
                        <option value="saham">📊 Saham / Sekuritas</option>
                        <option value="obligasi">🏦 Obligasi / SBN / Sukuk</option>
                        <option value="emas">🪙 Emas / Logam Mulia</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Payment Method */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Cara Bayar</label>
                <select
                  value={editPaymentMethod}
                  onChange={(e) => setEditPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
                >
                  <option value={PaymentMethod.QRIS}>📱 QRIS Scan</option>
                  <option value={PaymentMethod.EWallet}>📲 E-Wallet</option>
                  <option value={PaymentMethod.Cash}>💵 Cash / Tunai</option>
                  <option value={PaymentMethod.Transfer}>🏦 Bank Transfer</option>
                  <option value={PaymentMethod.BNPL}>💸 PayLater / BNPL</option>
                  <option value={PaymentMethod.Pinjol}>⏳ Pinjol / Cicilan</option>
                </select>
              </div>

              {/* Accordion: Edit Detail AI (Hanya untuk transaksi AI) */}
              {(editingTx.source === "ai_parsed" || editingTx.aiDetails) && (
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50 mt-1">
                  <button
                    type="button"
                    onClick={() => setShowAiEditAccordion(!showAiEditAccordion)}
                    className="w-full p-2.5 bg-slate-100 flex items-center justify-between text-left hover:bg-slate-150 transition-colors"
                  >
                    <span className="text-[9px] uppercase font-bold text-slate-700 tracking-wider flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-800" />
                      Detail Struktur Kalimat AI
                    </span>
                    {showAiEditAccordion ? (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>

                  {showAiEditAccordion && (
                    <div className="p-3 border-t border-slate-200 space-y-3 animate-scaleIn text-[11px]">
                      {/* Item */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Nama Barang (Item)</label>
                        <input
                          type="text"
                          value={editAiItem}
                          onChange={(e) => setEditAiItem(e.target.value)}
                          className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {/* Merchant */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Nama Toko (Merchant)</label>
                          <input
                            type="text"
                            value={editAiMerchant}
                            onChange={(e) => setEditAiMerchant(e.target.value)}
                            className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                          />
                        </div>

                        {/* Location */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Lokasi / Cabang</label>
                          <input
                            type="text"
                            value={editAiLocation}
                            onChange={(e) => setEditAiLocation(e.target.value)}
                            className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {/* Merchant Channel */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Channel Toko</label>
                          <select
                            value={editAiMerchantChannel}
                            onChange={(e) => setEditAiMerchantChannel(e.target.value)}
                            className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 cursor-pointer"
                          >
                            <option value="Offline Store">🏪 Offline Store</option>
                            <option value="Online Store">🌐 Online Store</option>
                            <option value="Marketplace">🛍️ Marketplace</option>
                            <option value="Subscription">🧾 Berlangganan</option>
                          </select>
                        </div>

                        {/* Activity */}
                        <div className="space-y-1">
                          <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Aktivitas</label>
                          <input
                            type="text"
                            value={editAiActivity}
                            onChange={(e) => setEditAiActivity(e.target.value)}
                            className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                          />
                        </div>
                      </div>

                      {/* Explanation */}
                      <div className="space-y-1">
                        <label className="text-[9px] text-slate-500 uppercase tracking-wider font-bold block">Alasan Kategori</label>
                        <textarea
                          value={editAiExplanation}
                          onChange={(e) => setEditAiExplanation(e.target.value)}
                          rows={2}
                          className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 resize-none font-sans"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Transaction Date */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Tanggal & Waktu</label>
                <input
                  type="datetime-local"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono font-medium cursor-pointer"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="flex-1 h-10 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-150 border border-slate-200 font-bold text-xs transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 h-10 rounded-xl bg-emerald-800 text-white font-bold text-xs hover:bg-emerald-700 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Check className="h-4 w-4" /> Simpan ✓
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
