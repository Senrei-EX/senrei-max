# PROGRESS.md — Spend Tracker Revision 1

> Tracker antar-tahap. Diperbarui tiap sesi. Mulai: 2026-07-18.

## STATUS SEKARANG (7 TAHAP SESUAI PROMPT)
- [x] **T0: Audit Ekshaustif** — SELESAI. Lihat `AUDIT-REPORT.md`.
- [x] **P1: PaymentMethodRegistry** — SELESAI (lint + build lolos). Lihat catatan P1 di bawah.
- [x] **P2: Cascading Filter** — SELESAI (lint + build lolos). Lihat catatan P2 di bawah.
- [x] **P3a: Pemisahan struktural + db.transaction()** — SELESAI. Lihat catatan P3a di bawah.
- [x] **P3b: installment_plan + debt_balance per-kartu** — SELESAI. Lihat catatan P3b di bawah.
- [x] **P3c: Widget komitmen bulanan + metric ganda** — SELESAI. Lihat catatan P3c di bawah.
- [ ] **BUG-01: Toast posisi** — BELUM
- [x] **BUG-04: Edit modal TransactionList** — SELESAI (Cara Bayar 12 opsi dari registry, Sumber Dana ditambah, "Asumsi AI" jadi collapsible debug). Full merge ke TransactionForm = sub-task terpisah.
- [ ] **BUG-05: Overlay shared** — BELUM

### CATATAN P1 (done 2026-07-18)
**File baru:** `src/lib/paymentRegistry.ts` (SSOT: 12 kategori + instance default + helper `getFundingSources`, `isCcOrPaylaterSource`, `matchFundingSourceFromText`, `buildFundingSourcePromptList`), `scripts/migratePaymentRegistry.ts` (migration staging, NO auto-apply).
**DB:** `db.ts` v7→v8 tambah tabel `paymentMethods` + helper `getPersonalFundingInstances`, `upsertFundingInstance`, `deleteFundingInstance`.
**Refactor (semua pakai registry):** TransactionForm, ProfileTab, QuickDepositModal, Onboarding, localParser, api/parse-transaction.ts, TransactionList edit modal.
**Belum (P1-followup, sesi terpisah):** (a) `profile.customFundingSources` → migrasi penuh ke tabel `paymentMethods` (saat ini masih state lokal + ALL_FUNDING_SOURCES registry); (b) `CC_PAYLATER_IDS` duplikat di App.tsx:716/1128, AnalyticsTab:103, ProfileTab:1251 → ganti `isCcOrPaylaterSource` (masuk tahap SSOT konsolidasi); (c) dropdown paidCardId hardcoded (TransactionForm:456, ProfileTab:1168) → ambil dari registry kategori Kartu Kredit/PayLater.
**Verifikasi:** `npx tsc --noEmit` lolos, `npm run build` lolos. Tidak di-push (aturan user).

### CATATAN P2 (done 2026-07-18)
**Registry helper baru:** `getValidFundingCategoriesForPaymentMethod(detail)` → daftar kategori instance valid per Cara Bayar.
**TransactionForm:** dropdown Sumber Dana sekarang di-filter oleh `validFundingCats` (dari paymentMethodDetail, atau [Bank,Cash,E-Wallet] saat mode pelunasan isCcPayment). Reset otomatis `fundingSource` saat Cara Bayar diganti (useEffect). Empty state: option "— Tidak ada sumber dana..." + warning text kalau kategori valid tapi instance kosong. Selesaikan BUG-07.
**Verifikasi:** tsc + build lolos.

