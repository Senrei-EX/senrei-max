import { FewShot } from "./types";

export const FEW_SHOTS: FewShot[] = [
  // 1. QRIS case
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
  }
];
