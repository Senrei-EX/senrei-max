# Dokumentasi 3 Menu Analisis + Semua Sub-Menu

> **App**: Senrei Finance v0.3.0 "Hidden Blade"  
> **Tujuan**: Aplikasi personal finance tracker hybrid — menggabungkan *envelope budgeting* (amplop digital), *zero-based budgeting* (setiap rupiah dialokasikan), dan *cycle-based cash flow* (siklus gajian) dalam satu antarmuka.  
> **Filosofi**: Uang dikelola per **siklus gajian** (bukan per bulan kalender). Setiap siklus, gaji **langsung dialokasikan** di muka ke pos-pos: biaya tetap (kos), buffer (cadangan), tabungan, dan sisa untuk pengeluaran harian (Pokok/Jajan) — mirip *pay-yourself-first*.

---

## 🧠 Model Budgeting

### Alur Alokasi (Opsi 1 — Final)

```
Gaji/Basis
├── Biaya Tetap (kos, fixedRentAmount)     → terpisah, potong dailyMax di awal
├── Buffer 10% × gross                      → cadangan biaya tetap variabel (langganan, listrik, dll)
├── Tabungan % dari budget bersih (slider)  → 20% default, dinamis
└── Budget Bersih (setelah buffer & biaya tetap)
    ├── Pokok 50/80 × sisa                  → kebutuhan primer
    └── Jajan 30/80 × sisa                  → keinginan/hiburan
```

### Partial (Onboarding Tengah Siklus)
- Basis = `onboarding_remaining_cash` (sisa uang saat onboard)
- Buffer 10% **dari sisa** (dinamis, bukan dari gaji penuh)
- Tabungan % **dari budget bersih sisa** (gak floor ke 20% gaji)
- Kos = 0 (sudah lewat, gak dikurang lagi)

### Fresh (Siklus Penuh)
- Basis = `incomeMonthly` (gaji penuh)
- Buffer 10% **dari gross** (statis sepanjang siklus)
- Tabungan % **dari budget bersih**, floor ke 20% total gaji kalau muat
- Kos = `fixedRentAmount` (potong dailyMax, bukan dari buffer)

### 50/30/20 DINAMIS
- Pokok = `(50/80) × (100% − tabunganPct)` dari budget bersih
- Jajan = `(30/80) × (100% − tabunganPct)` dari budget bersih
- Tabungan = `tabunganPct` dari budget bersih
- **Slider di Pengaturan** mengubah `tabunganPct` (default 20%, range 5–50%)

---

## 🗺️ Navigasi Aplikasi

```
App.tsx
├── Dashboard (tab "dashboard")
│   ├── StaircaseVisual (4 tangga prioritas)
│   └── PaceBar (Pokok/Jajan/Tabungan/Buffer)
├── Analisis (tab "analisis") ← MENU 1
├── Laporan (tab "report")    ← MENU 2
├── Goals (tab "goals")       ← bagian MENU 3
├── Profile (tab "profile")
│   ├── Akun & Identitas
│   ├── Pengaturan Biaya
│   ├── Target Tangga
│   └── Tentang Aplikasi
└── (+) FAB → TransactionForm / AITransactionInput
```

---

## 🧩 Komponen Kunci & Aliran Data

```
Profile (userProfile table)
  ├── incomeMonthly ──────────────────────────────────────┐
  ├── cycleStartDay ───→ getCycleInfo() ──→ siklus boundary│
  ├── fixedRentAmount ────────────────────────────────────┤
  ├── bufferRatio (0.10) ─────────────────────────────────┤
  ├── monthlySavingsContribution ─────────────────────────┤
  ├── onboarding_remaining_cash ──→ isPartial ────────────┤
  └── onboardedAt ─────→ isSameCycle() ───────────────────┤
                                                          ↓
                                               calculateDailyBudget()
                                                  ↓
                                          dailyMax / cycleBudget
                                                  ↓
                            ┌─────────────────┼─────────────────┐
                            ↓                 ↓                 ↓
                      AnalyticsTab      PaceBar          StaircaseVisual
                      (Menu 1)         (Menu 3)           (Menu 3)
```

---

# 📊 MENU 1: ANALISIS ARUS KAS (Cash Flow Analysis)

**Fungsi utama**: Memberi visibilitas penuh ke arus uang masuk & keluar harian, mingguan, dan per siklus. Membantu user menjawab: *"Apakah saya masih on-track? Berapa sisa budget? Kemana uang saya pergi?"*

**File**: `src/components/AnalyticsTab.tsx`  
**Dipanggil**: App.tsx baris 1497–1506  
**Props**: `<AnalyticsTab transactions={transactions} monthlyIncome={profile?.incomeMonthly || 0} profile={profile} />`


---

## 1.1 SUMBER DATA

| Data | Sumber | Query |
|------|--------|-------|
| Semua transaksi | Prop `transactions` dari App.tsx | `useLiveQuery(() => db.transactions.toArray())` — baris 190 App |
| Subscriptions | Langsung di AnalyticsTab | `useLiveQuery(() => db.subscriptions.toArray())` — baris 99 |
| Goals | Langsung di AnalyticsTab | `useLiveQuery(() => db.goals.toArray())` — baris 100 |
| Daily limit | `getEffectiveCycle(profile, realToday).dailyMax` | Baris 141–143 |
| Profile | Prop `profile` dari App | `useLiveQuery(() => db.userProfile.get("current"))` — baris 187 App |

---

## 1.2 TAB UTAMA & SUB-TAB

```
Analisis Arus Kas
├── Ringkasan (tab "ringkasan")
├── Pengeluaran (tab "pengeluaran")
├── Anggaran (tab "anggaran")
│   ├── Pacing
│   └── Proyeksi
└── Rencana (tab "rencana")
    ├── Darurat
    ├── Tagihan
    ├── Target
    ├── Cashflow
    └── Riwayat (Export)
```

State: `const [activeTab, setActiveTab] = useState<"ringkasan" | "pengeluaran" | "anggaran" | "rencana">("ringkasan")` — baris 52  
State: `const [anggaranSubTab, setAnggaranSubTab] = useState<"pacing" | "proyeksi">("pacing")` — baris 53  
State: `const [rencanaSubTab, setRencanaSubTab] = useState<"darurat" | "tagihan" | "target" | "cashflow" | "riwayat">("darurat")` — baris 54  
State: `const [selectedMonth, setSelectedMonth] = useState(new Date())` — baris 98 — DIGUNAKAN SEMUA SUB-MENU

---

## 1.3 PERHITUNGAN INTI (Computed Values)

### A. `dailyLimit` — Batas harian (baris 141–143)
```ts
dailyLimit = getEffectiveCycle(profile, realToday).dailyMax
```
- Berubah kalau `profile`, `realToday`, atau `totalDaysInMonth` berubah.
- `getEffectiveCycle()` memanggil `calculateDailyBudget()` (dailyBudget.ts baris 76–116).

### B. `harianStats` — Statistik Harian (baris 153–192)
Scope: Hanya bulan yang dipilih (`selectedMonth`).

