import { Transaction, TransactionCategory, PaymentMethod } from "../types";

/**
 * Ringkasan keuangan ANONIM yang aman dikirim ke AI cloud (jika nanti dipakai).
 *
 * Prinsip privasi:
 *  - TIDAK PERNAH memuat: nama merchant, deskripsi, teks mentah, lokasi,
 *    timestamp per transaksi, atau identitas lain yang unik per pengguna.
 *  - Semua nilai berupa AGREGAT (total, jumlah, rata-rata) per kelompok.
 *  - Label merchant diganti kategori generik (mis. "Kopi & Cemilan").
 *  - Tidak ada field opsional yang bocor nilai mentahnya.
 */
export interface PrivacySafeSummary {
  generatedAt: number;
  windowDays: number;
  transactionCount: number;
  totals: {
    spent: number;
    avgPerTx: number;
  };
  byCategory: {
    category: TransactionCategory;
    count: number;
    total: number;
    avg: number;
  }[];
  byMerchantCategory: {
    label: string;
    count: number;
    total: number;
  }[];
  paymentMethodMix: {
    method: PaymentMethod;
    count: number;
  }[];
  topHabitsAnonymized: {
    merchantCategory: string;
    count: number;
    avgAmount: number;
  }[];
}

/** Kategori generik untuk sebuah transaksi: merchant category bila ada, fallback kategori utama. */
export function anonymizedMerchantLabel(tx: Transaction): string {
  const mc = (tx.aiDetails?.merchantCategory || "").trim();
  if (mc && mc !== "Umum") return mc;
  switch (tx.category) {
    case TransactionCategory.Kebutuhan:
      return "Kebutuhan Pokok";
    case TransactionCategory.Keinginan:
      return "Jajan & Hiburan";
    case TransactionCategory.Tabungan:
      return "Tabungan";
    default:
      return "Lainnya";
  }
}

/** Bangun ringkasan anonim dari data transaksi. Tidak boleh berisi data mentah. */
export function buildPrivacySafeSummary(
  transactions: Transaction[],
  windowDays: number = 90
): PrivacySafeSummary {
  const cutoff = Date.now() - windowDays * 86400000;
  const txs = transactions.filter(
    (t) => t.timestamp >= cutoff && (t.amount || 0) > 0 && t.category !== TransactionCategory.Tabungan
  );

  const spent = txs.reduce((sum, t) => sum + t.amount, 0);

  const byCategoryMap = new Map<TransactionCategory, { count: number; total: number }>();
  const byMerchantMap = new Map<string, { count: number; total: number }>();
  const paymentMap = new Map<PaymentMethod, number>();

  for (const t of txs) {
    const c = byCategoryMap.get(t.category) || { count: 0, total: 0 };
    c.count += 1;
    c.total += t.amount;
    byCategoryMap.set(t.category, c);

    const label = anonymizedMerchantLabel(t);
    const m = byMerchantMap.get(label) || { count: 0, total: 0 };
    m.count += 1;
    m.total += t.amount;
    byMerchantMap.set(label, m);

    paymentMap.set(t.paymentMethod, (paymentMap.get(t.paymentMethod) || 0) + 1);
  }

  const byCategory = [...byCategoryMap.entries()]
    .map(([category, { count, total }]) => ({ category, count, total, avg: Math.round(total / count) }))
    .sort((a, b) => b.total - a.total);

  const byMerchantCategory = [...byMerchantMap.entries()]
    .map(([label, { count, total }]) => ({ label, count, total }))
    .sort((a, b) => b.total - a.total);

  const paymentMethodMix = [...paymentMap.entries()]
    .map(([method, count]) => ({ method, count }))
    .sort((a, b) => b.count - a.count);

  // Habit anonim: jumlah merchant "sering" per label kategori (>= 2x), plus
  // rata-rata nominal tipikalnya. Nama merchant tidak pernah keluar.
  const perMerchant = new Map<string, { label: string; count: number; total: number }>();
  for (const t of txs) {
    const m = (t.aiDetails?.merchant || "").trim().toLowerCase();
    if (!m) continue;
    const label = anonymizedMerchantLabel(t);
    const key = `${label}\u0000${m}`;
    const e = perMerchant.get(key) || { label, count: 0, total: 0 };
    e.count += 1;
    e.total += t.amount;
    perMerchant.set(key, e);
  }
  const habitsByLabel = new Map<string, { merchants: number; typicalTotal: number }>();
  for (const e of perMerchant.values()) {
    if (e.count < 2) continue;
    const h = habitsByLabel.get(e.label) || { merchants: 0, typicalTotal: 0 };
    h.merchants += 1;
    h.typicalTotal += Math.round(e.total / e.count);
    habitsByLabel.set(e.label, h);
  }
  const topHabitsAnonymized = [...habitsByLabel.entries()]
    .map(([label, { merchants, typicalTotal }]) => ({
      merchantCategory: label,
      count: merchants,
      avgAmount: Math.round(typicalTotal / merchants),
    }))
    .sort((a, b) => b.count - a.count);

  return {
    generatedAt: Date.now(),
    windowDays,
    transactionCount: txs.length,
    totals: {
      spent,
      avgPerTx: txs.length > 0 ? Math.round(spent / txs.length) : 0,
    },
    byCategory,
    byMerchantCategory,
    paymentMethodMix,
    topHabitsAnonymized,
  };
}
