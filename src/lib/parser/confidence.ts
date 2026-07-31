import { ParsedTransaction } from "./types";
import { POKOK_KEYWORDS, JAJAN_KEYWORDS, TABUNGAN_KEYWORDS, scoreKeywords } from "./category";

export interface ConfidenceBreakdown {
  overall: number;
  amount: number;
  category: number;
  leftover: number;
  merchantBonus: number;
  aboveThreshold: boolean;
  reason: string;
}

export function calculateConfidence(
  parsed: ParsedTransaction,
  text: string,
  threshold: number = 0.70
): ConfidenceBreakdown {
  const lowercase = text.toLowerCase().trim();

  // 1. Amount Confidence
  let amountConf = parsed.amount.confidence;

  // 2. Category Margin Confidence
  const pokok = scoreKeywords(lowercase, POKOK_KEYWORDS);
  const jajan = scoreKeywords(lowercase, JAJAN_KEYWORDS);
  const tabung = scoreKeywords(lowercase, TABUNGAN_KEYWORDS);
  const scores = [pokok, jajan, tabung].filter(s => s > 0).sort((a, b) => b - a);
  
  let categoryConf = 0.7;
  if (scores.length >= 2) {
    const [top, second] = scores;
    categoryConf = top === 0 ? 0.7 : Math.max(0.5, (top - second) / top);
  } else if (scores.length === 1) {
    categoryConf = 1.0;
  }

  // 3. Leftover Confidence
  const itemTokens = lowercase
    .replace(/(?:rp\.?\s*)?\d+(?:[.,]\d+)?\s*(?:rb|k|ribu|jt|juta)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const known = new Set([
    ...POKOK_KEYWORDS, ...JAJAN_KEYWORDS, ...TABUNGAN_KEYWORDS,
    "qris", "cash", "gopay", "ovo", "dana", "transfer", "paylater", "credit", "kredit",
    "card", "cc", "debit", "spaylater", "kredivo", "akulaku", "mandiri", "bca", "bri",
    "cimb", "tokopedia", "bank", "tunai", "di", "ke", "untuk", "pakai", "pake", "via", "dengan"
  ]);

  let unknownTokens = 0;
  for (const t of itemTokens) {
    if (known.has(t) || /^\d+$/.test(t)) continue;
    unknownTokens++;
  }

  const leftoverConf = itemTokens.length > 0 ? 1 - Math.min(1, unknownTokens / itemTokens.length) : 1.0;

  // 4. Merchant Bonus
  const merchantBonus = parsed.merchant.value ? 0.15 : 0;

  const rawScore = amountConf * 0.35 + categoryConf * 0.30 + leftoverConf * 0.25 + merchantBonus;
  const overall = Math.min(1.0, Math.max(0, Math.round(rawScore * 100) / 100));
  const hasValidAmount = Boolean(parsed.amount.value && parsed.amount.value > 0);

  return {
    overall,
    amount: amountConf,
    category: categoryConf,
    leftover: leftoverConf,
    merchantBonus,
    aboveThreshold: overall >= threshold && hasValidAmount,
    reason: `Kepercayaan lokal: ${Math.round(overall * 100)}% (Nominal: ${Math.round(amountConf * 100)}%, Kategori: ${Math.round(categoryConf * 100)}%)`,
  };
}
