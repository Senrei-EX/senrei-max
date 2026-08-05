/**
 * merchantClassifier.ts — Pipeline terpadu resolusi kategori merchant:
 *   1. learnedMerchants (koreksi user, tersimpan lokal di IndexedDB)
 *   2. merchantGazetteer (brand terkenal, fuzzy match)
 *   3. keyword regex (jenis barang/jasa generik)
 *   4. fallback "Umum"
 * Dipakai oleh form, report, dan analytics supaya hasil konsisten di semua jalur.
 */
import { getLearnedMerchantsSync } from "./learnedMerchants";
import { resolveMerchantCategorySmart } from "./categoryLabels";

export function resolveMerchantCategoryRobust(text: string, includeLearned = true): string {
  if (!text) return "Umum";

  if (includeLearned) {
    try {
      const learned = getLearnedMerchantsSync();
      for (const lm of learned) {
        if (lm.raw && text.toLowerCase().includes(lm.raw.toLowerCase())) {
          return lm.category || "Umum";
        }
      }
    } catch {
      /* learning tidak tersedia (mis. non-browser) — lanjut pipeline */
    }
  }

  return resolveMerchantCategorySmart(text);
}
