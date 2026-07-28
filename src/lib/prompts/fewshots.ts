import { FewShot } from "./types";

export const FEW_SHOTS: FewShot[] = [
  // 1. QRIS case (kebutuhan - makanan pokok)
  {
    input: "ayam goreng jawa qris bca 25000",
    output: {
      amount: 25000,
      category: "kebutuhan",
      description: "Ayam Goreng Jawa",
      paymentMethod: "QRIS",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: false,
      isInstallment: null,
      tenor: null,
      isCcPayment: null,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "ayam goreng jawa qris bca 25000",
      aiDetails: {
        activity: "Makan",
        item: "Ayam Goreng Jawa",
        location: null,
        explanation: "Makan siang ayam goreng jawa dengan QRIS BCA",
        paymentMethodDetail: "QRIS",
        fundingSource: "BCA",
        merchantChannel: "Offline Store",
        merchant: null,
        merchantCategory: "Makanan Pokok"
      },
      isFallback: false
    },
    category: "kebutuhan",
    tags: ["qris", "food", "bca"]
  },

  // 1b. Thai Tea / Minuman (keinginan)
  {
    input: "thai tea buana 12k qris bca",
    output: {
      amount: 12000,
      category: "keinginan",
      description: "Thai Tea",
      paymentMethod: "QRIS",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: false,
      isInstallment: null,
      tenor: null,
      isCcPayment: null,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "thai tea buana 12k qris bca",
      aiDetails: {
        activity: "Jajan",
        item: "Thai Tea",
        location: "Buana",
        explanation: "Beli thai tea di Buana menggunakan QRIS BCA",
        paymentMethodDetail: "QRIS",
        fundingSource: "BCA",
        merchantChannel: "Offline Store",
        merchant: "Thai Tea Buana",
        merchantCategory: "Kopi & Cemilan"
      },
      isFallback: false
    },
    category: "keinginan",
    tags: ["qris", "drink", "bca", "thai_tea"]
  },

  // 1c. Kopi susu / minuman kekinian (keinginan)
  {
    input: "kopi susu gula aren 18000 qris gopay",
    output: {
      amount: 18000,
      category: "keinginan",
      description: "Kopi Susu Gula Aren",
      paymentMethod: "QRIS",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: false,
      isInstallment: null,
      tenor: null,
      isCcPayment: null,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "kopi susu gula aren 18000 qris gopay",
      aiDetails: {
        activity: "Jajan",
        item: "Kopi Susu Gula Aren",
        location: null,
        explanation: "Beli kopi susu gula aren menggunakan QRIS GoPay",
        paymentMethodDetail: "QRIS",
        fundingSource: "GoPay",
        merchantChannel: "Offline Store",
        merchant: null,
        merchantCategory: "Kopi & Cemilan"
      },
      isFallback: false
    },
    category: "keinginan",
    tags: ["qris", "drink", "gopay", "kopi"]
  },

  // 1d. Nasi goreng / makan siang (kebutuhan)
  {
    input: "nasi goreng 20000 qris mandiri",
    output: {
      amount: 20000,
      category: "kebutuhan",
      description: "Nasi Goreng",
      paymentMethod: "QRIS",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: false,
      isInstallment: null,
      tenor: null,
      isCcPayment: null,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "nasi goreng 20000 qris mandiri",
      aiDetails: {
        activity: "Makan",
        item: "Nasi Goreng",
        location: null,
        explanation: "Makan siang nasi goreng menggunakan QRIS Mandiri",
        paymentMethodDetail: "QRIS",
        fundingSource: "Mandiri",
        merchantChannel: "Offline Store",
        merchant: null,
        merchantCategory: "Makanan Pokok"
      },
      isFallback: false
    },
    category: "kebutuhan",
    tags: ["qris", "food", "mandiri"]
  },

  // 1e. Jajan kecil / snack (keinginan)
  {
    input: "donat jco 15000 qris ovo",
    output: {
      amount: 15000,
      category: "keinginan",
      description: "Donat JCO",
      paymentMethod: "QRIS",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: false,
      isInstallment: null,
      tenor: null,
      isCcPayment: null,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "donat jco 15000 qris ovo",
      aiDetails: {
        activity: "Jajan",
        item: "Donat JCO",
        location: null,
        explanation: "Beli donat JCO menggunakan QRIS OVO",
        paymentMethodDetail: "QRIS",
        fundingSource: "OVO",
        merchantChannel: "Offline Store",
        merchant: "JCO",
        merchantCategory: "Kopi & Cemilan"
      },
      isFallback: false
    },
    category: "keinginan",
    tags: ["qris", "snack", "ovo", "jco"]
  },

  // 2. Subscription case
  {
    input: "langganan spotify premium 104900 credit card",
    output: {
      amount: 104900,
      category: "kebutuhan",
      description: "Spotify Premium",
      paymentMethod: "transfer",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: true,
      isInstallment: null,
      tenor: null,
      isCcPayment: false,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "langganan spotify premium 104900 credit card",
      aiDetails: {
        activity: "Langganan",
        item: "Spotify Premium",
        location: null,
        explanation: "Langganan bulanan Spotify Premium menggunakan kartu kredit",
        paymentMethodDetail: "Credit Card",
        fundingSource: "BCA Visa",
        merchantChannel: "Subscription",
        merchant: "Spotify",
        merchantCategory: "Layanan Digital"
      },
      isFallback: false
    },
    category: "kebutuhan",
    tags: ["subscription", "digital", "credit_card"]
  },

  // 3. Installment case
  {
    input: "cicil iphone 12x 2000000 spaylater",
    output: {
      amount: 2000000,
      category: "kebutuhan",
      description: "iPhone",
      paymentMethod: "BNPL",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: false,
      isInstallment: true,
      tenor: 12,
      isCcPayment: false,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "cicil iphone 12x 2000000 spaylater",
      aiDetails: {
        activity: "Cicil",
        item: "iPhone",
        location: null,
        explanation: "Cicilan HP iPhone tenor 12 bulan via SPayLater",
        paymentMethodDetail: "PayLater",
        fundingSource: "SPayLater",
        merchantChannel: "Online Store",
        merchant: "Apple",
        merchantCategory: "Gaya Hidup"
      },
      isFallback: false
    },
    category: "kebutuhan",
    tags: ["installment", "bnpl", "spaylater"]
  },

  // 4. CC Bill Settlement case
  {
    input: "bayar tagihan spaylater 200000 gopay",
    output: {
      amount: 200000,
      category: "kebutuhan",
      description: "Bayar Tagihan SPayLater",
      paymentMethod: "e-wallet",
      stageLink: null,
      subCategory: null,
      investmentType: null,
      isFixedExpense: false,
      isInstallment: false,
      tenor: null,
      isCcPayment: true,
      paidCardId: "SPayLater",
      source: "ai_parsed",
      rawInput: "bayar tagihan spaylater 200000 gopay",
      aiDetails: {
        activity: "Bayar Tagihan",
        item: "Bayar Tagihan SPayLater",
        location: "SPayLater",
        explanation: "Pembayaran pelunasan tagihan SPayLater via GoPay",
        paymentMethodDetail: "E-Wallet",
        fundingSource: "GoPay",
        merchantChannel: "Offline Store",
        merchant: "SPayLater",
        merchantCategory: "Tagihan Bulanan"
      },
      isFallback: false
    },
    category: "kebutuhan",
    tags: ["cc_payment", "bill_pay", "spaylater"]
  },

  // 5. Tabungan case
  {
    input: "nabung 500000 reksadana bibit",
    output: {
      amount: 500000,
      category: "tabungan",
      description: "Reksa Dana",
      paymentMethod: "transfer",
      stageLink: "dana_darurat",
      subCategory: "investasi",
      investmentType: "reksadana",
      isFixedExpense: false,
      isInstallment: false,
      tenor: null,
      isCcPayment: null,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "nabung 500000 reksadana bibit",
      aiDetails: {
        activity: "Nabung",
        item: "Reksa Dana",
        location: null,
        explanation: "Menabung ke Reksa Dana Bibit untuk alokasi dana darurat",
        paymentMethodDetail: "Bank Transfer",
        fundingSource: "BCA",
        merchantChannel: null,
        merchant: "Bibit",
        merchantCategory: "Investasi"
      },
      isFallback: false
    },
    category: "tabungan",
    tags: ["tabungan", "investment", "reksadana"]
  },

  // 6. Tabungan cash case
  {
    input: "simpan 100000 dana darurat",
    output: {
      amount: 100000,
      category: "tabungan",
      description: "Tabungan Dana Darurat",
      paymentMethod: "transfer",
      stageLink: "dana_darurat",
      subCategory: "cash",
      investmentType: null,
      isFixedExpense: false,
      isInstallment: false,
      tenor: null,
      isCcPayment: null,
      paidCardId: null,
      source: "ai_parsed",
      rawInput: "simpan 100000 dana darurat",
      aiDetails: {
        activity: "Nabung",
        item: "Tabungan Dana Darurat",
        location: null,
        explanation: "Menyisihkan uang untuk dana darurat",
        paymentMethodDetail: "Bank Transfer",
        fundingSource: "BCA",
        merchantChannel: null,
        merchant: null,
        merchantCategory: "Investasi"
      },
      isFallback: false
    },
    category: "tabungan",
    tags: ["tabungan", "emergency_fund", "cash"]
  }
];
