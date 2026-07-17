import express from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Lazy-initialized Gemini API client
let aiClient: GoogleGenAI | null = null;

function getGeminiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.trim() !== "") {
      aiClient = new GoogleGenAI({ apiKey });
    }
  }
  return aiClient;
}

function extractJson(text: string): string {
  const match = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (match) {
    return match[1].trim();
  }
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    return text.slice(start, end + 1).trim();
  }
  return text.trim();
}

function withTimeout<T>(promise: Promise<T>, ms: number, errorMessage = "Timeout"): Promise<T> {
  let timer: NodeJS.Timeout | null = null;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(errorMessage)), ms);
    if (timer && typeof timer.unref === 'function') {
      timer.unref();
    }
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

// Fallback regex-based parser when Gemini API Key is missing or fails
function fallbackLocalParser(text: string) {
  const lowercase = text.toLowerCase();
  
  // 1. Parse Amount
  let amount = 0;
  // Match patterns like "25rb", "25k", "100.000", "1.5jt", "10jt", "500 ribu"
  const rbMatch = lowercase.match(/(\d+(?:\.\d+)?)\s*(?:rb|k|ribu)/);
  const jtMatch = lowercase.match(/(\d+(?:\.\d+)?)\s*(?:jt|juta)/);
  const numMatch = lowercase.match(/(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+)/); // matches 100.000 or 10.000.000
  const plainNumMatch = lowercase.match(/\b\d+\b/);

  if (jtMatch) {
    amount = parseFloat(jtMatch[1].replace(",", ".")) * 1000000;
  } else if (rbMatch) {
    amount = parseFloat(rbMatch[1].replace(",", ".")) * 1000;
  } else if (numMatch) {
    amount = parseInt(numMatch[1].replace(/\./g, ""), 10);
  } else if (plainNumMatch) {
    amount = parseInt(plainNumMatch[0], 10);
    // If user typed e.g. "50000", keep as is, but if it is below 1000 and has no k/rb, maybe they meant thousands, but let's trust direct numbers first
  }

  // 2. Parse Category
  let category = "keinginan"; // Default
  if (
    lowercase.includes("bayar") ||
    lowercase.includes("listrik") ||
    lowercase.includes("air") ||
    lowercase.includes("kos") ||
    lowercase.includes("sewa") ||
    lowercase.includes("belanja") ||
    lowercase.includes("beras") ||
    lowercase.includes("bensin") ||
    lowercase.includes("sekolah") ||
    lowercase.includes("makan") ||
    lowercase.includes("rutin")
  ) {
    category = "kebutuhan";
  } else if (
    lowercase.includes("tabung") ||
    lowercase.includes("invest") ||
    lowercase.includes("dana") ||
    lowercase.includes("simpan") ||
    lowercase.includes("darurat") ||
    lowercase.includes("pensiun") ||
    lowercase.includes("anak") ||
    lowercase.includes("celengan")
  ) {
    category = "tabungan";
  }

  // 3. Parse Payment Method
  let paymentMethod = "QRIS";
  let paymentMethodDetail = "QRIS";
  if (lowercase.includes("cc") || lowercase.includes("credit card") || lowercase.includes("kartu kredit")) {
    paymentMethod = "transfer"; // High level mapped to transfer
    paymentMethodDetail = "Credit Card";
  } else if (lowercase.includes("debit") || lowercase.includes("kartu debit")) {
    paymentMethod = "transfer"; // High level mapped to transfer
    paymentMethodDetail = "Debit Card";
  } else if (lowercase.includes("paylater") || lowercase.includes("spaylater") || lowercase.includes("kredivo") || lowercase.includes("akula")) {
    paymentMethod = "BNPL";
    paymentMethodDetail = "PayLater";
  } else if (lowercase.includes("gopay") || lowercase.includes("ovo") || lowercase.includes("dana") || lowercase.includes("shopeepay") || lowercase.includes("linkaja") || lowercase.includes("e-wallet")) {
    paymentMethod = "e-wallet";
    paymentMethodDetail = "E-Wallet";
  } else if (lowercase.includes("qris")) {
    paymentMethod = "QRIS";
    paymentMethodDetail = "QRIS";
  } else if (lowercase.includes("tunai") || lowercase.includes("cash") || lowercase.includes("duit") || lowercase.includes("kembalian")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Cash";
  } else if (lowercase.includes("pinjol") || lowercase.includes("pinjam") || lowercase.includes("pinjaman") || lowercase.includes("ada pundi") || lowercase.includes("utang") || lowercase.includes("bon")) {
    paymentMethod = "pinjol";
    paymentMethodDetail = "Unpaid / Debt";
  } else if (lowercase.includes("transfer") || lowercase.includes("tf") || lowercase.includes("atm") || lowercase.includes("rekening") || lowercase.includes("mbanking") || lowercase.includes("bca") || lowercase.includes("mandiri") || lowercase.includes("bni") || lowercase.includes("bri") || lowercase.includes("cimb") || lowercase.includes("jago") || lowercase.includes("seabank")) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Bank Transfer";
  } else if (lowercase.includes("autodebit") || lowercase.includes("auto debit")) {
    paymentMethod = "transfer";
    paymentMethodDetail = "Auto Debit";
  } else if (lowercase.includes("dibayarin") || lowercase.includes("traktir")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Paid by Someone Else";
  } else if (lowercase.includes("voucher") || lowercase.includes("gift card")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Voucher / Gift Card";
  } else if (lowercase.includes("saldo") || lowercase.includes("balance")) {
    paymentMethod = "cash";
    paymentMethodDetail = "Balance";
  }

  // 4. Parse Stage Link (if Tabungan)
  let stageLink = null;
  let subCategory = null;
  let investmentType = null;

  if (category === "tabungan") {
    stageLink = "dana_darurat"; // Default stage
    subCategory = "cash"; // Default subcategory

    if (lowercase.includes("rumah") || lowercase.includes("tempat tinggal") || lowercase.includes("sewa") || lowercase.includes("dp")) {
      stageLink = "tempat_tinggal";
    } else if (lowercase.includes("anak") || lowercase.includes("sekolah") || lowercase.includes("kuliah") || lowercase.includes("bayi")) {
      stageLink = "dana_anak";
    } else if (lowercase.includes("pensiun") || lowercase.includes("tua") || lowercase.includes("purnabakti") || lowercase.includes("investasi")) {
      stageLink = "dana_pensiun";
    }

    // 4b. Parse Subcategory and Investment Type (Rule 3c: Dana Darurat cannot receive investments)
    if (stageLink !== "dana_darurat") {
      if (
        lowercase.includes("saham") ||
        lowercase.includes("reksadana") ||
        lowercase.includes("reksa dana") ||
        lowercase.includes("obligasi") ||
        lowercase.includes("sbn") ||
        lowercase.includes("emas") ||
        lowercase.includes("invest") ||
        lowercase.includes("porto")
      ) {
        subCategory = "investasi";
        if (lowercase.includes("saham")) {
          investmentType = "saham";
        } else if (lowercase.includes("reksadana") || lowercase.includes("reksa dana")) {
          investmentType = "reksadana";
        } else if (lowercase.includes("obligasi") || lowercase.includes("sbn") || lowercase.includes("ori") || lowercase.includes("sukuk")) {
          investmentType = "obligasi";
        } else if (lowercase.includes("emas") || lowercase.includes("logam mulia")) {
          investmentType = "emas";
        } else {
          investmentType = "reksadana";
        }
      }
    }
  }

  // 5. Build clean details, activity, item, and location (Revisi 4.0)
  let activity = "Beli";
  let item = "";
  let location = "";

  const cleanTextNoNumbers = text
    .replace(/(?:rp\.?\s*)?\d+(?:\.\d+)?\s*(?:rb|k|ribu|jt|juta|)\b/gi, "")
    .replace(/(?:pakai|dengan|bayar|via|menggunakan)\s*(?:qris|cash|gopay|ovo|dana|transfer|paylater|cash|tunai)/gi, "")
    .replace(/(?:untuk|ke|di)\s*(?:tabungan|tabung|simpan)/gi, "")
    .trim();

  // Parse location (anything after " di " if exists)
  const diIndex = cleanTextNoNumbers.toLowerCase().indexOf(" di ");
  let itemPart = cleanTextNoNumbers;
  if (diIndex !== -1) {
    itemPart = cleanTextNoNumbers.substring(0, diIndex).trim();
    location = cleanTextNoNumbers.substring(diIndex + 4).trim();
    // Capitalize location
    location = location.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }

  // Parse activity
  const startWordMatch = itemPart.match(/^(makan|beli|jajan|bayar|nabung|simpan|sewa|kontrak|nongkrong)\s+(.+)/i);
  if (startWordMatch) {
    activity = startWordMatch[1].charAt(0).toUpperCase() + startWordMatch[1].slice(1).toLowerCase();
    item = startWordMatch[2].trim();
  } else {
    // If no explicit action verb, deduce based on context
    activity = category === "tabungan" ? "Nabung" : "Beli";
    item = itemPart.trim();
  }

  if (item) {
    item = item.charAt(0).toUpperCase() + item.slice(1);
  } else {
    item = category === "tabungan" ? "Tabungan" : "Kebutuhan";
  }

  // Construct description elegantly
  let description = `${activity} ${item}`;
  if (location) {
    description += ` di ${location}`;
  }

  const lowercaseText = lowercase;
  let fundingSource = "Cash Wallet";
  if (lowercase.includes("bca")) fundingSource = "BCA";
  else if (lowercaseText.includes("mandiri")) fundingSource = "Mandiri";
  else if (lowercaseText.includes("bni")) fundingSource = "BNI";
  else if (lowercaseText.includes("bri")) fundingSource = "BRI";
  else if (lowercaseText.includes("cimb")) fundingSource = "CIMB Niaga";
  else if (lowercaseText.includes("gopay")) fundingSource = "GoPay";
  else if (lowercaseText.includes("ovo")) fundingSource = "OVO";
  else if (lowercaseText.includes("dana")) fundingSource = "DANA";
  else if (lowercaseText.includes("shopeepay") || lowercaseText.includes("spay")) fundingSource = "ShopeePay";
  else if (lowercaseText.includes("spaylater")) fundingSource = "SPayLater";
  else if (lowercaseText.includes("kredivo")) fundingSource = "Kredivo";
  else if (lowercaseText.includes("petty cash") || lowercaseText.includes("kas kecil")) fundingSource = "Petty Cash";
  else if (lowercaseText.includes("cash") || lowercaseText.includes("tunai")) fundingSource = "Cash Wallet";

  let merchantChannel = null;
  if (lowercaseText.includes("langganan") || lowercaseText.includes("subscribe") || lowercaseText.includes("netflix") || lowercaseText.includes("spotify")) {
    merchantChannel = "Subscription";
  } else if (lowercaseText.includes("shopee") || lowercaseText.includes("tokopedia") || lowercaseText.includes("tokped") || lowercaseText.includes("lazada") || lowercaseText.includes("blibli") || lowercaseText.includes("marketplace")) {
    merchantChannel = "Marketplace";
  } else if (lowercaseText.includes("online") || lowercaseText.includes("gojek") || lowercaseText.includes("grab") || lowercaseText.includes("gofood") || lowercaseText.includes("grabfood")) {
    merchantChannel = "Online Store";
  } else if (location) {
    merchantChannel = "Offline Store";
  }

  let merchant = location || null;

  let merchantCategory = "Umum";
  if (/\b(?:kopi|coffee|starbucks|kenangan|tuku|mixue|boba|chatime|fore|donat|jco|dunkin|roti|cake|kue|es krim|ice cream|cemilan|snack|ngopi|nongkrong|cafe|kafe)\b/.test(lowercaseText)) {
    merchantCategory = "Kopi & Cemilan";
  } else if (/\b(?:makan|minum|padang|soto|resto|warung|kuliner|bakso|warteg|nasi|mie|ayam|sate|pecel|gulai|sayur|daging|groceries|sembako|beras|indomie|rm sederhana)\b/.test(lowercaseText)) {
    merchantCategory = "Makanan Pokok";
  } else if (/\b(?:listrik|air|pdam|token|pulsa|wifi|tagihan|bpjs|cicilan|kontrak|kos|sewa|kontrakan|spp|sekolah|kuliah)\b/.test(lowercaseText)) {
    merchantCategory = "Tagihan Bulanan";
  } else if (lowercaseText.includes("reksadana") || lowercaseText.includes("saham") || lowercaseText.includes("emas") || lowercaseText.includes("invest") || lowercaseText.includes("tabung")) {
    merchantCategory = "Investasi";
  } else if (/\b(?:baju|sepatu|celana|kaos|jaket|jeans|tas|sneakers|fashion|pakaian|uniqlo|zara|h&m|distro)\b/.test(lowercaseText)) {
    merchantCategory = "Pakaian & Fashion";
  } else if (/\b(?:belanja|supermarket|mart|alfa|indo|carefour|hypermart|indomaret|alfamart|sabun|shampoo|odol|tisu|deterjen)\b/.test(lowercaseText)) {
    merchantCategory = "Belanja Harian";
  } else if (lowercaseText.includes("bioskop") || lowercaseText.includes("film") || lowercaseText.includes("nonton") || lowercaseText.includes("liburan") || lowercaseText.includes("game")) {
    merchantCategory = "Gaya Hidup";
  } else if (lowercaseText.includes("bensin") || lowercaseText.includes("gojek") || lowercaseText.includes("grab") || lowercaseText.includes("ojek") || lowercaseText.includes("taxi") || lowercaseText.includes("parkir")) {
    merchantCategory = "Transportasi";
  }

  const explanation = category === "kebutuhan"
    ? "Kebutuhan esensial untuk mendukung produktivitas dan kelangsungan hidup Anda."
    : category === "tabungan"
    ? "Alokasi tabungan untuk memperkuat tangga prioritas keuangan Anda."
    : "Keinginan non-esensial/gaya hidup. Batasi agar tidak melampaui sisa batas harian Anda.";

  return {
    amount: amount || 15000, // default minor fallback
    category,
    description,
    paymentMethod,
    stageLink,
    subCategory,
    investmentType,
    aiDetails: {
      activity,
      item,
      location: location || null,
      explanation,
      paymentMethodDetail,
      fundingSource,
      merchantChannel,
      merchant,
      merchantCategory,
    },
    isFallback: true,
  };
}