### CATATAN P3a (done 2026-07-18)
**File baru:** `src/lib/transactionService.ts` — handler TERPISAH: `addExpense` (expense biasa), `addInstallmentPlan` (cicilan explode), `addDebtPayment` (pelunasan CC/paylater), `updateTransaction`, `deleteTransaction`. Semua aksi multi-tabel dibungkus `db.transaction("rw", ...)` → atomicity/rollback (tx + subscriptions + aiOverrides + userProfile + stages). debt_payment TIDAK menyentuh budget kategori (hanya add tx + syncStages yang recompute tabungan, bukan kebutuhan/keinginan → aman dari dobel-hitung).
**App.tsx:** `handleAddTransaction` jadi thin dispatcher ke service (berdasarkan isCcPayment/isInstallment). `handleDeleteTransaction`/`handleUpdateTransaction` pakai service.
**Catatan:** debt_balance per-kartu = P3b (belum ada kolom; saat ini aggregate dari tx di AnalyticsTab/App). Installment_plan entity = P3b.
**Verifikasi:** tsc + build lolos.

### CATATAN P3b (done 2026-07-18)
**types.ts:** tambah `InstallmentPlan` + `InstallmentCycleStatus`. **db.ts v9:** tabel `installmentPlans` + helper `getActiveInstallmentPlans`, `getMonthlyInstallmentCommitment`, `createInstallmentPlan`, `markInstallmentCyclePaid`, `settleInstallmentEarly`. **transactionService:** `addInstallmentPlan` simpan plan row (atomic dgn tx). debt_balance tetap AGGREGATE per-kartu (sudah benar: purchases − payments by card.id di App). Early payoff helper tersedia (belum di-wire ke UI tombol — sub-task). **Catatan:** App explode cicilan (400-417) TETAP dipakai, plan entity sebagai metadata tambahan. Tidak rebuild.
**Verifikasi:** tsc + build lolos.

### CATATAN P3c (done 2026-07-18)
**App.tsx:** widget "Total Komitmen Cicilan Bulanan" (live query `getMonthlyInstallmentCommitment`) + jumlah plan aktif. **TransactionForm:** warning validasi saat centang cicilan (proyeksi komitmen vs porsi kebutuhan >50%). **Metric ganda** (Spending vs Cash Keluar) sudah ada di App (tidak diubah, verified). **formatters.ts** baru (SSOT formatIDR) — diimpor di TransactionForm; konsolidasi 13 file lain = tahap SSOT terpisah.
**Verifikasi:** tsc + build lolos.

## KEPUTUSAN PENTING (dari klarifikasi user)
1. **Cicilan sudah jalan** di app (App.tsx:400-417 explode N tx). Prompt P3 yang bilang "belum ada" ADALAH SALAH. → P3 = perkuat, BUKAN rebuild.
2. **App sudah kecualikan CC/paylater biasa dari cash budget harian** (App.tsx:726-740). Lebih canggih dari prompt. → P3 koreksi prompt.
3. **Pokok/Jajan/Tabungan = Needs/Wants/Savings** (sama, jangan rename).
4. **Tidak push ke GitHub** sampai test lokal beres.
5. **Migrasi = script saja**, tidak auto-apply ke DB.
6. **Tidak ada test suite** → verifikasi manual.
7. **Backup ada** di `senrei-fin-backup-20260718-202747`.

