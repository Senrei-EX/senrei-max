import { parseTransaction } from "../src/lib/parser/index";

interface Scenario {
  text: string;
  expectedCategory: "kebutuhan" | "keinginan" | "tabungan";
  expectedMethodDetail?: string;
  expectedFundingGroup?: string; // bank / ewallet / credit / paylater / cash
  isInstallment?: boolean;
  expectedTenor?: number;
  isCcPayment?: boolean;
}

const testCases: Scenario[] = [
  // Cash
  { text: "ayam penyet pak husni 24k cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash" },
  { text: "mie ayam bakso pak kumis 32rb tunai", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash" },
  { text: "kopi susu gula aren kopi kenangan 35rb cash", expectedCategory: "keinginan", expectedMethodDetail: "Cash" },
  { text: "aqua 600ml indomaret 8rb tunai", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash" },
  { text: "sabun lifebuoy alfamart 28rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash" },

  // Transfer Bank
  { text: "servis motor ahass 450rb tf mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer" },
  { text: "bayar kos green residence 2.5jt tf bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer" },
  { text: "biaya sekolah sd harapan bangsa 1.8jt bifast bni", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer" },
  { text: "cek kesehatan kimia farma 285rb transfer bri", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer" },

  // QRIS Bank
  { text: "ayam penyet pak husni 24k qris mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS" },
  { text: "kopi susu gula aren kopi kenangan 35rb qris bca", expectedCategory: "keinginan", expectedMethodDetail: "QRIS" },
  { text: "beef bowl yoshinoya 68rb qris bri", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS" },
  { text: "paket panas 2 kfc 72rb qris bni", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS" },

  // QRIS E-Wallet
  { text: "es matcha latte fore coffee 42rb qris gopay", expectedCategory: "keinginan", expectedMethodDetail: "QRIS" },
  { text: "brown sugar boba chatime 39rb qris dana", expectedCategory: "keinginan", expectedMethodDetail: "QRIS" },
  { text: "nasi ayam hokben 85rb qris ovo", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS" },
  { text: "ayam geprek bensu 48rb qris shopeepay", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS" },

  // Debit
  { text: "kaos airism uniqlo 299rb debit bca", expectedCategory: "keinginan", expectedMethodDetail: "Debit Card" },
  { text: "rice cooker philips electronic city 850rb debit mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card" },
  { text: "deterjen rinso hypermart 98rb debit bri", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card" },

  // Credit Card
  { text: "americano starbucks 58rb cc bca", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card" },
  { text: "sepatu running adidas 1.8jt cc mandiri", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card" },
  { text: "tiket cgv avengers 120rb cc bni", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card" },

  // Credit Card Cicilan
  { text: "macbook air ibox 18jt cc bca cicilan 24x", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", isInstallment: true, expectedTenor: 24 },
  { text: "galaxy s26 erafone 16jt cc mandiri cicilan 12x", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", isInstallment: true, expectedTenor: 12 },
  { text: "kulkas sharp electronic city 6jt cc bri cicilan 6x", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", isInstallment: true, expectedTenor: 6 },

  // PayLater
  { text: "skincare skintific shopee 320rb shopee paylater", expectedCategory: "keinginan", expectedMethodDetail: "PayLater" },
  { text: "makan siang grabfood 120rb gopay later", expectedCategory: "kebutuhan", expectedMethodDetail: "PayLater" },
  { text: "tiket pesawat traveloka 2.8jt traveloka paylater", expectedCategory: "keinginan", expectedMethodDetail: "PayLater" },

  // PayLater Cicilan
  { text: "laptop asus tokopedia 12jt kredivo 12x", expectedCategory: "kebutuhan", expectedMethodDetail: "PayLater", isInstallment: true, expectedTenor: 12 },
  { text: "sofa informa 7.5jt akulaku cicilan 10x", expectedCategory: "kebutuhan", expectedMethodDetail: "PayLater", isInstallment: true, expectedTenor: 10 },
  { text: "iphone ibox 18jt indodana cicilan 24x", expectedCategory: "kebutuhan", expectedMethodDetail: "PayLater", isInstallment: true, expectedTenor: 24 },

  // Langganan
  { text: "spotify premium 54.990 cc bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card" },
  { text: "netflix standard 186rb debit jenius", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card" },
  { text: "chatgpt plus 320rb gopay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet" },
  { text: "youtube premium 89rb shopeepay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet" },
  { text: "canva pro 95rb dana", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet" },

  // Bayar Tagihan Kartu Kredit
  { text: "bayar cc bca 3.2jt", expectedCategory: "kebutuhan", isCcPayment: true },
  { text: "lunasin kartu kredit mandiri 5jt", expectedCategory: "kebutuhan", isCcPayment: true },
  { text: "bayar tagihan visa bni 2.1jt", expectedCategory: "kebutuhan", isCcPayment: true },

  // Bayar Tagihan PayLater
  { text: "bayar shopee paylater 820rb", expectedCategory: "kebutuhan", isCcPayment: true },
  { text: "bayar kredivo 615rb", expectedCategory: "kebutuhan", isCcPayment: true },
  { text: "lunasin gopay later 430rb", expectedCategory: "kebutuhan", isCcPayment: true },
];

console.log(`=== RUNNING VALIDATION ON ${testCases.length} USER SCENARIOS ===\n`);

let passedCount = 0;
let failedCount = 0;
const failures: Array<{ text: string; reasons: string[] }> = [];

for (let i = 0; i < testCases.length; i++) {
  const tc = testCases[i];
  const parsed = parseTransaction(tc.text);
  const errors: string[] = [];

  // Check Category
  if (parsed.category.value !== tc.expectedCategory) {
    errors.push(`Category: got "${parsed.category.value}", expected "${tc.expectedCategory}"`);
  }

  // Check Method Detail
  if (tc.expectedMethodDetail && parsed.paymentMethodDetail.value !== tc.expectedMethodDetail) {
    errors.push(`MethodDetail: got "${parsed.paymentMethodDetail.value}", expected "${tc.expectedMethodDetail}"`);
  }

  // Check Installment
  if (tc.isInstallment !== undefined && parsed.isInstallment.value !== tc.isInstallment) {
    errors.push(`isInstallment: got ${parsed.isInstallment.value}, expected ${tc.isInstallment}`);
  }

  // Check Tenor
  if (tc.expectedTenor !== undefined && parsed.tenor.value !== tc.expectedTenor) {
    errors.push(`Tenor: got ${parsed.tenor.value}, expected ${tc.expectedTenor}`);
  }

  // Check CC/PayLater Payment
  if (tc.isCcPayment !== undefined && parsed.isCcPayment.value !== tc.isCcPayment) {
    errors.push(`isCcPayment: got ${parsed.isCcPayment.value}, expected ${tc.isCcPayment}`);
  }

  if (errors.length === 0) {
    passedCount++;
    console.log(`[PASS #${i + 1}] "${tc.text}" -> Cat: ${parsed.category.value} | Method: ${parsed.paymentMethodDetail.value} | Funding: ${parsed.fundingSource.value} | Amount: Rp ${parsed.amount.value.toLocaleString("id-ID")}`);
  } else {
    failedCount++;
    failures.push({ text: tc.text, reasons: errors });
    console.log(`[FAIL #${i + 1}] "${tc.text}"`);
    for (const err of errors) {
      console.log(`       ❌ ${err}`);
    }
  }
}

console.log("\n=================================================");
console.log(`TOTAL SCENARIOS: ${testCases.length}`);
console.log(`PASSED: ${passedCount}`);
console.log(`FAILED: ${failedCount}`);
console.log(`SUCCESS RATE: ${((passedCount / testCases.length) * 100).toFixed(1)}%`);
console.log("=================================================");
