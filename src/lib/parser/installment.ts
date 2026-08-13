import { ReasonedField } from "./types";

export interface InstallmentResult {
  isInstallment: ReasonedField<boolean>;
  tenor: ReasonedField<number | undefined>;
}

export function detectInstallment(textLower: string, isSubscription: boolean, isCcPayment: boolean): InstallmentResult {
  if (isSubscription || isCcPayment) {
    return {
      isInstallment: { value: false, reason: "Bukan cicilan belanja", confidence: 1.0 },
      tenor: { value: undefined, reason: "Bukan cicilan belanja", confidence: 1.0 },
    };
  }

  // Exclude utility bill installment mentions (e.g. cicilan listrik, cicilan kos)
  const isUtilityBill = /\b(?:cicilan listrik|cicilan pdam|cicilan kos|cicilan kontrakan|cicilan wifi)\b/i.test(textLower);
  if (isUtilityBill) {
    return {
      isInstallment: { value: false, reason: "Tagihan rutin/utilitas bulanan", confidence: 0.95 },
      tenor: { value: undefined, reason: "Tagihan rutin/utilitas bulanan", confidence: 0.95 },
    };
  }

  // T7: "Nx"/"N kali"/"N bulan" SAJA (mis. "beli kaos 2x", "bayar kos 3 bulan")
  // bukan indikator cicilan — bisa berarti jumlah barang/durasi sewa.
  // Cicilan hanya dipicu kata kunci cicil/cicilan/angsuran/tenor.
  const isInstallmentKw = /\b(?:cicil|cicilan|angsuran|tenor)\b/i.test(textLower);
  if (!isInstallmentKw) {
    return {
      isInstallment: { value: false, reason: "Bukan cicilan belanja", confidence: 1.0 },
      tenor: { value: undefined, reason: "Bukan cicilan belanja", confidence: 1.0 },
    };
  }

  // Robust tenor extraction
  let tenor = 12;
  const m1 = textLower.match(/(?:cicil|cicilan|tenor|angsuran|selama)\s*(\d+)\s*(?:bln|bulan|x|kali)?/i);
  const m2 = textLower.match(/(\d+)\s*(?:bln|bulan|x|kali)\s*(?:cicil|cicilan|angsuran|tenor)/i);
  const m3 = textLower.match(/(?:cicil|cicilan)\s*(\d+)\s*(?:x|kali)?/i);
  const m4 = textLower.match(/(\d+)x\b/i);
  const m5 = textLower.match(/\b(\d+)\s*(?:bulan|bln)\b/i);

  if (m1) tenor = parseInt(m1[1], 10);
  else if (m2) tenor = parseInt(m2[1], 10);
  else if (m3) tenor = parseInt(m3[1], 10);
  else if (m4) tenor = parseInt(m4[1], 10);
  else if (m5) tenor = parseInt(m5[1], 10);

  return {
    isInstallment: { value: true, reason: `Skema cicilan belanja terdeteksi (${tenor} bulan)`, confidence: 0.95 },
    tenor: { value: tenor, reason: `Tenor cicilan: ${tenor} bulan`, confidence: 0.95 },
  };
}
