import { MerchantCategory, MerchantChannel, MerchantEntry } from "./merchantGazetteer";

export interface LearnedMerchant {
  raw: string;
  canonical: string;
  category: MerchantCategory;
  channel: MerchantChannel;
  confirmations: number;
  lastConfirmed: number;
  source: "user_correction" | "ai_high_confidence";
}

const LEARNED_KEY = "senrei_learned_merchants";
let inMemoryStore: LearnedMerchant[] = [];

export function getLearnedMerchants(): LearnedMerchant[] {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const data = localStorage.getItem(LEARNED_KEY);
      return data ? JSON.parse(data) : [];
    } catch (_) {
      return inMemoryStore;
    }
  }
  return inMemoryStore;
}

export function learnMerchant(
  raw: string,
  canonical: string,
  category: MerchantCategory,
  channel: MerchantChannel,
  source: "user_correction" | "ai_high_confidence" = "user_correction"
): void {
  if (!raw || !canonical) return;

  const learned = getLearnedMerchants();
  const existing = learned.find(m => m.raw.toLowerCase() === raw.toLowerCase());

  if (existing) {
    existing.confirmations++;
    existing.lastConfirmed = Date.now();
    if (source === "user_correction") existing.source = "user_correction";
  } else {
    learned.push({
      raw,
      canonical,
      category,
      channel,
      confirmations: 1,
      lastConfirmed: Date.now(),
      source,
    });
  }

  inMemoryStore = learned;
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      localStorage.setItem(LEARNED_KEY, JSON.stringify(learned));
    } catch (_) { /* ignore */ }
  }
}

export function promoteLearnedMerchants(): MerchantEntry[] {
  const learned = getLearnedMerchants();
  return learned
    .filter(m => m.confirmations >= 3 && m.source === "user_correction")
    .map(m => ({
      id: `learned-${m.raw.toLowerCase().replace(/\s+/g, "_")}`,
      canonicalName: m.canonical,
      aliases: [m.raw.toLowerCase()],
      category: m.category,
      channel: m.channel,
      priority: 110,
      source: "learned",
      lastSeen: m.lastConfirmed,
      confirmedCount: m.confirmations,
    }));
}
