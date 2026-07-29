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

async function analyze() {
  const datasetPath = path.resolve(process.cwd(), "senrei_parser_dataset_v1.txt");
  const fileStream = fs.createReadStream(datasetPath);
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let count = 0;
  const failureBuckets: Record<string, number> = {};
  const failureExamples: Record<string, Array<{ text: string; expected: string; got: string }>> = {};

  for await (const line of rl) {
    if (!line.trim()) continue;
    count++;
    if (count > 10000) break;

    const record: DatasetRecord = JSON.parse(line);
    const parsed = parseTransaction(record.text);

    const expAmt = record.labels.amount;
    const expMethod = mapPaymentMethod(record.labels.payment_method);
    const expProv = record.labels.provider;

    const gotAmt = parsed.amount.value;
    const gotMethod = parsed.paymentMethodDetail.value;
    const gotProv = parsed.fundingSource.value;

    const amtMatch = gotAmt === expAmt;
    const methodMatch = gotMethod.toLowerCase() === expMethod.toLowerCase() ||
                         (expMethod === "Cash" && gotMethod === "Cash") ||
                         (expMethod === "Bank Transfer" && (gotMethod === "Bank Transfer" || gotMethod === "BI-FAST")) ||
                         (expMethod === "E-Wallet" && (gotMethod === "E-Wallet" || gotMethod === "QRIS")) ||
                         (expMethod === "PayLater" && gotMethod === "PayLater");

    let provMatch = false;
    if (!expProv || expProv.toLowerCase() === "cash") {
      provMatch = gotProv === "Cash Wallet" || parsed.paymentMethod.value === "cash";
    } else {
      const expP = expProv.toLowerCase();
      const gotP = (gotProv || "").toLowerCase();
      provMatch = gotP.includes(expP) || expP.includes(gotP);
    }

    if (!amtMatch) {
      const key = "Amount Mismatch";
      failureBuckets[key] = (failureBuckets[key] || 0) + 1;
      if (!failureExamples[key]) failureExamples[key] = [];
      if (failureExamples[key].length < 5) failureExamples[key].push({ text: record.text, expected: `${expAmt}`, got: `${gotAmt}` });
    }

    if (!methodMatch) {
      let key = "Method Mismatch (Other)";
      if (record.text.toLowerCase().includes("qr")) {
        key = "Method: 'QR' text dataset expects QRIS, parser got Bank Transfer / E-Wallet";
      } else if (record.text.toLowerCase().includes("tunai") || record.text.toLowerCase().includes("cash")) {
        key = "Method: Cash text dataset mismatch";
      } else if (record.text.toLowerCase().includes("transfer") || record.text.toLowerCase().includes("tf")) {
        key = "Method: Bank Transfer text dataset mismatch";
      }

      failureBuckets[key] = (failureBuckets[key] || 0) + 1;
      if (!failureExamples[key]) failureExamples[key] = [];
      if (failureExamples[key].length < 5) failureExamples[key].push({ text: record.text, expected: expMethod, got: gotMethod });
    }

    if (!provMatch) {
      let key = "Provider Mismatch";
      if (!expProv) {
        key = "Provider: Dataset expected null/cash, parser inferred provider";
      } else {
        key = "Provider: Specific Provider name mismatch";
      }
      failureBuckets[key] = (failureBuckets[key] || 0) + 1;
      if (!failureExamples[key]) failureExamples[key] = [];
      if (failureExamples[key].length < 5) failureExamples[key].push({ text: record.text, expected: expProv || "null", got: gotProv || "null" });
    }
  }

  console.log("\n=================================================");
  console.log("FAILURE BREAKDOWN & BUCKETS (10,000 RECORDS)");
  console.log("=================================================");
  for (const [key, num] of Object.entries(failureBuckets).sort((a, b) => b[1] - a[1])) {
    console.log(`- ${key}: ${num} occurrences (${((num / 10000) * 100).toFixed(2)}%)`);
    if (failureExamples[key]) {
      failureExamples[key].forEach(ex => {
        console.log(`    Ex: "${ex.text}" | Exp: ${ex.expected} | Got: ${ex.got}`);
      });
    }
    console.log("");
  }
}

analyze().catch(console.error);
