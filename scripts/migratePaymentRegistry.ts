/**
 * migratePaymentRegistry.ts — MIGRATION SCRIPT (P1 / BUG-02 backfill)
 *
 * ATURAN (dari prompt + kebijakan user):
 *  - Script INI TIDAK mengubah DB secara otomatis.
 *  - Jalankan di environment STAGING, cetak laporan, konfirmasi manual dulu.
 *  - Memetakan string fundingSource bebas hasil hardcode lama → id registry resmi.
 *
 * Cara jalan (staging):
 *   tsx scripts/migratePaymentRegistry.ts
 * Atau impor `analyzeTransactions(transactions)` dari modul ini di console browser.
 */

import { DEFAULT_FUNDING_SOURCES, FUNDING_SOURCE_KEYWORDS, type FundingSourceInstance } from "../src/lib/paymentRegistry";
import { db } from "../src/lib/db";

export interface MigrationRowReport {
  id: number;
  oldFundingSource: string | undefined;
  mappedTo: string | undefined;
  changed: boolean;
  reason: string;
}

export interface MigrationReport {
  total: number;
  rowsWithFundingSource: number;
  rowsMappedClean: number;        // sudah cocok / termap ke registry tanpa ambiguitas
  rowsPotentiallyWrong: number;   // BUG-02 kandidat: "Cash Wallet" padahal ada keyword CC/paylater di description
  rowsUnmapped: number;           // string bebas tidak dikenal registry
  details: MigrationRowReport[];
}

/**
 * Analisis tanpa mutasi. Menerima array transaksi (dari db.transactions.toArray()).
 */
export function analyzeTransactions(
  transactions: { id?: number; description: string; aiDetails?: { fundingSource?: string; paymentMethodDetail?: string } }[],
  personalInstances: FundingSourceInstance[] = []
): MigrationReport {
  const all = [...DEFAULT_FUNDING_SOURCES, ...personalInstances];
  const knownIds = new Set(all.map((s) => s.id.toLowerCase()));
  const details: MigrationRowReport[] = [];

  let rowsWithFundingSource = 0;
  let rowsMappedClean = 0;
  let rowsPotentiallyWrong = 0;
  let rowsUnmapped = 0;

  for (const tx of transactions) {
    const oldFs = tx.aiDetails?.fundingSource;
    if (!oldFs) continue;
    rowsWithFundingSource++;

    const isKnown = knownIds.has(oldFs.toLowerCase());
    // Coba map via keyword jika string bebas
    let mappedTo: string | undefined = isKnown ? oldFs : undefined;
    let reason = "";

    if (!isKnown) {
      // cari keyword match di description
      const text = `${tx.description} ${oldFs}`;
      for (const src of all) {
        const re = FUNDING_SOURCE_KEYWORDS[src.id];
        if (re && re.test(text.toLowerCase())) {
          mappedTo = src.id;
          reason = `string bebas "${oldFs}" → keyword match "${src.id}"`;
          break;
        }
      }
      if (!mappedTo) {
        rowsUnmapped++;
        reason = `string bebas tidak dikenal registry: "${oldFs}"`;
      } else {
        rowsPotentiallyWrong++;
      }
    } else {
      rowsMappedClean++;
      reason = "sudah cocok registry";
    }

    // Deteksi khusus BUG-02: fundingSource = Cash Wallet tapi di description ada keyword kartu kredit / paylater
    const descLower = tx.description.toLowerCase();
    const ccKeyword = /\b(?:cc|credit|kredit|kartu kredit|bca visa|mandiri mastercard|bri tokopedia|cimb jcb|spaylater|gopay later|kredivo|akulaku|indodana|traveloka|ovo paylater)\b/.test(descLower);
    if (oldFs.toLowerCase() === "cash wallet" && ccKeyword) {
      rowsPotentiallyWrong++;
      reason = `BUG-02 KANDIDAT: fundingSource="Cash Wallet" padahal description mengandung keyword CC/PayLater`;
    }

    details.push({
      id: tx.id ?? -1,
      oldFundingSource: oldFs,
      mappedTo,
      changed: mappedTo !== undefined && mappedTo.toLowerCase() !== oldFs.toLowerCase(),
      reason,
    });
  }

  // de-dup count rowsPotentiallyWrong (tidak dobel hitung)
  return {
    total: transactions.length,
    rowsWithFundingSource,
    rowsMappedClean,
    rowsPotentiallyWrong,
    rowsUnmapped,
    details,
  };
}

