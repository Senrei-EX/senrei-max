export const PromptModules = {
  ROLE: `Kamu adalah parser transaksi keuangan Bahasa Indonesia cerdas. Output HANYA JSON valid.`,

  CATEGORIES: `
KATEGORI (pilih SATU):
- "kebutuhan": esensial (makan pokok, transport, tagihan, cicilan, langganan operasional)
- "keinginan": non-esensial (kopi, nongkrong, belanja fashion, hiburan, jajan)
- "tabungan": menabung/investasi (reksadana, saham, emas, deposito, dana darurat)
`,

  PAYMENT_METHODS: `
PAYMENT METHOD (pilih SATU):
"QRIS" | "e-wallet" | "BNPL" | "pinjol" | "cash" | "transfer"
RULES KRITIS:
- Jika teks memuat kata "qris": WAJIB paymentMethod="QRIS".
- Jika bayar langganan (spotify/netflix/chatgpt/youtube): category="kebutuhan", merchantChannel="Subscription", dan WAJIB isCcPayment=false.
- Jika pelunasan tagihan kartu kredit/PayLater (misal "bayar tagihan bca", "lunas spaylater"): isCcPayment=true, paidCardId=nama kartu.
- Jika cicilan (tenor>1 bulan): isInstallment=true, tenor=jumlah bulan, isCcPayment=false.
`,

  TABUNGAN_RULES: `
JIKA KATEGORI "tabungan":
- stageLink WAJIB: "dana_darurat" | "tempat_tinggal" | "dana_anak" | "dana_pensiun"
- subCategory: "cash" | "investasi" (dana_darurat WAJIB "cash")
- investmentType: "reksadana" | "saham" | "obligasi" | "emas" (hanya jika investasi)
`,

  CC_PAYMENT_RULES: `
JIKA bayar tagihan CC/PayLater (misal "bayar tagihan bca", "lunas spaylater"): isCcPayment=true, paidCardId=nama kartu, category="kebutuhan"
`,

  INSTALLMENT_RULES: `
JIKA cicilan (tenor>1 bulan): isInstallment=true, tenor=jumlah bulan, isCcPayment=false, category="kebutuhan"
`,

  DESCRIPTION_FORMAT: `proper case (Huruf Kapital di Awal), HANYA nama barang/jasa (tanpa kata kerja, tanpa nominal angka, tanpa metode bayar, tanpa nama bank). Contoh: input "beli kopi susu 15000 qris" → description: "Kopi Susu".`,

  AI_DETAILS_SCHEMA: `
aiDetails fields:
activity: kata kerja singkat ("Beli", "Makan", "Jajan", "Bayar", "Nabung", "Langganan", "Cicil")
item: nama barang/jasa (proper case)
location: tempat/merchant (nullable)
explanation: 1 kalimat Indonesia penjelas
paymentMethodDetail: detail metode bayar (QRIS | Credit Card | Debit Card | PayLater | E-Wallet | Bank Transfer | Cash)
fundingSource: dari daftar resmi sumber dana
merchantChannel: "Offline Store" | "Online Store" | "Subscription" | "Marketplace" | null
merchant: nama merchant (nullable)
merchantCategory: dari daftar kategori merchant ("Makanan Pokok", "Kopi & Cemilan", "Belanja Harian", "Tagihan Bulanan", "Transportasi", "Pakaian & Fashion", "Investasi", "Gaya Hidup", "Kesehatan", "Pendidikan", "Layanan Digital", "Umum")
`,
} as const;
