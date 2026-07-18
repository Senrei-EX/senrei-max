# Senrei — Personal Finance Tracker

Aplikasi pencatatan keuangan pribadi dengan dukungan AI multi-model (Gemini + Custom endpoint) untuk parsing transaksi otomatis, visualisasi pengeluaran, dan manajemen tabungan bertahap. Fokus murni di **tracking pengeluaran & alokasi budget** (bukan manajemen saldo/rekening).

## Fitur

- **AI Parsing** — Input transaksi pakai bahasa natural (`"laptop 12jt cicil 12 bulan pakai BCA Visa"`)
- **Multi-Model AI** — Gemini, Custom endpoint (NVIDIA, OpenRouter, Ollama, dll), fallback otomatis
- **Single Source of Truth — PaymentMethodRegistry** — 12 kategori cara bayar + instance rekening/kartu personal (tersimpan di tabel `paymentMethods`). Satu sumber untuk onboarding, profile, form, AI parser
- **Cascading Filter** — Sumber Dana otomatis ter-filter berdasarkan Cara Bayar yang dipilih
- **Accrual vs Cash Flow** — expense biasa, cicilan (entity `installment_plan`), dan debt_payment dipisah secara struktural (`src/lib/transactionService.ts`), dibungkus database transaction (atomic)
- **Widget Komitmen Cicilan** — Total komitmen bulanan + tombol lunasi dipercepat
- **Kartu Kredit / PayLater** — Tracking tagihan & debt_balance per kartu
- **Manajemen Tabungan Bertahap** — Dana Darurat → Tempat Tinggal → Dana Anak → Dana Pensiun
- **Laporan & Insight** — Laporan bulanan + insight AI
- **Penyimpanan Lokal** — IndexedDB (via Dexie), data aman di browser masing-masing user

## Tech Stack

- React + Vite + TypeScript
- IndexedDB (Dexie.js)
- Express.js (dev server / Vite middleware)
- Google Gemini API / OpenAI-compatible API
- Tailwind CSS

## Run Locally

```bash
npm install
npm run dev        # jalan di http://localhost:3000
```

Build & start (production-like):

```bash
npm run build
npm run start
```

## Deploy ke Vercel

```bash
npm install -g vercel
vercel
```

Atau connect repo GitHub ke Vercel (auto-deploy tiap push). Tidak ada environment variable wajib — `GEMINI_API_KEY` opsional (fallback key); API key & AI mode diatur lewat UI app (Profile → AI Settings).

> **Catatan data:** Database ada di **IndexedDB browser user**, bukan di server. Deploy baru = user mulai dari data kosong. Tidak ada migrasi server-side.

## Migrasi Data (Payment Registry)

Tool migrasi ada di `scripts/migratePaymentRegistry.ts` (`analyzeTransactions` + `applyMigration`) dan UI staging di `src/components/MigrationAudit.tsx`.

Cara pakai:
1. Buka app + tambahkan `#migration` di URL: `http://localhost:3000/#migration`
2. Klik **Jalankan Analisis** → lihat laporan (total / cocok registry / potensi salah BUG-02 / unmapped)
3. Centang opsi konfirmasi → **Apply Backfill** (aman-by-default: hanya fix row yang termap jelas; row ambigu & unmapped tidak diubah tanpa centang)

Backfill dibungkus `db.transaction("rw", ...)` (atomic). Backup disarankan sebelum apply.

## Struktur

```
senrei/
├── api/                     # Serverless functions (Vercel)
│   ├── parse-transaction.ts        # AI parser — prompt generate dari registry (P1)
│   ├── generate-financial-insight.ts
│   └── generate-living-cost-estimate.ts
├── scripts/
│   └── migratePaymentRegistry.ts    # Analisis + backfill payment method (P1)
├── src/
│   ├── components/
│   │   ├── TransactionForm.tsx      # Form create/edit reusable (BUG-04)
│   │   ├── MigrationAudit.tsx       # UI staging migrasi (#migration)
│   │   ├── ui/
│   │   │   ├── Overlay.tsx          # Shared modal backdrop (BUG-05)
│   │   │   └── Toast.tsx            # Toast + ConfirmDialog
│   │   └── ...
│   ├── lib/
│   │   ├── db.ts                    # Dexie schema (v9: paymentMethods, installmentPlans)
│   │   ├── paymentRegistry.ts       # SSOT PaymentMethodRegistry (P1)
│   │   ├── categoryLabels.ts        # SSOT kategori + merchant channel/category
│   │   ├── formatters.ts            # SSOT formatIDR
│   │   ├── transactionService.ts    # Handler terpisah expense/cicilan/debt (P3a)
│   │   ├── localParser.ts           # Fallback parser
│   │   └── dailyBudget.ts           # Formula budget dinamis
│   └── App.tsx
├── server.ts         # Express dev server
├── vercel.json       # Vercel config
└── package.json
```

## SSOT (Single Source of Truth)

| Data | Lokasi |
|---|---|
| Cara Bayar & instance rekening | `src/lib/paymentRegistry.ts` |
| Kategori transaksi (Pokok/Jajan/Tabungan) | `src/types.ts` (`TransactionCategory`) |
| Merchant channel & category | `src/lib/categoryLabels.ts` |
| Format Rupiah | `src/lib/formatters.ts` |
| Formula budget dinamis | `src/lib/dailyBudget.ts` |
| Modal overlay | `src/components/ui/Overlay.tsx` |

## Catatan

- Aplikasi **tidak melacak saldo/rekening** — hanya tracking pengeluaran & alokasi.
- Alokasi budget dinamis: porsi Savings mengikuti input user, Needs/Wants menyesuaikan.
- Debt_balance dihitung agregat per kartu (purchases − payments), bukan kolom tersimpan.
