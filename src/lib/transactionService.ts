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

import { db, syncStagesProgress, createInstallmentPlan, learnMerchantCorrection } from "./db";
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
  if (!txData.amount || txData.amount <= 0) {
    throw new Error("Nominal transaksi harus lebih dari 0.");
  }
  if (!txData.description || !txData.description.trim()) {
    throw new Error("Deskripsi transaksi tidak boleh kosong.");
  }

  const finalTimestamp = txData.timestamp || Date.now();
  await db.transaction("rw", [db.transactions, db.subscriptions, db.aiOverrides, db.userProfile, db.stages, db.goals, db.installmentPlans, db.merchantCorrections], async () => {
    const newTx: Transaction = {
      ...txData,
      timestamp: finalTimestamp,
      source: txData.source || "manual",
    } as Transaction;
    await db.transactions.add(newTx);

    // Auto-Register Subscription
    const isSubscriptionType = txData.isFixedExpense || txData.aiDetails?.merchantChannel === "Subscription";
    if (isSubscriptionType && !txData.isCcPayment) {
      const subName = (txData.aiDetails?.item || txData.description).trim();
      const existing = await db.subscriptions.where("name").equalsIgnoreCase(subName).first();
      if (!existing) {
        const txDate = new Date(finalTimestamp);
        const billingDay = Math.max(1, Math.min(28, txDate.getDate()));
        const currentYearMonth = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, "0")}`;
        let fundingSource = txData.aiDetails?.fundingSource || "Cash Wallet";
        if (txData.paymentMethod === PaymentMethod.Cash) fundingSource = "Cash Wallet";
        else if (txData.paymentMethod === PaymentMethod.BNPL && fundingSource === "Cash Wallet") fundingSource = "SPayLater";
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

    try {
      await saveAiOverride(txData);
    } catch (e) {
      console.warn("Save AI override failed:", e);
    }
    try {
      await learnHabitMemory(txData);
    } catch (e) {
      console.warn("Learn habit memory failed:", e);
    }
    await syncStagesProgress();
  });
}

/** Cicilan (installment) — explode N bulan + (P3b) entity installment_plan. */
export async function addInstallmentPlan(txData: SaveTxInput): Promise<void> {
  if (!txData.amount || txData.amount <= 0) {
    throw new Error("Nominal cicilan harus lebih dari 0.");
  }
  const tenor = txData.tenor || 1;
  if (tenor < 1 || !Number.isInteger(tenor)) {
    throw new Error("Tenor cicilan harus berupa angka bulat positif.");
  }

  const finalTimestamp = txData.timestamp || Date.now();
  await db.transaction("rw", [db.transactions, db.installmentPlans, db.userProfile, db.aiOverrides, db.stages, db.goals, db.merchantCorrections], async () => {
    if (tenor > 1) {
      // Precise division: Math.floor base monthly + remainder to final cycle
      const baseMonthly = Math.floor(txData.amount / tenor);
      const remainder = txData.amount - (baseMonthly * tenor);
      const baseDate = new Date(finalTimestamp);

      for (let i = 0; i < tenor; i++) {
        // S3: clamp hari agar 31 Jan + 1 bulan = 28/29 Feb, bukan 3 Mar
        const targetMonth = baseDate.getMonth() + i;
        const lastDayOfTarget = new Date(baseDate.getFullYear(), targetMonth + 1, 0).getDate();
        const t = new Date(baseDate.getFullYear(), targetMonth, Math.min(baseDate.getDate(), lastDayOfTarget));
        const cycleAmount = i === tenor - 1 ? baseMonthly + remainder : baseMonthly;
        const newTx: Transaction = {
          ...txData,
          amount: cycleAmount,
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
        monthlyAmount: baseMonthly,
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

    try {
      await saveAiOverride(txData);
    } catch (e) {
      console.warn("Save AI override failed:", e);
    }
    try {
      await learnHabitMemory(txData);
    } catch (e) {
      console.warn("Learn habit memory failed:", e);
    }
    await syncStagesProgress();
  });
}

/** Pelunasan tagihan CC/PayLater (isCcPayment=true, non-installment). */
export async function addDebtPayment(txData: SaveTxInput): Promise<void> {
  if (!txData.amount || txData.amount <= 0) {
    throw new Error("Nominal pelunasan tagihan harus lebih dari 0.");
  }
  if (txData.isCcPayment && !txData.paidCardId?.trim()) {
    throw new Error("Nama kartu/tagihan yang dilunasi wajib ditentukan.");
  }

  const finalTimestamp = txData.timestamp || Date.now();
  await db.transaction("rw", [db.transactions, db.installmentPlans, db.userProfile, db.aiOverrides, db.stages, db.goals, db.merchantCorrections], async () => {
    await db.transactions.add({
      ...txData,
      timestamp: finalTimestamp,
      source: txData.source || "manual",
    } as Transaction);

    // Siklus cicilan: pembayaran yang >= monthlyAmount menutup 1 siklus.
    // Pilih plan aktif dengan paidCycles terkecil (tertua didahulukan).
    if (txData.isCcPayment && txData.paidCardId) {
      const activePlans = await db.installmentPlans
        .where("status")
        .equals("active")
        .filter((p) => p.cardId === txData.paidCardId && (p.paidCycles || 0) < p.tenor)
        .toArray();
      activePlans.sort((a, b) => (a.paidCycles || 0) - (b.paidCycles || 0));
      const plan = activePlans[0];
      if (plan && plan.id && txData.amount >= (plan.monthlyAmount || 0)) {
        const paidCycles = Math.min(plan.tenor, (plan.paidCycles || 0) + 1);
        const status = paidCycles >= plan.tenor ? "completed" : "active";
        await db.installmentPlans.update(plan.id, { paidCycles, status });
      }
    }

    try {
      await saveAiOverride(txData);
    } catch (e) {
      console.warn("Save AI override failed:", e);
    }
    try {
      await learnHabitMemory(txData);
    } catch (e) {
      console.warn("Learn habit memory failed:", e);
    }
    await syncStagesProgress();
  });
}

/**
 * S9: Rekomputasi paidCycles semua plan cicilan sebuah kartu dari sisa transaksi
 * pelunasan yang valid — mirror logika addDebtPayment (1 pembayaran >= monthlyAmount
 * menutup 1 siklus, plan dengan paidCycles terkecil didahulukan). Dipakai saat
 * transaksi pelunasan diedit/dihapus agar progress plan tidak macet.
 */
async function recomputeInstallmentProgress(cardId: string | null | undefined): Promise<void> {
  if (!cardId) return;
  const plans = await db.installmentPlans.filter((p) => p.cardId === cardId).toArray();
  if (plans.length === 0) return;

  for (const plan of plans) {
    plan.paidCycles = 0;
    plan.status = "active";
    await db.installmentPlans.update(plan.id, { paidCycles: 0, status: "active" });
  }

  const payments = await db.transactions
    .filter((t) => t.isCcPayment === true && t.paidCardId === cardId)
    .sortBy("timestamp");

  for (const tx of payments) {
    if (!tx.amount || tx.amount <= 0) continue;
    const candidates = plans
      .filter((p) => tx.amount >= (p.monthlyAmount || 0) && (p.paidCycles || 0) < p.tenor)
      .sort((a, b) => (a.paidCycles || 0) - (b.paidCycles || 0));
    if (candidates.length === 0) continue;
    const plan = candidates[0];
    const paidCycles = Math.min(plan.tenor, (plan.paidCycles || 0) + 1);
    plan.paidCycles = paidCycles;
    plan.status = paidCycles >= plan.tenor ? "completed" : "active";
    await db.installmentPlans.update(plan.id, { paidCycles, status: plan.status });
  }
}

/** Update transaksi existing (edit). */
export async function updateTransaction(updatedTx: Transaction): Promise<void> {
  if (updatedTx.id === undefined) {
    throw new Error("ID transaksi tidak ditemukan untuk melakukan pembaruan.");
  }
  await db.transaction("rw", [db.transactions, db.installmentPlans, db.userProfile, db.aiOverrides, db.stages, db.goals, db.merchantCorrections], async () => {
    const oldTx = await db.transactions.get(updatedTx.id);
    // S2: merge di atas record lama — metadata (billType, isBillPayment,
    // merchantResolution, merchantId, aiDetails, dst.) tidak boleh hilang.
    await db.transactions.put({ ...oldTx, ...updatedTx } as Transaction);
    // S9: rollback/rekomputasi progress cicilan jika pelunasan CC berubah/dihapus
    if (oldTx?.isCcPayment) await recomputeInstallmentProgress(oldTx.paidCardId);
    if (updatedTx.isCcPayment) await recomputeInstallmentProgress(updatedTx.paidCardId);
    try {
      await learnHabitMemory(updatedTx);
    } catch (e) {
      console.warn("Learn habit memory failed:", e);
    }
    await syncStagesProgress();
  });
}

/** Hapus transaksi + rollback efek (stages + progress cicilan). Atomic. */
export async function deleteTransaction(id: number): Promise<void> {
  await db.transaction("rw", [db.transactions, db.installmentPlans, db.userProfile, db.aiOverrides, db.stages, db.goals, db.merchantCorrections], async () => {
    const oldTx = await db.transactions.get(id);
    await db.transactions.delete(id);
    // S9: pembayaran terhapus → siklus plan mundur
    if (oldTx?.isCcPayment) await recomputeInstallmentProgress(oldTx.paidCardId);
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

/** Belajar memori kebiasaan merchant dari nilai yang dikonfirmasi user saat menyimpan. */
async function learnHabitMemory(txData: SaveTxInput): Promise<void> {
  const merchant = (txData.aiDetails?.merchant || "").trim();
  if (!merchant || txData.isCcPayment || txData.category === TransactionCategory.Tabungan) return;
  await learnMerchantCorrection({
    key: merchant.toLowerCase(),
    item: (txData.aiDetails?.item || txData.description || "").trim() || undefined,
    amount: txData.amount,
    paymentMethodDetail: (txData.aiDetails?.paymentMethodDetail || "").trim() || undefined,
    fundingSource: (txData.aiDetails?.fundingSource || "").trim() || undefined,
  });
}
