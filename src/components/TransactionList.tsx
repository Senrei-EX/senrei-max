import React, { useState } from "react";
import { Transaction, TransactionCategory, PaymentMethod } from "../types";
import { Wallet, ShoppingBag, PiggyBank, Trash2, Pencil, Calendar, X, Check, AlertCircle } from "lucide-react";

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

  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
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

    onUpdateTransaction(updatedTx);
    setEditingTx(null);
  };

  // Sort by timestamp descending (newest first)
  const sortedTxs = [...transactions].sort((a, b) => b.timestamp - a.timestamp);

  return (
    <div className="p-5 bg-slate-900/40 rounded-3xl border border-slate-800/80 backdrop-blur-md relative">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-display text-lg font-bold text-slate-100 tracking-tight flex items-center gap-1.5">
            Riwayat Transaksi
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Daftar pengeluaran dan tabungan yang telah tercatat
          </p>
        </div>
        <span className="text-[10px] uppercase font-bold tracking-wider font-mono text-slate-500 bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800">
          Total: {sortedTxs.length}
        </span>
      </div>

      {sortedTxs.length === 0 ? (
        <div className="text-center py-8 bg-slate-950/20 rounded-2xl border border-slate-800/40 border-dashed">
          <Calendar className="h-8 w-8 text-slate-600 mx-auto mb-2.5" />
          <p className="text-xs text-slate-400">Belum ada transaksi tercatat bulan ini.</p>
          <p className="text-[10px] text-slate-600 mt-0.5 font-sans">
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
                className="flex items-center justify-between p-3 rounded-2xl bg-slate-950/20 border border-slate-800/60 hover:bg-slate-950/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Category icon */}
                  <div className={`p-2.5 rounded-xl shrink-0 ${
                    tx.category === TransactionCategory.Kebutuhan
                      ? "bg-amber-500/10 text-amber-400"
                      : tx.category === TransactionCategory.Keinginan
                      ? "bg-rose-500/10 text-rose-400"
                      : "bg-teal-500/10 text-teal-400"
                  }`}>
                    {tx.category === TransactionCategory.Kebutuhan ? (
                      <Wallet className="h-4 w-4" />
                    ) : tx.category === TransactionCategory.Keinginan ? (
                      <ShoppingBag className="h-4 w-4" />
                    ) : (
                      <PiggyBank className="h-4 w-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-100 truncate">{tx.description}</p>
                    {tx.aiDetails && (
                      <div className="flex flex-wrap items-center gap-1 mt-1 text-[8.5px] text-slate-400 font-sans">
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-800/80 text-teal-400 font-bold tracking-tight uppercase">
                          {tx.aiDetails.activity}
                        </span>
                        {tx.aiDetails.item && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-800/80 text-slate-300 font-medium truncate max-w-[110px]">
                            {tx.aiDetails.item}
                          </span>
                        )}
                        {tx.aiDetails.location && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-800/80 text-cyan-400 font-medium truncate max-w-[100px]" title={tx.aiDetails.location}>
                            📍 {tx.aiDetails.location}
                          </span>
                        )}
                        {tx.aiDetails.paymentMethodDetail && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-800/80 text-amber-400 font-bold tracking-tight">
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
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-800/80 text-emerald-400 font-medium truncate max-w-[100px]" title={tx.aiDetails.fundingSource}>
                            💼 {tx.aiDetails.fundingSource}
                          </span>
                        )}
                        {tx.aiDetails.merchantChannel && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-800/80 text-fuchsia-400 font-medium">
                            {tx.aiDetails.merchantChannel === "Offline Store" ? "🏪 Offline" : tx.aiDetails.merchantChannel === "Online Store" ? "🌐 Online" : tx.aiDetails.merchantChannel === "Marketplace" ? "🛍️ Market" : "🔁 Subs"}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-[9px] text-slate-500 uppercase font-mono tracking-wider">
                        {tx.paymentMethod}
                      </span>
                      <span className="text-slate-700 text-[10px]">•</span>
                      <span className="text-[9px] text-slate-400 font-mono">
                        {formatDate(tx.timestamp)}
                      </span>
                      {isTabungan && tx.stageLink && (
                        <>
                          <span className="text-slate-700 text-[10px]">•</span>
                          <span className="text-[9px] text-teal-400 font-semibold uppercase tracking-wider bg-teal-500/5 px-1.5 py-0.2 rounded border border-teal-500/10 truncate max-w-[90px]">
                            {tx.stageLink.replace("_", " ")}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className={`text-xs font-mono font-bold mr-1.5 ${
                    isTabungan ? "text-teal-400" : "text-rose-400"
                  }`}>
                    {isTabungan ? "+" : "-"} {formatIDR(tx.amount)}
                  </span>
                  {hasId && (
                    <>
                      <button
                        onClick={() => handleStartEdit(tx)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-teal-400 hover:bg-teal-500/10 transition-all cursor-pointer"
                        title="Edit Transaksi"
                        id={`edit-tx-btn-${tx.id}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteTransaction(tx.id!)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                        title="Hapus Transaksi"
                        id={`delete-tx-btn-${tx.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* EDIT MODAL DIALOG */}
      {editingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800/85 rounded-3xl p-5 space-y-4 shadow-2xl relative animate-scaleIn">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-xs font-mono font-bold text-teal-400 uppercase tracking-widest flex items-center gap-1.5">
                <Pencil className="h-4 w-4 text-teal-400" /> Edit Catatan Transaksi
              </h3>
              <button
                onClick={() => setEditingTx(null)}
                className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
              {/* Description */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Deskripsi</label>
                <input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full text-xs rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
                />
              </div>

              {/* Amount */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Jumlah (IDR)</label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-500 font-mono">Rp</span>
                  <input
                    type="number"
                    value={editAmount}
                    onChange={(e) => setEditAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full text-xs rounded-xl bg-slate-950 border border-slate-800 pl-8 pr-3 py-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-mono font-semibold"
                  />
                </div>
              </div>

              {/* Category */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Kategori</label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as TransactionCategory)}
                  className="w-full text-xs rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
                >
                  <option value={TransactionCategory.Kebutuhan}>Kebutuhan (50%)</option>
                  <option value={TransactionCategory.Keinginan}>Keinginan (30%)</option>
                  <option value={TransactionCategory.Tabungan}>Tabungan (20%)</option>
                </select>
              </div>

              {/* Conditional Saving link if Tabungan selected */}
              {editCategory === TransactionCategory.Tabungan && (
                <div className="p-3 bg-slate-950/60 rounded-2xl border border-slate-850 space-y-3 animate-slideDown">
                  <div className="space-y-1">
                    <label className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Hubungkan ke Tahap Tangga</label>
                    <select
                      value={editStageLink}
                      onChange={(e) => setEditStageLink(e.target.value)}
                      className="w-full text-xs rounded-lg bg-slate-900 border border-slate-800 p-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
                    >
                      <option value="dana_darurat">Tahap 1: Dana Darurat</option>
                      <option value="tempat_tinggal">Tahap 2: Tempat Tinggal</option>
                      <option value="dana_anak">Tahap 3: Dana Masa Depan Anak</option>
                      <option value="dana_pensiun">Tahap 4: Dana Pensiun</option>
                    </select>
                  </div>

                  {/* Funding Type selector (Only if not Emergency Fund) */}
                  {editStageLink === "dana_darurat" ? (
                    <div className="flex items-start gap-1.5 text-[9px] text-amber-400 bg-amber-500/5 p-2 rounded-lg border border-amber-500/10">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>Aturan Senrei: Dana Darurat WAJIB berupa cash likuid (tidak boleh investasi).</span>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Instrumen Menabung</label>
                      <select
                        value={editSubCategory}
                        onChange={(e) => setEditSubCategory(e.target.value as any)}
                        className="w-full text-xs rounded-lg bg-slate-900 border border-slate-800 p-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
                      >
                        <option value="cash">Tabungan Cash / Saldo Bank</option>
                        <option value="investasi">Portofolio Investasi (Saham/Emas/Reksadana/dst)</option>
                      </select>
                    </div>
                  )}

                  {/* Investment Type Selector if Instrument is Investasi */}
                  {editStageLink !== "dana_darurat" && editSubCategory === "investasi" && (
                    <div className="space-y-1 animate-slideDown">
                      <label className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Jenis Instrumen</label>
                      <select
                        value={editInvestmentType || "reksadana"}
                        onChange={(e) => setEditInvestmentType(e.target.value as any)}
                        className="w-full text-xs rounded-lg bg-slate-900 border border-slate-800 p-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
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
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Cara Bayar</label>
                <select
                  value={editPaymentMethod}
                  onChange={(e) => setEditPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full text-xs rounded-xl bg-slate-950 border border-slate-800 p-2.5 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-medium"
                >
                  <option value={PaymentMethod.QRIS}>📱 QRIS Scan</option>
                  <option value={PaymentMethod.EWallet}>📲 E-Wallet</option>
                  <option value={PaymentMethod.Cash}>💵 Cash / Tunai</option>
                  <option value={PaymentMethod.Transfer}>🏦 Bank Transfer</option>
                  <option value={PaymentMethod.BNPL}>💸 PayLater / BNPL</option>
                  <option value={PaymentMethod.Pinjol}>⏳ Pinjol / Cicilan</option>
                </select>
              </div>

              {/* Transaction Date */}
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Tanggal & Waktu</label>
                <input
                  type="datetime-local"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full text-xs rounded-xl bg-slate-950 border border-slate-800 p-2 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500 font-mono font-medium cursor-pointer"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="flex-1 h-10 rounded-xl bg-slate-950 text-slate-400 hover:text-slate-200 border border-slate-850 font-bold text-xs transition-all cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 h-10 rounded-xl bg-teal-500 text-slate-950 font-bold text-xs hover:bg-teal-400 transition-all cursor-pointer flex items-center justify-center gap-1.5"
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