| Variabel | Rumus | Baris |
|----------|-------|-------|
| `reportDay` | Jika bulan sekarang = `today.getDate()`, else `totalDaysInMonth` | 154 |
| `todayTxs` | `transactions.filter(tx => tx.timestamp in [reportDay 00:00, 23:59])` | 159–163 |
| `spentToday` | `sum(tx.amount)` dari todayTxs | 165 |
| `kebutuhanToday` | `sum(tx.amount)` WHERE `tx.category === "kebutuhan"` | 166 |
| `keinginanToday` | `sum(tx.amount)` WHERE `tx.category === "keinginan"` | 167 |
| `maxTx` | Transaksi dengan amount tertinggi hari ini | 169–171 |
| `pctUsed` | `(spentToday / dailyLimit) × 100` | 174 |
| `remainingToday` | `max(0, dailyLimit - spentToday)` | 175 |
| `status` | `pctUsed <= 75` → "Aman" ; `pctUsed > 75` → "Perlu Perhatian" ; `pctUsed > 100` → "Melebihi Batas" | 177–179 |

### C. `mingguanStats` — Statistik Mingguan (baris 195–280)
Mengambil 7 hari terakhir dari `reportDay` + 7 hari sebelumnya untuk perbandingan.

| Variabel | Rumus | Baris |
|----------|-------|-------|
| `baseDate` | Jika bulan sekarang = tanggal hari ini, else akhir bulan | 196–198 |
| `sevenDaysAgo` | `baseDate - 7 hari` | 200 |
| `fourteenDaysAgo` | `baseDate - 14 hari` | 201 |
| `totalSpentThisWeek` | `sum(tx.amount)` di [sevenDaysAgo, baseDate] | 206 |
| `totalSpentPrevWeek` | `sum(tx.amount)` di [fourteenDaysAgo, sevenDaysAgo) | 207 |
| `avgSpentPerDay` | `totalSpentThisWeek / 7` | 209 |
| `diffPct` | `((thisWeek - prevWeek) / prevWeek) × 100` | 210 |
| `dailySpending` | Map `{ dayName: amount }` untuk 7 hari terakhir | 213–228 |
| `kebutuhanWeek` | Sum "kebutuhan" dalam 7 hari | 249 |
| `keinginanWeek` | Sum "keinginan" dalam 7 hari | 250 |
| `daysOverLimit` | Hitung hari dgn sum > dailyLimit di 7 hari terakhir | 253–261 |
| `weeklyLimit` | `dailyLimit × 7` | 263 |
| `weeklyRemaining` | `max(0, weeklyLimit - totalSpentThisWeek)` | 264 |

### D. `siklusStats` — Statistik Siklus (baris 283–321)

| Variabel | Rumus | Baris |
|----------|-------|-------|
| `eff` | `getEffectiveCycle(profile, realToday)` | 284 |
| `cycleBudget` | `eff.cycleBudget` | 285 |
| `spendStartConstraint` | Partial: `profile.onboardedAt`, else `0` | 288 |
| `cycleSpent` | `sum(tx.amount)` di bulan terpilih && >= spendStartConstraint | 289–291 |
| `cycleRemaining` | `max(0, cycleBudget - cycleSpent)` | 292 |
| `pctBudgetUsed` | `(cycleSpent / cycleBudget) × 100` | 294 |
| `pctTimeElapsed` | `(currentDay / totalDaysInMonth) × 100` | 295 |
| `cycleAvgDailySpent` | `cycleSpent / currentDay` | 297 |
| `updatedSafeDailyBudget` | `cycleRemaining / daysLeft` (daysLeft = `max(1, totalDaysInMonth - currentDay)`) | 300–301 |
| `projectedEndSpend` | `cycleAvgDailySpent × totalDaysInMonth` | 304 |
| `isProjectedOverBudget` | Boolean: `projectedEndSpend > cycleBudget` | 305 |

### E. `kepatuhanStats` — Statistik Kepatuhan (baris 324–378)

| Variabel | Rumus | Baris |
|----------|-------|-------|
| `dailyTotals` | Map hari-ke-N → sum amount transaksi di hari itu | 326–335 |
| `daysOver` | Jumlah hari dgn `pct > 100` | 345 |
| `daysNear` | Jumlah hari dgn `pct >= limitAman && pct <= 100` | 348 |
| `daysUnder` | Jumlah hari dgn `pct < limitAman` (70%) | 349 |
| `totalExcess` | `sum(total - dailyLimit)` untuk hari-hari overspend | 347 |
| `complianceRate` | `(daysUnder / currentDay) × 100` | 355 |
| `maxStreak` | Streak terpanjang hari berturut-turut dgn `total <= dailyLimit` | 358–367 |

### F. `detailedBreakdown` — Rincian Kategori (baris 381–414)
- `merchantCategory` dari `tx.aiDetails?.merchantCategory` atau `resolveMerchantCategory(tx.description)`
- Kelompok: **pokokList** = Kebutuhan, **jajanList** = Keinginan
- Setiap item: `{ name, amount, percentage: (amount/total)×100 }`

### G. `emergencyFundStats` — Dana Darurat (baris 418–440)

| Variabel | Rumus |
|----------|-------|
| `stage` | `stages.find(s => s.id === "dana_darurat")` |
| `target` | `stage?.targetAmount || monthlyIncome × 3` |
| `accumulated` | `stage?.currentAmount || 0` |
| `percentage` | `(accumulated / target) × 100` |
| `shortfall` | `max(0, target - accumulated)` |
| `estimatedMonths` | `ceil(shortfall / max(1, avgMonthlyContribution))` |

### H. `recurringBills` — Tagihan Berulang (baris 444–474)
- Filter `subscriptions` WHERE `isActive === true`
- Cek apakah sudah dipost di siklus berjalan: cari transaksi dgn `isFixedExpense === true && description === "Langganan ${s.name}"` dalam window siklus
- Return: `{ id, name, amount, due, status, type }`

### I. `outstandingDebt` — Utang CC/PayLater (baris 102–122)
Sum transaksi NON-`isCcPayment` dengan payment method:
`paymentMethod === "BNPL"` atau `aiDetails.paymentMethodDetail === "Credit Card"` atau `aiDetails.paymentMethodDetail === "PayLater"` atau `fundingSource` dalam daftar 11 CC/PayLater provider.

### J. `ccPaylaterBills` — Tagihan CC (baris 1080–1086, cashflow sub-tab)
Filter: transaksi CC/PayLater NON-`isCcPayment`, sejak `startConstraint` (onboardedAt untuk partial).

---

## 1.4 RENDER PER SUB-TAB

### 🔹 Ringkasan
**Fungsi**: Home dashboard analisis — snapshot cepat kondisi keuangan siklus ini. Menjawab: *"Apakah saya aman? Di mana saya paling banyak belanja? Berapa hari saya patuh?"*

- **Total Pengeluaran**: `siklusStats.cycleSpent`
- **Sisa Anggaran**: `siklusStats.cycleRemaining`
- **Status Anggaran badge**: Hijau/kuning/merah + `kepatuhanStats.complianceRate`%
- **Tren Pengeluaran sparkline**: SVG dengan 3 filter (Harian/Mingguan/Siklus)
  - Harian: titik per transaksi
  - Mingguan: 7 bar (Senin–Minggu)
  - Siklus: garis kumulatif vs garis budget linear (putus2 merah)
