import { ReasonedField } from "./types";

export interface SubscriptionResult {
  isSubscription: ReasonedField<boolean>;
}

export function detectSubscription(
  textLower: string,
  userSubs: Array<{ name: string; isActive?: boolean }> = []
): SubscriptionResult {
  // Check active user subscriptions first
  for (const sub of userSubs) {
    if (sub.name && sub.isActive !== false && textLower.includes(sub.name.toLowerCase())) {
      return {
        isSubscription: {
          value: true,
          reason: `Terdeteksi langganan aktif terdaftar: "${sub.name}"`,
          confidence: 1.0,
        },
      };
    }
  }

  // Fallback regex detection
  const isSubKw = /\b(?:langganan|subscribe|subscrib|berlangganan|netflix|spotify|youtube|disney|hbo|chatgpt|notion|canva|adobe|icloud|google one|microsoft|office 365|github|copilot)\b/i.test(textLower);

  return {
    isSubscription: {
      value: isSubKw,
      reason: isSubKw ? "Kata kunci berlangganan terdeteksi" : "Bukan transaksi berlangganan",
      confidence: isSubKw ? 0.95 : 1.0,
    },
  };
}
