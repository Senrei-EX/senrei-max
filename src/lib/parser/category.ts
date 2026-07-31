import { TransactionCategory } from "../../types";
import { ReasonedField } from "./types";
import { distance } from "fastest-levenshtein";
import { POKOK_KEYWORDS_DATA, JAJAN_KEYWORDS_DATA, TABUNGAN_KEYWORDS_DATA } from "../../data/keywords";

export const POKOK_KEYWORDS = POKOK_KEYWORDS_DATA;
export const JAJAN_KEYWORDS = JAJAN_KEYWORDS_DATA;
export const TABUNGAN_KEYWORDS = TABUNGAN_KEYWORDS_DATA;

// Negative keywords that reduce score when present
const POKOK_NEGATIVES = ["jajan", "nongkrong", "cafe", "kafe", "thai tea", "boba", "starbucks", "nonton", "bioskop", "game"];
const JAJAN_NEGATIVES = ["bayar tagihan", "cicilan", "angsuran", "listrik", "pln", "pdam", "sewa", "kontrakan", "spp", "bpjs", "beras", "sembako"];
const TABUNGAN_NEGATIVES = ["beli", "makan", "minum", "jajan", "nongkrong", "nonton", "baju"];

function fuzzyMatchWord(word: string, keyword: string): boolean {
  if (keyword.length <= 3) return false;
  if (keyword.length <= 5) return distance(word, keyword) <= 1;
  const maxDist = Math.max(1, Math.floor(keyword.length / 4));
  return distance(word, keyword) <= maxDist;
}

export function scoreKeywords(textLower: string, keywords: string[], negatives: string[] = []): number {
  const tokens = textLower.split(/\s+/);
  let exactScore = 0;
  let fuzzyScore = 0;
  let penaltyScore = 0;

  for (const kw of keywords) {
    if (kw.includes(" ")) {
      if (textLower.includes(kw)) exactScore += 1.2;
    } else {
      const rx = new RegExp(`\\b${kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (rx.test(textLower)) {
        exactScore += 1.0;
      } else {
        for (const token of tokens) {
          if (token.length > 2 && fuzzyMatchWord(token, kw)) {
            fuzzyScore += 0.5;
            break;
          }
        }
      }
    }
  }

  for (const neg of negatives) {
    if (neg.includes(" ")) {
      if (textLower.includes(neg)) penaltyScore += 1.0;
    } else {
      const rx = new RegExp(`\\b${neg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      if (rx.test(textLower)) penaltyScore += 1.0;
    }
  }

  return Math.max(0, exactScore + fuzzyScore - penaltyScore);
}

export interface CategoryResult {
  category: ReasonedField<TransactionCategory>;
  scores: { pokok: number; jajan: number; tabungan: number };
}

export function classifyCategory(
  textLower: string,
  amount: number,
  isSubscription: boolean,
  isCcPayment: boolean,
  isInstallment: boolean
): CategoryResult {
  // Hard Override 1: Subscription, CC Payment, or Installment -> KEBUTUHAN
  if (isCcPayment) {
    return {
      category: {
        value: TransactionCategory.Kebutuhan,
        reason: "Pembayaran tagihan kartu/PayLater selalu dikategorikan sebagai Kebutuhan",
        confidence: 1.0,
      },
      scores: { pokok: 5, jajan: 0, tabungan: 0 },
    };
  }

  // 1. Tagihan Rutin / Utility Bills (Tetap)
  if (/\b(?:tagihan\s+air|tagihan\s+listrik|tagihan\s+wifi|tagihan\s+internet|token\s+listrik|air\s+pdam|air\s+bulanan|pln|pdam|indihome|biznet|firstmedia|myrepublic|wifi|laundry\s+bulanan|ipl|iuran|kos|sewa|kontrakan|spp)\b/i.test(textLower)) {
    return {
      category: {
        value: TransactionCategory.Tetap,
        reason: "Pos tagihan rutin utilitas/tempat tinggal dikategorikan sebagai Tetap",
        confidence: 1.0,
      },
      scores: { pokok: 5, jajan: 0, tabungan: 0 },
    };
  }

  // 2. Tabungan & Investasi
  if (/\b(?:tabung|tabungan|setoran|alokasi|nabung|invest|saham|reksadana|reksa\s+dana|emas|sbn|deposito|bibit|bareksa|pluang|dana\s+darurat|dana\s+pensiun|dana\s+menikah|dana\s+liburan|dana\s+kendaraan)\b/i.test(textLower)) {
    return {
      category: {
        value: TransactionCategory.Tabungan,
        reason: "Alokasi tabungan/investasi terdeteksi",
        confidence: 1.0,
      },
      scores: { pokok: 0, jajan: 0, tabungan: 5 },
    };
  }

  // Hard Override: Essential Public Transport & Fuel -> KEBUTUHAN (excl. mall/store context)
  if (/\b(?:parkir|mrt|lrt|busway|transjakarta|tije|commuter|angkot|bensin|pertamax|pertalite|shell|tol|etoll)\b/i.test(textLower) || /\bkrl\b(?!\s+(?:mall|plaza|square|mart|store))/i.test(textLower)) {
    return {
      category: {
        value: TransactionCategory.Kebutuhan,
        reason: "Transportasi & operasional kendaraan dikategorikan sebagai Kebutuhan",
        confidence: 0.95,
      },
      scores: { pokok: 5, jajan: 0, tabungan: 0 },
    };
  }

  const pokokScore = scoreKeywords(textLower, POKOK_KEYWORDS, POKOK_NEGATIVES);
  const jajanScore = scoreKeywords(textLower, JAJAN_KEYWORDS, JAJAN_NEGATIVES);
  const tabunganScore = scoreKeywords(textLower, TABUNGAN_KEYWORDS, TABUNGAN_NEGATIVES);

  const scores = { pokok: pokokScore, jajan: jajanScore, tabungan: tabunganScore };

  // Hard Override 2: Strong Tabungan Intent
  if (tabunganScore > 0 && tabunganScore >= pokokScore && tabunganScore >= jajanScore) {
    return {
      category: {
        value: TransactionCategory.Tabungan,
        reason: `Kata kunci alokasi tabungan/investasi terdeteksi (skor: ${tabunganScore.toFixed(1)})`,
        confidence: 0.95,
      },
      scores,
    };
  }

  // Pure score comparison
  if (pokokScore > jajanScore) {
    return {
      category: {
        value: TransactionCategory.Kebutuhan,
        reason: `Kata kunci kebutuhan esensial terdeteksi (skor Pokok: ${pokokScore.toFixed(1)} vs Jajan: ${jajanScore.toFixed(1)})`,
        confidence: Math.min(1.0, 0.7 + (pokokScore - jajanScore) * 0.15),
      },
      scores,
    };
  }

  if (jajanScore > pokokScore) {
    return {
      category: {
        value: TransactionCategory.Keinginan,
        reason: `Kata kunci keinginan/jajan terdeteksi (skor Jajan: ${jajanScore.toFixed(1)} vs Pokok: ${pokokScore.toFixed(1)})`,
        confidence: Math.min(1.0, 0.7 + (jajanScore - pokokScore) * 0.15),
      },
      scores,
    };
  }

  // Default fallback for general expenses
  return {
    category: {
      value: TransactionCategory.Keinginan,
      reason: `Default pengeluaran non-esensial/keinginan`,
      confidence: 0.6,
    },
    scores,
  };
}
