import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach } from "vitest";
import { db, computeNonInstallmentBalance } from "./db";

const T = (timestamp: number, partial: any): any => ({ amount: 1000, category: "keinginan", description: "x", timestamp, paymentMethod: "QRIS", source: "manual", ...partial });

describe("paket 10: SSOT outstanding (S8)", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it("menghitung belanja dalam window statement dikurangi pembayaran", () => {
    const billingCycles = { SPayLater: { statementDay: 17, dueDay: 5 } };
    const now = new Date(2026, 5, 19); // 19 Jun 2026 → window 17 Mei – 17 Jun
    const inWindow = new Date(2026, 5, 1).getTime();
    const txs = [
      T(inWindow, { aiDetails: { fundingSource: "SPayLater" }, amount: 50000 }), // dalam window
      T(inWindow, { aiDetails: { fundingSource: "SPayLater" }, amount: 30000 }), // dalam window
      T(inWindow, { isCcPayment: true, paidCardId: "SPayLater", aiDetails: { fundingSource: "BCA" }, amount: 20000 }), // pembayaran → minus
      T(new Date(2026, 4, 10).getTime(), { aiDetails: { fundingSource: "SPayLater" }, amount: 99999 }), // SEBELUM window → diabaikan
      T(inWindow, { isInstallment: true, aiDetails: { fundingSource: "SPayLater" }, amount: 77777 }), // cicilan → diabaikan
      T(inWindow, { aiDetails: { fundingSource: "GoPay" }, amount: 12345 }), // kartu lain → diabaikan
    ];
    expect(computeNonInstallmentBalance("SPayLater", billingCycles, txs, now)).toBe(60000);
  });

  it("konsisten dengan getCardOutstanding (data yang sama dari IndexedDB)", async () => {
    const profile: any = { id: "current", billingCycles: { SPayLater: { statementDay: 17, dueDay: 5 } } };
    await db.userProfile.put(profile);
    // Window statement RIIL hari ini (getCardOutstanding memakai new Date() internal)
    const { getStatementInfo, getCardOutstanding } = await import("./db");
    const info = getStatementInfo("SPayLater", profile.billingCycles, new Date());
    const inWindow = info.start + 1000;
    const beforeWindow = info.start - 1000;
    await db.transactions.bulkAdd([
      T(inWindow, { aiDetails: { fundingSource: "SPayLater" }, amount: 50000 }),
      T(inWindow, { isCcPayment: true, paidCardId: "SPayLater", aiDetails: { fundingSource: "BCA" }, amount: 12000 }),
      T(beforeWindow, { aiDetails: { fundingSource: "SPayLater" }, amount: 99999 }),
    ]);
    const txs = await db.transactions.toArray();
    const sync = computeNonInstallmentBalance("SPayLater", profile.billingCycles, txs, new Date());
    const async = await getCardOutstanding("SPayLater");
    expect(sync).toBe(async);
    expect(sync).toBe(38000);
  });
});