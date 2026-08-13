import { ReasonedField } from "./types";
import { matchFundingSourceFromText, FundingSourceInstance, DEFAULT_FUNDING_SOURCES, FUNDING_CATEGORY_NAMES, CC_PAYLATER_IDS } from "../paymentRegistry";

export function resolveFundingSource(
  text: string,
  userCards: FundingSourceInstance[] = [],
  preferredFunding: string[] = [],
  ctx: { isCcPayment?: boolean; paidCardId?: string } = {}
): ReasonedField<string> {
  const textLower = text.toLowerCase();
  
  // 1. Check cash keywords FIRST
  if (/\b(?:cash|tunai|duit|kembalian|kontan|uang\s+kontan)\b/i.test(textLower)) {
    return {
      value: "Cash Wallet",
      reason: "Pembayaran tunai/cash terdeteksi dari teks",
      confidence: 1.0,
    };
  }

  // 1b. T4: Saat pelunasan CC, sumber dana = akun/e-wallet PEMBAYAR (bukan kartu yang dibayar).
  // Frasa "dari|via|pakai|pake|menggunakan + [bank/e-wallet]" paling eksplisit.
  if (ctx.isCcPayment) {
    const payerMatch = textLower.match(/\b(?:dari|via|pakai|pake|menggunakan)\s+(bca|mandiri|bni|bri|cimb(?:\s+niaga)?|permata|danamon|jago|seabank|blu|gopay|ovo|dana|shopeepay|linkaja|astrapay|sakuku|qris)\b/i);
    if (payerMatch) {
      const payerId = matchFundingSourceFromText(payerMatch[1], userCards) || "Cash Wallet";
      return {
        value: payerId,
        reason: `Sumber dana pembayar "${payerId}" terdeteksi dari frasa '${payerMatch[0]}'`,
        confidence: 1.0,
      };
    }
  }

  // 2. Check "dari [bank]" pattern for funding source (e.g. lunasi CC dari BCA)
  const sourceBankMatch = textLower.match(/\bdari\s+(bca|mandiri|bni|bri|cimb(?:\s+niaga)?|permata|danamon|jago|seabank|blu)\b/i);
  if (sourceBankMatch) {
    const bankRaw = sourceBankMatch[1].toLowerCase();
    let bankId = "BCA";
    if (bankRaw.includes("mandiri")) bankId = "Mandiri";
    else if (bankRaw.includes("bni")) bankId = "BNI";
    else if (bankRaw.includes("bri")) bankId = "BRI";
    else if (bankRaw.includes("cimb")) bankId = "CIMB Niaga";
    else if (bankRaw.includes("permata")) bankId = "Permata";
    else if (bankRaw.includes("danamon")) bankId = "Danamon";
    else if (bankRaw.includes("jago")) bankId = "Jago";
    else if (bankRaw.includes("seabank")) bankId = "SeaBank";
    else if (bankRaw.includes("blu")) bankId = "blu by BCA Digital";
    else if (bankRaw.includes("bca")) bankId = "BCA";

    return {
      value: bankId,
      reason: `Sumber dana "${bankId}" terdeteksi dari frasa 'dari ${sourceBankMatch[1]}'`,
      confidence: 1.0,
    };
  }

  // 3. Direct match using paymentRegistry SSOT
  const detected = matchFundingSourceFromText(text, userCards);
  if (detected && detected !== "Cash Wallet") {
    const all = [...DEFAULT_FUNDING_SOURCES, ...userCards];
    const matchObj = all.find(s => s.id === detected);
    // T4: saat pelunasan CC, jangan jadikan kartu kredit/PayLater (termasuk kartu yang dibayar)
    // sebagai sumber dana — uang datang dari bank/e-wallet/tunai.
    const isCreditLike = matchObj && (matchObj.category === FUNDING_CATEGORY_NAMES.CREDIT || matchObj.category === FUNDING_CATEGORY_NAMES.PAYLATER || CC_PAYLATER_IDS.includes(detected));
    if (!(ctx.isCcPayment && isCreditLike)) {
      return {
        value: detected,
        reason: `Sumber dana "${matchObj?.label || detected}" terdeteksi dari teks`,
        confidence: 0.95,
      };
    }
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

  // 4. Fallback to user's first active bank card, else default "BCA" / "Cash Wallet"
  const userActiveBank = userCards.find(s => (s.category === FUNDING_CATEGORY_NAMES.BANK || s.category === "Bank Account") && s.isActive !== false);
  if (userActiveBank) {
    return {
      value: userActiveBank.id,
      reason: `Default rekening bank aktif pengguna (${userActiveBank.label})`,
      confidence: 0.75,
    };
  }

  const defaultActiveBank = DEFAULT_FUNDING_SOURCES.find(s => s.category === FUNDING_CATEGORY_NAMES.BANK && s.isActive !== false);
  if (defaultActiveBank) {
    return {
      value: defaultActiveBank.id,
      reason: `Default rekening bank (${defaultActiveBank.label})`,
      confidence: 0.7,
    };
  }

  return {
    value: "Cash Wallet",
    reason: "Default sumber dana tunai",
    confidence: 0.5,
  };
}
