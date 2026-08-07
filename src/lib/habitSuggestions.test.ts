import { describe, expect, it } from "vitest";
import { Transaction, TransactionCategory, PaymentMethod } from "../types";
import { merchantHabitKey, getMerchantHabit, resolveDescriptionWithHabit } from "./habitSuggestions";

function tx(partial: Partial<Transaction> & { timestamp: number }): Transaction {
  return {
    id: 1,
    amount: 0,
    category: TransactionCategory.Keinginan,
    paymentMethod: PaymentMethod.QRIS,
    description: "",
    ...partial,
  } as Transaction;
}

const now = Date.now();
const day = 86400000;

const bloomTxs: Transaction[] = [
  tx({ timestamp: now - 1 * day, amount: 18000, description: "kopi susu bloom", aiDetails: { merchant: "Bloom", paymentMethodDetail: "QRIS", fundingSource: "BCA" } }),
  tx({ timestamp: now - 3 * day, amount: 18000, description: "kopi susu bloom", aiDetails: { merchant: "Bloom", paymentMethodDetail: "QRIS", fundingSource: "BCA" } }),
  tx({ timestamp: now - 5 * day, amount: 22000, description: "kopi susu bloom besar", aiDetails: { merchant: "Bloom", paymentMethodDetail: "QRIS", fundingSource: "BCA" } }),
  tx({ timestamp: now - 8 * day, amount: 18000, description: "kopi susu bloom", aiDetails: { merchant: "Bloom", paymentMethodDetail: "Cash", fundingSource: "Cash Wallet" } }),
];

describe("habitSuggestions", () => {
  it("kunci habit dari merchant canonical, tabungan dikecualikan", () => {
    expect(merchantHabitKey(tx({ timestamp: now, aiDetails: { merchant: "Bloom" } }))).toBe("bloom");
    expect(merchantHabitKey(tx({ timestamp: now, aiDetails: { merchant: "Bloom" }, category: TransactionCategory.Tabungan }))).toBeNull();
    expect(merchantHabitKey(tx({ timestamp: now }))).toBeNull();
  });

  it("frekuensi, nominal paling sering (kelompok 100), mode cara bayar & funding", () => {
    const habit = getMerchantHabit(bloomTxs, "bloom");
    expect(habit).not.toBeNull();
    expect(habit!.count).toBe(4);
    expect(habit!.typicalAmount).toBe(18000);
    expect(habit!.paymentMethodDetail).toBe("QRIS");
    expect(habit!.fundingSource).toBe("BCA");
    expect(habit!.lastTimestamp).toBe(now - 1 * day);
  });

  it("butuh minimal 2 kemunculan dalam 90 hari", () => {
    expect(getMerchantHabit(bloomTxs.slice(0, 1), "bloom")).toBeNull();
    expect(getMerchantHabit([tx({ timestamp: now - 100 * day, amount: 18000, aiDetails: { merchant: "Bloom" } })], "bloom")).toBeNull();
  });

  it("transaksi di luar window diabaikan", () => {
    const mixed = [
      ...bloomTxs,
      tx({ timestamp: now - 120 * day, amount: 15000, aiDetails: { merchant: "Bloom" } }),
    ];
    expect(getMerchantHabit(mixed, "bloom")!.count).toBe(4);
  });

  it("merchant berbeda tidak match", () => {
    expect(getMerchantHabit(bloomTxs, "family mart")).toBeNull();
  });

  it("typicalItem = menu paling sering dari aiDetails.item", () => {
    const txs = [
      tx({ timestamp: now - 1 * day, amount: 18000, aiDetails: { merchant: "Bloom", item: "Kopi Susu" } }),
      tx({ timestamp: now - 2 * day, amount: 18000, aiDetails: { merchant: "Bloom", item: "Kopi Susu" } }),
      tx({ timestamp: now - 3 * day, amount: 22000, aiDetails: { merchant: "Bloom", item: "Kopi Susu Besar" } }),
    ];
    const habit = getMerchantHabit(txs, "bloom");
    expect(habit!.typicalItem).toBe("Kopi Susu");
  });

  it("typicalItem fallback ke deskripsi bila aiDetails.item kosong", () => {
    const txs = [
      tx({ timestamp: now - 1 * day, amount: 18000, description: "kopi susu bloom", aiDetails: { merchant: "Bloom" } }),
      tx({ timestamp: now - 2 * day, amount: 18000, description: "kopi susu bloom", aiDetails: { merchant: "Bloom" } }),
    ];
    expect(getMerchantHabit(txs, "bloom")!.typicalItem).toBe("kopi susu bloom");
  });
});

describe("resolveDescriptionWithHabit", () => {
  it("deskripsi parse cuma nama merchant → ganti dengan menu tipikal", () => {
    expect(resolveDescriptionWithHabit("Bloom", "Bloom", "Kopi Susu")).toBe("Kopi Susu");
    expect(resolveDescriptionWithHabit("bloom", "Bloom", "Kopi Susu")).toBe("Kopi Susu");
  });

  it("deskripsi parse sudah menu eksplisit → tetap dipakai", () => {
    expect(resolveDescriptionWithHabit("Kopi Susu", "Bloom", "Kopi Susu Besar")).toBe("Kopi Susu");
    expect(resolveDescriptionWithHabit("Kopi Susu Besar", "Bloom", "Kopi Susu")).toBe("Kopi Susu Besar");
  });

  it("tanpa merchant atau tanpa menu tipikal → deskripsi parse", () => {
    expect(resolveDescriptionWithHabit("Bloom", "Bloom", undefined)).toBe("Bloom");
    expect(resolveDescriptionWithHabit("Jajan", null, "Kopi Susu")).toBe("Jajan");
  });
});

describe("self-learning dari koreksi (memori merchant)", () => {
  const corr = (partial: any) => ({
    key: "bloom",
    correctedCount: 1,
    updatedAt: now,
    ...partial,
  });

  it("nilai koreksi user menimpa mode riwayat (menu, nominal, cara bayar, funding)", () => {
    const corrections = new Map([["bloom", corr({ item: "Kopi Susu Besar", amount: 25000, paymentMethodDetail: "Cash", fundingSource: "Cash Wallet" })]]);
    const habit = getMerchantHabit(bloomTxs, "bloom", 90, 2, corrections);
    expect(habit!.typicalItem).toBe("Kopi Susu Besar");
    expect(habit!.typicalAmount).toBe(25000);
    expect(habit!.paymentMethodDetail).toBe("Cash");
    expect(habit!.fundingSource).toBe("Cash Wallet");
    expect(habit!.correctionCount).toBe(1);
  });

  it("tanpa koreksi → tetap mode riwayat", () => {
    const habit = getMerchantHabit(bloomTxs, "bloom", 90, 2, new Map());
    expect(habit!.typicalItem).toBe("kopi susu bloom");
    expect(habit!.typicalAmount).toBe(18000);
    expect(habit!.paymentMethodDetail).toBe("QRIS");
  });

  it("koreksi hanya mempengaruhi merchant yang bersangkutan", () => {
    const corrections = new Map([["bloom", corr({ item: "Kopi Susu Besar" })]]);
    expect(getMerchantHabit(bloomTxs, "family mart", 90, 2, corrections)).toBeNull();
  });
});
