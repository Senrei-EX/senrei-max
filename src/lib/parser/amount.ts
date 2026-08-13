import { ReasonedField } from "./types";

export interface AmountResult {
  amount: ReasonedField<number>;
  rawMatch: string | null;
}

export function extractAmount(textLower: string): AmountResult {
  // Pattern 1: Suffix jutaan (2.5jt, 2,5 juta, 10jt)
  const jtMatch = textLower.match(/(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b/);
  if (jtMatch) {
    const val = Math.round(parseFloat(jtMatch[1].replace(",", ".")) * 1000000);
    return {
      amount: {
        value: val,
        reason: `Nominal jutaan terdeteksi dari "${jtMatch[0]}"`,
        confidence: 1.0,
      },
      rawMatch: jtMatch[0],
    };
  }

  // Pattern 2: Suffix ribuan (50rb, 25k, 100 ribu)
  const rbMatch = textLower.match(/(\d+(?:[.,]\d+)?)\s*(?:rb|k|ribu)\b/);
  if (rbMatch) {
    const val = Math.round(parseFloat(rbMatch[1].replace(",", ".")) * 1000);
    return {
      amount: {
        value: val,
        reason: `Nominal ribuan terdeteksi dari "${rbMatch[0]}"`,
        confidence: 1.0,
      },
      rawMatch: rbMatch[0],
    };
  }

  // Pattern 3: Formatted (Rp 150.000, rp.250.000, 1.500.000)
  const numMatch = textLower.match(/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)\b/);
  if (numMatch) {
    const val = parseInt(numMatch[1].replace(/\./g, ""), 10);
    return {
      amount: {
        value: val,
        reason: `Nominal berformat terdeteksi dari "${numMatch[0]}"`,
        confidence: 1.0,
      },
      rawMatch: numMatch[0],
    };
  }

  // Pattern 4: Plain Rp prefix (rp15000)
  const rpPlainMatch = textLower.match(/(?:rp\.?\s*)(\d+)\b/);
  if (rpPlainMatch) {
    const val = parseInt(rpPlainMatch[1], 10);
    return {
      amount: {
        value: val,
        reason: `Nominal berawalan Rp terdeteksi dari "${rpPlainMatch[0]}"`,
        confidence: 1.0,
      },
      rawMatch: rpPlainMatch[0],
    };
  }

  // Pattern 5: Any plain number > 100 (excluding model numbers like 365, 200gb, years)
  const sanitizedText = textLower.replace(/\b(?:microsoft\s*365|office\s*365|iphone\s*\d{1,2}|galaxy\s*s\d{1,2}|s24|s25|s26|icloud\s*\d+gb|\d+gb|\d+tb)\b/gi, "");
  // Nomor telepon/akun bukan nominal: deret >= 10 digit atau diawali 0 (08xx).
  // Jika ada token mirip telepon, jangan ambil angka polos sama sekali.
  const hasPhoneLikeToken = /\b0\d{3,}\b/.test(sanitizedText);
  const plainMatches = hasPhoneLikeToken ? null : sanitizedText.match(/\b\d+\b/g);
  if (plainMatches) {
    const validNum = plainMatches.find(numStr => {
      if (numStr.length >= 10) return false;
      if (numStr.startsWith("0")) return false;
      const val = parseInt(numStr, 10);
      return val > 100 && val !== 2026 && val !== 2025 && val !== 2024;
    });
    if (validNum) {
      const val = parseInt(validNum, 10);
      const conf = val >= 10000 ? 0.95 : val >= 1000 ? 0.85 : 0.75;
      return {
        amount: {
          value: val,
          reason: `Nominal angka terdeteksi dari "${validNum}"`,
          confidence: conf,
        },
        rawMatch: validNum,
      };
    }
  }

  // Fallback default nominal
  return {
    amount: {
      value: 0,
      reason: "Nominal tidak ditentukan dalam teks",
      confidence: 0.3,
    },
    rawMatch: null,
  };
}
