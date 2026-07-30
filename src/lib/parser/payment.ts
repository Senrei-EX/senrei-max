import { PaymentMethod } from "../../types";
import { ReasonedField } from "./types";
import {
  matchPaymentMethodDetailFromText,
  DEFAULT_FUNDING_SOURCES,
  FUNDING_CATEGORY_NAMES,
  CC_PAYLATER_IDS,
  FundingSourceInstance
} from "../paymentRegistry";

export interface PaymentResult {
  paymentMethod: ReasonedField<PaymentMethod>;
  paymentMethodDetail: ReasonedField<string>;
}

export function detectPaymentMethod(
  textLower: string,
  fundingSourceId: string,
  isSubscription: boolean,
  userCards: FundingSourceInstance[] = []
): PaymentResult {
  const hasQris = /\b(?:qris|qr|scan qr|scan-qr)\b/i.test(textLower);
  const isPelunasan = /\b(?:lunasi|pelunasan|bayar\s+billing|bayar\s+tagihan|bayar\s+cc)\b/i.test(textLower);
  let detail = matchPaymentMethodDetailFromText(textLower);

  // Auto-cascade from fundingSource
  if (fundingSourceId && fundingSourceId !== "Cash Wallet") {
    const matchedSrc = [...DEFAULT_FUNDING_SOURCES, ...userCards].find(s => s.id === fundingSourceId);
    if (matchedSrc) {
      if (matchedSrc.category === FUNDING_CATEGORY_NAMES.CREDIT || CC_PAYLATER_IDS.includes(fundingSourceId)) {
        detail = "Credit Card";
      } else if (matchedSrc.category === FUNDING_CATEGORY_NAMES.PAYLATER) {
        detail = "PayLater";
      } else if (matchedSrc.category === FUNDING_CATEGORY_NAMES.EWALLET) {
        detail = hasQris ? "QRIS" : "E-Wallet";
      } else if (matchedSrc.category === FUNDING_CATEGORY_NAMES.BANK) {
        const isPayLaterPelunasan = /\b(?:traveloka\s+paylater|gopaylater|spaylater|shopee\s+paylater|kredivo|akulaku|indodana|paylater|bnpl)\b/i.test(textLower) && isPelunasan;
        const isTabungan = /\b(?:setoran\s+tabungan|alokasi\s+tabungan|nabung)\b/i.test(textLower);

        if (isPayLaterPelunasan || isTabungan || /\b(?:debit|kartu debit|atm)\b/i.test(textLower)) {
          detail = "Debit Card";
        } else if (hasQris) {
          detail = "QRIS";
        } else {
          detail = "Bank Transfer";
        }
      }
    }
  }

  // Priority 0: Cash / Tunai (Highest priority if explicitly stated in text)
  if (/\b(?:tunai|cash|duit|kembalian|dompet|kontan|uang\s+kontan)\b/i.test(textLower)) {
    return {
      paymentMethod: { value: PaymentMethod.Cash, reason: "Pembayaran tunai/cash terdeteksi", confidence: 1.0 },
      paymentMethodDetail: { value: "Cash", reason: "Pembayaran tunai/cash terdeteksi", confidence: 1.0 },
    };
  }

  // Priority 1: PayLater / BNPL (Skip if text is pelunasan tagihan PayLater via bank)
  if (!isPelunasan && (detail === "PayLater" || /\b(?:paylater|spaylater|gopaylater|gopay\s+later|shopee\s+paylater|shopeepaylater|kredivo|akulaku|indodana|traveloka\s+paylater|bnpl)\b/i.test(textLower))) {
    return {
      paymentMethod: { value: PaymentMethod.BNPL, reason: "Layanan PayLater/BNPL terdeteksi", confidence: 1.0 },
      paymentMethodDetail: { value: "PayLater", reason: "Layanan PayLater/BNPL terdeteksi", confidence: 1.0 },
    };
  }

  // Priority 2: QRIS (unless explicit debit / credit card mentioned)
  if (hasQris && !/\b(?:debit|kartu debit|cc|credit|kredit|kartu kredit)\b/i.test(textLower)) {
    return {
      paymentMethod: { value: PaymentMethod.QRIS, reason: "Kode QRIS terdeteksi", confidence: 1.0 },
      paymentMethodDetail: { value: "QRIS", reason: "Kode QRIS terdeteksi", confidence: 1.0 },
    };
  }

  // Priority 3: Debit Card
  if (detail === "Debit Card" || /\b(?:debit|kartu debit|atm)\b/i.test(textLower)) {
    return {
      paymentMethod: { value: PaymentMethod.Transfer, reason: "Kartu Debit terdeteksi", confidence: 0.95 },
      paymentMethodDetail: { value: "Debit Card", reason: "Kartu Debit terdeteksi", confidence: 0.95 },
    };
  }

  // Priority 4: Credit Card (Skip if paying a CC bill from bank)
  if (!isPelunasan && (detail === "Credit Card" || /\b(?:cc|credit|kredit|kartu kredit|card|kartu|visa|mastercard|jcb)\b/i.test(textLower))) {
    return {
      paymentMethod: { value: PaymentMethod.Transfer, reason: "Kartu Kredit terdeteksi", confidence: 0.9 },
      paymentMethodDetail: { value: "Credit Card", reason: "Kartu Kredit terdeteksi", confidence: 0.9 },
    };
  }

  // Priority 5: E-Wallet (protect dana darurat / pensiun / menikah / liburan / kendaraan)
  if (detail === "E-Wallet" || /\b(?:gopay|ovo|dana(?!\s+(?:darurat|pensiun|menikah|liburan|kendaraan|rumah|pendidikan|kuliah|pribadi))|shopeepay|spay|linkaja)\b/i.test(textLower)) {
    return {
      paymentMethod: { value: PaymentMethod.EWallet, reason: "Dompet digital terdeteksi", confidence: 0.95 },
      paymentMethodDetail: { value: "E-Wallet", reason: "Dompet digital terdeteksi", confidence: 0.95 },
    };
  }

  // Priority 6: Cash
  if (detail === "Cash" || /\b(?:tunai|cash|duit|kembalian|dompet)\b/i.test(textLower)) {
    return {
      paymentMethod: { value: PaymentMethod.Cash, reason: "Pembayaran tunai/cash terdeteksi", confidence: 0.95 },
      paymentMethodDetail: { value: "Cash", reason: "Pembayaran tunai/cash terdeteksi", confidence: 0.95 },
    };
  }

  // Priority 7: Subscription
  if (isSubscription) {
    return {
      paymentMethod: { value: PaymentMethod.Transfer, reason: "Layanan berlangganan (auto-debit/kartu)", confidence: 0.9 },
      paymentMethodDetail: { value: detail && detail !== "QRIS" ? detail : "Credit Card", reason: "Potongan rutin berlangganan", confidence: 0.9 },
    };
  }

  // Priority 7: Bank Transfer
  if (detail === "Bank Transfer" || /\b(?:transfer|tf|rekening|mbanking|m-banking)\b/i.test(textLower)) {
    return {
      paymentMethod: { value: PaymentMethod.Transfer, reason: "Transfer bank terdeteksi", confidence: 0.9 },
      paymentMethodDetail: { value: "Bank Transfer", reason: "Transfer bank terdeteksi", confidence: 0.9 },
    };
  }

  // Fallback
  return {
    paymentMethod: { value: PaymentMethod.QRIS, reason: "Default metode pembayaran", confidence: 0.5 },
    paymentMethodDetail: { value: "QRIS", reason: "Default detail metode pembayaran", confidence: 0.5 },
  };
}
