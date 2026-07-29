import fs from "fs";
import readline from "readline";
import path from "path";
import { parseTransaction } from "../src/lib/parser/index";

interface DatasetRecord {
  id: string;
  text: string;
  labels: {
    description: string;
    merchant: string | null;
    merchant_surface: string | null;
    amount: number;
    currency: string;
    payment_method: string;
    provider: string | null;
    installment_months: number | null;
    category: string;
  };
  metadata: {
    grammar_pattern: string;
    has_typo: boolean;
    is_mixed_language: boolean;
    has_emoji: boolean;
    synthetic: boolean;
  };
}

function mapPaymentMethod(pm: string): string {
  switch (pm) {
    case "qris": return "QRIS";
    case "cash": return "Cash";
    case "bank_transfer": return "Bank Transfer";
    case "debit_card": return "Debit Card";
    case "credit_card": return "Credit Card";
    case "e_wallet": return "E-Wallet";
    case "paylater": return "PayLater";
    default: return pm;
  }
}

async function runBenchmark() {
  const datasetPath = path.resolve(process.cwd(), "senrei_parser_dataset_v1.txt");
  if (!fs.existsSync(datasetPath)) {
    console.error("Dataset file not found at:", datasetPath);
    process.exit(1);
  }

  const fileStream = fs.createReadStream(datasetPath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let count = 0;
  const targetCount = 10000;

  let amountCorrect = 0;
  let methodCorrect = 0;
  let providerCorrect = 0;
  let overallPass = 0;

  const failures: Array<{ id: string; text: string; expected: any; got: any }> = [];

  const startTime = performance.now();

  for await (const line of rl) {
    if (!line.trim()) continue;
    count++;
    if (count > targetCount) break;

    const record: DatasetRecord = JSON.parse(line);
    const parsed = parseTransaction(record.text);

    // 1. Check Amount
    const isAmountMatch = parsed.amount.value === record.labels.amount;
    if (isAmountMatch) amountCorrect++;

    // 2. Check Payment Method
    const expectedMethod = mapPaymentMethod(record.labels.payment_method);
    const gotMethod = parsed.paymentMethodDetail.value;
    const isMethodMatch = gotMethod.toLowerCase() === expectedMethod.toLowerCase() ||
                          (expectedMethod === "Cash" && gotMethod === "Cash") ||
                          (expectedMethod === "Bank Transfer" && (gotMethod === "Bank Transfer" || gotMethod === "BI-FAST")) ||
                          (expectedMethod === "E-Wallet" && (gotMethod === "E-Wallet" || gotMethod === "QRIS")) ||
                          (expectedMethod === "PayLater" && gotMethod === "PayLater");
    if (isMethodMatch) methodCorrect++;

    // 3. Check Provider / Funding Source
    let isProviderMatch = false;
    if (!record.labels.provider || record.labels.provider.toLowerCase() === "cash") {
      isProviderMatch = parsed.fundingSource.value === "Cash Wallet" || parsed.paymentMethod.value === "cash";
    } else {
      const expP = record.labels.provider.toLowerCase().replace(/\s+/g, "");
      const gotP = (parsed.fundingSource.value || "").toLowerCase().replace(/\s+/g, "");
      isProviderMatch = gotP.includes(expP) || expP.includes(gotP);
    }
    if (isProviderMatch) providerCorrect++;

    const isFullPass = isAmountMatch && isMethodMatch && isProviderMatch;
    if (isFullPass) {
      overallPass++;
    } else {
      if (failures.length < 15) {
        failures.push({
          id: record.id,
          text: record.text,
          expected: { amount: record.labels.amount, method: expectedMethod, provider: record.labels.provider },
          got: { amount: parsed.amount.value, method: gotMethod, provider: parsed.fundingSource.value },
        });
      }
    }
  }

  const endTime = performance.now();
  const totalTimeMs = Math.round(endTime - startTime);

  console.log(`\n=================================================`);
  console.log(`BENCHMARK DATASET V1 (FIRST ${count} RECORDS)`);
  console.log(`=================================================`);
  console.log(`Total Records Tested : ${count}`);
  console.log(`Total Time Taken     : ${totalTimeMs} ms (${(totalTimeMs / count).toFixed(2)} ms/tx)`);
  console.log(`-------------------------------------------------`);
  console.log(`Amount Accuracy      : ${amountCorrect}/${count} (${((amountCorrect / count) * 100).toFixed(1)}%)`);
  console.log(`Method Accuracy      : ${methodCorrect}/${count} (${((methodCorrect / count) * 100).toFixed(1)}%)`);
  console.log(`Provider Accuracy    : ${providerCorrect}/${count} (${((providerCorrect / count) * 100).toFixed(1)}%)`);
  console.log(`-------------------------------------------------`);
  console.log(`OVERALL FULL MATCH   : ${overallPass}/${count} (${((overallPass / count) * 100).toFixed(1)}%)`);
  console.log(`=================================================\n`);

  if (failures.length > 0) {
    console.log(`--- SAMPLE FAILURES (Top ${failures.length}) ---`);
    failures.forEach((f, idx) => {
      console.log(`[#${idx + 1}] ID: ${f.id} | "${f.text}"`);
      console.log(`    Expected: Amt=${f.expected.amount}, Method=${f.expected.method}, Provider=${f.expected.provider}`);
      console.log(`    Got     : Amt=${f.got.amount}, Method=${f.got.method}, Provider=${f.got.provider}\n`);
    });
  }
}

runBenchmark().catch(console.error);
