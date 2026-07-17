import React, { useState } from "react";
import { Transaction, TransactionCategory, PaymentMethod } from "../types";
import { Wallet, ShoppingBag, PiggyBank, Trash2, Pencil, Calendar, X, Check, AlertCircle, Sparkles, ChevronDown, ChevronUp } from "lucide-react";

interface TransactionListProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: number) => void;
  onUpdateTransaction: (transaction: Transaction) => void;
}

export default function TransactionList({ transactions, onDeleteTransaction, onUpdateTransaction }: TransactionListProps) {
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

  // Sort by timestamp descending (newest first)
  const sortedTxs = [...transactions].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm relative">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Riwayat Transaksi
            <span className="text-xs font-mono font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full shrink-0">
              {sortedTxs.length}
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Daftar pengeluaran dan tabungan yang telah tercatat
          </p>
        </div>
      </div>

      {sortedTxs.length === 0 ? (
        <div className="text-center py-8 bg-slate-50 rounded-xl border border-slate-200 border-dashed">
          <Calendar className="h-8 w-8 text-slate-400 mx-auto mb-2.5" />
          <p className="text-xs text-slate-550">Belum ada transaksi tercatat bulan ini.</p>
          <p className="text-[10px] text-slate-500 mt-0.5 font-sans">
            Gunakan input AI di atas atau formulir manual untuk memulai.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5 max-h-96 overflow-y-auto pr-1">
          {sortedTxs.map((tx) => {
            const isTabungan = tx.category === TransactionCategory.Tabungan;
            const hasId = tx.id !== undefined;

            return (
              <div
                key={tx.id || Math.random()}
                className="flex items-start justify-between p-3.5 rounded-2xl bg-slate-50/50 border border-slate-150 hover:bg-slate-50 transition-all duration-200 gap-3"
              >
                {/* Left Side: Icon & Details */}
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {/* Category icon */}
                  <div className={`p-2.5 rounded-xl shrink-0 border mt-0.5 ${
                    tx.category === TransactionCategory.Kebutuhan
                      ? "bg-amber-50 text-amber-805 border-amber-100"
                      : tx.category === TransactionCategory.Keinginan
                      ? "bg-rose-50 text-rose-800 border-rose-100"
                      : "bg-emerald-50 text-emerald-805 border-emerald-100"
                  }`}>
                    {tx.category === TransactionCategory.Kebutuhan ? (
                      <Wallet className="h-4 w-4" />
                    ) : tx.category === TransactionCategory.Keinginan ? (
                      <ShoppingBag className="h-4 w-4" />
                    ) : (
                      <PiggyBank className="h-4 w-4" />
                    )}
                  </div>

                  {/* Descriptions and Badges */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-bold text-slate-800 leading-tight break-words">
                      {tx.description}
                    </p>

                    {/* AI Parsed Badges */}
                    {tx.aiDetails && (
                      <div className="flex flex-wrap items-center gap-1 mt-1 text-[8.5px] text-slate-550 font-sans">
                        <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-150 text-emerald-800 font-bold tracking-tight uppercase">
                          {tx.aiDetails.activity}
                        </span>
                        {tx.aiDetails.item && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-150 text-slate-650 font-medium truncate max-w-[130px]" title={tx.aiDetails.item}>
                            {tx.aiDetails.item}
                          </span>
                        )}
                        {tx.aiDetails.location && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-150 text-cyan-700 font-medium truncate max-w-[110px]" title={tx.aiDetails.location}>
                            📍 {tx.aiDetails.location}
                          </span>
                        )}
                        {tx.aiDetails.paymentMethodDetail && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-150 text-amber-700 font-bold tracking-tight">
                            {(() => {
                              const m = tx.aiDetails.paymentMethodDetail;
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
                              if (m === "Unpaid / Debt") return "Utang";
                              return m;
                            })()}
                          </span>
                        )}
                        {tx.aiDetails.fundingSource && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-150 text-emerald-700 font-medium truncate max-w-[110px]" title={tx.aiDetails.fundingSource}>
                            💼 {tx.aiDetails.fundingSource}
                          </span>
                        )}
                        {tx.aiDetails.merchantChannel && (
                          <span className="px-1.5 py-0.5 rounded-md bg-white border border-slate-150 text-fuchsia-700 font-medium">
                            {tx.aiDetails.merchantChannel === "Offline Store" ? "🏪 Offline" : tx.aiDetails.merchantChannel === "Online Store" ? "🌐 Online" : tx.aiDetails.merchantChannel === "Marketplace" ? "🛍️ Market" : "🔁 Subs"}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Metadata: Date & Time, Payment Method fallback */}
                    <div className="flex items-center gap-1.5 text-[9px] text-slate-500 font-mono mt-0.5">
                      <span>{formatDate(tx.timestamp).replace(",", " •")}</span>
                      {!tx.aiDetails && (
                        <>
                          <span>•</span>
                          <span className="bg-slate-100 text-slate-605 px-1 rounded font-sans uppercase text-[8px] tracking-wider shrink-0">
                            {tx.paymentMethod}
                          </span>
                        </>
                      )}
                      {isTabungan && tx.stageLink && (
                        <>
                          <span>•</span>
                          <span className="text-[8.5px] text-emerald-800 font-semibold uppercase tracking-wider bg-emerald-50 px-1.5 rounded border border-emerald-100 truncate max-w-[100px]" title={tx.stageLink.replace("_", " ")}>
                            🎯 {tx.stageLink.replace("_", " ")}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Side: Amount and Actions stacked vertically */}
                <div className="flex flex-col items-end gap-1.5 shrink-0 min-w-[100px]">
                  <span className={`text-xs font-mono font-bold leading-none ${
                    isTabungan ? "text-emerald-750" : "text-rose-600"
                  }`}>
                    {isTabungan ? "+" : "-"} {formatIDR(tx.amount)}
                  </span>
                  
                  {hasId && (
                    <div className="flex items-center gap-1 mt-0.5 opacity-60 hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleStartEdit(tx)}
                        className="p-1 rounded-lg text-slate-400 hover:text-emerald-850 hover:bg-emerald-50 transition-all cursor-pointer border border-transparent hover:border-emerald-100"
                        title="Edit Transaksi"
                        id={`edit-tx-btn-${tx.id}`}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => onDeleteTransaction(tx.id!)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-all cursor-pointer border border-transparent hover:border-rose-100"
                        title="Hapus Transaksi"
                        id={`delete-tx-btn-${tx.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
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
