# 📖 Dokumentasi & Spesifikasi Lengkap Local Parser Senrei (Offline AI Parser)

Dokumen ini berisi spesifikasi teknis dan penjelasan menyeluruh mengenai cara kerja **Local Parser** (`src/lib/localParser.ts`) pada aplikasi Senrei Financial. Dokumen ini dibuat agar pengguna dan pengembang dapat memeriksa seluruh aturan, kata kunci (keywords), pola ekspresi reguler (regex), kanonisasi merchant, hingga logika penentuan kategori secara mendalam.

---

## 🛠️ Ringkasan Arsitektur Local Parser

Parser lokal bekerja secara offline di perangkat pengguna (100% tanpa jaringan internet) untuk mengubah teks bebas bahasa sehari-hari (contoh: *"jajan kopi susu 25rb di Kenangan via GoPay"*) menjadi objek transaksi terstruktur dengan kolom-kolom berikut:

| Field Output | Tipe Data | Contoh Nilai Output | Sumber Penentuan |
|---|---|---|---|
| `amount` | `number` | `25000` | Heuristik Regex (jt, rb, k, Rp, dsb.) |
| `category` | `TransactionCategory` | `keinginan` / `kebutuhan` / `tabungan` | Skor Kata Kunci + Weighting Nominal |
| `description` | `string` | `"Kopi Susu di Kenangan"` | Natural Language Sanitizer |
| `paymentMethod` | `PaymentMethod` | `e-wallet` / `QRIS` / `transfer` / `cash` / `BNPL` | Payment Registry Matcher |
| `stageLink` | `string \| null` | `"dana_darurat"` / `"tempat_tinggal"` / `null` | Matching Kata Kunci Tangga Target |
| `subCategory` | `"cash" \| "investasi" \| null` | `"investasi"` / `"cash"` | Rule Likuiditas & Instrumen Tabungan |
| `investmentType` | `string \| null` | `"reksadana"` / `"saham"` / `"emas"` / `null` | Matching Jenis Instrumen |
| `isFixedExpense` | `boolean` | `true` / `false` | Keyword Tagihan / Biaya Rutin |
| `isInstallment` | `boolean` | `true` / `false` | Keyword Cicilan / Tenor |
| `tenor` | `number \| undefined` | `12` / `6` | Extractor Angka Tenor |
| `isCcPayment` | `boolean` | `true` / `false` | Keyword Pelunasan Tagihan CC/PayLater |
| `paidCardId` | `string \| undefined` | `"SPayLater"` / `"BCA Visa"` | Matcher Nama Kartu yang Dilunasi |
| `aiDetails.merchant` | `string \| null` | `"Kopi Kenangan"` | Gazetteer Matcher & Kanonisasi |
| `aiDetails.merchantChannel` | `string \| null` | `"Offline Store"` / `"Marketplace"` / `"Subscription"` | Channel Resolver |
| `aiDetails.merchantCategory` | `string \| null` | `"Kopi & Cemilan"` | Category Resolver |
| `aiDetails.fundingSource` | `string` | `"BCA"` / `"GoPay"` / `"SPayLater"` | Registry Resolver |

---

## 📑 1. Kamus Kata Kunci (Dictionaries)

### 1.1 `POKOK_KEYWORDS` (Kebutuhan / 50%)
- **Makanan Pokok & Sembako**: `beras`, `minyak`, `gas`, `galon`, `air`, `sembako`, `groceries`, `sayur`, `lauk`, `daging`, `indomie`, `mie instan`, `telur`, `bumbu`, `bawang`, `sayuran`, `lauk pauk`, `groseri`, `tisu`, `deterjen`, `sabun`, `odol`, `shampoo`, `belanja bulanan`, `belanjaan`, `supermarket`, `pasar`, `rm sederhana`, `warteg`, `warung`, `nasi`, `mie`, `soto`, `bakso`, `pecel`, `sate`, `warung makan`, `ayam`, `ikan`, `tahu`, `tempe`.
- **Rumah & Utilitas**: `kos`, `kost`, `kontrakan`, `sewa`, `apartemen`, `pln`, `listrik`, `token`, `pdam`, `air bersih`, `wifi`, `indihome`, `biznet`, `firstmedia`, `first media`, `myrepublic`, `telkom`, `pulsa`, `paket data`, `kuota`, `telepon`, `laundry`, `ipl`, `iuran`, `sampah`, `keamanan`, `rt`.
- **Transportasi Harian**: `bensin`, `pertamax`, `pertalite`, `shell`, `tol`, `parkir`, `krl`, `mrt`, `lrt`, `angkot`, `busway`, `transjakarta`, `tije`, `commuter`, `ojek`, `bus`, `kereta`, `etoll`, `e-toll`.
- **Kesehatan & Edukasi**: `spp`, `sekolah`, `kuliah`, `susu`, `pampers`, `popok`, `bubur bayi`, `obat`, `dokter`, `sakit`, `klinik`, `apotek`, `vitamin`, `vaksin`, `rumahsakit`, `rumah sakit`, `bpjs`, `askes`, `asuransi`.
- **Kewajiban & Tagihan**: `tagihan`, `cicilan`, `angsuran`, `bayar cc`, `tagihan cc`, `bayar paylater`.

