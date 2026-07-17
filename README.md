# Senrei — Personal Finance Tracker

Aplikasi pencatatan keuangan pribadi dengan dukungan AI multi-model (Gemini + Custom endpoint) untuk parsing transaksi otomatis, visualisasi pengeluaran, dan manajemen tabungan bertahap.

## Fitur

- **AI Parsing** — Input transaksi pakai bahasa natural (`"kopi susu 25rb qris bca"`)
- **Multi-Model AI** — Gemini 3.5 Flash, Custom endpoint (NVIDIA, OpenRouter, Ollama, dll), fallback otomatis
- **Kalender Dana** — Heatmap pengeluaran harian dengan badge nominal
- **Manajemen Tabungan Bertahap** — Dana Darurat → Tempat Tinggal → Dana Anak → Dana Pensiun
- **Kartu Kredit / PayLater** — Tracking tagihan & sisa limit
- **Laporan Bulanan** — Insight pengeluaran otomatis
- **Penyimpanan Lokal** — IndexedDB (via Dexie), data tetap aman di browser

## Tech Stack

- React + Vite + TypeScript
- IndexedDB (Dexie.js)
- Express.js (Vite middleware untuk dev)
- Google Gemini API / OpenAI-compatible API (NVIDIA, OpenRouter, dll)
- Tailwind CSS

## Run Locally

```bash
npm install
npm run dev
```

## Deploy ke Vercel

```bash
npm install -g vercel
vercel
```

Set environment variables di Vercel Dashboard:
- `GEMINI_API_KEY` (opsional, fallback key untuk Gemini)
- Atur AI mode & API key lewat UI app (Profile → AI Settings)

## Struktur

```
senrei/
├── api/              # Serverless functions (Vercel)
│   ├── parse-transaction.ts
│   ├── generate-financial-insight.ts
│   └── generate-living-cost-estimate.ts
├── src/
│   ├── components/   # React components
│   ├── lib/          # DB, local parser
│   └── App.tsx
├── server.ts         # Express dev server
└── vercel.json       # Vercel config
```