// API endpoint to parse transactions with Gemini or Custom Endpoint
app.post("/api/parse-transaction", async (req, res) => {
  const { text, customAiEndpoint, customAiKey, customAiModel, aiMode, isTestConnection } = req.body;
  if (!text || typeof text !== "string") {
    return res.status(400).json({ error: "Input teks tidak valid." });
  }

  // Intercept if it's just an API connection test to make it lightning fast
  if (isTestConnection) {
    if (aiMode === "local") {
      return res.json({ success: true, isFallback: false });
    }

    if (aiMode === "custom") {
      try {
        let url = customAiEndpoint.trim();
        if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
          url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
        }
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (customAiKey && customAiKey.trim() !== "") {
          headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
        }
        const response = await fetch(url, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model: customAiModel || "gpt-4o-mini",
            messages: [{ role: "user", content: "ping" }],
            max_tokens: 5,
          }),
        });
        if (!response.ok) throw new Error(`Custom AI endpoint returned status ${response.status}`);
        return res.json({ success: true, isFallback: false });
      } catch (err: any) {
        return res.json({ isFallback: true, aiError: err.message || "Custom AI connection failed" });
      }
    }

    // Gemini connection test: lightweight ping without loading the huge parser system instructions
    let client: GoogleGenAI | null = null;
    if (customAiKey && customAiKey.trim() !== "") {
      client = new GoogleGenAI({ apiKey: customAiKey.trim() });
    } else {
      client = getGeminiClient();
    }
    if (!client) {
      return res.json({ isFallback: true, aiError: "Gemini client not initialized" });
    }

    try {
      await withTimeout(
        client.models.generateContent({
          model: "gemini-3.5-flash",
          contents: "ping",
          config: {
            maxOutputTokens: 5,
          }
        }),
        5000,
        "Permintaan Gemini API melebihi batas waktu (timeout 5 detik)."
      );
      return res.json({ success: true, isFallback: false });
    } catch (error: any) {
      return res.json({ isFallback: true, aiError: error.message || "Gemini connection failed" });
    }
  }

  // If local mode is specified, immediately use offline rule-based fallback
  if (aiMode === "local") {
    console.log("Processing parse request via Local Mode (Offline Rules)");
    const parsed = fallbackLocalParser(text);
    return res.json(parsed);
  }

  // If custom mode is specified but no customAiEndpoint is configured, use local rule-based fallback instead of Gemini
  if (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === "")) {
    console.log("Custom AI Mode active but no endpoint configured. Using local rule-based fallback.");
    const parsed = fallbackLocalParser(text);
    return res.json(parsed);
  }

  const systemInstructions = `
Kamu adalah sistem AI parser transaksi keuangan tercanggih dalam Bahasa Indonesia.
Tugasmu adalah menganalisis teks input pengguna, lalu mengembalikan data transaksi ter-parse secara mendalam dalam format JSON yang valid.

Aturan Kategori Transaksi Utama:
1. "kebutuhan": pengeluaran esensial (makan rutin sehari-hari, beras, bensin, listrik, air, kos, cicilan rumah, transportasi kerja).
2. "keinginan": pengeluaran non-esensial/gaya hidup (kopi cafe, bioskop, liburan, langganan Netflix, jajan boba, makan mewah di restoran premium).
3. "tabungan": uang yang disisihkan/ditabung untuk masa depan atau investasi.

Aturan Pilihan Metode Pembayaran Utama (paymentMethod) - WAJIB pilih salah satu:
"QRIS" | "e-wallet" | "BNPL" | "pinjol" | "cash" | "transfer"

Aturan Pilihan Hubungan Tahapan (stageLink) - hanya diisi jika kategori adalah "tabungan":
- "dana_darurat" (jika menabung untuk dana darurat, simpanan darurat, celengan darurat, atau tabungan tanpa nama tahap spesifik)
- "tempat_tinggal" (jika menabung untuk rumah, kos, kontrakan, DP rumah, atau tempat tinggal)
- "dana_anak" (jika menabung untuk anak, sekolah anak, pendidikan anak, bayi)
- "dana_pensiun" (jika menabung untuk pensiun, hari tua, investasi jangka panjang, masa depan)
- null (jika bukan kategori "tabungan")

Aturan Pilihan subCategory - hanya diisi jika kategori adalah "tabungan":
- "cash" (default, jika menabung dalam cash likuid, tabungan bank biasa, celengan)
- "investasi" (jika menabung dalam bentuk investasi reksadana, saham, obligasi, emas, portofolio, dst. CATATAN: Untuk stageLink "dana_darurat", subCategory WAJIB "cash", tidak boleh "investasi"!)

Aturan Pilihan investmentType - hanya diisi jika subCategory adalah "investasi":
- "reksadana" (reksa dana, bibit, bareksa, pasar uang)
- "saham" (saham, bursa, stock, sekuritas)
- "obligasi" (obligasi, sbn, ori, sbr, sukuk, surat utang)
- "emas" (emas, antam, logam mulia)
- null (jika subCategory bukan "investasi")

=== ATURAN KHUSUS CICILAN & PELUNASAN KARTU (CC/PAYLATER) ===
1. Jika pengguna melunasi/membayar tagihan kartu kredit atau PayLater (misal: "bayar tagihan spaylater 300rb", "lunasin cc mandiri"):
   - Set "isCcPayment" = true
   - Set "paidCardId" = [Nama kartu kredit/PayLater pemegang utang yang dilunasi, pilih salah satu dari: "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB", "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana", "Traveloka PayLater", "OVO PayLater"]
   - Set "category" = "kebutuhan" (Pokok)
   - Set "description" = "Bayar Tagihan " + paidCardId
2. Jika pengguna membeli barang dengan skema cicilan/angsuran (misal: "beli hp 6jt cicil 6 bulan pakai kredivo", "cicilan laptop 12 bulan pakai cc"):
   - Set "isInstallment" = true
   - Set "tenor" = [Jumlah bulan tenor cicilan, e.g. 3, 6, 12, 24]

=== SPESIFIKASI PARSING MENDALAM (REVISI 4.0) ===

Every input must be parsed into the following components:

1. Cara Bayar (paymentMethodDetail):
Pilih salah satu dari daftar eksklusif ini berdasarkan kata kunci input:
- "Cash" (jika pakai cash, tunai, uang fisik)
- "QRIS" (jika pakai QRIS, scan)
- "Bank Transfer" (jika pakai transfer, tf, mobile banking)
- "Debit Card" (jika pakai kartu debit, gesek debit)
- "Credit Card" (jika pakai kartu kredit, CC)
- "E-Wallet" (jika pakai GoPay, OVO, DANA, ShopeePay, LinkAja, dll)
- "PayLater" (jika pakai PayLater, cicilan pendek, SPayLater, GoPay Later, Kredivo, dll)
- "Voucher / Gift Card" (jika pakai voucher, kupon, gift card)
- "Balance" (jika memotong saldo akun internal/platform)
- "Auto Debit" (jika ditarik otomatis dari rekening)
- "Paid by Someone Else" (jika dibayarin teman, ditraktir pacar, dll)
- "Unpaid / Debt" (jika belum bayar, ngutang, ngebon, pinjam)

2. Sumber Dana (fundingSource):
Tentukan akun/sumber dana asal uang diambil. Cari tahu perbedaannya dengan metode pembayaran.
Contoh: "pakai QRIS BCA Mobile" -> Metode pembayaran = "QRIS", Sumber dana = "BCA" (karena BCA adalah bank pemegang saldo uangnya).
Pilih nilai yang paling spesifik sesuai teks:
- Jika Cash/Tunai: "Cash Wallet" atau "Petty Cash"
- Jika Bank Account: "BCA", "Mandiri", "BNI", "BRI", "CIMB Niaga", "Permata", "Danamon", "OCBC", "Maybank", "Jago", "SeaBank", "blu by BCA Digital", "Bank Neo Commerce", "Bank Syariah Indonesia", dll.
- Jika Debit Card: "BCA Debit", "Mandiri Debit", "BNI Debit", dll.
- Jika Credit Card: "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB", dll.
- Jika E-Wallet: "GoPay", "OVO", "DANA", "ShopeePay", "LinkAja", "AstraPay", "Sakuku", dll.
- Jika PayLater: "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana", "Traveloka PayLater", "OVO PayLater", dll.

3. Merchant Channel (merchantChannel):
Identifikasi channel penjualan:
- "Offline Store" (jika beli langsung di toko fisik, warung, pasar, mall, rumah makan)
- "Online Store" (jika beli online melalui app seperti Gojek/Grab, GoFood, web, dll)
- "Marketplace" (jika lewat Shopee, Tokopedia, Lazada, Blibli, dll)
- "Subscription" (jika biaya bulanan berulang seperti Netflix, Spotify, Disney+, dll)

4. Nama Merchant (merchant):
Nama spesifik toko, warung, atau merchant (misal: "RM Sederhana", "Starbucks", "Bibit", "Netflix", "Alfamart"). Jika tidak ada, isi null.

5. Kategori Merchant (merchantCategory):
Kategori pengeluaran ritel yang asyik:
- "Makanan Pokok" (untuk makanan esensial, makan siang nasi padang, warteg, soto, sembako, groceries belanja bulanan dapur, beras, dll). Otomatis masuk kategori "kebutuhan".
- "Kopi & Cemilan" (untuk kopi kenangan/starbucks/fore, boba, mixue, roti, donat, es krim, jco, cakalang jajan, kafe nongkrong, camilan/snack). Otomatis masuk kategori "keinginan".
- "Pakaian & Fashion" (untuk baju, sepatu, celana, kaos, jaket, jeans, tas, sneakers, distro, uniqlo, zara, h&m, dsb). Otomatis masuk kategori "keinginan".
- "Pendidikan", "Gaya Hidup", "Transportasi", "Layanan Digital", "Investasi", "Kesehatan", "Tagihan Bulanan", "Belanja Harian", "Umum".

Format output harus berupa JSON murni tanpa penanda markdown (jangan dibungkus \`\`\`json).
Skema JSON:
{
  "amount": number, // Nominal angka integer dalam Rupiah (IDR). Misal "25rb" jadi 25000, "1.5jt" jadi 1500000.
  "category": "kebutuhan" | "keinginan" | "tabungan",
  "description": string, // Judul bersih ringkas diawali kapital, gabungan kegiatan+item+lokasi. Contoh: "Makan Nasi Padang di RM Sederhana" atau "Beli Kopi Susu di Starbucks".
  "paymentMethod": "QRIS" | "e-wallet" | "BNPL" | "pinjol" | "cash" | "transfer",
  "stageLink": "dana_darurat" | "tempat_tinggal" | "dana_anak" | "dana_pensiun" | null,
  "subCategory": "cash" | "investasi" | null,
  "investmentType": "reksadana" | "saham" | "obligasi" | "emas" | null,
  "isFixedExpense": boolean,
  "isInstallment": boolean | null,
  "tenor": number | null,
  "isCcPayment": boolean | null,
  "paidCardId": string | null,
  "aiDetails": {
    "activity": string, // Kata kerja utama diawali kapital. Contoh: "Makan", "Beli", "Bayar", "Nabung", "Jajan".
    "item": string,     // Objek konkret diawali kapital. Contoh: "Nasi Padang", "Kopi Susu", "Token Listrik", "Celengan".
    "location": string | null, // Lokasi fisik atau toko jika ada. Contoh: "RM Sederhana", "Starbucks". Jika tidak ada, isi null.
    "explanation": string, // Penjelasan asyik & edukatif kenapa transaksi ini masuk kategori kebutuhan/keinginan/tabungan.
    "paymentMethodDetail": "Cash" | "QRIS" | "Bank Transfer" | "Debit Card" | "Credit Card" | "E-Wallet" | "PayLater" | "Voucher / Gift Card" | "Balance" | "Auto Debit" | "Paid by Someone Else" | "Unpaid / Debt",
    "fundingSource": string, // e.g., "BCA", "GoPay", "SPayLater", "Cash Wallet"
    "merchantChannel": "Offline Store" | "Online Store" | "Marketplace" | "Subscription" | null,
    "merchant": string | null, // e.g. "RM Sederhana", "Starbucks", "Netflix", null
    "merchantCategory": string // e.g., "Makanan Pokok", "Kopi & Cemilan", "Pakaian & Fashion", "Gaya Hidup", "Tagihan Bulanan", "Investasi", "Transportasi", "Belanja Harian", "Umum"
  }
}
`;

  // Check if custom AI endpoint is requested
  if (customAiEndpoint && customAiEndpoint.trim() !== "") {
    try {
      let url = customAiEndpoint.trim();
      // Auto-append chat/completions to base URL if missing
      if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
        url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
      }

      console.log(`Routing parse request to Custom AI Endpoint: ${url}`);
      
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (customAiKey && customAiKey.trim() !== "") {
        headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
      }

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: customAiModel || "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: systemInstructions,
            },
            {
              role: "user",
              content: `Teks Input Pengguna: "${text}"`,
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`Custom AI Endpoint returned status code ${response.status}`);
      }

      const resData = await response.json() as any;
      let replyText = "";

      if (resData.choices && resData.choices[0] && resData.choices[0].message) {
        replyText = resData.choices[0].message.content || "";
      } else if (resData.response) {
        replyText = resData.response;
      } else {
        replyText = JSON.stringify(resData);
      }

      const cleanJsonStr = extractJson(replyText);
      const parsed = JSON.parse(cleanJsonStr);

      // Safety check: force cash subCategory for Dana Darurat
      if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
        parsed.subCategory = "cash";
        parsed.investmentType = null;
      }

      return res.json({
        ...parsed,
        isFallback: false,
      });

    } catch (err: any) {
      console.error("Custom AI Endpoint parsing failed, falling back to local rule-based parser:", err.message);
      const parsed = fallbackLocalParser(text);
      return res.json({
        ...parsed,
        isFallback: true,
        aiError: err.message || "Unknown error",
      });
    }
  }

  // Otherwise, use standard Gemini API
  let client: GoogleGenAI | null = null;
  if (customAiKey && customAiKey.trim() !== "") {
    client = new GoogleGenAI({ apiKey: customAiKey.trim() });
  } else {
    client = getGeminiClient();
  }

  if (!client) {
    console.log("Gemini API key is not configured. Using local rule-based parser.");
    const parsed = fallbackLocalParser(text);
    return res.json(parsed);
  }

  try {
    const response = await withTimeout(
      client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Teks Input Pengguna: "${text}"`,
        config: {
          systemInstruction: systemInstructions,
          responseMimeType: "application/json",
        }
      }),
      10000,
      "Permintaan Gemini API melebihi batas waktu (timeout 10 detik)."
    );

    const replyText = response.text || "";
    const cleanJsonStr = extractJson(replyText);
    const parsed = JSON.parse(cleanJsonStr);
    
    // Safety check: force cash subCategory for Dana Darurat
    if (parsed.stageLink === "dana_darurat" && parsed.category === "tabungan") {
      parsed.subCategory = "cash";
      parsed.investmentType = null;
    }

    return res.json({
      ...parsed,
      isFallback: false,
    });
  } catch (error: any) {
    console.error("Gemini Parsing Error, falling back to local rule-based parser:", error);
    const parsed = fallbackLocalParser(text);
    return res.json({
      ...parsed,
      isFallback: true,
      aiError: error.message || "Unknown error",
    });
  }
});

// Local fallback generator for narrative
function fallbackEstimateNarrative(clusters: any[]) {
  if (!clusters || clusters.length === 0) {
    return "Belum ada catatan pengeluaran rutin (Tetap) yang terdeteksi untuk dianalisis.";
  }

  let totalEstimate = 0;
  const itemsText = clusters.map(c => {
    const name = c.name || c.description || "Pengeluaran";
    const avg = c.averageAmount || c.avgAmount || 0;
    totalEstimate += avg;
    
    const amountsList = c.amounts || [];
    const minAmt = amountsList.length > 0 ? Math.min(...amountsList) : avg;
    const maxAmt = amountsList.length > 0 ? Math.max(...amountsList) : avg;
    const isStable = (maxAmt - minAmt) / Math.max(maxAmt, 1) <= 0.02;

    const formatIDR = (num: number) => "Rp " + num.toLocaleString("id-ID");
    if (!isStable && minAmt !== maxAmt) {
      return `• ${name}: ${formatIDR(minAmt)}–${formatIDR(maxAmt)}/bulan (fluktuatif, tergantung pemakaian)`;
    } else {
      return `• ${name}: ~${formatIDR(avg)}/bulan (stabil)`;
    }
  }).join("\n");

  const formatIDR = (num: number) => "Rp " + num.toLocaleString("id-ID");
  return `Biaya hidup rutin kamu bulan ini diperkirakan sekitar **${formatIDR(totalEstimate)}**:\n${itemsText}\n\n*Tip Senrei: Pertahankan pencatatan rutin ini agar estimasi pengeluaran wajibmu semakin akurat!*`;
}

// API endpoint to generate living cost narrative
app.post("/api/generate-living-cost-estimate", async (req, res) => {
  const { clusters, customAiEndpoint, customAiKey, customAiModel, aiMode } = req.body;
  
  if (!clusters || !Array.isArray(clusters) || clusters.length === 0) {
    return res.json({ narrative: "Belum ada data biaya tetap yang tercatat dari 3 siklus terakhir untuk dianalisis." });
  }

  const systemInstructions = `
Kamu adalah asisten keuangan pribadi yang ramah dan cerdas bernama Senrei.
Tugasmu adalah menganalisis data pengeluaran rutin (kategori "Tetap") pengguna yang telah di-cluster berikut, lalu membuat narasi ringkas berformat markdown yang memperkirakan biaya hidup bulanan mereka.

Aturan Penulisan:
1. Sapa pengguna dengan hangat.
2. Buat estimasi total biaya hidup rutin di baris pertama.
3. Berikan rincian bullet-point per item pengeluaran:
   - Untuk item "stabil" (volatility = stabil), tampilkan nilai rata-ratanya diawali tanda tilde (~). Contoh: "• Kos: ~Rp1.800.000/bulan (stabil)"
   - Untuk item "fluktuatif" (volatility = fluktuatif), tampilkan kisaran min sampai max (bukan angka tunggal) dan sebutkan penjelasannya. Contoh: "• Listrik: Rp150.000–300.000/bulan (fluktuatif, tergantung pemakaian)"
4. Berikan komentar singkat yang menyemangati atau tip keuangan pendek (1-2 kalimat) di akhir.
5. Gunakan bahasa Indonesia santai tapi profesional, asyik, dan mudah dipahami.
6. HANYA kembalikan teks markdown hasil narasi, jangan bungkus dalam kode markdown block ataupun format JSON.
`;

  // Local fallback
  if (aiMode === "local" || (aiMode === "custom" && (!customAiEndpoint || customAiEndpoint.trim() === ""))) {
    const narrative = fallbackEstimateNarrative(clusters);
    return res.json({ narrative });
  }

  // Custom Endpoint
  if (customAiEndpoint && customAiEndpoint.trim() !== "") {
    try {
      let url = customAiEndpoint.trim();
      if (!url.includes("/chat/completions") && !url.includes("/generate") && !url.includes("/completions")) {
        url = url.endsWith("/") ? `${url}chat/completions` : `${url}/chat/completions`;
      }
      
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (customAiKey && customAiKey.trim() !== "") {
        headers["Authorization"] = `Bearer ${customAiKey.trim()}`;
      }

      const response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: customAiModel || "gpt-4o-mini",
          messages: [
            { role: "system", content: systemInstructions },
            { role: "user", content: `Data Cluster: ${JSON.stringify(clusters, null, 2)}` }
          ],
        }),
      });

      if (!response.ok) throw new Error("Status failed");
      const resData = await response.json() as any;
      let replyText = "";
      if (resData.choices && resData.choices[0] && resData.choices[0].message) {
        replyText = resData.choices[0].message.content || "";
      } else if (resData.response) {
        replyText = resData.response;
      }
      return res.json({ narrative: replyText.trim() });
    } catch (e) {
      console.log("Custom AI endpoint failed for Report. Using local fallback.");
      return res.json({ narrative: fallbackEstimateNarrative(clusters) });
    }
  }

  // Gemini API
  let client: GoogleGenAI | null = null;
  if (customAiKey && customAiKey.trim() !== "") {
    client = new GoogleGenAI({ apiKey: customAiKey.trim() });
  } else {
    client = getGeminiClient();
  }

  if (!client) {
    return res.json({ narrative: fallbackEstimateNarrative(clusters) });
  }

  try {
    const response = await withTimeout(
      client.models.generateContent({
        model: "gemini-3.5-flash",
        contents: `Data Cluster: ${JSON.stringify(clusters, null, 2)}`,
        config: {
          systemInstruction: systemInstructions,
        }
      }),
      10000,
      "Permintaan Gemini API melebihi batas waktu (timeout 10 detik)."
    );
    return res.json({ narrative: (response.text || "").trim() });
  } catch (err) {
    console.error("Gemini failed for Report. Using local fallback.");
    return res.json({ narrative: fallbackEstimateNarrative(clusters) });
  }
});

// Setup Vite Dev Server / Static files
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development middleware mounted.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static files serving mounted.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Senrei Finance server is running on http://localhost:${PORT}`);
  });
}

start();