- **Insight Card**: peringatan jika `totalDebt / monthlyIncome > 0.3`
- **Rincian Kategori**: bar horizontal per sub-kategori (Pokok + Jajan)
- **Pokok vs Jajan ratio**: 3-segment bar (Kebutuhan + Keinginan + Tabungan)
- **Kepatuhan**: grid 3 kolom (Aman / Waspada / Melebihi)

### 🔹 Pengeluaran
**Fungsi**: Drill-down harian/mingguan — melihat detail pengeluaran spesifik. Menjawab: *"Berapa saya belanjakan hari ini? Apa yang paling mahal? Tren mingguan turun atau naik?"*

- Filter periode: **Harian** | **Mingguan**
- Harian: spentToday, remainingToday, progress bar, breakdown Pokok/Jajan
- Mingguan: totalSpentThisWeek, avgSpentPerDay, hari tertinggi/terendah, diffPct

### 🔹 Anggaran
**Fungsi**: Evaluasi akurasi pacing — apakah user membelanjakan sesuai alokasi atau terlalu cepat/lambat. Menjawab: *"Apakah pace saya sesuai? Kalau terus begini, apakah saya bakal over budget?"*

- **Pacing**: cycleBudget, cycleRemaining, updatedSafeDailyBudget, cycleAvgDailySpent
- **Proyeksi**: projectedEndSpend, isProjectedOverBudget flag

### 🔹 Rencana
**Fungsi**: Perencanaan ke depan — melihat progress dana darurat, tagihan yang akan datang, target simpanan, dan proyeksi arus kas. Menjawab: *"Apa yang perlu saya bayar bulan depan? Seberapa dekat saya dengan target?"*

- **Darurat**: progress bar emergency fund
- **Tagihan**: daftar recurring bills dengan status badge
- **Target**: daftar goals dengan progress bar
- **Cashflow**: proyeksi arus kas penuh — `eff.cycleBudget`, `spentSoFar`, `ccPaylaterBills`, `projectedTotalSpend`, `netCashflow`
  - **Kelebihan Uang** (hari terakhir siklus): `bufferRemaining + max(0, netCashflow)`
- **Riwayat**: tombol export CSV

---

# 📈 MENU 2: ANALISIS BIAYA & POLA (Cost & Pattern)

**Fungsi utama**: Mendeteksi & mengelompokkan pengeluaran tetap rutin (langganan, kos, listrik, dll) secara otomatis menggunakan AI + clustering. Membantu user menjawab: *"Apa saja pengeluaran tetap saya? Berapa totalnya? Apakah ada yang bisa saya hemat?"*

**File**: `src/components/ReportTab.tsx` (700 baris)  
**Dipanggil**: App.tsx baris 1508–1517  

---

## 2.1 SUMBER DATA

| Data | Sumber | Baris |
|------|--------|-------|
| Profile | `useLiveQuery(() => db.userProfile.get("current"))` | 9 |
| Semua transaksi | `useLiveQuery(() => db.transactions.toArray())` | 10 |
| Living cost estimate cache | `useLiveQuery(() => db.livingCostEstimateCache.get("current"))` | 11 |

---

## 2.2 PERHITUNGAN INTI

### A. Cycle Breakdown Composition (baris 68–103)
```ts
cyclesMap: Record<string, { pokok: number; jajan: number; tetap: number }>
```
- Dikelompokkan per **cycle key** via `getCycleKey()` (baris 24–55): siklus dari `cycleStartDay` (default 25) bulan ini sampai `cycleStartDay - 1` bulan depan.
- Setiap transaksi ditambahkan ke `pokok`/`jajan`/`tetap` berdasarkan `tx.category`.
- 3 siklus terakhir ditampilkan sebagai stacked bar chart.

### B. Living Cost Clustering (baris 108–217)
**Trigger**: Tombol "Analisis Pengeluaran Rutin" → `handleGenerate()`.

Proses:
1. Filter semua transaksi `category === "tetap"` (baris 113)
2. Bersihkan deskripsi (lowercase, alphanumeric only) (baris 114)
3. Cluster transaksi berdasarkan:
   - **Similarity deskripsi**: deskripsi saling mengandung (overlap) (baris 123–125)
   - **Similarity nominal**: `|txAmt - avgAmt| / max(txAmt, avgAmt) <= 0.10` (10% toleransi) (baris 127–129)
4. Per cluster:
   - **avg**: `sum / count` (baris 157)
   - **isStable**: `(maxAmt - minAmt) / max(maxAmt, 1) <= 0.02` (baris 160)
5. Kirim ke AI endpoint: `POST /api/generate-living-cost-estimate` (baris 173)
6. Simpan hasil ke `db.livingCostEstimateCache` (baris 199–207)

### C. Quick Stats (baris 366–399)
- **Total fixed spending**: `SUM(clusters.avg)`
- **Income allocation ratio**: `(total fixed / incomeMonthly) × 100`

### D. Kos/Sewa Reconciliation (baris 402–442)
- Deteksi tx kos/sewa di siklus berjalan via regex: `/\b(?:kos|sewa|kontrakan|kost|kostan)\b/i`
- Bandingkan nominal kos terbaru vs `profile.fixedRentAmount`
- Jika `|actual - estimated| / max(estimated, 1) > 0.05` → tampilkan alert update

### E. Full AI Insight (baris 219–269)
- Agregasi semua transaksi: `totalSpent`, `pokok`, `jajan`, `tetap`, `tabungan`
- Kirim ke `POST /api/generate-financial-insight`
- Tampilkan naratif AI dalam gradient card

---

## 2.3 RENDER

- **Header**: Title + deskripsi AI detection
- **Alert Rekalkulasi**: Jika ada `profile.recalculatedEmergencyNotification`
- **Empty State** → **Tombol "Analisis Pengeluaran Rutin"**
  - **Fungsi**: Memicu clustering + AI estimate. Belum ada data → user harus tekan tombol ini untuk memulai.
- **Cached State** (setelah analisis pertama):
  - **Quick Stats**: Ringkasan total fixed cost + rasio terhadap income
    - **Fungsi**: Menjawab *"Berapa total komitmen tetap saya per bulan?"*
  - **Kos/Sewa Reconciliation**: Alert jika nominal kos riil vs setting berbeda >5%
    - **Fungsi**: Memastikan setting `fixedRentAmount` akurat dengan realita.
  - **AI Narrative Card**: Naratif dari AI tentang pola pengeluaran tetap
    - **Fungsi**: Insight naratif — *"Langganan Spotify Anda 80rb/bulan termasuk wajar"*
  - **Clustering Cards**: Per cluster — nama, avg, stability badge, range, frekuensi
    - **Fungsi**: Menjawab *"Apa saja pengeluaran tetap saya satu per satu?"*
- **Full AI Insight**: Tombol generate analisis komprehensif → naratif AI di gradient card
  - **Fungsi**: Analisis menyeluruh semua transaksi (bukan hanya tetap) → saran finansial personal
- **Composition Chart**: Stacked bar 3 siklus terakhir + legenda %
  - **Fungsi**: Visual proporsi Pokok/Jajan/Tetap dari waktu ke waktu