### 1.2 `JAJAN_KEYWORDS` (Keinginan / 30%)
- **Kopi & Minuman Kekinian**: `ngopi`, `kopi`, `starbucks`, `kenangan`, `tuku`, `mixue`, `boba`, `chatime`, `fore`, `janji jiwa`, `kopi susu`, `es teh`, `esteh`, `donat`, `roti`, `cake`, `kue`, `ice cream`, `es krim`, `jco`, `dunkin`, `cemilan`, `snack`, `chiki`, `cokelat`, `permen`.
- **Nongkrong & Resto Mewah**: `nongkrong`, `cafe`, `kafe`, `hangout`, `mall`, `restoran`, `resto`, `makan malam mewah`, `fine dining`.
- **Hiburan & Digital**: `nonton`, `bioskop`, `cinema`, `xxi`, `cgv`, `netflix`, `spotify`, `youtube`, `disney`, `hbo`, `prime`, `game`, `steam`, `topup`, `mlbb`, `pubg`, `genshin`, `top up`, `voucher game`, `karaoke`.
- **Hobi & Liburan**: `liburan`, `hotel`, `tiket pesawat`, `travel`, `staycation`, `tiket konser`, `konser`, `hobi`, `novel`, `komik`, `tiket`.
- **Fashion & E-Commerce**: `belanja baju`, `sepatu`, `kaos`, `jaket`, `jeans`, `tas`, `skincare`, `makeup`, `baju`, `sneakers`, `fashion`, `uniqlo`, `zara`, `h&m`, `distro`, `pakaian`, `celana`, `shopee`, `tokopedia`, `tokped`, `lazada`, `blibli`, `marketplace`, `aksesoris`, `jam tangan`, `gaya hidup`.
- **Gaya Hidup Opsional**: `rokok`, `vape`, `liquid`, `alkohol`, `beer`, `bir`, `jajan`.

### 1.3 `TABUNGAN_KEYWORDS` (Tabungan / 20%)
- `tabung`, `simpan`, `invest`, `saham`, `reksadana`, `reksa dana`, `emas`, `sbn`, `deposito`, `bibit`, `bareksa`, `pluang`, `pintu`, `crypto`, `bitcoin`, `celengan`, `dana darurat`, `pensiun`, `tua`, `tabungan`, `logam mulia`.

---

## 🧮 2. Logika Deteksi Nominal (Amount Heuristics)

Ekstraksi angka nominal dilakukan menggunakan urutan prioritas regex berikut (first match wins):

1. **Jutaan**: `(\d+(?:[.,]\d+)?)\s*(?:jt|juta)\b` (Contoh: `2.5jt` ➔ `2.500.000`, `2,5 juta` ➔ `2.500.000`).
2. **Ribuan**: `(\d+(?:[.,]\d+)?)\s*(?:rb|k|ribu)\b` (Contoh: `50rb` ➔ `50.000`, `25k` ➔ `25.000`).
3. **Format Ribuan**: `(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)\b` (Contoh: `Rp 150.000` ➔ `150.000`).
4. **Angka Mentah Berseri Rp**: `(?:rp\.?\s*)(\d+)\b` (Contoh: `rp15000` ➔ `15.000`).
5. **Angka Mentah Umum (Fallback)**: `\b\d+\b` (Mengecualikan angka tahun seperti `2025`/`2026` dan angka < `100`).
6. **Default Fallback**: Jika tidak ada angka yang terdeteksi, nominal diatur ke **`Rp 15.000`**.

---

## ⚖️ 3. Penentuan Kategori & Penyeimbang Nominal (Weighting Rules)

Local parser menghitung skor kecocokan kata kunci (Skor Eksak = 1.0, Skor Fuzzy = 0.5):
1. **Jika `tabunganScore` tertinggi** ➔ Kategori: **`tabungan`**.
2. **Jika `pokokScore >= jajanScore`** ➔ Kategori: **`kebutuhan`**.
3. **Jika `jajanScore > pokokScore`** ➔ Kategori: **`keinginan`**.

