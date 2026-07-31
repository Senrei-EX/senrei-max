import { parseTransaction } from "./index";
import { TransactionCategory } from "../../types";

async function runParserTests() {
  console.log("[CI Unit Test] Running Senrei Local Parser Test Suite...");

  // Scenario 1: Basic Food & Merchant
  const t1 = parseTransaction("kopi susu bloom 18k qris bca");
  if (t1.amount.value !== 18000) throw new Error(`t1 amount mismatch: ${t1.amount.value}`);
  if (t1.merchant.value !== "Bloom") throw new Error(`t1 merchant mismatch: ${t1.merchant.value}`);

  // Scenario 2: PayLater Purchase Intent
  const t2 = parseTransaction("eartips csizone 250k spaylater");
  if (t2.amount.value !== 250000) throw new Error(`t2 amount mismatch: ${t2.amount.value}`);
  if (t2.isCcPayment.value !== false) throw new Error(`t2 isCcPayment mismatch: ${t2.isCcPayment.value}`);

  // Scenario 3: CC/PayLater Repayment Intent
  const t3 = parseTransaction("lunasi tagihan SPayLater bulan ini dari BCA");
  if (t3.isCcPayment.value !== true) throw new Error(`t3 isCcPayment mismatch: ${t3.isCcPayment.value}`);
  if (t3.paidCardId.value !== "SPayLater") throw new Error(`t3 paidCardId mismatch: ${t3.paidCardId.value}`);

  // Scenario 4: Utility Bill Protection
  const t4 = parseTransaction("bayar pbb 250k bca");
  if (t4.isBillPayment.value !== true) throw new Error(`t4 isBillPayment mismatch: ${t4.isBillPayment.value}`);
  if (t4.billType.value !== "pbb") throw new Error(`t4 billType mismatch: ${t4.billType.value}`);

  // Scenario 5: Savings Protection & Smart Tokenizer
  const t5 = parseTransaction("dana darurat 500k transfer bca");
  if (t5.category.value !== TransactionCategory.Tabungan) throw new Error(`t5 category mismatch: ${t5.category.value}`);
  if (!t5.description.value.toLowerCase().includes("dana darurat")) throw new Error(`t5 description missing 'dana darurat': ${t5.description.value}`);

  // Scenario 6: TopUp Object Preservation
  const t6 = parseTransaction("topup gopay 50k bca");
  if (!t6.description.value.toLowerCase().includes("gopay")) throw new Error(`t6 description missing 'gopay': ${t6.description.value}`);

  // Scenario 7: Plain Number High Confidence
  const t7 = parseTransaction("15000 kopi tuku");
  if (t7.amount.value !== 15000) throw new Error(`t7 amount mismatch: ${t7.amount.value}`);
  if (t7.amount.confidence < 0.85) throw new Error(`t7 amount confidence low: ${t7.amount.confidence}`);

  console.log("[CI Unit Test] All 7 Core Scenarios PASSED (100%)!");
}

runParserTests().catch((err) => {
  console.error("[CI Unit Test Failed]:", err);
  process.exit(1);
});