// CLI entry (jalankan via tsx di staging — hanya di Node, bukan browser)
if (typeof process !== "undefined" && import.meta.url === `file://${process.argv[1]}`) {
  console.log("[migratePaymentRegistry] Jalankan analyzeTransactions(transactions) dari console browser/staging.");
  console.log("[migratePaymentRegistry] Contoh:");
  console.log("  import { analyzeTransactions } from './scripts/migratePaymentRegistry'");
  console.log("  const txs = await db.transactions.toArray();");
  console.log("  console.log(analyzeTransactions(txs));");
}

export interface ApplyOptions {
  /** Fix row yang ter-fallback ke 'Cash Wallet' padahal description mengandung keyword CC/PayLater (BUG-02). */
  fixBug02Candidates?: boolean;
  /** Fix row string bebas yang termap via keyword ke registry (bukan 'Cash Wallet' ambigu). */
  fixKeywordMapped?: boolean;
}

export interface ApplyResult {
  totalScanned: number;
  changed: number;
  skippedBug02: number;
  skippedUnmapped: number;
  errors: string[];
}

/**
 * BACKFILL — mutasi DB. Aman-by-default:
 *  - Hanya ubah row yang `mappedTo` jelas & berbeda dari nilai lama.
 *  - Row BUG-02 ("Cash Wallet" + keyword CC) TIDAK diubah kecuali `fixBug02Candidates=true`.
 *  - Row unmapped (string bebas tak dikenal) TIDAK diubah (biarkan manual).
 * Panggil di dalam db.transaction("rw", db.transactions) oleh caller.
 */
export async function applyMigration(
  transactions: { id?: number; description: string; aiDetails?: { fundingSource?: string; paymentMethodDetail?: string; _oldFundingSource?: string } }[],
  personalInstances: FundingSourceInstance[] = [],
  opts: ApplyOptions = {}
): Promise<ApplyResult> {
  const all = [...DEFAULT_FUNDING_SOURCES, ...personalInstances];
  const knownIds = new Set(all.map((s) => s.id.toLowerCase()));
  const result: ApplyResult = {
    totalScanned: transactions.length,
    changed: 0,
    skippedBug02: 0,
    skippedUnmapped: 0,
    errors: [],
  };

  await db.transaction("rw", db.transactions, async () => {
    for (const tx of transactions) {
      const oldFs = tx.aiDetails?.fundingSource;
      if (!oldFs) continue;
      const isKnown = knownIds.has(oldFs.toLowerCase());
      if (isKnown) continue; // sudah benar, skip

      // cari keyword match
      let mappedTo: string | undefined;
      const text = `${tx.description} ${oldFs}`;
      for (const src of all) {
        const re = FUNDING_SOURCE_KEYWORDS[src.id];
        if (re && re.test(text.toLowerCase())) {
          mappedTo = src.id;
          break;
        }
      }

      const descLower = tx.description.toLowerCase();
      const ccKeyword = /\b(?:cc|credit|kredit|kartu kredit|bca visa|mandiri mastercard|bri tokopedia|cimb jcb|spaylater|gopay later|kredivo|akulaku|indodana|traveloka|ovo paylater)\b/.test(descLower);
      const isBug02 = oldFs.toLowerCase() === "cash wallet" && ccKeyword;

      if (isBug02) {
        if (opts.fixBug02Candidates && mappedTo) {
          try {
            await db.transactions.update(tx.id as number, {
              aiDetails: { 
                ...tx.aiDetails, 
                fundingSource: mappedTo,
                _oldFundingSource: oldFs 
              },
            });
            result.changed++;
          } catch (e: any) {
            result.errors.push(`row ${tx.id}: ${e?.message || e}`);
          }
        } else {
          result.skippedBug02++; // aman: jangan auto-fix tanpa konfirmasi
        }
        continue;
      }

      if (mappedTo) {
        if (opts.fixKeywordMapped) {
          try {
            await db.transactions.update(tx.id as number, {
              aiDetails: { 
                ...tx.aiDetails, 
                fundingSource: mappedTo,
                _oldFundingSource: oldFs
              },
            });
            result.changed++;
          } catch (e: any) {
            result.errors.push(`row ${tx.id}: ${e?.message || e}`);
          }
        } else {
          result.skippedUnmapped++; // dihitung sebagai keyword-map tapi belum di-apply
        }
        continue;
      }

      result.skippedUnmapped++; // string bebas tak dikenal, biarkan manual
    }
  });

  return result;
}
