import { parseTransaction } from "../src/lib/parser/index";

const scenarios = [
  { input: "ayam penyet pak husni 24k qris mandiri", expectedCat: "kebutuhan", expectedMerchCat: "Makanan Pokok" },
  { input: "thai tea buana 12k qris bca", expectedCat: "keinginan", expectedMerchCat: "Kopi & Cemilan" },
  { input: "nasi goreng 18k qris bca", expectedCat: "kebutuhan", expectedMerchCat: "Makanan Pokok" },
  { input: "bayar tagihan bca 500k", expectedCat: "kebutuhan", expectedMerchCat: "Tagihan Bulanan" },
  { input: "cicil iphone 12x 2jt spaylater", expectedCat: "kebutuhan", expectedMerchCat: "Tagihan Bulanan" },
  { input: "langganan spotify 104k cc", expectedCat: "kebutuhan", expectedMerchCat: "Umum" },
  { input: "pulsa 50k qris gopay", expectedCat: "kebutuhan", expectedMerchCat: "Tagihan Bulanan" },
  { input: "nabung 500k reksadana bibit", expectedCat: "tabungan", expectedMerchCat: "Investasi" },
  { input: "kopi susu 18k qris ovo", expectedCat: "keinginan", expectedMerchCat: "Kopi & Cemilan" },
  { input: "air galon 20k qris dana", expectedCat: "kebutuhan", expectedMerchCat: "Makanan Pokok" },
  { input: "parkir 5k cash", expectedCat: "kebutuhan", expectedMerchCat: "Transportasi" },
  { input: "makan di warteg 18k qris bni", expectedCat: "kebutuhan", expectedMerchCat: "Makanan Pokok" },
];

console.log("=== PARSER SCENARIO TEST MATRIX ===");
let passed = 0;

for (const s of scenarios) {
  const result = parseTransaction(s.input);
  const catMatch = result.category.value === s.expectedCat;
  const merchCatMatch = result.merchantCategory.value === s.expectedMerchCat;
  const status = catMatch && merchCatMatch ? "✅ PASS" : "❌ FAIL";
  if (catMatch && merchCatMatch) passed++;

  console.log(`[${status}] Input: "${s.input}"`);
  console.log(`  -> Amount: Rp ${result.amount.value.toLocaleString('id-ID')}`);
  console.log(`  -> Category: ${result.category.value} (Expected: ${s.expectedCat})`);
  console.log(`  -> Merch Category: ${result.merchantCategory.value} (Expected: ${s.expectedMerchCat})`);
  console.log(`  -> Payment/Funding: ${result.paymentMethodDetail.value} / ${result.fundingSource.value}`);
  console.log(`  -> Item/Location: "${result.description.value}" | Loc: ${result.location.value || 'None'}`);
  console.log(`  -> Reason: ${result.category.reason}`);
  console.log("---------------------------------------------------");
}

console.log(`RESULTS: ${passed}/${scenarios.length} Scenarios Passed.`);
