import { it, expect } from "vitest";
import { parseTransaction } from "./index";
import { TransactionCategory } from "../../types";
import { MERCHANT_GAZETTEER } from "../merchantGazetteer";
import { MERCHANT_CATEGORIES, MERCHANT_CATEGORY_KEYWORDS, resolveMerchantCategorySmart, resolveMerchantDisplayCategory } from "../categoryLabels";
import { resolveMerchantCategoryRobust } from "../merchantClassifier";

it("SENREI COMPREHENSIVE 50+ SCENARIO TEST SUITE (self-runner)", async () => {
  await runParserTests();
  expect(true).toBe(true);
});

async function runParserTests() {
  console.log("==================================================");
  console.log("  SENREI COMPREHENSIVE 50+ SCENARIO TEST SUITE");
  console.log("==================================================");

  let passed = 0;
  let total = 0;

  function assert(name: string, condition: boolean, detail?: string) {
    total++;
    if (condition) {
      passed++;
      console.log(`[Test ${total.toString().padStart(2, "0")}] ✅ ${name}`);
    } else {
      console.error(`[Test ${total.toString().padStart(2, "0")}] ❌ ${name} — ${detail || "FAILED"}`);
    }
  }

  // --- BATCH 1: FOOD & MERCHANT RECOGNITION (8 TESTS) ---
  const t1 = parseTransaction("kopi susu bloom 18k qris bca");
  assert("Food 1: Nominal 18.000", t1.amount.value === 18000, `Got: ${t1.amount.value}`);
  assert("Food 1: Merchant Bloom", t1.merchant.value === "Bloom", `Got: ${t1.merchant.value}`);
  assert("Food 1: Category Keinginan", t1.category.value === TransactionCategory.Keinginan, `Got: ${t1.category.value}`);

  const t2 = parseTransaction("makan di nasi padang budi mulya 20rb tunai");
  assert("Food 2: Nominal 20.000", t2.amount.value === 20000, `Got: ${t2.amount.value}`);
  assert("Food 2: Merchant Padang", t2.merchant.value === "Nasi Padang Budi Mulya", `Got: ${t2.merchant.value}`);
  assert("Food 2: Category Kebutuhan", t2.category.value === TransactionCategory.Kebutuhan, `Got: ${t2.category.value}`);

  const t3 = parseTransaction("paket panas mcd 45k e-wallet gopay");
  assert("Food 3: Nominal 45.000", t3.amount.value === 45000, `Got: ${t3.amount.value}`);
  assert("Food 3: Merchant McDonald's", t3.merchant.value === "McDonald's", `Got: ${t3.merchant.value}`);

  const t4 = parseTransaction("starbucks 55rb pake qr bca");
  assert("Food 4: Merchant Starbucks", t4.merchant.value === "Starbucks", `Got: ${t4.merchant.value}`);

  // --- BATCH 2: PAYLATER PURCHASE INTENT VS CC REPAYMENT (10 TESTS) ---
  const t5 = parseTransaction("eartips csizone 250k spaylater");
  assert("PayLater 1: Purchase nominal 250.000", t5.amount.value === 250000);
  assert("PayLater 1: Funding source SPayLater", t5.fundingSource.value === "SPayLater");
  assert("PayLater 1: Not CC Repayment", t5.isCcPayment.value === false);

  const t6 = parseTransaction("lunasi tagihan SPayLater bulan ini 500k dari BCA");
  assert("PayLater 2: CC Repayment = true", t6.isCcPayment.value === true);
  assert("PayLater 2: PaidCardId SPayLater", t6.paidCardId.value === "SPayLater");
  assert("PayLater 2: FundingSource BCA", t6.fundingSource.value === "BCA");

  const t7 = parseTransaction("lunasi tagihan spaylater 1.2jt via mandiri");
  assert("PayLater 3: CC Repayment = true", t7.isCcPayment.value === true);
  assert("PayLater 3: PaidCardId SPayLater", t7.paidCardId.value === "SPayLater");
  assert("PayLater 3: Amount 1.200.000", t7.amount.value === 1200000);

  const t8 = parseTransaction("belanja erigo 350k spaylater");
  assert("PayLater 4: FundingSource SPayLater", t8.fundingSource.value === "SPayLater");
  assert("PayLater 4: Not CC Repayment", t8.isCcPayment.value === false);

  const t9 = parseTransaction("lunasi tagihan bca 2.500.000 dari rekening utama");
  assert("CC Repayment 1: Amount 2.500.000", t9.amount.value === 2500000);
  assert("CC Repayment 1: isCcPayment = true", t9.isCcPayment.value === true);

  // --- BATCH 3: UTILITY BILL PROTECTION (8 TESTS) ---
  const t10 = parseTransaction("bayar pbb 250k bca");
  assert("Bill 1: isBillPayment = true", t10.isBillPayment.value === true);
  assert("Bill 1: billType pbb", t10.billType.value === "pbb");
  assert("Bill 1: Not CC Repayment", t10.isCcPayment.value === false);

  const t11 = parseTransaction("bayar pdam 125k mandiri");
  assert("Bill 2: isBillPayment = true", t11.isBillPayment.value === true);
  assert("Bill 2: billType pdam", t11.billType.value === "pdam");

  const t12 = parseTransaction("token listrik 100k via gopay");
  assert("Bill 3: isBillPayment = true", t12.isBillPayment.value === true);
  assert("Bill 3: Category Tetap", t12.category.value === TransactionCategory.Tetap);

  const t13 = parseTransaction("bayar indihome 350k bca");
  assert("Bill 4: isBillPayment = true", t13.isBillPayment.value === true);

  // --- BATCH 4: SAVINGS & INVESTMENT INTENT (8 TESTS) ---
  const t14 = parseTransaction("dana darurat 500k transfer bca");
  assert("Savings 1: Category Tabungan", t14.category.value === TransactionCategory.Tabungan);
  assert("Savings 1: Preserves 'Dana Darurat'", t14.description.value.toLowerCase().includes("dana darurat"));

  const t15 = parseTransaction("topup reksadana bibit 1jt bca");
  assert("Savings 2: Category Tabungan", t15.category.value === TransactionCategory.Tabungan);
  assert("Savings 2: InvestmentType Reksadana", t15.investmentType.value === "reksadana");
  assert("Savings 2: Amount 1.000.000", t15.amount.value === 1000000);

  const t16 = parseTransaction("beli emas logam mulia 1.5jt mandiri");
  assert("Savings 3: Category Tabungan", t16.category.value === TransactionCategory.Tabungan);
  assert("Savings 3: InvestmentType Emas", t16.investmentType.value === "emas");

  const t17 = parseTransaction("setor saham 2.5jt cimb");
  assert("Savings 4: InvestmentType Saham", t17.investmentType.value === "saham");

  // --- BATCH 5: SMART TOKENIZER GUARD & OBJECT PROTECTION (6 TESTS) ---
  const t18 = parseTransaction("topup gopay 50k bca");
  assert("Tokenizer 1: Description preserves 'gopay'", t18.description.value.toLowerCase().includes("gopay"));
  assert("Tokenizer 1: Amount 50.000", t18.amount.value === 50000);

  const t19 = parseTransaction("transfer bank mandiri 100k");
  assert("Tokenizer 2: Description preserves 'transfer'", t19.description.value.toLowerCase().includes("transfer"));
  assert("Tokenizer 2: Amount 100.000", t19.amount.value === 100000);

  const t20 = parseTransaction("topup dana 300k bca");
  assert("Tokenizer 3: Description preserves 'dana'", t20.description.value.toLowerCase().includes("dana"));

  // --- BATCH 6: TRANSPORT & LOCATION CONTEXT (6 TESTS) ---
  const t21 = parseTransaction("tiket krl commuter 15k bca");
  assert("Transport 1: Amount 15.000", t21.amount.value === 15000);
  assert("Transport 1: Category Kebutuhan", t21.category.value === TransactionCategory.Kebutuhan);

  const t22 = parseTransaction("belanja di krl mall 150k bca");
  assert("Transport 2: Amount 150.000", t22.amount.value === 150000);
  assert("Transport 2: Description preserved", t22.description.value.length > 0);

  const t23 = parseTransaction("naik mrt jakarta 14k e-money");
  assert("Transport 3: Category Kebutuhan", t23.category.value === TransactionCategory.Kebutuhan);

  // --- BATCH 7: DIGITAL SUBSCRIPTIONS (4 TESTS) ---
  const t24 = parseTransaction("langganan spotify premium 55k bca");
  assert("Subscription 1: Merchant Spotify", t24.merchant.value === "Spotify");
  assert("Subscription 1: Amount 55.000", t24.amount.value === 55000);

  const t25 = parseTransaction("netflix 186rb cc bca");
  assert("Subscription 2: Merchant Netflix", t25.merchant.value === "Netflix");
  assert("Subscription 2: Amount 186.000", t25.amount.value === 186000);

  // --- BATCH 8: PLAIN NUMBER & CONFIDENCE CLAMP (8 TESTS) ---
  const t26 = parseTransaction("15000 kopi tuku");
  assert("Plain Number 1: Nominal 15.000", t26.amount.value === 15000);
  assert("Plain Number 1: Confidence >= 0.85", t26.amount.confidence >= 0.85);

  const t27 = parseTransaction("75000 baju uniqlo");
  assert("Plain Number 2: Nominal 75.000", t27.amount.value === 75000);

  const t28 = parseTransaction("hanya teks tanpa nominal angka");
  assert("Edge Case 1: Nominal 0", t28.amount.value === 0);
  assert("Edge Case 1: aboveThreshold = false", (t28 as any).confidence?.aboveThreshold === false);

  const t29 = parseTransaction("nasi goreng 15rb");
  assert("Clamp Safety 1: Category confidence <= 1.0", t29.category.confidence <= 1.0);
  assert("Clamp Safety 1: Amount confidence <= 1.0", t29.amount.confidence <= 1.0);

  // --- BATCH 9: USER REPORTED REGRESSION CASES ---
  const t30 = parseTransaction("kopi susu bloom 18k qris bca");
  assert("User Case 1: Amount 18.000", t30.amount.value === 18000);
  assert("User Case 1: Merchant Bloom", t30.merchant.value === "Bloom");
  assert("User Case 1: PaymentMethod QRIS", t30.paymentMethodDetail.value === "QRIS");
  assert("User Case 1: FundingSource BCA", t30.fundingSource.value === "BCA");

  const t31 = parseTransaction("sei sapi 20k tokopedia card");
  assert("User Case 2: Amount 20.000", t31.amount.value === 20000);
  assert("User Case 2: Merchant Sei Sapi Seindonesia", t31.merchant.value === "Sei Sapi Seindonesia");

  // --- BATCH 9B: TOKOPEDIA CARD (OPSI 2: bare card + amount = pelunasan CC) ---
  const t36 = parseTransaction("tokopedia card 500k");
  assert("TokpedCard 1: isCcPayment = true", t36.isCcPayment.value === true, `Got: ${t36.isCcPayment.value}`);
  assert("TokpedCard 1: Category Kebutuhan", t36.category.value === TransactionCategory.Kebutuhan, `Got: ${t36.category.value}`);
  assert("TokpedCard 1: Amount 500.000", t36.amount.value === 500000, `Got: ${t36.amount.value}`);
  assert("TokpedCard 1: Desc Bayar Tagihan", t36.description.value.toLowerCase().includes("bayar tagihan"), `Got: ${t36.description.value}`);

  const t37 = parseTransaction("bayar tokopedia card 500k");
  assert("TokpedCard 2: isCcPayment = true", t37.isCcPayment.value === true, `Got: ${t37.isCcPayment.value}`);
  assert("TokpedCard 2: Amount 500.000", t37.amount.value === 500000, `Got: ${t37.amount.value}`);

  const t38 = parseTransaction("bayar tokopedia card");
  assert("TokpedCard 3: bayar langsung = CC", t38.isCcPayment.value === true, `Got: ${t38.isCcPayment.value}`);

  const t39 = parseTransaction("beli baju 150k pakai tokopedia card");
  assert("TokpedCard 4: Belanja tetap bukan CC", t39.isCcPayment.value === false, `Got: ${t39.isCcPayment.value}`);
  assert("TokpedCard 4: Funding Tokped Card", t39.fundingSource.value === "BRI Tokopedia Card", `Got: ${t39.fundingSource.value}`);

  // --- BATCH 9C: PAKET 4 REGRESSIONS (PHONE, TOPUP, UTILITY, PAIDCARD FALLBACK) ---
  const t40 = parseTransaction("transfer 081234567890");
  assert("Paket4 1: Nomor HP tidak jadi nominal", t40.amount.value === 0, `Got: ${t40.amount.value}`);
  const t41 = parseTransaction("transfer ke 081234567890 100rb");
  assert("Paket4 2: Nomor HP diabaikan saat ada nominal", t41.amount.value === 100000, `Got: ${t41.amount.value}`);
  const t42 = parseTransaction("topup gopay 50k bca");
  assert("Paket4 3: Topup e-wallet bukan Tabungan", t42.category.value === TransactionCategory.Keinginan, `Got: ${t42.category.value}`);
  const t43 = parseTransaction("pulsa 50k bca");
  assert("Paket4 4: Pulsa kategori Tetap", t43.category.value === TransactionCategory.Tetap, `Got: ${t43.category.value}`);
  const t44 = parseTransaction("bayar tagihan kredivo 300k");
  assert("Paket4 5: PaidCardId dari nama kartu di teks", t44.paidCardId.value === "Kredivo", `Got: ${t44.paidCardId.value}`);

  // --- BATCH 9D: PAKET 5 REGRESSIONS (T3, T4, T7, T9) ---
  const t45 = parseTransaction("bayar visa 500k");
  assert("Paket5 1: 'bayar visa' bukan pelunasan CC", t45.isCcPayment.value === false, `Got: ${t45.isCcPayment.value}`);
  const t46 = parseTransaction("bayar shopee paylater 200k");
  assert("Paket5 2: bayar shopee paylater = CC", t46.isCcPayment.value === true, `Got: ${t46.isCcPayment.value}`);
  assert("Paket5 2b: PaidCardId SPayLater", t46.paidCardId.value === "SPayLater", `Got: ${t46.paidCardId.value}`);
  const t47 = parseTransaction("bayar tagihan spaylater 1.2jt via mandiri");
  assert("Paket5 3: Funding pembayar Mandiri", t47.fundingSource.value === "Mandiri", `Got: ${t47.fundingSource.value}`);
  assert("Paket5 3b: Metode bukan fallback QRIS", t47.paymentMethodDetail.value !== "QRIS", `Got: ${t47.paymentMethodDetail.value}`);
  const t48 = parseTransaction("beli kaos 2x 150k tokopedia");
  assert("Paket5 4: '2x' kuantitas bukan cicilan", t48.isInstallment.value === false, `Got: ${t48.isInstallment.value}`);

  // --- BATCH 10: GAZETTEER SSOT INTEGRITY ---
  const ids = MERCHANT_GAZETTEER.map((e) => e.id);
  const dupIds = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert("SSOT 1: Tidak ada id duplikat di gazetteer", dupIds.length === 0, `Duplikat: ${dupIds.join(", ")}`);

  const aliasOwner = new Map<string, string>();
  let aliasCollision = "";
  for (const entry of MERCHANT_GAZETTEER) {
    for (const a of [entry.canonicalName.toLowerCase(), ...entry.aliases.map((x) => x.toLowerCase())]) {
      if (aliasOwner.has(a) && aliasOwner.get(a) !== entry.id) {
        aliasCollision += `"${a}" (${aliasOwner.get(a)} vs ${entry.id}) `;
      } else {
        aliasOwner.set(a, entry.id);
      }
    }
  }
  assert("SSOT 2: Tidak ada alias bentrok antar merchant", aliasCollision === "", aliasCollision);

  const t32 = parseTransaction("gofood 40k qris");
  assert("SSOT 3: GoFood tidak lagi dikategorikan Transportasi", t32.merchant.value === "GoFood", `Got: ${t32.merchant.value}`);
  assert("SSOT 4: GoFood kategori Makanan Pokok", t32.merchantCategory.value === "Makanan Pokok", `Got: ${t32.merchantCategory.value}`);

  const t33 = parseTransaction("grabfood 30k");
  assert("SSOT 5: GrabFood merchant benar", t33.merchant.value === "GrabFood", `Got: ${t33.merchant.value}`);

  const catIds = new Set(MERCHANT_CATEGORIES.map((c) => c.id));
  const kwNotInList = Object.keys(MERCHANT_CATEGORY_KEYWORDS).filter((k) => !catIds.has(k));
  assert("SSOT 6: Semua keyword key ada di MERCHANT_CATEGORIES", kwNotInList.length === 0, `Tanpa kategori: ${kwNotInList.join(", ")}`);
  const gzNotInList = MERCHANT_GAZETTEER.filter((e) => !catIds.has(e.category)).map((e) => `${e.id}=${e.category}`);
  assert("SSOT 7: Semua kategori gazetteer ada di MERCHANT_CATEGORIES", gzNotInList.length === 0, `Menyimpang: ${gzNotInList.join(", ")}`);

  const t34 = parseTransaction("beli shampoo selsun 60ml 25rb");
  assert("Perawatan 1: Kategori merchant Perawatan Pribadi", t34.merchantCategory.value === "Perawatan Pribadi", `Got: ${t34.merchantCategory.value}`);
  assert("Perawatan 1: Kategori transaksi tetap kebutuhan", t34.category.value === TransactionCategory.Kebutuhan, `Got: ${t34.category.value}`);
  assert("Perawatan 1: Merchant Selsun", t34.merchant.value === "Selsun", `Got: ${t34.merchant.value}`);

  const t35 = parseTransaction("skincare the originote 90k");
  assert("Perawatan 2: Skincare bukan Kopi & Cemilan", t35.merchantCategory.value === "Perawatan Pribadi", `Got: ${t35.merchantCategory.value}`);

  // --- BATCH 11: PIPELINE TERPADU ---
  assert("Pipeline 1: Shampoo ter-cleanup dari 'beli' & '60ml'", resolveMerchantCategorySmart("beli shampoo selsun 60ml") === "Perawatan Pribadi", `Got: ${resolveMerchantCategorySmart("beli shampoo selsun 60ml")}`);
  assert("Pipeline 2: Robust juga Perawatan Pribadi", resolveMerchantCategoryRobust("beli shampoo selsun 60ml") === "Perawatan Pribadi", `Got: ${resolveMerchantCategoryRobust("beli shampoo selsun 60ml")}`);
  assert("Pipeline 3: Gazetter dipakai (bioskop xxi)", resolveMerchantCategorySmart("nonton bioskop xxi") === "Gaya Hidup", `Got: ${resolveMerchantCategorySmart("nonton bioskop xxi")}`);
  assert("Pipeline 4: Legacy label Investasi/Tabungan ter-resolve", resolveMerchantDisplayCategory("kebutuhan", "Investasi / Tabungan") === "Investasi", `Got: ${resolveMerchantDisplayCategory("kebutuhan", "Investasi / Tabungan")}`);
  assert("Pipeline 5: Known id langsung dikenal", resolveMerchantDisplayCategory("kebutuhan", "Kesehatan") === "Kesehatan", `Got: ${resolveMerchantDisplayCategory("kebutuhan", "Kesehatan")}`);
  assert("Pipeline 6: Makanan Pokok tetap display khusus", resolveMerchantDisplayCategory("jajan", "Makanan Pokok") === "Kuliner, Resto & Cafe", `Got: ${resolveMerchantDisplayCategory("jajan", "Makanan Pokok")}`);

  console.log("==================================================");
  console.log(`  TOTAL TEST RESULT: ${passed} / ${total} (${((passed / total) * 100).toFixed(1)}%) PASSED`);
  console.log("==================================================");

  if (passed !== total) {
    throw new Error(`Test suite failed: ${total - passed} tests failed!`);
  }
}

runParserTests().catch((err) => {
  console.error("[CI Test Runner Error]:", err);
  process.exit(1);
});
