# Batch 5 — Fitur Roadmap (dari Bagian B audit)

> **Catatan**: Kalkulator compounding versi anuitas sudah dikerjakan di Batch 3 #17 — tidak perlu diulang.
> **Total**: 13 item fitur baru (dari 14 awal).

---

## Urutan Eksekusi

### Tier 1 — Kerjakan Duluan (kecil, langsung kepakai tiap hari)

| # | Item | Menu | File Target | Status |
|---|------|------|-------------|--------|
| 1 | Widget "aman belanja hari ini" — sisa setelah tagihan wajib siklus | 1 | `AnalyticsTab.tsx` | ⏳ |
| 2 | What-if simulator — `estimatedMonths` jadi slider interaktif | 3 | `StaircaseVisual.tsx` | ⏳ |
| 3 | Price-hike alert per cluster — bandingkan avg cluster siklus N vs N-1 | 2 | `ReportTab.tsx` | ⏳ |
| 4 | Kalender tagihan berulang visual — representasi visual subscriptions | 2 | `ReportTab.tsx` | ⏳ |
| 5 | AI insight sertakan basis data ("berdasarkan 3 siklus terakhir...") | AI | `ReportTab.tsx` | ⏳ |

### Tier 2 — Effort Sedang, Value Tinggi

| # | Item | Menu | File Target | Status |
|---|------|------|-------------|--------|
| 6 | Net worth konsolidasi — stages + goals − outstandingDebt | 3 | `AnalyticsTab.tsx` | ⏳ |
| 7 | Proyeksi biaya tahunan — tangkap langganan non-bulanan | 2 | `ReportTab.tsx` | ⏳ |
| 8 | Proyeksi arus kas lintas-siklus (bukan cuma siklus berjalan) | 1 | `AnalyticsTab.tsx` | ⏳ |

### Tier 3 — Nice-to-Have

| # | Item | Menu | File Target | Status |
|---|------|------|-------------|--------|
| 9 | Milestone gamification — badge/selebrasi 25/50/75/100% | 3 | `StaircaseVisual.tsx` | ⏳ |
| 10 | Streak/progress tracking EdukasiTab | Edukasi | `EdukasiTab.tsx` | ⏳ |
| 11 | Deteksi anomali per-transaksi | 1 | `AnalyticsTab.tsx` | ⏳ |
| 12 | Export laporan PDF/shareable | 1 | `AnalyticsTab.tsx` | ⏳ |

### Tier 4 — Tahan Dulu

| # | Item | Menu | File Target | Status |
|---|------|------|-------------|--------|
| 13 | Debt payoff planner (snowball/avalanche) | 1 | `AnalyticsTab.tsx` | ⏳ |

---

## Catatan

- **Debt payoff planner (#13)** sengaja ditahan karena bergantung ke `outstandingDebt` yang di Batch 3 cuma dikasih indikator "belum terverifikasi". Planner di atas data yang bisa drift berisiko kasih rekomendasi payoff salah. Jika tetap mau jalan, minimal tampilkan warning eksplisit.
- Semua item Tier 1 bisa dikerjakan paralel atau berurutan sesuai ketersediaan data yang sudah dibenerin di Batch 1–4.
