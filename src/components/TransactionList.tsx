import React, { useState } from "react";
import { motion } from "framer-motion";
import { triggerHaptic } from "../lib/haptics";
import { Transaction, TransactionCategory } from "../types";
import { Wallet, PiggyBank, Trash2, Pencil, Calendar, ChevronDown } from "lucide-react";
import { confirmAsync } from "./ui/Toast";
import { formatIDR } from "../lib/formatters";
import { getMerchantChannelMeta, getCategoryBadgeStyle } from "../lib/categoryLabels";

interface TransactionListProps {
  transactions: Transaction[];
  onDeleteTransaction: (id: number) => void;
  onEditTransaction?: (transaction: Transaction) => void;
  selectedDate?: number;
  onResetToToday?: () => void;
  onAddTransaction?: (timestamp: number) => void;
  onQuickDeposit?: (stageId: string) => void;
}

export default function TransactionList({ transactions, onDeleteTransaction, onEditTransaction, selectedDate, onResetToToday, onAddTransaction, onQuickDeposit }: TransactionListProps) {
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

  const today = new Date();
  const todayLocal = today.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const yesterdayLocal = yesterday.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

  const selectedDateObj = selectedDate != null ? new Date(selectedDate) : null;
  const effectiveDate = selectedDateObj ?? today;
  const filteredTxs = transactions
    .filter(tx => {
      const d = new Date(tx.timestamp);
      return d.getFullYear() === effectiveDate.getFullYear() && d.getMonth() === effectiveDate.getMonth() && d.getDate() === effectiveDate.getDate();
    })
    .sort((a, b) => b.timestamp - a.timestamp);

  const isCustomDay = selectedDate != null;

  const dayTotal = filteredTxs.reduce((sum, tx) => sum + (tx.amount || 0), 0);

  let dateLabel: string;
  const targetLocal = effectiveDate.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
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
                  const ts = new Date(effectiveDate.getFullYear(), effectiveDate.getMonth(), effectiveDate.getDate(), 12, 0, 0, 0).getTime();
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
                          } else if (info.offset.x > 60 && hasId) {
                            triggerHaptic("medium");
                            onEditTransaction?.(tx);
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
                                onEditTransaction?.(tx);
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
    </div>
  );
}
