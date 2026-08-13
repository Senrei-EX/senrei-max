import { MerchantCategory, MerchantChannel, MerchantEntry } from "./merchantGazetteer";
import { db, LearnedMerchant as DbLearnedMerchant } from "./db";

export interface LearnedMerchant {
  raw: string;
  canonical: string;
  category: MerchantCategory;
  channel: MerchantChannel;
  confirmations: number;
  lastConfirmed: number;
  source: "user_correction" | "ai_high_confidence";
}

const LEGACY_LOCALSTORAGE_KEY = "senrei_learned_merchants";
let inMemoryCache: LearnedMerchant[] = [];
let isInitialized = false;

/** Synchronous getter for fast client-side local parser */
export function getLearnedMerchantsSync(): LearnedMerchant[] {
  if (!isInitialized) {
    initLearnedMerchants().catch(() => {});
  }
  return inMemoryCache;
}

/** Legacy signature compatibility */
export function getLearnedMerchants(): LearnedMerchant[] {
  return getLearnedMerchantsSync();
}

/** Asynchronous getter fetching directly from IndexedDB SSOT */
export async function getLearnedMerchantsAsync(): Promise<LearnedMerchant[]> {
  try {
    const list = await db.learnedMerchants.toArray();
    inMemoryCache = list.map(item => ({
      raw: item.raw || item.token,
      canonical: item.canonical || item.token,
      category: (item.category as MerchantCategory) || "Umum",
      channel: (item.channel as MerchantChannel) || "Offline Store",
      confirmations: item.hitCount || 1,
      lastConfirmed: item.updatedAt || Date.now(),
      source: "user_correction",
    }));
    isInitialized = true;
    return inMemoryCache;
  } catch {
    return inMemoryCache;
  }
}

/** Initialize store, migrate legacy localStorage, and populate in-memory cache */
export async function initLearnedMerchants(): Promise<void> {
  if (isInitialized) return;

  try {
    // 1. Auto-Migrate Legacy localStorage Data if present
    if (typeof window !== "undefined" && window.localStorage) {
      const legacyRaw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
      if (legacyRaw) {
        try {
          const legacyItems: LearnedMerchant[] = JSON.parse(legacyRaw);
          if (Array.isArray(legacyItems) && legacyItems.length > 0) {
            for (const item of legacyItems) {
              const key = item.raw.toLowerCase().trim();
              if (key) {
                const existing = await db.learnedMerchants.get(key);
                if (!existing) {
                  await db.learnedMerchants.put({
                    token: key,
                    merchant: item.canonical,
                    confirmedCount: item.confirmations || 1,
                    lastUsed: item.lastConfirmed || Date.now(),
                    raw: item.raw,
                    canonical: item.canonical,
                    category: item.category || "Umum",
                    channel: item.channel || "Offline Store",
                    hitCount: item.confirmations || 1,
                    updatedAt: item.lastConfirmed || Date.now(),
                  });
                }
              }
            }
          }
          localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
          console.log("[LearnedMerchants SSOT] Migrated legacy localStorage merchants to IndexedDB.");
        } catch (_) { /* ignore legacy parse error */ }
      }
    }

    // 2. Populate In-Memory Cache from IndexedDB
    await getLearnedMerchantsAsync();
  } catch (err) {
    console.error("[LearnedMerchants SSOT] Sync failed:", err);
  }
}

/** Explicitly learn or increment a merchant entry */
export async function learnMerchant(
  rawInput: string,
  canonicalClean: string,
  category: MerchantCategory = "Umum",
  channel: MerchantChannel = "Offline Store",
  source: "user_correction" | "ai_high_confidence" = "user_correction"
): Promise<void> {
  const key = rawInput.toLowerCase().trim();
  if (!key || !canonicalClean) return;

  // 1. Update In-Memory Cache
  const idx = inMemoryCache.findIndex(m => m.raw.toLowerCase().trim() === key);
  if (idx >= 0) {
    inMemoryCache[idx].canonical = canonicalClean;
    inMemoryCache[idx].category = category;
    inMemoryCache[idx].channel = channel;
    inMemoryCache[idx].confirmations += 1;
    inMemoryCache[idx].lastConfirmed = Date.now();
    inMemoryCache[idx].source = source;
  } else {
    inMemoryCache.push({
      raw: key,
      canonical: canonicalClean,
      category,
      channel,
      confirmations: 1,
      lastConfirmed: Date.now(),
      source,
    });
  }

  // 2. Persist to Dexie IndexedDB SSOT
  // T11: baca-tulis ATOMIK dalam satu transaksi rw agar pemanggilan konkuren
  // tidak kehilangan increment (lost-update) pada confirmedCount/hitCount.
  try {
    await db.transaction("rw", [db.learnedMerchants], async () => {
      const existingDb = await db.learnedMerchants.get(key);
      if (existingDb) {
        await db.learnedMerchants.update(key, {
          merchant: canonicalClean,
          confirmedCount: (existingDb.confirmedCount || 0) + 1,
          lastUsed: Date.now(),
          canonical: canonicalClean,
          category,
          channel,
          hitCount: (existingDb.hitCount || 0) + 1,
          updatedAt: Date.now(),
        });
      } else {
        await db.learnedMerchants.put({
          token: key,
          merchant: canonicalClean,
          confirmedCount: 1,
          lastUsed: Date.now(),
          raw: key,
          canonical: canonicalClean,
          category,
          channel,
          hitCount: 1,
          updatedAt: Date.now(),
        });
      }
    });
  } catch (err) {
    console.error("[LearnedMerchants SSOT] Failed to persist merchant to IndexedDB:", err);
  }
}

export function promoteLearnedMerchants(): MerchantEntry[] {
  const learned = getLearnedMerchantsSync();
  return learned
    .filter(m => m.confirmations >= 3 && m.source === "user_correction")
    .map(m => ({
      id: `learned-${m.raw.toLowerCase().replace(/\s+/g, "_")}`,
      canonicalName: m.canonical,
      aliases: [m.raw],
      category: m.category,
      channel: m.channel,
      priority: 100,
      source: "learned" as const,
    }));
}
