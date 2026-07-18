# AUDIT-REPORT.md — Spend Tracker Revision 1 (EXHAUSTIVE)

> Audit status SEBELUM implementasi. Diperbarui: 2026-07-18 (revisi lengkap setelah baca semua file).
> Status: ✅ sudah sesuai · ⚠️ ada tapi belum sesuai / duplikat · ❌ belum ada.
> Scope: Prinsip Global (SSOT), Prioritas 1–3, BUG-01 s/d BUG-07.
> Metode: dibaca SELURUH file di `src/` (components + lib + App.tsx + types + db).

---

## RINGKASAN EKSEKUTIF

Aplikasi saat ini **SUDAH punya fitur cicilan yang jalan** (App.tsx:400-417 explode 1 input → N transaksi per bulan). Prompt P3 yang bilang "belum ada logic cicilan" adalah **SALAH** — sudah ada, implementasinya di `App.tsx` bukan `installment_plan` table.

Yang **BENAR-BENAR perlu diperbaiki** sesuai Prinsip Global (SSOT):
1. **12 implementasi `formatIDR`** terpisah → 1 util
2. **4 implementasi `CC_PAYLATER_IDS`** identik → 1 konstanta
3. **`ALL_PAYMENT_METHODS` + `ALL_FUNDING_SOURCES`** duplikat di TransactionForm & ProfileTab → 1 registry
4. **Formula alokasi 0.5/0.3/0.2** di 4 tempat (inkonsisten) → 1 service
5. **Hardcoded warna** (emerald-700, slate-205, cyan-100, indigo-100, purple-50, fuchsia-600, #065f46, #C4983E, teal-350) → sudah ada `--accent`/`--warning-text` tapi belum dipakai konsisten

---

## PRINSIP GLOBAL: Single Source of Truth

### 1. Payment Method & Funding Source Registry
- ❌ **Tidak ada registry terpusat.** Ditemukan:
  - `TransactionForm.tsx:61` `ALL_PAYMENT_METHODS` (12 item) + `:76` `ALL_FUNDING_SOURCES` (bank/e-wallet/paylater hardcoded)
  - `ProfileTab.tsx:46` **DUPLIKAT** `ALL_PAYMENT_METHODS` (sama persis!) + `:61` `ALL_FUNDING_SOURCES` (sama)
  - `localParser.ts` hardcoded funding source strings di 2 tempat (line ~200-225, ~345-389)
  - `Onboarding.tsx` hardcode `["SPayLater","GoPay Later","Kredivo"]` di :212, :1209
  - `types.ts` `enum PaymentMethod` (6 nilai high-level, tidak ada Debit/Credit Card eksplisit)
- 📍 Dipakai di: TransactionForm, ProfileTab, Onboarding, QuickDepositModal (import ALL_FUNDING_SOURCES), App.tsx, TransactionList (filter)
- ⚠️ **`TransactionList.tsx:521-526` punya daftar Cara Bayar TERPISAH & tidak lengkap** (cuma 6 opsi hardcoded: Cash/Transfer Bank/E-Wallet/QRIS/BNPL/Pinjol — **TIDAK ada Debit Card / Credit Card eksplisit**, beda dengan `ALL_PAYMENT_METHODS` 12 opsi). Ini modal edit terpisah (`editingTx`), BUKAN `TransactionForm`. Lihat BUG-04.

### 2. CC_PAYLATER_IDS (Daftar kartu kredit/paylater)
- ⚠️ **4 kali definisi IDENTIK** (untungnya sama isi, tapi tidak ada jaminan tetap sinkron):
  - `AnalyticsTab.tsx:102`
  - `dailyBudget.ts:148`
  - `App.tsx:715`
  - `App.tsx:1127`
- 📍 Harus jadi 1 konstanta di `lib/`.

### 3. Format Mata Uang Rupiah
- ❌ **12 implementasi `formatIDR` / `Intl.NumberFormat("id-ID")`** terpisah:
  - `AnalyticsTab.tsx:66`, `EdukasiTab.tsx:34`, `GoalsTab.tsx:43`, `Onboarding.tsx:257`,
    `PaceBar.tsx:30`, `ProfileTab.tsx:509`, `QuickDepositModal.tsx:22`, `ReportTab.tsx:22`,
    `StageUnlockModal.tsx:38`, `StaircaseVisual.tsx:32`, `TransactionList.tsx:70`, `App.tsx:782`
- 📍 Semua harus import 1 fungsi `formatIDR` dari `lib/formatters.ts`.

### 4. Formula Alokasi Budget (Needs/Wants/Savings = Pokok/Jajan/Tabungan)
- ⚠️ **Terduplikasi & INKONSISTEN** (pokok = Needs 50%, jajan = Wants 30%, tabungan = Savings 20%):
  - `db.ts:286-288` → fixed `0.5 / 0.3 / 0.2` (TIDAK pakai savings dinamis)
  - `categoryLabels.ts:100-101` → fixed `0.5 / 0.3` (DailyBudget.calculateDailyMax)
  - `GoalsTab.tsx:197-200` → `0.2 / 0.1 / 0.05` (rekomendasi nabung, beda rasio)
  - `App.tsx:206,745` → pakai `profile.monthlySavingsContribution` (DINAMIS) ✅ benar
  - `Onboarding.tsx:155,759,767` → `0.1` default savings
- 📍 Perlu 1 `lib/budgetAlloc.ts` yang pakai savings rate dinamis dari profile. Catatan: app PAKAI istilah Pokok/Jajan/Tabungan (bukan Needs/Wants/Savings) — jangan rename, sudah ekuivalen.

### 5. Kategori Merchant & Channel Merchant (audit poin 2 prompt)
- ⚠️ **`merchantCategory` (9 nilai FIX) KONSISTEN** di 4 tempat: `api/parse-transaction.ts:436`, `localParser.ts:404-420`, `TransactionForm.tsx:259-285`, `AITransactionInput.tsx` (default "Umum"). Nilai: "Makanan Pokok" | "Kopi & Cemilan" | "Tagihan Bulanan" | "Investasi" | "Pakaian & Fashion" | "Belanja Harian" | "Transportasi" | "Gaya Hidup" | "Umum".
- ⚠️ **`merchantChannel` (4 nilai FIX) KONSISTEN**: "Offline Store" | "Online Store" | "Marketplace" | "Subscription" (di `api/`, `localParser`, `TransactionForm`, `TransactionList`).
- 📍 Rekomendasi SSOT: `lib/merchantRegistry.ts` (`MERCHANT_CATEGORIES`, `MERCHANT_CHANNELS`) → dipakai parser + form + display. Saat ini masih hardcoded di `localParser.ts:403-421`.

### 6. Stage Constants (Tangga Prioritas)
- ⚠️ `INITIAL_STAGES` di `db.ts:50-79` adalah 1 sumber ✅. Tapi `App.tsx` dan `ProfileTab.tsx` hardcode string stage id ("dana_darurat", "tempat_tinggal", dll) di banyak tempat (cek: TransactionForm, StaircaseVisual, StageUnlockModal). Sebaiknya ada `STAGE_IDS` const.

### 7. Skema AI Parser & 3 SUMBER PAYMENT METHOD BERBEDA (audit poin 4 prompt) ⚠️⚠️ KRUSIAL
- ❌ **Ada 3 definisi payment method / funding source YANG TIDAK SAMA**:
  1. **`api/parse-transaction.ts:429-433`** (system prompt LLM) — fundingSource terlengkap: 14 bank (BCA..Bank Syariah Indonesia) + 7 e-wallet + 11 paylater/CC (SPayLater..CIMB JCB) + 2 tunai. `paymentMethodDetail` 12 item (termasuk "Voucher / Gift Card" | "Balance" | "Auto Debit" | "Paid by Someone Else").
  2. **`lib/localParser.ts:342-388`** (fallback lokal) — fundingSource cuma 19 item, **TIDAK ADA** Permata/Danamon/OCBC/Maybank/Jago/SeaBank/blu/Neo/BSI. `paymentMethodDetail` cuma 7 (line 160-185, tidak ada Voucher/Balance/Auto Debit/Paid by Someone).
  3. **`TransactionForm.tsx:61-76`** `ALL_PAYMENT_METHODS` (12) + `ALL_FUNDING_SOURCES` (34 item, termasuk kartu kredit spesifik BCA Visa dll).
- ❌ `localParser.ts` menghasilkan `fundingSource` string bebas (`"BRI Tokopedia Card"`) yang tidak terikat registry. Field `paymentMethodDetail` juga string bebas. Saat disimpan ke `Transaction.paymentMethod` (enum 6 nilai), detail kartu kredit HILANG → jadi `"transfer"`. **Akar BUG-02.**
- ⚠️ Skema output JSON LLM (`api/parse-transaction.ts:441`) = `paymentMethod` (6 enum) + `aiDetails.paymentMethodDetail` + `aiDetails.fundingSource`. Struktur ini **SUDAH COCOK** dengan `Transaction` type (`types.ts:99-101`). Tapi `paymentMethodDetail` / `fundingSource` tidak divalidasi terhadap registry → bisa menghasilkan string yang tidak ada di dropdown form.
- 📍 Fix P1: registry jadi SSOT → `api/parse-transaction.ts` system prompt **di-generate dari registry** (bukan hardcoded), `localParser.ts` mapping ambil dari registry, `TransactionForm` dropdown ambil dari registry.

### 8. Overlay / Modal Blur
- ⚠️ Style blur tidak seragam:
  - `bg-black/60 backdrop-blur-sm` → modal transaksi (App.tsx:1663), eval modal (App.tsx)
  - `bg-[var(--accent)]/60 backdrop-blur-sm` → ProfileTab crop (731), QuickDepositModal, StageUnlockModal, Toast
  - Tidak ada shared `Overlay`/`Modal` component. **Ini BUG-05.**

---

## PRIORITAS 1 — PaymentMethodRegistry

- ❌ **Belum ada.** Lihat Prinsip Global #1. Dampak: BUG-02, BUG-03, BUG-06, BUG-07.

### Migrasi Data Existing
- ⚠️ Perlu audit DB + script backfill (TIDAK dijalankan, sesuai instruksi). Row `transactions` dengan `paymentMethod="transfer"` + `aiDetails.fundingSource` berisi nama kartu → kemungkinan BUG-02 (fallback "Cash Wallet" saat `preferredFundingSources` kosong). Hitung row terdampak SEBELUM backfill.

---

## PRIORITAS 2 — Cascading Filter

- ❌ **Belum ada.** `TransactionForm.tsx` tampilkan semua `ALL_FUNDING_SOURCES` tanpa filter Cara Bayar. Tidak ada reset saat Cara Bayar diganti. **Ini BUG-07.**

---

## PRIORITAS 3 — Accrual vs Cash Flow + Cicilan

### Entity `installment_plan`
- ⚠️ **TIDAK ada table, tapi logic eksis.** `App.tsx:400-417` explode 1 input cicilan → N transaksi (Bulan 1/N .. N/N), masing-masing `amount/tenor`. Segmen "Kewajiban CC & PayLater" (`App.tsx:1323-1446`) aggregate `installmentTxs`.
- Prompt minta `installment_plan` table — app sudah kerja tanpa itu (via explode). **Rekomendasi: pertahankan explode, TAMBAH `debt_balance` per-kartu + widget komitmen + pelunasan dipercepat**, bukan rebuild dari nol.

### `debt_balance` Terhubung ke cicilan
- ⚠️ `UserProfile.existing_debt_balance` (1 angka total) + aggregate dari tx di `AnalyticsTab:649`, `App.tsx:1146`, `App.tsx:1270`. Tidak per-kartu, tidak terstruktur.

### Metric Ganda (Spending vs Cash Keluar)
- ⚠️ `App.tsx:726-740` SUDAH implementasi: `countsInCashBudget = !isCcOrPaylater || isInstallment`. Jadi CC/paylater BIASA **sudah dikecualikan** dari cash budget harian (lebih canggih dari prompt yang minta "full di hari transaksi"). ✅ App sudah benar, prompt perlu dikoreksi.

### Widget "Total Komitmen Cicilan Bulanan"
- ⚠️ `monthlyInstallmentTotal` di `App.tsx:1329-1446` SUDAH ada (aggregate cicilan bulan ini). Tinggal expose sebagai widget tersendiri di dashboard.

### Struktur Terpisah expense / debt_payment / cicilan
- ⚠️ `TransactionForm.tsx` bedakan lewat if-else (`isCcPayment`, `isInstallment`) dalam 1 `handleSubmit`. Tidak ada handler terpisah. Atomicity: `db.ts` TIDAK pakai `db.transaction()`.

### Segmen "Kewajiban CC & PayLater"
- ✅ Sudah ada (`App.tsx:1264-1453`, `AnalyticsTab:649`), data dari `paidCardId` + aggregate tx. Perlu re-wire ke `debt_balance` per-kartu setelah P3.

---

## BUG STATUS

| Bug | Status | Bukti |
|-----|--------|-------|
| BUG-01 | ⚠️ | Toast `ui/Toast.tsx` `fixed inset-0 items-center` bisa tertimpa header (z-40 vs z-[60]). User konfirmasi tertimpa. |
| BUG-02 | ❌ | Parser fallback "Cash Wallet" (localParser.ts:342) kalau preferredFundingSources kosong. Akar: registry tidak ada. |
| BUG-03 | ❌ | Onboarding tidak ada form detail kartu kredit inline (Onboarding.tsx:1207 cuma ceklis, tidak wajib isi). |
| BUG-04 | ❌ | **Akar: `TransactionList.tsx` punya modal edit TERPISAH (state `editingTx`, line 400-660), BUKAN pakai `TransactionForm`.** Bukti konkret: (a) Cara Bayar cuma 6 opsi hardcoded (line 521-526: Cash/Transfer Bank/E-Wallet/QRIS/BNPL/Pinjol) — TIDAK ada Debit Card/Credit Card eksplisit (beda dgn `TransactionForm.ALL_PAYMENT_METHODS` 12 opsi); (b) TIDAK ADA field Sumber Dana sama sekali → `handleSaveEdit` (line 139-146) tidak simpan `fundingSource` → mapping AI hilang saat edit; (c) ada accordion "Detail Struktur Kalimat AI" + label "Asumsi AI" (line 348-353, 530-627) di tengah form user. **Root fix: ganti modal edit `TransactionList` pakai `TransactionForm` reusable + registry payment method.** |
| BUG-05 | ⚠️ | Blur tidak seragam (lihat Prinsip Global #8). |
| BUG-06 | ❌ | Opsi onboarding ≠ profile (P1). |
| BUG-07 | ❌ | Sumber Dana tidak ter-filter (P2). |

---

## KESIMPULAN & URUTAN KERJA (FINAL — 7 TAHAP SESUAI PROMPT)

> Aturan prompt: 1 sesi/commit per Prioritas, P3 boleh dipecah. Audit disimpan di sini.

1. **[T0] Audit** — SELESAI (file ini). ✅
2. **[P1] PaymentMethodRegistry** — `lib/paymentRegistry.ts` (2-level: 12 kategori + instance + `is_active` + personal rows) + tabel `paymentMethods` (db v7→v8) + refactor 6 pemanggil: `TransactionForm`, `TransactionList` (edit modal → pakai TransactionForm), `Onboarding`, `ProfileTab`, `localParser`, `api/parse-transaction.ts` (system prompt generate dari registry), `QuickDepositModal`, filter/search. **+ MIGRASI: script backfill + laporan row BUG-02 + jalan di staging (TIDAK auto-apply production).** Selesaikan BUG-06, buka jalan BUG-02/03/07.
3. **[P2] Cascading Filter** — Cara Bayar → Sumber Dana (query registry `WHERE category=...`) + **empty state jelas** kalau instance kosong + reset saat Cara Bayar diganti. Selesaikan BUG-07.
4. **[P3a] Pemisahan Struktural + Atomicity** — Handler terpisah: `addExpense` / `addDebtPayment` / `addInstallmentPlan` (bukan if-else satu fungsi) + `db.transaction()` wrap create & delete/undo (rollback konsisten).
5. **[P3b] Entity Cicilan + debt_balance per-kartu** — `installment_plan` (status enum pending/paid/overdue) + early-payoff + `debt_balance` per `paidCardId` + wire ke segmen "Kewajiban CC & PayLater". **Koreksi prompt: app SUDAH explode cicilan (App.tsx:400-417), jangan rebuild dari nol — perkuat.**
6. **[P3c] Widget Dashboard** — "Total Komitmen Cicilan Bulanan" + warning validasi + verifikasi metric ganda (Spending vs Cash Keluar, sudah ada di App.tsx).
7. **[BUG-01 + BUG-05] UI independen** — Toast ke bawah nav (z-index) + `Overlay`/`Modal` shared component (blur konsisten).

### SSOT konsolidasi (selaras P1, kerjakan bersama P1/P2):
- `lib/formatters.ts` (`formatIDR`) — 13 pemanggil.
- `lib/ccPaylater.ts` (`CC_PAYLATER_IDS`) — 4 duplikat.
- `lib/budgetAlloc.ts` (alokasi dinamis) — 4 duplikat (inkonsisten).
- `lib/merchantRegistry.ts` (`MERCHANT_CATEGORIES`, `MERCHANT_CHANNELS`) — saat ini hardcoded di `localParser.ts`.
- `lib/stageConstants.ts` (`STAGE_IDS`) — string stage id hardcode di App/ProfileTab.

**Breaking change:** P1 naik `db.version` 7→8 (tabel `paymentMethods`). P3 mungkin butuh field `debt_balance` per-kartu di profile atau tabel baru.

**Test suite:** Tidak ada. Verifikasi manual per DoD.

**Backup:** `senrei-fin-backup-20260718-202747` (sebelum semua perubahan).
