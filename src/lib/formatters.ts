/**
 * formatters.ts — Single Source of Truth untuk format mata uang Rupiah.
 * Ganti 13+ duplikasi Intl.NumberFormat("id-ID") di seluruh komponen.
 */
export function formatIDR(num: number): string {
  if (num === null || num === undefined || isNaN(num)) return "Rp0";
  return "Rp" + new Intl.NumberFormat("id-ID").format(num);
}
