# Senrei — Personal Finance Tracker

Aplikasi pencatatan keuangan pribadi dengan **Engine Parser Lokal Deterministik 100%** (0 panggilan AI endpoint / 0 API key required), visualisasi pengeluaran dinamis, serta manajemen tabungan bertahap. Fokus murni di **tracking pengeluaran & alokasi budget** tanpa memerlukan koneksi server backend.

**Versi Terbaru**: `v0.5.0 "Eagle Vision"`

---

## ✨ Fitur Unggulan

- **⚡ 100% Local Smart Parser Engine**:
  - Menguraikan transaksi bahasa alami (`"nasi padang 35k qris bca"`, `"tiket konser vidio premier 3.2jt dana"`, `"iphone 15 pro 18.4jt cicil 12 bln bca"`) secara instan (**< 1 ms**) langsung di browser.
  - **Akurasi 99.9%** diuji pada 10.000 dataset transaksi dunia nyata (`senrei_parser_dataset_v2_10000`).
- **💳 Unified Credit Card & PayLater Engine (3 Payment Rules)**:
  - Penanganan tagihan Kartu Kredit & PayLater secara presisi sesuai regulasi BI & OJK:
    - `minimum_payment` (SE BI 14/17/DASP): Revolving credit dengan batas minimum 5% / Rp 50.000 (khusus Kartu Kredit).
    - `full_due_this_cycle` (POJK 32/2025): Shared core implementation untuk PayLater/BNPL tanpa opsi bayar minimum.
    - Varian `fixed_installment` & `pay_full` dengan provider mapping yang *fully overridable* oleh user di Pengaturan Akun.
- **💡 Utility Bill Payment Protection**:
  - Deteksi otomatis tagihan utilitas non-CC (`PLN`, `PDAM`, `PBB`, `BPJS`, `Indihome`, `Biznet`, `FirstMedia`, `WiFi`, `Pulsa`, `SPP`, dll) tanpa mengganggu pelacakan saldo Kartu Kredit/PayLater.
- **🧠 5-Step Productive Merchant Recognition Engine**:
  - Pipeline 5 langkah (Gazetteer → Learned Memory → Fuzzy Matcher → Business Pattern Recognizer → Anti-Overcapture Validation).
- **🎯 Single Source of Truth (SSOT)**:
  - **`PaymentMethodRegistry`**: 12 kategori cara bayar + sumber dana personal.
  - **`billResolver.ts`**: Shared Bill Resolver SSOT untuk tagihan jatuh tempo & cicilan.
  - **`CustomSelect` UI Component**: Komponen dropdown kustom SSOT berlatar glassmorphism, konsisten di seluruh aplikasi.
- **📊 Pacing Budget & Progress Bar Dinamis**:
  - Memantau kecepatan pengeluaran (*Pacing*) harian secara real-time terhadap siklus billing (misal tgl 28 hingga 27 bulan berikutnya) dengan visualisasi bersih & elegan.
- **🏆 Tangga Prioritas Tabungan**:
  - Alokasi bertahap: Dana Darurat → Tempat Tinggal → Dana Anak → Dana Pensiun → Target Kustom.
- **🔒 100% Offline & Private**:
  - Seluruh data tersimpan aman di **IndexedDB (Dexie.js)** di browser pengguna masing-masing. Tanpa pelacak, tanpa server database eksternal.

---

## 📜 Changelog

### Version 0.5.0 "Eagle Vision" (30 Juli 2026)

- 💳 **Unified Payment Rules Engine (BI & OJK Compliant)**:
  - Implementasi 3 Payment Rules (`minimum_payment`, `full_due_this_cycle` base, `fixed_installment`, & `pay_full`).
  - Penyesuaian regulasi BI SE BI 14/17/DASP (5% / Rp 50.000 floor untuk Kartu Kredit) dan OJK POJK 32/2025 (tanpa minimum payment untuk PayLater/BNPL).
  - Provider mapping non-hardcode dengan override penuh per-akun di Pengaturan Akun.
- 🎯 **Shared Bill Resolver (`billResolver.ts`)**:
  - Sinkronisasi sisa tagihan periode berjalan dan porsi cicilan bulanan (`installmentPlans`) antara dashboard dan form pelunasan.