### Aturan Penyeimbang Nominal (Amount-Based Weighting):
- **Nominal > Rp 150.000 (Borderline Kebutuhan)**: Jika transaksi > 150rb dengan kata kebutuhan tapi skor tipis, `jajanScore` ditambah +0.5 (mencegah belanja mewah terselubung masuk ke kebutuhan).
- **Nominal < Rp 20.000 (Borderline Keinginan)**: Jika transaksi kecil < 20rb dengan kata jajan tapi ada kata pokok, `pokokScore` ditambah +0.5 (makanan ringan harian).
- **Nominal > Rp 500.000 (Campuran)**: Jika nominal > 500rb dan mengandung kata pokok + jajan, `pokokScore` ditambah +1.0.

---

## 💳 4. Deteksi Metode Pembayaran, Dynamic Card Gazetteer & Cicilan

### 4.1 Metode Pembayaran Utama (`paymentMethod` & `paymentMethodDetail`)
- `Credit Card`: Match `card`, `kartu`, `visa`, `mastercard`, `jcb`, `cc`, `credit`, `kredit`, `kartu kredit`.
- `Debit Card`: Match `debit`, `kartu debit`, `atm`, `kartu atm`.
- `PayLater / BNPL`: Match `paylater`, `spaylater`, `kredivo`, `akulaku`, `bnpl`, `shopeepaylater`.
- `e-wallet`: Match `gopay`, `ovo`, `dana`, `shopeepay`, `spay`, `wallet`, `linkaja`, `shopee pay`.
- `QRIS`: Match `qris`.
- `cash`: Match `tunai`, `cash`, `duit`, `kembalian`, `dompet`.
- `pinjol`: Match `pinjol`, `pinjam`, `pinjaman`, `adapundi`.
- `transfer`: Match `transfer`, `tf`, `rekening`, `mbanking`, `m-banking`.

### 4.2 Dynamic Card & Funding Source Gazetteer (Belanja Biasa & Pelunasan)
Pencocokan kartu dan sumber dana dilakukan secara terpadu melalui 2 layer:
1. **Built-in Gazetteer Cards**:
   - `BCA Visa`, `Mandiri Mastercard`, `BRI Tokopedia Card`, `CIMB JCB`, `SPayLater`, `GoPay Later`, `Kredivo`, `Akulaku`, `Indodana`, `Traveloka PayLater`, `OVO PayLater`, `BCA`, `Mandiri`, `BRI`, `BNI`, dsb.
   - Pengecekan dilakukan menggunakan regex spesifik (misal: `"tokopedia card"` langsung mencocokkan `BRI Tokopedia Card` daripada sekadar merchant Tokopedia atau bank BRI).
2. **Dynamic User-Added Custom Cards (`db.paymentMethods`)**:
   - Jika pengguna menambahkan kartu kredit/PayLater/rekening kustom sendiri di **Menu Settings** atau **Onboarding** (misal: `"Kartu Kredit Danamon World"`), parser lokal akan mengambil daftar `paymentMethods` kustom dari IndexedDB secara dinamis.
   - Apabila input menyebutkan nama kartu kustom tersebut (contoh: *"jajan 50rb via danamon world"*), parser otomatis menetapkan `fundingSource` = `"Danamon World"` dan `paymentMethodDetail` = `"Credit Card"`.
3. **Auto-Cascading Rule**:
   - Jika `fundingSource` terdeteksi sebagai kartu kredit (baik built-in maupun kustom user), `paymentMethodDetail` secara otomatis diatur ke `"Credit Card"` dan `paymentMethod` diatur ke `"transfer"` / `"credit"`.

### 4.3 Pelunasan Tagihan Kartu Kredit & PayLater (`isCcPayment`)
Jika ditemukan keyword pelunasan: `bayar tagihan`, `lunasin`, `bayar cc`, `tagihan cc`, `tagihan paylater`, `bayar paylater`, `lunas spaylater`, dsb.
- `isCcPayment` = `true`
- Kategori dipaksa ke **`kebutuhan`**
- `paidCardId` dideteksi otomatis menggunakan gazetteer kartu di atas.

### 4.4 Cicilan & Tenor (`isInstallment` & `tenor`)
Jika ditemukan keyword `cicil`, `cicilan`, `angsuran`, `tenor`, `kali`, `bulan`:
- `isInstallment` = `true`
- `tenor` diisi dari pencarian regex: `cicil 12x`, `12 bulan`, `tenor 6`, `6x` ➔ default **`12`** jika tidak ditentukan.

---

## 🏦 5. Tangga Target & Instrumen Investasi (`stageLink` & `investmentType`)

Jika kategori = **`tabungan`**:
- **Pilihan Tangga Target (`stageLink`)**:
  - `tempat_tinggal`: Jika ada kata `rumah`, `sewa`, `dp`, `tempat tinggal`, `apartemen`, `kontrak`.
  - `dana_anak`: Jika ada kata `anak`, `bayi`, `sekolah`, `kuliah`, `pendidikan`, `sd`, `smp`, `sma`.
  - `dana_pensiun`: Jika ada kata `pensiun`, `tua`, `hari tua`, `purnabakti`.
  - `dana_darurat`: Default untuk seluruh tabungan lainnya.
