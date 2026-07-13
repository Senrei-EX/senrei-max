export function fallbackLocalParser(text: string) {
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
  if (lowercase.includes("tunai") || lowercase.includes("cash") || lowercase.includes("duit")) {
    paymentMethod = "cash";
  } else if (lowercase.includes("transfer") || lowercase.includes("m-banking") || lowercase.includes("rekening")) {
    paymentMethod = "transfer";
  } else if (lowercase.includes("gopay") || lowercase.includes("ovo") || lowercase.includes("dana") || lowercase.includes("wallet")) {
    paymentMethod = "e-wallet";
  } else if (lowercase.includes("paylater") || lowercase.includes("spaylater") || lowercase.includes("bnpl")) {
    paymentMethod = "BNPL";
  } else if (lowercase.includes("pinjol") || lowercase.includes("pinjaman") || lowercase.includes("ada pundi")) {
    paymentMethod = "pinjol";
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

  // Deduce details for fallback (Revisi 4.0)
  let paymentMethodDetail = "Cash";
  const lowercaseText = text.toLowerCase();
  if (lowercaseText.includes("qris")) paymentMethodDetail = "QRIS";
  else if (lowercaseText.includes("gopay") || lowercaseText.includes("ovo") || lowercaseText.includes("dana") || lowercaseText.includes("shopeepay") || lowercaseText.includes("linkaja") || lowercaseText.includes("e-wallet")) paymentMethodDetail = "E-Wallet";
  else if (lowercaseText.includes("paylater") || lowercaseText.includes("spaylater") || lowercaseText.includes("kredivo") || lowercaseText.includes("akula")) paymentMethodDetail = "PayLater";
  else if (lowercaseText.includes("cc") || lowercaseText.includes("credit card") || lowercaseText.includes("kartu kredit")) paymentMethodDetail = "Credit Card";
  else if (lowercaseText.includes("debit") || lowercaseText.includes("kartu debit")) paymentMethodDetail = "Debit Card";
  else if (lowercaseText.includes("transfer") || lowercaseText.includes("tf") || lowercaseText.includes("atm")) paymentMethodDetail = "Bank Transfer";
  else if (lowercaseText.includes("autodebit") || lowercaseText.includes("auto debit")) paymentMethodDetail = "Auto Debit";
  else if (lowercaseText.includes("dibayarin") || lowercaseText.includes("traktir")) paymentMethodDetail = "Paid by Someone Else";
  else if (lowercaseText.includes("utang") || lowercaseText.includes("bon") || lowercaseText.includes("pinjam")) paymentMethodDetail = "Unpaid / Debt";
  else if (lowercaseText.includes("voucher") || lowercaseText.includes("gift card")) paymentMethodDetail = "Voucher / Gift Card";
  else if (lowercaseText.includes("saldo") || lowercaseText.includes("balance")) paymentMethodDetail = "Balance";

  let fundingSource = "Cash Wallet";
  if (lowercaseText.includes("bca")) fundingSource = "BCA";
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
  if (lowercaseText.includes("makan") || lowercaseText.includes("minum") || lowercaseText.includes("kopi") || lowercaseText.includes("padang") || lowercaseText.includes("soto") || lowercaseText.includes("resto") || lowercaseText.includes("cafe")) {
    merchantCategory = "Makanan & Minuman";
  } else if (lowercaseText.includes("listrik") || lowercaseText.includes("air") || lowercaseText.includes("token") || lowercaseText.includes("pulsa") || lowercaseText.includes("wifi") || lowercaseText.includes("tagihan")) {
    merchantCategory = "Tagihan Bulanan";
  } else if (lowercaseText.includes("reksadana") || lowercaseText.includes("saham") || lowercaseText.includes("emas") || lowercaseText.includes("invest") || lowercaseText.includes("tabung")) {
    merchantCategory = "Investasi";
  } else if (lowercaseText.includes("baju") || lowercaseText.includes("sepatu") || lowercaseText.includes("celana") || lowercaseText.includes("belanja") || lowercaseText.includes("supermarket") || lowercaseText.includes("mart")) {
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
