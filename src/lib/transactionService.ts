/**
 * transactionService.ts — Handler transaksi TERPISAH & ATOMIC (P3a)
 *
 * Memisahkan struktur agar debt_payment / cicilan / expense biasa tidak lagi
 * di-handle lewat if-else satu fungsi (prompt P3). Setiap aksi yang menyentuh
 * >1 tabel dibungkus db.transaction('rw', ...) → rollback otomatis kalau gagal.
 *
 * Catatan: debt_balance per-kartu ditambahkan di P3b (installment_plan).
 * Di sini atomicity sudah dijamin untuk tx + subscriptions + aiOverrides + stages.
 */

import { db, syncStagesProgress, createInstallmentPlan } from "./db";
import { Transaction, TransactionCategory, PaymentMethod } from "../types";

interface SaveTxInput {
  id?: number;
  amount: number;
  category: TransactionCategory;
  description: string;
  paymentMethod: PaymentMethod | any;
  stageLink?: string;
  goalLink?: number;
  subCategory?: "cash" | "investasi";
  investmentType?: "reksadana" | "saham" | "obligasi" | "emas";
  isFixedExpense?: boolean;
  isInstallment?: boolean;
  tenor?: number;
  isCcPayment?: boolean;
  paidCardId?: string;
  source?: "manual" | "ai_parsed";
  rawInput?: string;
  aiDetails?: any;
  timestamp?: number;
}

/** Expense biasa (cash/debit/qris/CC/paylater non-cicilan) — 1 row. */
export async function addExpense(txData: SaveTxInput): Promise<void> {
  const finalTimestamp = txData.timestamp || Date.now();
  await db.transaction("rw", [db.transactions, db.subscriptions, db.aiOverrides, db.userProfile, db.stages, db.goals], async () => {
    const newTx: Transaction = {
      ...txData,
      timestamp: finalTimestamp,
      source: txData.source || "manual",
    } as Transaction;
    await db.transactions.add(newTx);

    // Auto-Register Subscription
    const isSubscriptionType = txData.isFixedExpense || txData.aiDetails?.merchantChannel === "Subscription";
    if (isSubscriptionType) {
      const subName = (txData.aiDetails?.item || txData.description).trim();
      const existing = await db.subscriptions.where("name").equalsIgnoreCase(subName).first();
      if (!existing) {
        const txDate = new Date(finalTimestamp);
        const billingDay = Math.max(1, Math.min(28, txDate.getDate()));
        const currentYearMonth = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, "0")}`;
        let fundingSource = txData.aiDetails?.fundingSource || "BCA";
        if (txData.paymentMethod === PaymentMethod.Cash && fundingSource === "BCA") fundingSource = "Cash Wallet";
        else if (txData.paymentMethod === PaymentMethod.BNPL && fundingSource === "BCA") fundingSource = "SPayLater";
        await db.subscriptions.add({
          name: subName,
          amount: txData.amount,
          category: txData.category,
          paymentMethod: txData.paymentMethod,
          fundingSource,
          billingDay,
          isActive: true,
          lastPostedMonth: currentYearMonth,
        });
      }
    }

    await saveAiOverride(txData);
    await syncStagesProgress();
  });
}

/** Cicilan (installment) — explode N bulan + (P3b) entity installment_plan. */
export async function addInstallmentPlan(txData: SaveTxInput): Promise<void> {
  const tenor = txData.tenor || 1;
  const finalTimestamp = txData.timestamp || Date.now();
  await db.transaction("rw", [db.transactions, db.installmentPlans, db.userProfile, db.aiOverrides, db.stages, db.goals], async () => {
    if (tenor > 1) {
      const monthlyAmount = Math.round(txData.amount / tenor);
      const baseDate = new Date(finalTimestamp);
      for (let i = 0; i < tenor; i++) {
        const t = new Date(baseDate.getTime());
        t.setMonth(baseDate.getMonth() + i);
        const newTx: Transaction = {
          ...txData,
          amount: monthlyAmount,
          description: `${txData.description} (Bulan ${i + 1}/${tenor})`,
          timestamp: t.getTime(),
          source: txData.source || "manual",
          isInstallment: true,
          tenor,
          installmentIndex: i + 1,
        } as Transaction;
        await db.transactions.add(newTx);
      }
      // Simpan entity plan (P3b) — debt_balance aggregate otomatis dari tx
      await createInstallmentPlan({
        cardId: txData.aiDetails?.fundingSource || txData.paidCardId || "unknown",
        description: txData.description,
        totalAmount: txData.amount,
        tenor,
        monthlyAmount,
        startDate: finalTimestamp,
        paidCycles: 0,
        status: "active",
        createdAt: Date.now(),
      });
    } else {
      await db.transactions.add({
        ...txData,
        timestamp: finalTimestamp,
        source: txData.source || "manual",
      } as Transaction);
    }

    await saveAiOverride(txData);
    await syncStagesProgress();
  });
}

/** Pelunasan tagihan CC/PayLater (isCcPayment=true, non-installment). */
export async function addDebtPayment(txData: SaveTxInput): Promise<void> {
  const finalTimestamp = txData.timestamp || Date.now();
  await db.transaction("rw", [db.transactions, db.userProfile, db.aiOverrides, db.stages, db.goals], async () => {
    await db.transactions.add({
      ...txData,
      timestamp: finalTimestamp,
      source: txData.source || "manual",
    } as Transaction);
    await saveAiOverride(txData);
    await syncStagesProgress();
  });
}

/** Update transaksi existing (edit). */
export async function updateTransaction(updatedTx: Transaction): Promise<void> {
  await db.transaction("rw", [db.transactions, db.userProfile, db.aiOverrides, db.stages, db.goals], async () => {
    if (updatedTx.id !== undefined) {
      await db.transactions.put(updatedTx);
      await syncStagesProgress();
    }
  });
}

/** Hapus transaksi + rollback efek (stages). Atomic. */
export async function deleteTransaction(id: number): Promise<void> {
  await db.transaction("rw", [db.transactions, db.userProfile, db.aiOverrides, db.stages, db.goals], async () => {
    await db.transactions.delete(id);
    await syncStagesProgress();
  });
}

/** Helper internal: simpan AI override learning. */
async function saveAiOverride(txData: SaveTxInput): Promise<void> {
  if (txData.source === "ai_parsed" && txData.rawInput && txData.rawInput.trim()) {
    const key = txData.rawInput.trim();
    const existing = await db.aiOverrides.get(key);
    await db.aiOverrides.put({
      inputText: key,
      overrides: {
        category: txData.category,
        description: txData.description,
        paymentMethod: txData.paymentMethod,
        stageLink: txData.stageLink,
        subCategory: txData.subCategory,
        investmentType: txData.investmentType,
        isFixedExpense: txData.isFixedExpense,
        amount: txData.amount,
      },
      hitCount: (existing?.hitCount || 0) + 1,
      updatedAt: Date.now(),
    });
  }
}
