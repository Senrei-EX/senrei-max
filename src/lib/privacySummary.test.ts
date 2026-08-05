import { describe, it, expect } from "vitest";
import { Transaction, TransactionCategory, PaymentMethod } from "../types";
import { buildPrivacySafeSummary, anonymizedMerchantLabel } from "./privacySummary";

const now = Date.now();

let idCounter = 1;

function makeTx(partial: Partial<Transaction> & { amount: number; category: TransactionCategory }): Transaction {
  return {
    id: idCounter++,
    timestamp: now - 86400000,
    amount: partial.amount,
    category: partial.category,
    description: partial.description || "deskripsi rahasia",
    paymentMethod: partial.paymentMethod || PaymentMethod.QRIS,
    source: "manual",
    isFixedExpense: false,
    ...partial,
  };
}

describe("anonymizedMerchantLabel", () => {
  it("memakai merchantCategory bila ada dan bukan Umum", () => {
    const tx = makeTx({
      amount: 18000,
      category: TransactionCategory.Keinginan,
      aiDetails: { merchantCategory: "Kopi & Cemilan" },
    });
    expect(anonymizedMerchantLabel(tx)).toBe("Kopi & Cemilan");
  });

  it("fallback ke label kategori utama saat merchantCategory kosong/Umum", () => {
    const tx = makeTx({ amount: 50000, category: TransactionCategory.Kebutuhan });
    expect(anonymizedMerchantLabel(tx)).toBe("Kebutuhan Pokok");
  });
});

describe("buildPrivacySafeSummary", () => {
  it("tidak pernah membocorkan nama merchant atau deskripsi", () => {
    const txs = [
      makeTx({
        amount: 18000,
        category: TransactionCategory.Keinginan,
        description: "kopi susu bloom tegal",
        aiDetails: { merchant: "Kopi Bloom", merchantCategory: "Kopi & Cemilan" },
      }),
      makeTx({
        amount: 20000,
        category: TransactionCategory.Keinginan,
        description: "kopi susu bloom tegal",
        aiDetails: { merchant: "Kopi Bloom", merchantCategory: "Kopi & Cemilan" },
      }),
      makeTx({
        amount: 95000,
        category: TransactionCategory.Kebutuhan,
        description: "belanja di family mart",
        aiDetails: { merchant: "FamilyMart", merchantCategory: "Belanja Harian" },
      }),
    ];
    const s = buildPrivacySafeSummary(txs, 30);
    const serialized = JSON.stringify(s);
    expect(serialized).not.toContain("bloom");
    expect(serialized).not.toContain("Bloom");
    expect(serialized).not.toContain("family mart");
    expect(serialized).not.toContain("FamilyMart");
    expect(serialized).not.toContain("kopi susu");
    expect(serialized).not.toContain("deskripsi rahasia");
  });

  it("menghitung total, jumlah transaksi, dan rata-rata dengan benar", () => {
    const txs = [
      makeTx({ amount: 10000, category: TransactionCategory.Keinginan }),
      makeTx({ amount: 30000, category: TransactionCategory.Keinginan }),
      makeTx({ amount: 60000, category: TransactionCategory.Kebutuhan }),
    ];
    const s = buildPrivacySafeSummary(txs, 30);
    expect(s.transactionCount).toBe(3);
    expect(s.totals.spent).toBe(100000);
    expect(s.totals.avgPerTx).toBe(33333);
  });

  it("mengabaikan transaksi Tabungan dan di luar window", () => {
    const old = makeTx({ amount: 999999, category: TransactionCategory.Keinginan });
    old.timestamp = now - 400 * 86400000;
    const txs = [
      old,
      makeTx({ amount: 50000, category: TransactionCategory.Tabungan }),
      makeTx({ amount: 25000, category: TransactionCategory.Keinginan }),
    ];
    const s = buildPrivacySafeSummary(txs, 90);
    expect(s.transactionCount).toBe(1);
    expect(s.totals.spent).toBe(25000);
  });

  it("topHabitsAnonymized hanya memuat label kategori dan jumlah merchant sering", () => {
    const txs = [
      makeTx({
        amount: 18000,
        category: TransactionCategory.Keinginan,
        aiDetails: { merchant: "Kopi Bloom", merchantCategory: "Kopi & Cemilan" },
      }),
      makeTx({
        amount: 20000,
        category: TransactionCategory.Keinginan,
        aiDetails: { merchant: "Kopi Bloom", merchantCategory: "Kopi & Cemilan" },
      }),
      makeTx({
        amount: 15000,
        category: TransactionCategory.Keinginan,
        aiDetails: { merchant: "Chatime", merchantCategory: "Kopi & Cemilan" },
      }),
      makeTx({
        amount: 15000,
        category: TransactionCategory.Keinginan,
        aiDetails: { merchant: "Chatime", merchantCategory: "Kopi & Cemilan" },
      }),
      makeTx({
        amount: 5000,
        category: TransactionCategory.Keinginan,
        aiDetails: { merchant: "Warung Sebelah", merchantCategory: "Kopi & Cemilan" },
      }),
    ];
    const s = buildPrivacySafeSummary(txs, 30);
    const kopi = s.topHabitsAnonymized.find((h) => h.merchantCategory === "Kopi & Cemilan");
    expect(kopi).toBeDefined();
    // Hanya 2 merchant yang frekuensinya >= 2x (Bloom & Chatime), Warung Sebelah dilewati
    expect(kopi!.count).toBe(2);
    expect(kopi!.avgAmount).toBe(17000); // (19000 + 15000) / 2
  });

  it("aggregate per kategori dan per metode bayar", () => {
    const txs = [
      makeTx({ amount: 10000, category: TransactionCategory.Keinginan, paymentMethod: PaymentMethod.QRIS }),
      makeTx({ amount: 20000, category: TransactionCategory.Keinginan, paymentMethod: PaymentMethod.QRIS }),
      makeTx({ amount: 50000, category: TransactionCategory.Kebutuhan, paymentMethod: PaymentMethod.Cash }),
    ];
    const s = buildPrivacySafeSummary(txs, 30);
    const jajan = s.byCategory.find((c) => c.category === TransactionCategory.Keinginan);
    expect(jajan?.count).toBe(2);
    expect(jajan?.total).toBe(30000);
    expect(jajan?.avg).toBe(15000);
    const qris = s.paymentMethodMix.find((p) => p.method === PaymentMethod.QRIS);
    expect(qris?.count).toBe(2);
  });
});
