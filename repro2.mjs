import { parseTransaction } from "./src/lib/parser";

for (const input of ["kopi ksk family mart 18k qris", "kopi susu bloom 22k", "kopi susu bloom 18k qris bca"]) {
  const p = parseTransaction(input);
  console.log(`\n[${input}]`);
  console.log("  merchant:", p.merchant.value);
  console.log("  merchantCategory:", p.merchantCategory.value);
  console.log("  paymentMethodDetail:", p.paymentMethodDetail.value);
  console.log("  category:", p.category.value);
}

const g = parseTransaction('belanja di family mart 50k qris');
console.log('\n[belanja di family mart 50k]');
console.log('  merchant:', g.merchant.value);
console.log('  merchantCategory:', g.merchantCategory.value);
