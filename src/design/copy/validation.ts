/**
 * Senrei Design System — Validation Messages SSOT
 */

export const validationMessages = {
  amountRequired: "Nominal transaksi harus diisi dan lebih besar dari Rp 0",
  amountPositive: "Nominal transaksi tidak boleh bernilai negatif",
  descriptionRequired: "Deskripsi transaksi tidak boleh kosong",
  fundingSourceRequired: "Pilih sumber dana atau metode pembayaran yang valid",
  categoryRequired: "Pilih kategori alokasi anggaran yang valid",
  stageRequired: "Pilih tangga alokasi tabungan",
  paidCardRequired: "Pilih kartu kredit atau akun PayLater pelunasan",
  dateInvalid: "Tanggal transaksi tidak valid",
} as const;