## DUPLIKASI TERDETEKSI (bukti konkret)
- `formatIDR`: 13 tempat (AnalyticsTab, EdukasiTab, GoalsTab, Onboarding, PaceBar, ProfileTab, QuickDepositModal, ReportTab, StageUnlockModal, StaircaseVisual, TransactionList:70, App) — TAMBAH TransactionList:70
- Modal edit TransactionList `editingTx` (line 400-660): Cara Bayar hardcoded 6 opsi (521-526, no Debit/Credit Card), TIDAK ada field Sumber Dana (handleSaveEdit 139-146 tidak simpan fundingSource), accordion "Asumsi AI" (348-353, 530-627)
- **3 SUMBER PAYMENT METHOD BERBEDA (TEMUAN KRUSIAL):** (1) `api/parse-transaction.ts:429-433` system prompt LLM (14 bank+7 ewallet+11 paylater/CC+2 tunai, paymentMethodDetail 12); (2) `lib/localParser.ts:342-388` fallback (19 fundingSource, paymentMethodDetail 7, TIDAK ada Permata/Danamon/OCBC/Maybank/Jago/SeaBank/blu/Neo/BSI & TIDAK ada Voucher/Balance/Auto Debit/Paid by Someone); (3) `TransactionForm.tsx:61-76` ALL_PAYMENT_METHODS(12)+ALL_FUNDING_SOURCES(34). → P1 harus satukan ke registry, system prompt LLM generate dari registry.
- `merchantCategory` (9 nilai) & `merchantChannel` (4 nilai) KONSISTEN di 4 tempat → SSOT `lib/merchantRegistry.ts` (masih hardcoded di localParser:403-421).
- Skema output LLM (`api/parse-transaction.ts:441`) SUDAH cocok `Transaction` type, tapi paymentMethodDetail/fundingSource tidak divalidasi vs registry.
- `CC_PAYLATER_IDS`: 4 tempat identik (AnalyticsTab:102, dailyBudget:148, App:715, App:1127)
- `ALL_PAYMENT_METHODS`: TransactionForm:61 + DUPLIKAT ProfileTab:46
- `ALL_FUNDING_SOURCES`: TransactionForm:76 (diimpor ProfileTab, QuickDepositModal, App)
- Formula 0.5/0.3/0.2: db:286, categoryLabels:100, GoalsTab:197-200 (beda), App:206/745 (dinamis)
- Hardcoded warna: emerald-700, slate-205, cyan-100, indigo-100, purple-50, fuchsia-600, #065f46, #C4983E, teal-350

## FILE YANG SUDAH DIBACA (Tahap 0)
db.ts, types.ts, localParser.ts, categoryLabels.ts, dailyBudget.ts, ThemeContext.tsx,
App.tsx (sebagian besar), TransactionForm.tsx, Onboarding.tsx, ProfileTab.tsx,
AnalyticsTab.tsx, ReportTab.tsx, PaceBar.tsx, GoalsTab.tsx, QuickDepositModal.tsx,
StageUnlockModal.tsx, StaircaseVisual.tsx, TransactionList.tsx, ActivityHeatmap.tsx,
EdukasiTab.tsx, StageUnlockModal.tsx, CycleProgressRing.tsx, ErrorBoundary.tsx

## NEXT STEP
Selesai P1/P2/P3(a,b,c) + BUG-01/02/03/04/05/06/07. Tersisa: BUG-07 sudah otomatis (P2),早期-payoff UI tombol (sub-task). Stop untuk verifikasi manual / push.

### CATATAN BUG-02/03/06 (done 2026-07-18)
**BUG-03 (onboarding kartu kredit):** `Onboarding.tsx` tambah state `onboardingCards`/`newCardName`/`newCardBank`/`newCardCategory`. Saat "Credit Card" atau "PayLater" dicentang di Step 7, muncul inline form (Nama Bank + Jenis + Nama Kartu) → tambah instance `FundingSourceInstance` (id `"<bank> - <nama>"`, isPersonal:true) ke `onboardingCards` & `preferredFundingSources`. Tombol Lanjut didisable kalau CC/PayLater dicentang tapi `onboardingCards.length===0` (wajib ≥1 kartu). `handleFinish` jadi async → `upsertFundingInstance(card)` per kartu sebelum `onComplete`.
**BUG-06:** Onboarding payment methods = `PAYMENT_METHOD_CATEGORIES` (registry) & funding sources = `getFundingSources` (registry) → sudah sama dengan Profile. (Default `preferredFundingSources` awal masih hardcode BCA/GoPay/DANA/OVO tapi itu hanya nilai awal checkbox, bukan daftar opsi — daftar opsi dari registry.)
**BUG-02 (root cause):** `api/parse-transaction.ts` sekarang terima `personalInstances` dari client & lewatkan ke `buildFundingSourcePromptList(personalInstances)` → daftar fundingSource di system prompt LLM SEKARANG menyertakan kartu personal user (termasuk yg dibuat saat onboarding). Client `AITransactionInput.tsx` kirim `personalInstances` (live query `getPersonalFundingInstances`) di tiap payload (gemini/custom/single). Sebelumnya `buildFundingSourcePromptList()` dipanggil tanpa argumen → hanya default sources → LLM fallback ke "tunai"/"BCA".
**Verifikasi:** tsc+build lolos. DoD BUG-02 butuh 3 contoh kalimat via AI (manual, tidak ada test suite) — lihat catatan verifikasi.

