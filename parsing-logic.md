# Parsing Logic — Input Transaksi (Local & AI)

Dokumen ini menjelaskan bagaimana Senrei mem-parse teks input transaksi
menjadi struktur `Transaction` (kategori, nominal, cara bayar, sumber dana,
merchant, dll). Sistem punya **dua jalur**:

1. **Local (rule-based / offine)** — `src/lib/localParser.ts`
   (impor resolver dari `src/lib/paymentRegistry.ts`).
2. **AI Endpoint** — `POST /api/parse-transaction` di `server.ts`,
   memanggil **Gemini** (`gemini-3.5-flash`) atau **Custom OpenAI-compatible**
   endpoint (Ollama, OpenRouter, dsb).

Kedua jalur mengembalikan object dengan bentuk yang **identik** supaya
UI (`AITransactionInput.tsx`) bisa memproses hasilnya secara seragam.

---

## 1. Field yang di-parse LOKAL (tanpa AI)

Semua field berikut dihasilkan murni oleh regex + kamus kata kunci
(keyword dictionary) + heuristik angka. TIDAK ada panggilan network.

### 1.1 Nominal (amount)
Di `fallbackLocalParser` (`localParser.ts:94`–`130`). Urutan pola
(pola pertama yang cocok menang):

| Pola | Regex | Contoh | Hasil |
|------|--------|---------|--------|
| Jutaan | `(\d+(?:[.,]\d+)?)\s*(?:jt\|juta)\b` | `2.5jt`, `10 juta` | ×1.000.000 |
| Ribuan | `(\d+(?:[.,]\d+)?)\s*(?:rb\|k\|ribu)\b` | `50rb`, `25k`, `100 ribu` | ×1.000 |
| Format IDR | `(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)\b` | `Rp 150.000`, `1.500.000` | parse int, buang titik |
| Rp plain | `(?:rp\.?\s*)(\d+)\b` | `rp15000` | int mentah |
| Plain number (fallback) | `\b\d+\b` | `15000` | int pertama yg >100 & bukan tahun (2025/2026) |

Kalau semua gagal → default **Rp15.000**.

### 1.2 Kategori (category)
Kamus 3 daftar (`POKOK_KEYWORDS`, `JAJAN_KEYWORDS`, `TABUNGAN_KEYWORDS`
di `localParser.ts:44`–`89`). Skor dihitung via `countKeywordMatches`
(`localParser.ts:11`): exact substring = +1, fuzzy (Levenshtein,
`fuzzyMatch` di `:5`, maxDist = `floor(len/4)`) = +0.5.

Heuristik penyesuaian (`localParser.ts:138`–`149`):
- Nominal >150rb tapi pokok≈jajan → jajan +0.5 (curiga "makan mahal").
- Nominal <20rb tapi jajan ≥ pokok → pokok +0.5 (kebutuhan harian kecil).
- Nominal >500rb dgn kedua keyword → pokok +1.

Keputusan: `tabungan` kalau skor tabungan tertinggi; else `kebutuhan`
kalau pokok ≥ jajan; else default `keinginan`.

### 1.3 Cara Bayar (paymentMethod + paymentMethodDetail)
Resolver `matchPaymentMethodDetailFromText` (`paymentRegistry.ts:303`)
+ regex tambahan di `localParser.ts:159`–`178`:

| Teks trigger | paymentMethod | paymentMethodDetail |
|-------------|---------------|----------------------|
| `cc`, `credit`, `kartu kredit` | transfer | Credit Card |
| `debit`, `kartu debit` | transfer | Debit Card |
| `paylater`, `spaylater`, `kredivo`, `akulaku`, `bnpl` | BNPL | PayLater |
| `gopay`, `ovo`, `dana`, `shopeepay`, `spay`, `wallet` | e-wallet | E-Wallet |
| `qris` | QRIS | QRIS |
| `tunai`, `cash`, `duit`, `kembalian`, `dompet` | cash | Cash |
| `pinjol`, `pinjam`, `adapundi` | pinjol | Unpaid / Debt |
| `transfer`, `tf`, `rekening`, `mbanking` | transfer | Bank Transfer |