- **Tetap Trend Chart**: Bar vertikal pengeluaran tetap per siklus
  - **Fungsi**: Melihat tren biaya tetap — naik/turun/stabil

---

## 2.4 MEKANISME AI: CARA KERJA & PROMPT ENGINEERING

Analisis Biaya & Pola menggunakan **2 endpoint AI independen** dengan mekanisme fallback 3 tingkat. Tidak ada AI yang aktif tanpa inisiasi user — semua tombol "Analisis" harus diklik manual.

### Alur Umum

```mermaid
flowchart LR
    A[User klik tombol] --> B{Data siap?}
    B -->|Ya| C[Clustering lokal]
    C --> D[Kirim ke AI endpoint]
    D --> E{AI mode?}
    E -->|local| F[Return narasi fallback]
    E -->|custom| G[CALL customAiEndpoint<br/>OpenAI-compatible]
    E -->|gemini| H[CALL Gemini API]
    G --> I[Parse response → setState]
    H --> I
    F --> I
    I --> J[Render ke UI + Cache DB]
```

### 2.4.1 Endpoint A: Generate Living Cost Estimate (`/api/generate-living-cost-estimate`)

**Trigger**: Tombol "Analisis Pengeluaran Rutin" di ReportTab.tsx (baris 321).

#### Tahap 1: Clustering Lokal (sebelum AI)

Filter `transactions` dengan `category === "tetap"` (biaya tetap), lalu cluster berdasarkan:

| Parameter | Rumus | Toleransi |
|-----------|-------|-----------|
| **Similarity deskripsi** | `descA.includes(descB)` atau `descB.includes(descA)` — overlap string | Partial match |
| **Similarity nominal** | `\|txAmt - avgAmt\| / max(txAmt, avgAmt) <= 0.10` | ≤10% deviasi |
| **Stabilitas cluster** | `(maxAmt - minAmt) / max(maxAmt, 1) <= 0.02` | ≤2% deviasi → `isStable: true` |

Output cluster per item:
```typescript
{
  name: string;       // Deskripsi bersih (lowercase, alphanumeric only)
  averageAmount: number;
  amounts: number[];
  frequency: number;
  isStable: boolean;
  minAmt: number;
  maxAmt: number;
}
```

#### Tahap 2: Payload ke AI (dengan Precompute Signal Flags)

```typescript
{
  userId: "current",
  userName: profile?.name || "Kawan Senrei",
  customCityName: profile?.customCityName || profile?.city || "Lainnya",
  incomeMonthly: profile?.incomeMonthly || 0,
  clusters: processedClusters.map((c, i) => ({
    name: profile?.aiMode && profile.aiMode !== "local" ? `Biaya Tetap #${i + 1}` : c.name,
    averageAmount: c.avg,
    amounts: c.amounts,
    frequency: c.count
  }))
}
```

**Precompute signal flags** (server-side, dari `amounts` + `incomeMonthly`):
| Flag | Rumus | Tujuan |
|------|-------|--------|
| `priceChangePct` | `(newest - oldest) / oldest × 100` | Deteksi kenaikan/penurunan biaya antar siklus |
| `trendDirection` | `"increasing"` / `"decreasing"` / `"stable"` (threshold 5%) | Arah tren biaya per item |
| `incomeRatio` | `avg / incomeMonthly × 100` | Persentase item terhadap pendapatan |
| `lowFrequencyHighCost` | `avg > income × 0.1 && count ≤ 2` | Kandidat langganan value rendah |
| `isDuplicateCategory` | Overlap nama antar-cluster | Deteksi redundansi kategori |

#### Tahap 3: System Prompt (v2 — find & rank)

```
Kamu adalah asisten keuangan pribadi yang ramah dan cerdas bernama Senrei.
Tugasmu adalah menganalisis data pengeluaran rutin (kategori "Tetap") pengguna
yang telah di-cluster berikut, lalu membuat narasi ringkas berformat markdown.

Kamu TIDAK boleh sekadar mendeskripsikan ulang angka-angka di bawah. Tugasmu
adalah menemukan dan mengurutkan peluang penghematan atau perbaikan dari data yang ada.

Aturan Penulisan:
1. Sapa pengguna dengan hangat.
2. Buat estimasi total biaya hidup rutin di baris pertama.
3. Berikan rincian bullet-point per item pengeluaran.
4. Wajib sertakan bagian "💰 Opportunity Terdeteksi" berisi 1-3 peluang
   penghematan paling berdampak, diurutkan dari yang paling signifikan.
5. Berikan komentar singkat yang menyemangati atau tip keuangan pendek.
6. Gunakan bahasa Indonesia santai tapi profesional.
7. HANYA kembalikan teks markdown hasil narasi.

Flag Signal yang tersedia (gunakan untuk deteksi opportunity):
- priceChangePct — persen perubahan harga antar siklus
- trendDirection — "increasing" | "decreasing" | "stable"
- incomeRatio — persen terhadap pendapatan bulanan
- lowFrequencyHighCost — biaya besar jarang muncul
- isDuplicateCategory — redundansi kategori

Data Cluster dengan Signal Flags: {enrichedClusters JSON}
```

#### Tahap 4: Routing AI (server)

```
IF aiMode === "local"
  → Return local fallback narrative (mode: "local")
ELSE IF customAiEndpoint is set
  → POST {model, messages, stream} ke customAiEndpoint/chat/completions
  → header: Authorization Bearer customAiKey
  → Success: return narrative (mode: "custom")
  → Failure: return local fallback (mode: "local")
ELSE IF geminiApiKey is set
  → POST ke https://generativelanguage.googleapis.com/v1beta/.../gemini-3.5-flash:generateContent
  → API key di query param: ?key={GEMINI_API_KEY}
  → Success: return narrative (mode: "gemini")
  → Failure: return local fallback (mode: "local")
ELSE
  → Return local fallback narrative (mode: "local")
```

**Response format**: `{ narrative: string, mode: "local" | "gemini" | "custom" }` — mode digunakan client untuk badge status dan toast fallback.

#### Tahap 5: Response → Cache + Render

```typescript
// Simpan ke IndexedDB
await db.livingCostEstimateCache.put({
  id: "current",
  generated_at: Date.now(),
  result: {
    narrative: data.narrative,   // Markdown string dari AI
    clusters: processedClusters   // Clusters hasil grouping lokal
  },
  based_on_transaction_count: currentTetap.length
});