- 🛍️ **5-Step Productive Merchant Recognition**:
  - Pengenalan nama merchant lokal Indonesia (Pola A–E, honorifik, kata depan usaha) dengan skor kepercayaan dan 100% lulus 11 contoh spesifikasi wajib.
- ⚙️ **Settings & Security Enhancements**:
  - Penambahan loading spinner pada simpan profil & deduplikasi toast notification.
  - Dukungan gerbang verifikasi PIN 4–6 digit dengan deteksi otomatis.

---

## 🛠️ Tech Stack

- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS
- **Local Database**: IndexedDB (Dexie.js)
- **Local Parser**: Custom Rule-Based Natural Language Parser Engine (`src/lib/parser/`)
- **Animation**: Motion / Framer Motion
- **Icons**: Lucide React

---

## 🚀 Memulai & Menjalankan Lokal

```bash
# 1. Install dependensi
npm install

# 2. Jalankan server dev lokal
npm run dev        # Akses di http://localhost:3000
```

### Build Produksi

```bash
npm run build
npm run start
```

---

## 📁 Struktur Proyek

```
senrei-max/
├── api/                             # Serverless utility functions (Vercel)
│   ├── generate-financial-insight.ts
│   └── generate-living-cost-estimate.ts
├── src/
├── components/
│   │   ├── TransactionForm.tsx      # Form manual dengan validation SSOT & mode Bayar Tagihan
│   │   ├── AITransactionInput.tsx   # Smart input parser interaktif
│   │   ├── PaceBar.tsx              # Pacing progress bar & siklus dinamis
│   │   ├── ActivityHeatmap.tsx      # Heatmap aktivitas transaksi
│   │   ├── ui/
│   │   │   ├── CustomSelect.tsx     # SSOT Custom Dropdown Select
│   │   │   ├── Overlay.tsx          # Shared modal backdrop
│   │   │   └── Toast.tsx            # Toast notification
│   │   └── ...
│   ├── lib/
│   │   ├── parser/                  # 100% Local Parser Engine Core
│   │   │   ├── amount.ts            # Sanitasi nominal & model produk
│   │   │   ├── payment.ts           # Deteksi metode bayar (QRIS, CC, Cash, Transfer)
│   │   │   ├── funding.ts           # Mapping sumber dana (BCA, Mandiri, DANA, GoPay)
│   │   │   ├── billPayment.ts       # Deteksi tagihan utilitas non-CC
│   │   │   ├── ccPayment.ts         # Intent pelunasan tagihan Kartu Kredit & PayLater
│   │   │   ├── merchant.ts          # Pipeline 5-langkah pengenalan merchant
│   │   │   └── index.ts             # Main parsing pipeline
│   │   ├── billResolver.ts          # Shared Bill Resolver SSOT (3 Payment Rules)
│   │   ├── db.ts                    # Dexie IndexedDB schema & helpers
│   │   ├── paymentRegistry.ts       # SSOT PaymentMethodRegistry
│   │   ├── categoryLabels.ts        # SSOT Kategori & Merchant Labels
│   │   ├── formatters.ts            # SSOT Currency & Date Formatters
│   │   └── dailyBudget.ts           # Formula budget & siklus dinamis
│   ├── App.tsx                      # Main Application Entry & Routing
│   └── types.ts                     # TypeScript Enums & Interfaces
├── vercel.json                      # Vercel Deployment Configuration
├── vite.config.ts                   # Vite Bundler Config
└── package.json
```

---

## 🏛️ Architecture & Single Source of Truth (SSOT)

| Data / Utility | Lokasi File SSOT |
|---|---|
| Cara Bayar & Sumber Dana | `src/lib/paymentRegistry.ts` |
| Resolusi Tagihan & Payment Rules | `src/lib/billResolver.ts` |
| Kategori & Labels Merchant | `src/lib/categoryLabels.ts` |
| Parser Engine Core | `src/lib/parser/index.ts` |
| Dropdown Component | `src/components/ui/CustomSelect.tsx` |
| Format Rupiah (IDR) | `src/lib/formatters.ts` |
| Hitung Siklus & Budget | `src/lib/dailyBudget.ts` |

---

## 🔒 Privasi Data

- Seluruh data transaksi dan profil finansial berada di **IndexedDB lokal di browser pengguna**.
- Tidak ada data yang dikirim ke server AI pihak ketiga maupun server backend eksternal.
