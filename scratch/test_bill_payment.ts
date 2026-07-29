import { parseTransaction } from "../src/lib/parser/index";

const billCases = [
  { text: "bayar pdam 185rb transfer bca", expectedBillType: "pdam", expectedIsBill: true },
  { text: "pbb rumah 1.2jt transfer bca", expectedBillType: "pbb", expectedIsBill: true },
  { text: "pln 420rb", expectedBillType: "pln", expectedIsBill: true },
  { text: "bayar tagihan indihome 365rb", expectedBillType: "indihome", expectedIsBill: true },
  { text: "bayar spp sekolah 1.8jt bifast bni", expectedBillType: "spp", expectedIsBill: true },
  { text: "bpjs auto debit bca", expectedBillType: "bpjs", expectedIsBill: true },
  { text: "bayar cc bca 3.2jt", expectedBillType: null, expectedIsBill: false }, // CC Payment, not utility bill
  { text: "ayam penyet 24k qris mandiri", expectedBillType: null, expectedIsBill: false },
];

console.log("=== TESTING UTILITY BILL PAYMENT PARSER ===\n");
let passed = 0;
for (const tc of billCases) {
  const parsed = parseTransaction(tc.text);
  const isBill = parsed.isBillPayment.value;
  const billType = parsed.billType.value;

  if (isBill === tc.expectedIsBill && billType === tc.expectedBillType) {
    passed++;
    console.log(`[✅ PASS] "${tc.text}" -> isBill: ${isBill} | billType: ${billType} | Cat: ${parsed.category.value} | MerchCat: ${parsed.merchantCategory.value}`);
  } else {
    console.log(`[❌ FAIL] "${tc.text}" -> got isBill:${isBill}, billType:${billType} (expected isBill:${tc.expectedIsBill}, billType:${tc.expectedBillType})`);
  }
}

console.log(`\nRESULTS: ${passed}/${billCases.length} Passed`);