// Render ke UI
setAiNarrative(data.narrative);
setClusters(processedClusters);
```

Cache di-reuse sampai user klik "Analisis" lagi → data clusters baru.

### 2.4.2 Endpoint B: Generate Financial Insight (`/api/generate-financial-insight`)

**Trigger**: Tombol "Analisis Sekarang" di ReportTab.tsx (baris 555).

#### Tahap 1: Komputasi Frontend (dengan Precompute Signal Flags)

Agregasi SEMUA transaksi (bukan hanya "tetap") + hitung signal flags lokal:

```typescript
{
  incomeMonthly: number;
  totalSpent: number;
  pokok: number;
  jajan: number;
  tetap: number;
  tabungan: number;
  cycleBreakdowns: [
    { cycleKey, pokok, jajan, tetap }  // 3 siklus terakhir
  ];
  transactionCount: number;
  topSpendingCategories: [{ category, amount }];
  signals: {                              // ← precompute flags
    cycleTrends: {
      pokok: { direction, change },       // trend 3 siklus terakhir
      jajan: { direction, change },
      tetap: { direction, change },
      tabungan: { direction, change }
    },
    ratioFlags: {
      totalSpentPct, pokokPct, jajanPct,
      tetapPct, tabunganPct,
      jajanExceedsPokok: boolean
    },
    anomalies: string[]                   // deteksi anomali otomatis
  }
}
```

Signal flags detail:

| Flag | Sumber | Tujuan |
|------|--------|--------|
| `cycleTrends.{kategori}.direction` | Perbandingan 3 siklus (>10% = increasing, <-10% = decreasing) | Deteksi tren membengkak |
| `ratioFlags.*Pct` | `kategori / income × 100` | Persentase tiap kategori thd income |
| `ratioFlags.jajanExceedsPokok` | `jajan > pokok` | Peringatan prioritas |
| `anomalies[]` | Deteksi: jajan > 1.5× pokok, biaya tetap > 50% income, tabungan = 0 | Insight instan tanpa AI |

Opsional dikirim ke payload jika di-set:
- `customAiEndpoint` — override URL AI
- `customAiKey` — override API key
- `customAiModel` — override model name
- `aiMode` — paksa mode ("local" | "custom" | "gemini")

#### Tahap 2: System Prompt (v2 — find & rank)

```
Kamu adalah asisten keuangan pribadi yang cerdas bernama Senrei.
Analisis data keuangan berikut dan berikan insight personal dalam format markdown.

Gunakan bahasa Indonesia yang hangat, santai, tapi profesional. Struktur:

# 📊 Ringkasan
- Total pemasukan: [jumlah]
- Total pengeluaran: [jumlah]
- Rasio pengeluaran/pendapatan: [persen]
- Sisa tabungan: [jumlah]

# 📈 Breakdown Pengeluaran
- **Pokok (kebutuhan)**: [jumlah] ([persen])
- **Jajan (keinginan)**: [jumlah] ([persen])
- **Tetap (rutin)**: [jumlah] ([persen])
- **Tabungan**: [jumlah] ([persen])

# 🔍 Insight Utama
- [2-3 temuan menarik dari pola belanja]

# 💰 Opportunity Terdeteksi
- [1-3 peluang penghematan paling berdampak, diurutkan dari yang paling
  signifikan. Gunakan signal flags: trendDirection, ratioFlags, anomalyFlags.]

# 💡 Saran Senrei
- [2-3 saran spesifik berdasarkan data]

Jangan bungkus dalam code block. HANYA output markdown.

Data + Signal Flags:
```json
{enrichedData JSON}
```
```

#### Tahap 3: Response → Render + Fallback Handling

```typescript
const data = await response.json();

// Jika response mode ≠ configured mode, beri notifikasi
if (data.mode === "local" && profile.aiMode !== "local") {
  showToast("AI tidak merespons — menampilkan analisis dasar (mode lokal).");
}

setFullInsight(data.narrative || "");  // Langsung render ke gradient card
```

**Response format**: `{ narrative: string, mode: "local" | "gemini" | "custom" }`

**Fallback toast**: Muncul jika configured mode adalah `custom`/`gemini` tapi server mengembalikan `mode: "local"` (karena timeout/key error/dll).

Tidak di-cache (berbeda dengan living cost). Setiap klik menghasilkan insight baru.

### 2.4.3 Arsitektur Server (API Routes)

```
api/
├── generate-living-cost-estimate.ts    → POST handler
│   ├── precompute signal flags          → priceChangePct, trendDirection, dll
│   ├── systemPrompt (v2)                → find & rank, opportunity detection
│   ├── routing logic                    → local/custom/gemini fallback
│   └── response format: { narrative: string, mode: string }
│
├── generate-financial-insight.ts        → POST handler
│   ├── signal flags input               → cycleTrends, ratioFlags, anomalies
│   ├── systemPrompt (v2)                → find & rank, opportunity detection
│   ├── routing logic                    → local/custom/gemini fallback
│   └── response format: { narrative: string, mode: string }
│
└── (shared utilities)
    ├── fallback narrative builder       → berbasis signal flags (bukan generik)
    ├── OpenAI-compatible chat caller    → reusable
    └── Gemini API caller                → reusable
```

### 2.4.4 Fallback Narrative (Local Mode / Error)

Jika semua AI gagal atau mode "local", server mengembalikan narasi berbasis aturan (rule-based) yang **memperkuat template dengan signal flags**:

**Living Cost Estimate fallback** (v2 — enriched):
- Estimasi biaya tetap dari rata-rata clusters + persentase income
- Per item: flag `priceChangePct` (⬆️ naik X% / ⬇️ turun X%), `incomeRatio`, `lowFrequencyHighCost`
- Bagian "💰 Opportunity Terdeteksi": urutkan cluster dari incomeRatio tertinggi → 3 peluang teratas
- Saran generik di akhir

**Financial Insight fallback** (v2 — enriched):
- Ringkasan + breakdown seperti sebelumnya
- Insight bertambah: `cycleTrends.jajan.direction` → peringatan tren naik/turun
- Anomali: `anomalies[]` ditampilkan jika ada
- Opportunity: kalkulasi potensi hemat berdasarkan flag (`jajan > pokok` → hemat 30% jajan, `ratio > 70` → target rasio 65%)
- Saran spesifik berbasis data, bukan generik

Tidak ada data yang dikirim ke server eksternal saat mode local.

### 2.4.5 Catatan Keamanan, Privasi & Transparansi

- **Mode local**: Semua data tetap di perangkat user. Tidak ada transaksi keluar.
- **Mode custom endpoint**: Data dikirim ke URL yang ditentukan user. Bertanggung jawab penuh atas endpoint yang dipilih.
- **Mode Gemini**: Data dikirim ke Google Gemini API via key user. Tidak disimpan oleh Google (berdasarkan kebijakan Gemini API).
- Client ID (`userId: "current"`) bersifat konstan — bukan identifier personal yang bisa dilacak.
- **Badge status AI**: Setiap narrative card menampilkan badge eksplisit:
  - "🤖 Gemini" / "🤖 Custom AI" (bg purple) — hasil dari LLM eksternal
  - "📋 Mode Lokal" (bg teal) — hasil rule-based lokal
- **Toast fallback**: Jika AI eksternal gagal (timeout, key error, dll) dan sistem jatuh ke local, notifikasi singkat muncul: *"Endpoint AI tidak merespons — menampilkan analisis dasar (mode lokal)."*

---

# 🪜 MENU 3: TARGET TANGGA SUSTAINMENT (Staircase Sustainment)

**Fungsi utama**: Manajemen target finansial jangka panjang menggunakan sistem 4 Tangga Prioritas (Staircase). Setiap rupiah yang ditabung secara otomatis dialokasikan ke tangga aktif berikutnya. Membantu user menjawab: *"Sudah sejauh mana saya? Apa langkah selanjutnya? Berapa lama lagi sampai target tercapai?"*

**Terdiri dari 3 komponen**:
| Komponen | Lokasi | Fungsi |
|----------|--------|--------|
| **StaircaseVisual** | Dashboard (App baris 1112–1119) | Visual 4 tangga dengan progress & unlock |
| **PaceBar** | Dashboard (App baris 1122–1136) | Progress bar harian Pokok/Jajan/Tabungan/Buffer |
| **GoalsTab** | Tab "goals" (App baris 1552–1555) | Daftar target tabungan kustom tambahan |

**File**: `src/components/StaircaseVisual.tsx` (333 baris), `src/components/PaceBar.tsx` (286 baris), `src/components/GoalsTab.tsx`  
**Rendering**: Dashboard (App.tsx baris 1112–1136), tab `goals` (baris 1552–1555)

---

## 3.1 SUMBER DATA

| Data | Sumber | Query |
|------|--------|-------|
| Stages | `useLiveQuery(() => db.stages.orderBy("order").toArray())` | App baris 188 |
| Goals | `useLiveQuery(() => db.goals.toArray())` | App baris 190 |
| Profile | `useLiveQuery(() => db.userProfile.get("current"))` | App baris 187 |
| Transactions | `useLiveQuery(() => db.transactions.toArray())` | App baris 189 |
| Installment plans | `useLiveQuery(() => getActiveInstallmentPlans())` | App baris 193 |
| Monthly commitment | `useLiveQuery(() => getMonthlyInstallmentCommitment())` | App baris 192 |

---

## 3.2 4 TANGGA PRIORITAS (Stage System)

Defined in `db.ts` baris 325–354:

| No | ID | Nama | Rule Unlock |
|----|----|------|-------------|
| 1 | `dana_darurat` | **Dana Darurat (Tahap 1)** | Aktif dari awal. 100% → unlock next. **Cash-only**. |
| 2 | `tempat_tinggal` | **Tempat Tinggal (Tahap 2)** | DP rumah / sewa aman → unlock next. |
| 3 | `dana_anak` | **Dana Masa Depan Anak (Tahap 3)** | Hanya `married_with_kids`. Skip if not. |
| 4 | `dana_pensiun` | **Dana Pensiun (Tahap 4)** | Financial independence. |

---

## 3.3 TARGET KALKULASI (`calculateStageTargets`, db.ts baris 359–396)

```
Dana Darurat:
  estimatedExpense = max(incomeMonthly × 0.6, cityData.costOfLiving)
  kidsMultiplier = 1.5 (married_with_kids) | 1.2 (married) | 1.0 (single)
  target = round(estimatedExpense × 3 × kidsMultiplier)

