import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach } from "vitest";
import { db, createInstallmentPlan } from "./db";
import { addDebtPayment, updateTransaction, deleteTransaction } from "./transactionService";

describe("paket 8: rollback progress cicilan saat pelunasan diedit/dihapus (S9)", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  async function seedPlan(): Promise<number> {
    return createInstallmentPlan({
      cardId: "SPayLater",
      name: "HP 12x",
      monthlyAmount: 300000,
      tenor: 12,
      totalAmount: 3600000,
      status: "active",
      paidCycles: 0,
      createdAt: Date.now(),
    } as any);
  }

  it("hapus transaksi pelunasan mengembalikan paidCycles (1 → 0)", async () => {
    const planId = await seedPlan();

    await addDebtPayment({
      description: "Bayar Tagihan SPayLater",
      amount: 300000,
      category: "kebutuhan",
      paymentMethod: "Transfer",
      isCcPayment: true,
      paidCardId: "SPayLater",
      timestamp: Date.now(),
      source: "manual",
    } as any);

    let plan = await db.installmentPlans.get(planId);
    expect(plan && plan.paidCycles).toBe(1);

    const tx = await db.transactions
      .filter((t: any) => t.isCcPayment === true)
      .first();
    await deleteTransaction(tx!.id!);

    plan = await db.installmentPlans.get(planId);
    expect(plan && plan.paidCycles).toBe(0);
    expect(plan && plan.status).toBe("active");
  });

  it("edit nominal pelunasan di bawah monthlyAmount mengembalikan paidCycles", async () => {
    const planId = await seedPlan();

    await addDebtPayment({
      description: "Bayar Tagihan SPayLater",
      amount: 500000,
      category: "kebutuhan",
      paymentMethod: "Transfer",
      isCcPayment: true,
      paidCardId: "SPayLater",
      timestamp: Date.now(),
      source: "manual",
    } as any);

    let plan = await db.installmentPlans.get(planId);
    expect(plan && plan.paidCycles).toBe(1);

    const tx = await db.transactions
      .filter((t: any) => t.isCcPayment === true)
      .first();
    await updateTransaction({ ...tx, amount: 100000 } as any);

    plan = await db.installmentPlans.get(planId);
    expect(plan && plan.paidCycles).toBe(0);
  });

  it("dari completed kembali aktif setelah pelunasan terakhir dihapus", async () => {
    await db.installmentPlans.add({
      id: 99,
      cardId: "SPayLater",
      name: "HP 3x",
      monthlyAmount: 300000,
      tenor: 3,
      totalAmount: 900000,
      status: "completed",
      paidCycles: 3,
      createdAt: Date.now(),
    } as any);

    for (let i = 0; i < 3; i++) {
      await addDebtPayment({
        description: `Bayar Tagihan SPayLater #${i}`,
        amount: 300000,
        category: "kebutuhan",
        paymentMethod: "Transfer",
        isCcPayment: true,
        paidCardId: "SPayLater",
        timestamp: Date.now() - (2 - i) * 86400000,
        source: "manual",
      } as any);
    }

    const txs = await db.transactions
      .filter((t: any) => t.isCcPayment === true)
      .sortBy("timestamp");

    await deleteTransaction(txs[2].id!);
    let plan = await db.installmentPlans.get(99);
    expect(plan && plan.paidCycles).toBe(2);
    expect(plan && plan.status).toBe("active");

    await deleteTransaction(txs[1].id!);
    plan = await db.installmentPlans.get(99);
    expect(plan && plan.paidCycles).toBe(1);
  });
});