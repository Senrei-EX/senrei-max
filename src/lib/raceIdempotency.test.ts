import "fake-indexeddb/auto";
import { describe, expect, it, beforeEach } from "vitest";
import { db, processAutoSubscriptions } from "./db";
import { learnMerchant } from "./learnedMerchants";

describe("paket 6: idempotensi & race (T10, T11)", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it("auto-post langganan idempoten terhadap pemanggilan konkuren (T10)", async () => {
    const today = new Date();
    await db.subscriptions.add({
      id: "s1",
      name: "Netflix",
      amount: 100000,
      category: "keinginan",
      paymentMethod: "Transfer",
      fundingSource: "BCA",
      billingDay: today.getDate(),
      billingIntervalMonths: 1,
      isActive: true,
      createdAt: Date.now(),
    } as any);

    await Promise.all([
      processAutoSubscriptions(),
      processAutoSubscriptions(),
      processAutoSubscriptions(),
    ]);

    const posted = await db.transactions
      .filter((t: any) => (t.description || "").includes("Langganan Netflix"))
      .count();
    expect(posted).toBe(1);
  });

  it("learnMerchant konkuren tidak kehilangan increment (T11)", async () => {
    await db.learnedMerchants.put({
      token: "kopi bloom",
      merchant: "Kopi Bloom",
      confirmedCount: 5,
      lastUsed: Date.now(),
      raw: "kopi bloom",
      canonical: "Kopi Bloom",
      category: "Kopi & Cemilan",
      channel: "Offline Store",
      hitCount: 5,
      updatedAt: Date.now(),
    } as any);

    await Promise.all([
      learnMerchant("kopi bloom", "Kopi Bloom"),
      learnMerchant("kopi bloom", "Kopi Bloom"),
      learnMerchant("kopi bloom", "Kopi Bloom"),
    ]);

    const lm = await db.learnedMerchants.get("kopi bloom");
    expect(lm && lm.confirmedCount).toBe(8);
    expect(lm && lm.hitCount).toBe(8);
  });
});