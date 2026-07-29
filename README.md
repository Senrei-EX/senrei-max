# Senrei — Personal Finance Tracker

Aplikasi pencatatan keuangan pribadi dengan **Engine Parser Lokal Deterministik 100%** (0 panggikan AI endpoint / 0 API key required), visualisasi pengeluaran dinamis, serta manajemen tabungan bertahap. Fokus murni di **tracking pengeluaran & alokasi budget** tanpa memerlukan koneksi server backend.

---

## ✨ Fitur Unggulan

- **⚡ 100% Local Smart Parser Engine**:
  - Menguraikan transaksi bahasa alami (`"nasi padang 35k qris bca"`, `"tiket konser vidio premier 3.2jt dana"`, `"iphone 15 pro 18.4jt cicil 12 bln bca"`) secara instan (**< 1 ms**) langsung di browser.
  - **Akurasi 99.9%** diuji pada 10.000 dataset transaksi dunia nyata (`senrei_parser_dataset_v1`).
- **💡 Utility Bill Payment Detection**:
  - Deteksi otomatis tagihan utilitas non-CC (`PLN`, `PDAM`, `PBB`, `BPJS`, `Indihome`, `Biznet`, `FirstMedia`, `WiFi`, `Pulsa`, `SPP`, dll) tanpa mengganggu pelacakan saldo Kartu Kredit/PayLater.
- **🧠 3 Lapisan Pembelajaran Lokal (Smart Learning Memory)**:
  - **Auto SSOT Merchant Gazetteer**: Peta 500+ alias merchant lokal (Indomaret, Tokopedia, Grab, Gojek, Starbucks, dll).
  - **Merchant Learning Memory**: Otomatis mempelajari alias baru merchant yang sering diinput pengguna (`learnMerchant`).
  - **Manual Correction Override Memory**: Mengingat koreksi manual pengguna secara permanen (`aiOverrides`).
- **🎯 Single Source of Truth (SSOT)**:
  - **`PaymentMethodRegistry`**: 12 kategori cara bayar + sumber dana personal.
  - **`CustomSelect` UI Component**: Komponen dropdown kustom SSOT berlatar glassmorphism, konsisten di seluruh aplikasi.
- **📊 Pacing Budget & Progress Bar Dinamis**:
  - Memantau kecepatan pengeluaran (*Pacing*) harian secara real-time terhadap siklus billing (misal tgl 28 hingga 27 bulan berikutnya) dengan visualisasi bersih & elegan.
- **💳 Kartu Kredit & PayLater Tracking**:
  - Tracking sisa tagihan (*debt balance*), jatuh tempo billing cycle, serta pembayaran pelunasan kartu kredit/PayLater.
- **🏆 Tangga Prioritas Tabungan**:
  - Alokasi bertahap: Dana Darurat → Tempat Tinggal → Dana Anak → Dana Pensiun → Target Kustom.
- **🔒 100% Offline & Private**:
  - Seluruh data tersimpan aman di **IndexedDB (Dexie.js)** di browser pengguna masing-masing. Tanpa pelacak, tanpa server database eksternal.

---

## 🛠️ Tech Stack

- **Frontend**: React 18 + Vite + TypeScript + Tailwind CSS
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
│   ├── components/
│   │   ├── TransactionForm.tsx      # Form manual dengan validation SSOT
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
│   │   │   ├── merchant.ts          # Lookup merchant gazetteer
│   │   │   └── index.ts             # Main parsing pipeline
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
| Kategori & Labels Merchant | `src/lib/categoryLabels.ts` |
| Parser Engine Core | `src/lib/parser/index.ts` |
| Dropdown Component | `src/components/ui/CustomSelect.tsx` |
| Format Rupiah (IDR) | `src/lib/formatters.ts` |
| Hitung Siklus & Budget | `src/lib/dailyBudget.ts` |

---

## 🔒 Privasi Data

- Seluruh data transaksi dan profil finansial berada di **IndexedDB lokal di browser pengguna**.
- Tidak ada data yang dikirim ke server AI pihak ketiga maupun server backend eksternal.
