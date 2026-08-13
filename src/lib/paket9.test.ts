import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach } from "vitest";
import { db, syncStagesProgress, learnMerchantCorrection, getStatementInfo, createInstallmentPlan } from "./db";
import { addInstallmentPlan } from "./transactionService";

describe("paket 9: domain/data (S1, S3, S4, S5)", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await db.userProfile.put({
      id: "current",
      name: "Tester",
      incomeMonthly: 10000000,
      maritalStatus: "married_with_kids",
      cycleStartDay: 25,
      isOnboarded: true,
    } as any);
  });

  it("S1: simpanan awal goal tetap dihitung setelah syncStagesProgress", async () => {
    const goalId = await db.goals.add({
      name: "Liburan",
      targetAmount: 1000000,
      currentAmount: 50000,
      status: "active",
    } as any);

    await db.transactions.add({
      amount: 50000,
      category: "tabungan",
      subCategory: "cash",
      description: "Nabung awal: Liburan",
      goalLink: goalId,
      timestamp: Date.now(),
      paymentMethod: "transfer",
      source: "manual",
    } as any);

    await syncStagesProgress();

    const goal = await db.goals.get(goalId);
    expect(goal && goal.currentAmount).toBe(50000);
  });

  it("S3: statementDay 31 tidak melompat bulan (Februari 30 hari)", () => {
    const info = getStatementInfo("SPayLater", { SPayLater: { statementDay: 31, dueDay: 25 } }, new Date(2026, 1, 20));
    const start = new Date(info.start);
    const end = new Date(info.end);
    // statement 31 Januari (clamp 31) → 31 Feb (clamp 28)
    expect(start.getMonth()).toBe(0);
    expect(start.getDate()).toBe(31);
    expect(end.getMonth()).toBe(1);
    expect(end.getDate()).toBe(28);
  });

  it("S3: cicilan 31 Jan + 2 bulan = 28 Feb & 31 Mar (bukan 3 Mar)", async () => {
    await addInstallmentPlan({
      description: "HP",
      amount: 900000,
      tenor: 3,
      timestamp: new Date(2026, 0, 31).getTime(),
      category: "kebutuhan",
      paymentMethod: "BNPL",
      aiDetails: { fundingSource: "SPayLater" },
      source: "manual",
    } as any);

    const txs = await db.transactions.filter((t: any) => t.isInstallment === true).sortBy("timestamp");
    expect(txs.length).toBe(3);
    const feb = new Date(txs[1].timestamp);
    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBe(28);
    const mar = new Date(txs[2].timestamp);
    expect(mar.getMonth()).toBe(2);
    expect(mar.getDate()).toBe(31);
  });

  it("S4: learnMerchantCorrection tidak menimpa nilai lama saat field undefined", async () => {
    await db.merchantCorrections.put({
      key: "kopi bloom",
      item: "Kopi Susu",
      itemCount: 3,
      amount: 25000,
      amountCount: 2,
      correctedCount: 5,
      updatedAt: Date.now(),
    } as any);

    await learnMerchantCorrection({ key: "kopi bloom", amount: 27000 });

    const mc = await db.merchantCorrections.get("kopi bloom");
    expect(mc && mc.item).toBe("Kopi Susu");
    expect(mc && mc.itemCount).toBe(3);
    expect(mc && mc.amount).toBe(27000);
    expect(mc && mc.amountCount).toBe(1);

    await learnMerchantCorrection({ key: "kopi bloom", amount: 27000 });
    const mc2 = await db.merchantCorrections.get("kopi bloom");
    expect(mc2 && mc2.amountCount).toBe(2);
    expect(mc2 && mc2.itemCount).toBe(3);
  });

  it("S5: tabungan investasi di dana_darurat masuk investmentContribution, bukan cash", async () => {
    await db.transactions.add({
      amount: 1000000,
      category: "tabungan",
      subCategory: "investasi",
      stageLink: "dana_darurat",
      description: "Reksadana",
      timestamp: Date.now(),
      paymentMethod: "transfer",
      source: "manual",
    } as any);

    await syncStagesProgress();

    const stage = await db.stages.get("dana_darurat");
    expect(stage && stage.fundingSources.cashContribution).toBe(0);
    expect(stage && stage.fundingSources.investmentContribution).toBe(1000000);
    expect(stage && stage.currentAmount).toBeGreaterThanOrEqual(1000000);
  });
});