Default `QRIS`.

### 1.4 Sumber Dana (fundingSource)
Resolver `matchFundingSourceFromText` (`paymentRegistry.ts:287`)
— cocokkan keyword di `FUNDING_SOURCE_KEYWORDS` (`paymentRegistry.ts:246`–`281`)
terhadap `DEFAULT_FUNDING_SOURCES` + instance personal (dari DB `paymentMethods`).
Mengembalikan id instance (mis. `"BCA"`, `"GoPay"`, `"SPayLater"`),
default `"Cash Wallet"`.

### 1.5 Pelunasan Tagihan CC/PayLater (isCcPayment, paidCardId)
Regex di `localParser.ts:188`: trigger `bayar tagihan`, `lunasi`,
`bayar cc`, `tagihan paylater`, dsb. Kalau cocok → `isCcPayment=true`,
`category="kebutuhan"`, lalu deteksi kartu (`spaylater`→`SPayLater`,
`bca`→`BCA Visa`, `mandiri`→`Mandiri Mastercard`, dst; fallback `SPayLater`).
`description` = `Bayar Tagihan <cardId>`.

### 1.6 Cicilan (isInstallment, tenor)
Regex di `localParser.ts:223`: trigger `cicil`, `angsuran`, `tenor`,
`bulan`. Tenor dicari dari 5 variasi regex (m1–m5, `:227`–`231`),
default **12 bulan**.

### 1.7 Stage Link & Instrumen Investasi (kategori tabungan)
`localParser.ts:248`–`282`: default `dana_darurat` + `cash`.
- `rumah`/`sewa`/`kontrak` → `tempat_tinggal`
- `anak`/`sekolah`/`kuliah` → `dana_anak`
- `pensiun`/`tua` → `dana_pensiun`
- kalau bukan dana_darurat & ada keyword saham/reksadana/obligasi/emas →
  `subCategory="investasi"` + `investmentType` terkait.
  (Aturan: Dana Darurat WAJIB `cash`, tdk boleh investasi.)

### 1.8 Pembersihan Teks → activity / item / location
`localParser.ts:284`–`331`:
1. Buang semua token nominal & keyword cara bayar & keyword alokasi tabungan.
2. Deteksi lokasi: pola `\b(?:di|@|at)\s+(.+?)(?=…)` → `location`.
3. Deteksi kata kerja awal (`makan`, `beli`, `jajan`, `bayar`, `nabung`…)
   → `activity`, sisanya → `item`.
4. Kapitalisasi huruf awal tiap kata.
5. `description` = `"<activity> <item>"` + `" di <location>"` kalau ada.

### 1.9 Channel & Kategori Merchant
`localParser.ts:336`–`366`:
- `langganan`/`netflix`/`spotify` → `Subscription`
- `shopee`/`tokopedia`/`lazada` → `Marketplace`
- `online`/`gojek`/`grab` → `Online Store`
- ada lokasi → `Offline Store`
- Kategori merchant (Kopi & Cemilan, Makanan Pokok, Tagihan Bulanan,
  Investasi, Pakaian & Fashion, Belanja Harian, Transportasi, Gaya Hidup)
  lewat kamus regex di `:348`–`366`.

### 1.10 Fixed Expense flag
`localParser.ts:374`: `isFixedExpense=true` kalau kategori ≠ tabungan &
ada keyword `kos`/`sewa`/`listrik`/`wifi`/`laundry`/`spp`/`langganan`/….

---

## 2. Field yang dilempar ke AI (butuh reasoning bahasa alami)

AI **tidak** dipakai kalau `aiMode === "local"` (offline total).
Kalau mode `gemini`/`custom` & API key/endpoint tersedia, **seluruh teks**
dikirim ke AI via `POST /api/parse-transaction` (`server.ts:402`).
AI diminta mengembalikan **JSON lengkap** dengan field yang SAMA persis
dengan local parser:

```
{ amount, category, description, paymentMethod, stageLink,
  subCategory, investmentType, isFixedExpense, isInstallment,
  tenor, isCcPayment, paidCardId,
  aiDetails: { activity, item, location, explanation,
    paymentMethodDetail, fundingSource, merchantChannel,
    merchant, merchantCategory } }
```

