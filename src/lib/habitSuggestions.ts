import { Transaction, TransactionCategory } from "../types";

export interface MerchantHabit {
  merchant: string;
  key: string;
  count: number;
  typicalAmount: number;
  paymentMethodDetail: string;
  fundingSource: string;
  lastTimestamp: number;
}

const WINDOW_DAYS = 90;
const MIN_COUNT = 2;

/** Kunci habit untuk sebuah transaksi: merchant canonical lowercase (tabungan dikecualikan). */
export function merchantHabitKey(tx: Transaction): string | null {
  const m = (tx.aiDetails?.merchant || "").trim().toLowerCase();
  if (!m || tx.category === TransactionCategory.Tabungan) return null;
  return m;
}

function modeValue<T>(items: T[]): T {
  const counts = new Map<T, number>();
  let best = items[0];
  let bestCount = 0;
  for (const it of items) {
    const c = (counts.get(it) || 0) + 1;
    counts.set(it, c);
    if (c > bestCount) {
      bestCount = c;
      best = it;
    }
  }
  return best;
}

/**
 * Habit untuk satu merchant: frekuensi 90 hari, nominal paling sering
 * (dikelompokkan per Rp 100), serta cara bayar & sumber dana paling sering.
 */
export function getMerchantHabit(
  transactions: Transaction[],
  merchantKey: string,
  windowDays: number = WINDOW_DAYS,
  minCount: number = MIN_COUNT
): MerchantHabit | null {
  const cutoff = Date.now() - windowDays * 86400000;
  const txs = transactions
    .filter((t) => {
      const k = merchantHabitKey(t);
      if (!k || k !== merchantKey) return false;
      return t.timestamp >= cutoff && (t.amount || 0) > 0;
    })
    .sort((a, b) => b.timestamp - a.timestamp);

  if (txs.length < minCount) return null;

  const rounded = (n: number) => Math.round(n / 100) * 100;
  const topGroup = modeValue(txs.map((t) => rounded(t.amount || 0)));
  const typicalAmount = txs.find((t) => rounded(t.amount || 0) === topGroup)?.amount || topGroup;

  const details = txs.map((t) => t.aiDetails?.paymentMethodDetail || "QRIS").filter(Boolean);
  const fundings = txs.map((t) => t.aiDetails?.fundingSource || "BCA").filter(Boolean);

  return {
    merchant: txs[0].aiDetails?.merchant || txs[0].description || merchantKey,
    key: merchantKey,
    count: txs.length,
    typicalAmount,
    paymentMethodDetail: modeValue(details),
    fundingSource: modeValue(fundings),
    lastTimestamp: txs[0].timestamp,
  };
}
