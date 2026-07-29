import { ReasonedField } from "./types";
import { matchFundingSourceFromText, FundingSourceInstance, DEFAULT_FUNDING_SOURCES, FUNDING_CATEGORY_NAMES } from "../paymentRegistry";

export function resolveFundingSource(
  text: string,
  userCards: FundingSourceInstance[] = [],
  preferredFunding: string[] = []
): ReasonedField<string> {
  const textLower = text.toLowerCase();
  
  // 1. Direct match using paymentRegistry SSOT
  const detected = matchFundingSourceFromText(text, userCards);
  if (detected && detected !== "Cash Wallet") {
    const all = [...DEFAULT_FUNDING_SOURCES, ...userCards];
    const matchObj = all.find(s => s.id === detected);
    return {
      value: detected,
      reason: `Sumber dana "${matchObj?.label || detected}" terdeteksi dari teks`,
      confidence: 0.95,
    };
  }

  // 2. Check if text explicitly mentions cash
  if (/\b(?:cash|tunai|duit|kembalian)\b/i.test(textLower)) {
    return {
      value: "Cash Wallet",
      reason: "Pembayaran tunai/cash terdeteksi dari teks",
      confidence: 0.95,
    };
  }

  // 3. User preferred bank account if available
  if (preferredFunding && preferredFunding.length > 0) {
    const all = [...DEFAULT_FUNDING_SOURCES, ...userCards];
    const firstPrefBank = preferredFunding.find(id => {
      const s = all.find(item => item.id === id);
      return s && s.category === FUNDING_CATEGORY_NAMES.BANK;
    });
    if (firstPrefBank) {
      return {
        value: firstPrefBank,
        reason: `Menggunakan rekening bank pilihan pengguna (${firstPrefBank})`,
        confidence: 0.8,
      };
    }
  }

  // 4. Fallback to user's first active bank card, else default "BCA"
  const allCards = [...DEFAULT_FUNDING_SOURCES, ...userCards];
  const firstActiveBank = allCards.find(s => s.category === FUNDING_CATEGORY_NAMES.BANK && s.isActive !== false);
  if (firstActiveBank) {
    return {
      value: firstActiveBank.id,
      reason: `Default rekening bank aktif (${firstActiveBank.label})`,
      confidence: 0.7,
    };
  }

  return {
    value: "Cash Wallet",
    reason: "Default sumber dana tunai",
    confidence: 0.5,
  };
}