Tempat Tinggal:
  target = customHousingTarget ?? round(incomeMonthly × 6)

Dana Anak:
  target = customChildTarget ?? numChildren × 35.000.000

Dana Pensiun:
  target = customRetirementTarget ?? round(estimatedExpense × 100)
```

**Macro contexts per kota** (db.ts baris 315–323): Jakarta, Surabaya, Bandung, Medan, Makassar, Yogyakarta, Lainnya.

---

## 3.4 SYNC PROGRESS (`syncStagesProgress`, db.ts baris 401–531)

**Dipanggil setiap kali transaksi ditambah/diedit/dihapus.**

1. Ambil semua transaksi `"tabungan"` (baris 408)
2. Agregasi per `stageLink` dan `goalLink` (baris 434–456)
3. Pisahkan `cash` vs `investasi` via `subCategory`
4. Tambah initial current amounts dari profile (`customEmergencyCurrent`, dll) (baris 468–473)
5. Unlock sequential: stage `"active"` hanya jika semua stage sebelumnya `"completed"` (baris 476–488)
6. Rule khusus: `dana_anak` skip jika bukan `married_with_kids` (baris 478–480)
7. Update `db.stages` dan `db.goals` (baris 507, 529)

---

## 3.5 AUTO REKALKULASI DANA DARURAT (App.tsx baris 262–321)

**Dipicu kalau**:
- `stages` punya `dana_darurat` dengan `isEstimasiAwal === true`
- User sudah punya >= 2 siklus transaksi

**Proses**:
1. Kelompokkan transaksi "kebutuhan" per siklus (baris 269–291)
2. Rata-rata Pokok per siklus (baris 295–296)
3. New target = `round(3 × avgPokok)` (baris 297)
4. Jika `|new - old| / max(old, 1) >= 0.20`, update DB (baris 302–316)
5. Simpan notifikasi ke profile: `recalculatedEmergencyNotification`

---

## 3.6 RENDER StaircaseVisual

**Fungsi**: Visualisasi 4 tangga prioritas dengan progress, status unlock, dan opsi aksi (quick deposit). Memberi user gambaran jelas *"Sejauh mana saya dalam perjalanan finansial?"* dan *"Apa langkah konkret saya selanjutnya?"*

**Mode tampilan**: `"locked_visible"` (Status/Focus personality — semua tangga terlihat), `"locked_collapsed"` (lainnya — tangga terkunci disembunyikan)

**Komponen visual**:
- **Stage complete** (atas): Centang hijau, opacity rendah, collapsed — *udah lunas, lanjut*
- **Stage aktif** (tengah): Card prominent + progress bar + detail:
  - Nomor langkah di lingkaran
  - Persentase progress
  - Funding breakdown: cash vs investasi (Tempat Tinggal/Pensiun)
  - Liquidity rule info (Dana Darurat — cash only)
  - Tombol Quick Deposit — deposit langsung ke tangga aktif
  - Unlock rule text — syarat unlock tangga berikutnya
- **Stage terkunci** (bawah): Card dimmed atau collapsed summary
- **Vertical connector**: Garis vertikal di kiri menghubungkan semua tangga
- **Stair offset**: Masing-masing `marginLeft = (order - 1) × 8px`

---

## 3.7 RENDER PaceBar

**Fungsi**: Progress bar harian untuk 4 kategori utama (Pokok, Jajan, Tabungan, Buffer). Memberi user jawaban cepat: *"Apakah hari ini saya masih aman? Berapa sisa budget?"* Dilengkapi pace indicator (garis target) dan personality-aware microcopy untuk Jajan.

**4 progress bars**:

| Bar | Warna | Berdasarkan |
|-----|-------|-------------|
| **Pokok** | Hijau | `kebutuhan.spent / kebutuhan.allocated` |
| **Jajan** | Orange | `keinginan.spent / keinginan.allocated` + personality microcopy |
| **Tabungan** | Hijau (clickable) | `tabungan.spent / tabungan.allocated` → linked ke active stage |
| **Buffer** | Biru (merah jika defisit) | `bufferSpent / bufferTotal` |

**Setiap bar punya**:
- Pace indicator line di `(cycleDay/cycleLength) × 100%`
- Status badge (Aman / Perlu Direm / Kelebihan)
- Persentase dari `allocated / cycleBasis`

---

## 3.8 CUSTOM GOALS: TARGET UMUM DI LUAR 4 TANGGA

Custom goals (tabungan nikah, beli motor, dll) ditangani sebagai `Goal` object **independen** — paralel dengan 4 tangga prioritas, bukan bagian dari hierarki tangga.

### Arsitektur Goals vs Stages

```
4 Stairs (priority ladder)          Custom Goals (general targets)
├── Dana Darurat                     ├── "Tabungan Nikah"     
├── Tempat Tinggal                   ├── "Beli Motor NMax"    
├── Dana Anak                        ├── "Liburan ke Jepang"  
└── Dana Pensiun                     └── "UPGRADE PC"         
        ↑ terstruktur, sequential           ↑ bebas, paralel
        ↑ progress otomatis sync            ↑ progress manual via goalLink