- **Sub-Kategori & Jenis Instrumen**:
  - Jika `stageLink !== "dana_darurat"` dan ada kata investasi ➔ `subCategory = "investasi"`.
  - `investmentType` dideteksi: `"saham"`, `"reksadana"`, `"obligasi"`, `"emas"`.
  - *Catatan Aturan Likuiditas*: Untuk `dana_darurat`, `subCategory` dipaksa ke `"cash"` demi keamanan likuiditas, tetapi `investmentType` tetap dicatat.

---

## 🏬 6. Gazetteer Merchant & Kanonisasi Nama

Parser memiliki gazetteer internal 100+ merchant populer di Indonesia.

### Contoh Kanonisasi Nama Merchant:
- `mcd`, `mcdonald`, `mcdonalds` ➔ **`McDonald's`**
- `kenangan`, `kopi kenangan` ➔ **`Kopi Kenangan`**
- `starbucks` ➔ **`Starbucks`**
- `indomaret` ➔ **`Indomaret`**
- `alfamart`, `alfa` ➔ **`Alfamart`**
- `tokped`, `tokopedia` ➔ **`Tokopedia`**
- `shopee` ➔ **`Shopee`**
- `gofood`, `go food` ➔ **`GoFood`**
- `grabfood`, `grab food` ➔ **`Grab Food`**

---

## 🏬 7. Penentuan Merchant Channel & Kategori Merchant

### 7.1 Merchant Channel (`aiDetails.merchantChannel`)
1. **`Subscription`**: Jika cocok dengan database langganan aktif user atau kata kunci `netflix`, `spotify`, `youtube premium`, `disney+`, `hbo`, `canva`, `chatgpt`, `icloud`, `google one`, `notion`, dsb.
2. **`Marketplace`**: Jika cocok dengan `shopee`, `tokopedia`, `lazada`, `blibli`, `bukalapak`, `tiktok shop`.
3. **`Online Store`**: Jika ada kata `online`, `website`, `aplikasi`, `gofood`, `grabfood`, `shopeefood`, `maxim`.
4. **`Offline Store`**: Default jika transaksi memiliki lokasi (`di ...`) atau merchant fisik terdeteksi.

### 7.2 Merchant Category (`aiDetails.merchantCategory`)
- `Kopi & Cemilan`: kopi, boba, mixue, starbucks, kenangan, fore, jco, dunkin, snack.
- `Makanan Pokok`: makan, minum, padang, soto, resto, warung, warteg, nasi, mie, sate, pecel, sembako.
- `Tagihan Bulanan`: listrik, air, pdam, token, pulsa, wifi, tagihan, bpjs, cicilan, kos.
- `Investasi`: reksadana, saham, emas, invest, crypto, deposito.
- `Pakaian & Fashion`: baju, sepatu, celana, kaos, jaket, tas, sneakers, fashion, uniqlo, zara.
- `Belanja Harian`: belanja, supermarket, indomaret, alfamart, sabun, shampoo, deterjen.
- `Transportasi`: bensin, pertamax, pertalite, tol, ojek, grab, gojek, parkir, krl, mrt.
- `Hiburan & Hobi`: bioskop, film, nonton, liburan, game, steam, konser, hobi, tiket.
- `Kesehatan & Skincare`: skincare, makeup, obat, apotek, dokter, rumahsakit, klinik.
- `Umum`: Default untuk kategori lainnya.

---

## 🧠 8. Memori Koreksi & Self-Learning System

Setiap kali pengguna mengoreksi atau mengedit hasil transaksi di aplikasi:
1. **Input Exact Overrides (`db.aiOverrides`)**: Jika teks input persis pernah dikoreksi sebelumnya, parser langsung mengambil hasil koreksi pengguna secara instan (Confidence: **100%**).
2. **Learned Merchants (`db.learnedMerchants`)**: Memori nama merchant tersimpan otomatis sehingga parser makin pintar mengenali toko/lokasi langganan pengguna di masa mendatang.

---

## 📊 9. Kalkulasi Skor Kepercayaan (Confidence Score)

Fungsi `calculateParseConfidence(input, result)` menghitung skor kepastian parser (0 - 100%):
- Base Score: **50%**
- Extracted Amount valid: **+20%**
- Specific Category matched: **+10%**
- Merchant recognized: **+10%**
- Payment Method identified: **+10%**
- Skor **>= 85%**: Parser dikategorikan *Confident* dan dapat langsung disimpan tanpa mengganggu pengguna.