### CATATAN P3b early-payoff UI (done 2026-07-18)
Widget P3c diperluas jadi `InstallmentCommitmentWidget` (di App.tsx, setelah App). Menampilkan tiap plan aktif (deskripsi, cicilan/bln, progres lunas paidCycles/tenor, sisa) + tombol "Lunasi" yang panggil `confirmAsync` → `settleInstallmentEarly(plan.id)` (status → settled_early, paidCycles=tenor) + toast sukses/error. Pakai `useToast` (komponen child dari ToastProvider, aman). `settleInstallmentEarly` diimpor ke App.
**Verifikasi:** tsc+build lolos. Todo P3b full done (entity + widget + early payoff UI).

### CATATAN THEME CLEANUP (done 2026-07-18)
Bersihkan hardcode warna legacy (`emerald-*`, `teal-*`, `amber-*`, `slate-250`, `#065f46`, `#0B1511`) di file yang disentuh → token tema `var(--...)`. Mapping: `emerald-700`→`var(--accent)`, `emerald-800`→`var(--accent)` (accent slider/fill), `teal-400`→`var(--accent-hover)`, `emerald-700/20`+`emerald-950/20`→`var(--border)`, `amber-100/200`→`var(--border)`, `slate-250`→`var(--border)`, `#065f46`→`var(--accent)`, gradient reveal `from-emerald-800 to-teal-900 text-white`→`from-[var(--accent)] to-[var(--accent-hover)] text-[var(--accent-text)]`. File: Onboarding.tsx, AITransactionInput.tsx, App.tsx. Hasil scan: TIDAK ADA lagi `emerald-`/`teal-`/`#065f46`/`slate-250`/`amber-` di seluruh src. Semua fitur (baru & legacy di file tsb) kini ikut light/dark mode.
**Verifikasi:** tsc+build lolos.

### CATATAN BUG-01 (done 2026-07-18)
Toast container z-index dinaikkan `z-[70]` → `z-[100]` (di atas header sticky z-40 & semua modal z-50/60). Posisi tetap `bottom-20` (di bawah layar, tidak tertimpa header). ProfileTab punya toast lokal sendiri (`top-6 z-[999]`, sudah di atas). **Verifikasi:** tsc+build lolos. Manual: toast muncul di bawah layar, di atas header, baik mobile maupun desktop.

### CATATAN BUG-05 (done 2026-07-18)
Buat `src/components/ui/Overlay.tsx` (shared backdrop: `fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm`). Refactor ke Overlay: `ui/Toast.tsx` (ConfirmDialog), `QuickDepositModal.tsx`, `Onboarding.tsx` (crop modal), `ProfileTab.tsx` (crop modal), `TransactionList.tsx` (edit modal — tambah click-outside close). Sisa 1 `bg-[var(--accent)]/40 backdrop-blur-md` di StageUnlockModal: itu overlay dekoratif di DALAM card (bukan page mask), dibiarkan. AnalyticsTab month-picker pakai full-screen card sheet (bukan dimmed mask), dibiarkan. **Verifikasi:** tsc+build lolos; semua page-modal sekarang pakai blur gelap konsisten.