```

### Hubungan Goals ↔ Stages

| Aspek | 4 Stages (Tangga) | Custom Goals |
|-------|-------------------|--------------|
| Struktur | Sequential — harus unlock satu per satu | Paralel — semua bisa aktif bersamaan |
| Alokasi tabungan | Otomatis — semua tabungan mengalir ke stage aktif | Manual — user pilih goal spesifik saat deposit |
| Transaction link | `stageLink: string` (e.g. "dana_darurat") | `goalLink: number` (goal.id) |
| Progress sync | `syncStagesProgress()` — agregasi per stageLink | `syncStagesProgress()` — agregasi per goalLink |
| UI | `StaircaseVisual` di Dashboard | `GoalsTab` di tab Goals |
| Limit | Wajib lunas berurutan | Bebas, tidak ada dependensi |

### Apakah Ini Robust untuk Target Umum?

**Kelebihan:**
- Goals bersifat free-form (`name: string`) — bisa apa saja: nikah, motor, haji, bisnis, dll.
- Setiap goal punya target nominal, current amount, progress bar.
- Opsional target date + kalkulasi tabungan bulanan yang diperlukan.
- Savings Advisor: rekomendasi instrumen investasi berdasarkan durasi otomatis.

**Kekurangan yang perlu diperhatikan:**
1. **Tidak ada prioritas antar-goals** — user bisa nabung ke 5 goal sekaligus tanpa guidance mana yang harus didahulukan.
2. **Nudge ke stage 1** — Hanya ada peringatan "Selesaikan Dana Darurat dulu" saat user deposit ke goal. Tapi tidak ada **hard block** — user tetap bisa nabung ke goal meskipun darurat belum lunas.
3. **Tidak ada funding source optimization** — Goal tidak membedakan cash vs investasi (tidak seperti Tempat Tinggal dan Pensiun yang punya breakdown).
4. **Target date tidak wajib** — Jika tidak diisi, Savings Advisor hanya memberikan 3 skenario umum (agresif/konsisten/santai).

**Rekomendasi pengembangan ke depan:**
- Tambah prioritas manual antar-goals (drag reorder).
- Auto-allocate sisa siklus ke goals secara proporsional.
- Integrasi dengan AI untuk estimasi target realistis ("Berapa biaya nikah di Jakarta 2026?").

### Savings Advisor per Goal (`GoalsTab.tsx` baris 141–219)

```
Jika target tercapai         → celebration message
Jika targetDate diisi        → kalkulasi bulanan + rekomendasi instrumen:
    ≤6 bulan                  → Bank / Deposito
    6–18 bulan                → RDPU (Money Market)
    1.5–3 tahun               → Emas + RDPT
    >3 tahun                  → Saham Blue-Chip / SBN
Jika monthly saving >30% income → warning defisit
Jika targetDate tidak diisi  → 3 skenario:
    Agresif (20% income)
    Konsisten (10%)
    Santai (5%)
```

---

## 3.9 RENDER EVALUASI SIKLUS BULANAN (App.tsx baris 214–258, modal baris 1589–1680)

**Fungsi**: Evaluasi otomatis setiap pergantian siklus — apakah target tabungan tercapai? Kalau iya, tawarkan deposit sisa ke tangga prioritas. Kalau tidak, beri warning dan saran.

**Proses:**
1. Ambil transaksi siklus sebelumnya (baris 233–235)
2. `savedTabungan = sum(tx.amount)` kategori "tabungan" (baris 237–239)
3. `targetTabungan = monthlySavingsContribution ?? round(incomeMonthly × 0.2)` (baris 241–243)
4. Jika target > 0: `success = savedTabungan >= targetTabungan` (baris 246)
5. Tampilkan modal celebration/failure (baris 1589–1680)
6. Option adjust savings rate (baris 1627–1639)

---

## 3.10 FINANCIAL EDUCATION / EDUKASI KEUANGAN (`EdukasiTab.tsx`)

**Fungsi**: Memberi edukasi finansial terintegrasi langsung di aplikasi. Tersedia sebagai sub-tab di tab Goals ("Target Finansial / Edukasi Keuangan"). Menjawab: *"Mengapa prioritas saya seperti ini? Apa itu compound interest? Bagaimana cara kerja anggaran saya?"*

**File**: `src/components/EdukasiTab.tsx` (464 baris)  
**Dipanggil**: App.tsx baris ~1640, `goalsSubTab === "edukasi"`  
**Props**: `monthlyIncome`, `moneyPersonality`

### Tiga Sub-Tab Edukasi

| Sub-Tab | Konten | Fungsi Edukatif |
|---------|--------|-----------------|
| **📖 Pelajaran** (default) | Carousel 3 pelajaran | Pemahaman konsep dasar |
| **📐 Segitiga Income** | SVG interaktif 3 sumber income | Visi diversifikasi pendapatan |
| **🪜 Tangga Panduan** | Penjelasan 4 tangga prioritas | Mengapa urutan tangga seperti itu |

### Pelajaran 1 — "Memutus Rantai Sandwich Generation"
- **Tujuan**: Menjelaskan urgensi Dana Pensiun (Tangga 4) sebagai proteksi agar tidak menjadi beban anak di masa tua.
- **Pesan kunci**: Orang tua yang tidak punya pensiun → anak terbebani → siklus sandwich generation.
- **Call to action**: Prioritaskan Tangga 4 setelah tangga sebelumnya lunas.

### Pelajaran 2 — "Keajaiban Compounding Interest"
- **Tujuan**: Demo visual + interaktif efek bunga berbunga.
- **Fitur**: Kalkulator compound interest — slider principal, tahun, rate → hasil akhir + visual growth chart.
- **Rumus**: `FutureValue = P × (1 + r)^t`
- **Pelajaran**: Mulai sedini mungkin karena time value of money.

### Pelajaran 3 — "Siklus Budgeting & Modifikasi Senrei"
- **Tujuan**: Menjelaskan filosofi budgeting Senrei yang berbeda dari budgeting tradisional.
- **Konsep**: Perbedaan 50/30/20 klasik vs modified 50/30/20 Senrei yang menggunakan cycle gajian bukan bulan kalender.
- **Visual**: Diagram alur alokasi (buffer → tabungan → pokok/jajan).

### Segitiga Income (Konsep)
```
          Active Income
             / \
            /   \
           /     \