**Alasan butuh AI** (bukan rule-based):
- **Pemahaman konteks bahasa bebas** — "beli ayam di pasar satu
  kilo buat makan" vs "ayam goreng pedas" butuh paham semantik, bukan
  sekadar keyword.
- **Ekstraksi item vs merchant yang bersar** — AI pisahkan
  "Kopi Susu Bloom" → item="Kopi Susu", merchant="Bloom" (contoh di
  system prompt `server.ts:517`).
- **Activity / explanation** — AI hasilkan kata kerja & penjelasan
  yang lebih natural.
- **Confidence pada input ambigu** — teks campur aduk ("transfer
  buat bayar listrik pln lewat bca 250rb") lebih andal di-parse AI.

### Endpoint & Model
- **Gemini**: `client.models.generateContent({ model: "gemini-3.5-flash", … })`
  (`server.ts:451`, `:597`). API key dari `process.env.GEMINI_API_KEY`
  (Vercel) atau `customAiKey` (diisi user di UI).
- **Custom**: `POST <endpoint>/chat/completions` dgn `model`
  (`customAiModel`, default `"gpt-4o-mini"`), format OpenAI
  (`messages: [{role, content}]`). System prompt panjang di
  `server.ts:488`–`520` mendikte skema JSON + daftar enum
  (paymentMethodDetail, fundingSource per bank/e-wallet/CC-PL, merchantChannel,
  merchantCategory).

---

## 3. Mekanisme Fallback (kapan beralih Local ↔ AI)

Tidak ada **confidence score** numerik. Keputusan murni berdasarkan
**mode + ketersediaan + keberhasilan network**. Urutan di
`AITransactionInput.tsx` & `server.ts`:

### Dari sisi klien (`AITransactionInput.tsx:144`)
1. `profile.aiMode === "local"` ATAU profile belum load → **langsung local**
   (`fallbackLocalParser`), tanpa network.
2. Else → `fetch("/api/parse-transaction", { aiMode, customAiEndpoint,
   customAiKey, customAiModel, text })`.

### Dari sisi server (`server.ts:402`)
1. **Test connection** (`isTestConnection=true`):
   - mode `local` → sukses lokal.
   - mode `custom` → ping endpoint `/chat/completions` dgn `"ping"`.
   - mode `gemini` → `client.models.generateContent({ contents:"ok",
     maxOutputTokens:1 })`, timeout **4 detik**. Kalau error
     `API_KEY_INVALID` → pesan spesifik minta bikin key baru.
2. **Parse aktual**:
   - `aiMode==="local"` → `fallbackLocalParser` langsung.
   - `aiMode==="custom"` tapi `customAiEndpoint` kosong → `fallbackLocalParser`.
   - `aiMode==="custom"` & endpoint ada → panggil custom; **kalau gagal/
     timeout** → `catch` → `fallbackLocalParser` + flag `isFallback:true`.
   - mode `gemini` & client ada → panggil Gemini (timeout **10 detik**);
     **kalau gagal** (network/timeout/key invalid) → `catch` →
     `fallbackLocalParser` + flag `isFallback:true`.
   - mode `gemini` & client NULL (key tdk terkonfigurasi) → `fallbackLocalParser`.

**Respon selalu punya `isFallback`**: `false` = hasil AI murni,
`true` = hasil local (baik karena sengaja offine maupun karena AI gagal).
UI menampilkan badge "Mode Lokal" kalau `isFallback===true`.

> Catatan: fallback **bersifat all-or-nothing** per request — kalau AI
> dipakai, SEMUA field datang dari AI; kalau gagal, SEMUA field datang
> dari local parser. Tidak ada per-field confidence gabaungan.

---

## 4. Threshold / Confidence Score

**Tidak ada.** Sistem tdk menghitung skor keyakinan numerik untuk
memilih lokal vs AI per-field. Satu-satunya "ambang" adalah:
- **Timeout**: Gemini 10 detik (`server.ts:605`), test connection 4 detik
  (`:456`), custom endpoint mengikuti default `fetch`/server.
- **Ketersediaan key/endpoint** (boolean, bukan skor).
- **aiMode** (enum: `"local"` | `"gemini"` | `"custom"`).

---

## 5. Contoh Mapping (Local vs AI)

### Input: `"kopi susu bloom 18rb qris bca"`

**LOKAL** (`localParser.ts`):
- amount: `18rb` → pola ribuan → **18000**.
- category: keyword `kopi`/`susu` di `JAJAN_KEYWORDS` → **keinginan**.
- paymentMethod: `qris` → **QRIS**; `bca` di `matchFundingSourceFromText`
  → fundingSource **"BCA"**.
- Pembersihan: buang `18rb`, `qris`, `bca` → sisa `"kopi susu bloom"`.
  Verb awal tdk ada → `activity="Beli"`, `item="Kopi Susu Bloom"`.
- merchantChannel: tdk ada keyword → `null`; merchant: tdk ada lokasi → `null`;
  merchantCategory: `kopi` cocok → **"Kopi & Cemilan"**.
- Hasil: `description="Beli Kopi Susu Bloom"`, `amount=18000`,
  `category=keinginan`, `paymentMethod=QRIS`, `fundingSource="BCA"`,
  `merchantCategory="Kopi & Cemilan"`.

**AI** (Gemini, `server.ts:488` system prompt):
- AI membaca teks → mengerti "bloom" = nama merchant (bukan item).
- Hasil: `description="Kopi Susu Bloom"`, `item="Kopi Susu"`,
  `merchant="Bloom"`, `fundingSource="BCA"`, `paymentMethodDetail="QRIS"`,
  `merchantCategory="Kopi & Cemilan"`.
- **Bedanya**: AI pisahkan `item` vs `merchant` lebih akurat; local
  memasukkan "Bloom" ke dalam `item`.

### Input: `"bayar tagihan spaylater 850rb transfer bca"`

**LOKAL**:
- amount: `850rb` → **850000**.
- `bayar tagihan` + `spaylater` → `isCcPayment=true`,
  `paidCardId="SPayLater"`, `category="kebutuhan"`,
  `description="Bayar Tagihan SPayLater"`.
- `transfer` + `bca` → paymentMethod **transfer**, fundingSource **"BCA"**.
- `isFixedExpense=true` (karena `bayar tagihan`/PL).

**AI**: hasil serupa tapi `explanation` lebih deskriptif, dan
`merchantChannel="Offline Store"`, `merchantCategory="Tagihan Bulanan"`.

### Input: `"nabung emas 200rb"` (kategori tabungan)

**LOKAL**:
- `nabung`/`emas` → `category="tabungan"`, `stageLink="dana_darurat"`,
  `subCategory="cash"` (emas tdk boleh di dana_darurat → ttp `cash` lewat
  rule `:266`; tapi `investmentType` tdk diisi karna dana_darurat wajib cash).
  (Note: di local parser, `emas` tdk memicu `investasi` kalau stage =
  dana_darurat.)
- `description="Nabung Emas"`.

**AI**: memahami emas = investasi → `subCategory="investasi"`,
`investmentType="emas"`, tapi server tetap paksa `subCategory="cash"`
kalau `stageLink==="dana_darurat"` (`:567`, `:613`).

---

## 6. Ringkas Alur Keputusan

```
User ketik teks
   │
   ├─ aiMode == "local" ───────────────► fallbackLocalParser()  [offline]
   │
   └─ aiMode ∈ {gemini, custom}
          │
          ├─ custom & endpoint kosong ──────► fallbackLocalParser()
          │
          ├─ custom & endpoint ada
          │     ├─ sukses ─────────────► AI JSON (isFallback:false)
          │     └─ gagal/timeout ───────► fallbackLocalParser() (isFallback:true)
          │
          └─ gemini
                ├─ client NULL (no key) ─► fallbackLocalParser()
                ├─ sukses ─────────────► AI JSON (isFallback:false)
                └─ gagal/timeout ───────► fallbackLocalParser() (isFallback:true)
```

Kedua jalur mengembalikan **skema field identik** → UI tidak peduli
mana sumbernya, cukup baca `isFallback` buat badge mode.