### CATATAN MIGRASI STAGING + SSOT FORMATTER (done 2026-07-18)
**Migrasi data existing (P1 WAJIB):** Buat src/components/MigrationAudit.tsx � diakses via URL hash #migration, READ-ONLY (tidak ubah DB, sesuai 'never auto-apply'). Panggil nalyzeTransactions(txs, personalInstances) dari scripts/migratePaymentRegistry.ts, tampilkan laporan: total / punya fundingSource / cocok registry / potensi salah (BUG-02) / unmapped + tabel detail per row. Backup sudah ada (senrei-fin-backup-20260718-202747). CARA PAKAI: buka app + tambah #migration di URL -> klik 'Jalankan Analisis' -> salin laporan -> konfirmasi manual sebelum backfill (backfill function BELUM dibuat - script baru analisis, sesuai aturan user).
**SSOT Formatter:** Konsolidasi ormatIDR ke src/lib/formatters.ts. Hapus 13 definisi lokal (Intl.NumberFormat('id-ID')) di AnalyticsTab, EdukasiTab, GoalsTab, Onboarding, PaceBar, ProfileTab, ReportTab, StageUnlockModal, StaircaseVisual, TransactionList, App -> semua impor rom '../lib/formatters'. (ormatNumberWithDots/parseNumberFromDots di Onboarding/ProfileTab/TransactionList & ormatNumber di QuickDepositModal dibiarkan - formatter input TANPA prefix 'Rp', beda tujuan.) Sisa duplikasi SSOT lain (kategori transaksi, merchant category/channel, formula budget dinamis) BELUM dikonsolidasi - butuh refactor logic berisiko, dilaporkan di audit tapi tidak diubah tanpa konfirmasi.
**Verifikasi:** tsc+build lolos; tidak ada lagi ormatIDR = lokal di src.

### CATATAN MIGRASI APPLY (done 2026-07-18, user setuju apply)
Tambah fungsi pplyMigration(txs, personal, opts) di scripts/migratePaymentRegistry.ts (mutasi via db.transactions.update dalam db.transaction('rw')). Aman-by-default: hanya ubah row yg mappedTo jelas & beda; row BUG-02 ('Cash Wallet' + keyword CC) & unmapped TIDAK diubah kecuali centang konfirmasi ixBug02Candidates/ixKeywordMapped. MigrationAudit.tsx tambah section Backfill: centang konfirmasi -> tombol 'Apply Backfill' -> jalankan applyMigration -> tampilkan hasil (changed/skipped/errors). Cara pakai: buka app + #migration -> Analisis -> centang opsi -> Apply. Backup ada di senrei-fin-backup-20260718-202747.
**SSOT Formatter:** SUDAH SELESAI (13 file konsolidasi ke lib/formatters, tidak ada lagi ormatIDR = lokal).
**Verifikasi:** tsc+build lolos.

### CATATAN SSOT MERCHANT CHANNEL/CATEGORY (done 2026-07-18)
Konsolidasi merchant channel & category ke src/lib/categoryLabels.ts sebagai SSOT tunggal:
- MERCHANT_CHANNELS (Offline Store/Online Store/Marketplace/Subscription + emoji)
- MERCHANT_CATEGORIES (11 kategori + emoji, lengkap incl Kesehatan/Pendidikan/Layanan Digital)
- MERCHANT_CATEGORY_KEYWORDS (regex->id, mencakup semua kategori analytics)
- getMerchantChannelMeta(id), esolveMerchantCategory(text)
Refactor pemanggil ke SSOT: TransactionForm (dropdown channel+category -> map MERCHANT_*), TransactionList (emoji map + dropdown channel), App.tsx (emoji channel), AnalyticsTab (regex chain -> resolveMerchantCategory), api/parse-transaction.ts (system prompt channel/category -> list dari SSOT). Tidak ada lagi hardcode option list di komponen.
Catatan: kategori transaksi (Pokok/Jajan/Tabungan) & formula budget dinamis SUDAH terpusat (TransactionCategory enum + dailyBudget.ts) � tidak diubah.
**Verifikasi:** tsc+build lolos; tidak ada lagi <option value="Offline Store"> hardcode di src (sisa hanya assignment ID valid).