Portfolio Income — Productive Income
```
- **Active Income (Gaji)**: Sumber utama, tapi paling rentan (satu titik gagal)
- **Portfolio Income (Investasi)**: Passive income, tumbuh seiring compounding
- **Productive Income (Bisnis)**: Side hustle, skala lebih bebas
- Tiap vertex bisa diklik → penjelasan + target nominal berdasarkan `monthlyIncome`

### Tangga Panduan
Mengapa urutan 4 tangga prioritas seperti itu:
1. **Dana Darurat (Protection Phase)** — Karena hidup penuh ketidakpastian. Tanpa ini, satu musibah bisa hancurkan rencana lain.
2. **Tempat Tinggal (Stability Phase)** — Setelah aman dapat melangkah ke stabilitas jangka panjang.
3. **Dana Anak (Regeneration Phase)** — Hanya jika berkeluarga. Skip jika single/married without kids.
4. **Dana Pensiun (Independence Phase)** — Tujuan akhir: bebas finansial di usia tua.

---

## 3.11 ALIRAN QUICK DEPOSIT + SISA SIKLUS (App.tsx baris 1589–1680)

**Fungsi**: Modal di akhir siklus yang menawarkan:
- Jika tabungan tercapai → tanya "Ada sisa uang?" → deposit ke tangga prioritas aktif
- Jika tabungan tidak tercapai → warning + saran turunkan rate / evaluasi pengeluaran
- Pintasan atur savings rate ke 15% / 20% langsung dari modal

---

# 🔗 RELASI & DEPENDENSI ANTAR MENU

```

Input User                      → Efek
──────────────────────────────────────────────────
Tambah/edit/hapus transaksi     → Semua menu (trigger ulang useMemo + syncStagesProgress)
Ubah incomeMonthly              → dailyLimit + cycleBudget + target tangga
Ubah cycleStartDay              → Siklus semua menu bergeser
Ubah fixedRentAmount            → budgetBersih → dailyMax + PaceBar
Ubah bufferRatio                → bufferAmount → dailyMax + PaceBar
Ubah monthlySavingsContribution → tabunganPct → alokasi semua menu
Ubah city / maritalStatus       → Target tangga berubah (macro context)
Simpan transaksi → isFixedExp   → bufferSpent naik → card Buffer PaceBar
Simpan transaksi → stageLink    → stage progress naik → StaircaseVisual
Auto-post subscription          → muncul di riwayat + potong buffer
Bayar tagihan CC (isCcPayment)  → kurangi outstandingDebt
Isi custom target di Profile    → override target tangga
Edit AI endpoint/key            → AI narrative di Biaya & Pola pakai endpoint baru
Selected month (Analytics)      → Semua stat di Ringkasan/Pengeluaran/Anggaran bergeser
```

---

# ⚠️ KNOWN FLOW CONFLICTS & RESOLUTIONS

## 1. `monthlySavingsContribution` (Rp) vs `tabunganPct` (%)

**Konflik**: Dua cara paralel untuk menentukan target tabungan. Yang satu rupiah tetap per siklus, yang lain persentase dari budget bersih yang dinamis per siklus.

**Resolusi saat ini**: Keduanya coexists. `monthlySavingsContribution` dipakai untuk evaluasi siklus (cek apakah target Rp tercapai), sedangkan `tabunganPct` dipakai untuk pacing harian di PaceBar. Tidak ada singkronisasi otomatis — user bisa punya target Rp 1jt tapi PaceBar menunjukkan alokasi 30% budget bersih.

**Potensi masalah**: Pada siklus dengan budget bersih kecil (partial), PaceBar bisa menunjukkan alokasi tabungan yang lebih rendah dari target rupiah, menyebabkan modal evaluasi gagal meskipun user sudah menabung sesuai PaceBar.

## 2. `isEstimasiAwal` Auto-Recalculate vs Manual Override Target

**Konflik**: App otomatis recalculate target dana darurat (`isEstimasiAwal === true`) setelah 2 siklus data real. Tapi jika user sudah manual mengatur target (`isEstimasiAwal === false`), auto-recalculate tidak jalan.

**Resolusi**: Flag `isEstimasiAwal` di set `false` saat user edit target di Profile atau saat recalculate sekali. Tidak ada mekanisme re-enable — sekali disable, target statis selamanya.

**Potensi masalah**: User yang awalnya recalculate (otomatis jadi `false`) lalu ingin reset ke estimasi awal tidak bisa — tidak ada tombol "Reset ke Estimasi Awal".

## 3. Savings Advisor (GoalsTab) vs Stage Commitment

**Konflik**: Savings Advisor di GoalsTab merekomendasikan tabungan bulanan untuk goal tertentu berdasarkan `incomeMonthly`, tapi tidak memperhitungkan komitmen tabungan ke stage aktif (dana darurat/dll) yang sudah berjalan via `monthlySavingsContribution`.

**Resolusi**: Mulai v0.3.1, GoalsTab menerima prop `monthlySavingsContribution` dan menampilkan warning jika total tabungan (stage + goal) melebihi 30% income. Nilai `monthlySaving` di Savings Advisor sekarang include cross-check `existingSavingsPct`.

**Sisa masalah**: Advisor tetap tidak tahu stage mana yang aktif atau berapa target stage — hanya tahu angka komitmen bulanan dari profile.

## 4. Partial Cycle Allocation vs Target Tabungan Tetap

**Konflik**: Saat onboarding di tengah siklus, basis = `onboarding_remaining_cash`, bukan gaji penuh. Tapi target tabungan evaluasi siklus tetap menggunakan `monthlySavingsContribution` (nilai absolut), tanpa scaling ke sisa hari.

**Resolusi**: Tidak ada scaling. User partial cycle akan lebih sering gagal mencapai target tabungan di modal evaluasi akhir siklus.

**Potensi masalah**: User baru bisa frustrasi karena modal evaluasi menunjukkan "Gagal" meskipun mereka sudah menabung sesuai proporsi sisa siklus.

## 5. `syncStagesProgress` — Tabungan Tanpa `stageLink` atau `goalLink`

**Konflik**: Transaksi kategori "tabungan" yang tidak punya `stageLink` maupun `goalLink` (legacy data atau transaksi sebelum fitur stageLink digulirkan) tidak terhitung di progress stage mana pun.

**Resolusi**: `syncStagesProgress()` di db.ts baris 434–456 hanya mengagregasi transaksi dengan `stageLink` atau `goalLink` yang terdefinisi. Transaksi legacy diabaikan.

**Sisa masalah**: Tidak ada migrasi atau re-attribution untuk transaksi tabungan lama.

---

# 🗄️ TABEL DATABASE YANG TERLIBAT

| Tabel | Schema Index | Dipakai Menu |
|-------|-------------|--------------|
| `transactions` | `++id, category, stageLink, goalLink, timestamp` | 1, 2, 3 |
| `stages` | `id, order, status` | 1 (dana darurat), 3 |
| `userProfile` | `id` | 1, 2, 3 |
| `goals` | `++id, status` | 1 (rencana→target), 3 |
| `subscriptions` | `++id, name, isActive, lastPostedMonth` | 1 (rencana→tagihan) |
| `livingCostEstimateCache` | `id` | 2 |
| `installmentPlans` | `++id, cardId, status, startDate` | 2 (via tx), 1 (outstanding) |
| `aiOverrides` | `inputText` | 2 (saat generate estimasi) |
| `paymentMethods` | `id, category, isActive` | 3 (setting profile) |
| `learnedMerchants` | `token` | 2 (AI parsing) |
