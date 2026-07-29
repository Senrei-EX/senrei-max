import { parseTransaction } from "../src/lib/parser/index";

interface Scenario {
  id: number;
  text: string;
  expectedCategory: "kebutuhan" | "keinginan" | "tabungan";
  expectedMethodDetail?: string;
  expectedAmount?: number;
}

const testCases: Scenario[] = [
  // Makanan & Minuman (1–20)
  { id: 1, text: "ayam penyet pak husni 24k qris mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 24000 },
  { id: 2, text: "nasi padang sederhana 38rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 38000 },
  { id: 3, text: "kopi susu gula aren kopi kenangan 35rb qris bca", expectedCategory: "keinginan", expectedMethodDetail: "QRIS", expectedAmount: 35000 },
  { id: 4, text: "americano starbucks 58rb cc bca", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card", expectedAmount: 58000 },
  { id: 5, text: "big mac mcd 72rb debit bni", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card", expectedAmount: 72000 },
  { id: 6, text: "paket panas 2 kfc 68rb gopay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet", expectedAmount: 68000 },
  { id: 7, text: "beef bowl yoshinoya 65rb ovo", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet", expectedAmount: 65000 },
  { id: 8, text: "ramen seirock ya 89rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 89000 },
  { id: 9, text: "ayam geprek bensu 42rb dana", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet", expectedAmount: 42000 },
  { id: 10, text: "mie ayam pak kumis 30rb tunai", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 30000 },
  { id: 11, text: "martabak manis orins 85rb qris bri", expectedCategory: "keinginan", expectedMethodDetail: "QRIS", expectedAmount: 85000 },
  { id: 12, text: "mixue boba shake 28rb shopeepay", expectedCategory: "keinginan", expectedMethodDetail: "E-Wallet", expectedAmount: 28000 },
  { id: 13, text: "chatime brown sugar 39rb qris dana", expectedCategory: "keinginan", expectedMethodDetail: "QRIS", expectedAmount: 39000 },
  { id: 14, text: "fore coffee iced latte 42rb qris bca", expectedCategory: "keinginan", expectedMethodDetail: "QRIS", expectedAmount: 42000 },
  { id: 15, text: "sushi tei salmon roll 180rb cc mandiri", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card", expectedAmount: 180000 },
  { id: 16, text: "hokben paket hemat 78rb debit bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card", expectedAmount: 78000 },
  { id: 17, text: "solaria nasi goreng seafood 65rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 65000 },
  { id: 18, text: "bakmi gm pangsit goreng 58rb qris jago", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 58000 },
  { id: 19, text: "pizza hut personal pan 95rb cc bri", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card", expectedAmount: 95000 },
  { id: 20, text: "roti o kopi 24rb tunai", expectedCategory: "keinginan", expectedMethodDetail: "Cash", expectedAmount: 24000 },

  // Minimarket & Supermarket (21–35)
  { id: 21, text: "aqua 600ml indomaret 8rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 8000 },
  { id: 22, text: "indomie goreng alfamart 18rb qris bca", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 18000 },
  { id: 23, text: "susu ultra hypermart 32rb debit mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card", expectedAmount: 32000 },
  { id: 24, text: "sabun lifebuoy superindo 28rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 28000 },
  { id: 25, text: "telur 1kg transmart 34rb debit bri", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card", expectedAmount: 34000 },
  { id: 26, text: "beras pandan wangi lotte mart 165rb transfer bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 165000 },
  { id: 27, text: "minyak bimoli indomaret 42rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 42000 },
  { id: 28, text: "pepsodent alfamart 26rb qris dana", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 26000 },
  { id: 29, text: "pampers carrefour 215rb cc bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", expectedAmount: 215000 },
  { id: 30, text: "coca cola hypermart 19rb debit jago", expectedCategory: "keinginan", expectedMethodDetail: "Debit Card", expectedAmount: 19000 },
  { id: 31, text: "snack chitato indomaret 14rb cash", expectedCategory: "keinginan", expectedMethodDetail: "Cash", expectedAmount: 14000 },
  { id: 32, text: "tisu paseo alfamart 29rb shopeepay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet", expectedAmount: 29000 },
  { id: 33, text: "buah apel ranch market 88rb debit bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card", expectedAmount: 88000 },
  { id: 34, text: "ayam fillet superindo 92rb qris mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 92000 },
  { id: 35, text: "kopi kapal api indomaret 21rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 21000 },

  // Fashion (36–45)
  { id: 36, text: "kaos airism uniqlo 299rb cc bca", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card", expectedAmount: 299000 },
  { id: 37, text: "hoodie hnm 599rb debit mandiri", expectedCategory: "keinginan", expectedMethodDetail: "Debit Card", expectedAmount: 599000 },
  { id: 38, text: "sepatu running adidas 1.8jt cc mandiri", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card", expectedAmount: 1800000 },
  { id: 39, text: "sandal birkenstock mapemall 2.1jt kredivo 12x", expectedCategory: "kebutuhan", expectedMethodDetail: "PayLater", expectedAmount: 2100000 },
  { id: 40, text: "celana jeans levi's matahari 699rb cash", expectedCategory: "keinginan", expectedMethodDetail: "Cash", expectedAmount: 699000 },
  { id: 41, text: "jaket nike zalora 1.2jt shopee paylater", expectedCategory: "keinginan", expectedMethodDetail: "PayLater", expectedAmount: 1200000 },
  { id: 42, text: "topi new era foot locker 650rb debit bca", expectedCategory: "keinginan", expectedMethodDetail: "Debit Card", expectedAmount: 650000 },
  { id: 43, text: "kemeja executive 450rb qris bni", expectedCategory: "keinginan", expectedMethodDetail: "QRIS", expectedAmount: 450000 },
  { id: 44, text: "tas eiger 890rb debit bri", expectedCategory: "keinginan", expectedMethodDetail: "Debit Card", expectedAmount: 890000 },
  { id: 45, text: "kaos polos erigo shopee 125rb shopee paylater", expectedCategory: "keinginan", expectedMethodDetail: "PayLater", expectedAmount: 125000 },

  // Elektronik (46–55)
  { id: 46, text: "macbook air ibox 18jt cc bca cicilan 24x", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", expectedAmount: 18000000 },
  { id: 47, text: "galaxy s26 erafone 16jt cc mandiri cicilan 12x", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", expectedAmount: 16000000 },
  { id: 48, text: "monitor lg electronic city 3.2jt debit bca", expectedCategory: "keinginan", expectedMethodDetail: "Debit Card", expectedAmount: 3200000 },
  { id: 49, text: "keyboard mechanical tokopedia 850rb kredivo", expectedCategory: "keinginan", expectedMethodDetail: "PayLater", expectedAmount: 850000 },
  { id: 50, text: "mouse logitech gramedia 350rb cash", expectedCategory: "keinginan", expectedMethodDetail: "Cash", expectedAmount: 350000 },
  { id: 51, text: "ssd samsung 1tb tokopedia 1.6jt shopee paylater", expectedCategory: "keinginan", expectedMethodDetail: "PayLater", expectedAmount: 1600000 },
  { id: 52, text: "printer epson datascrip 2.8jt transfer bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 2800000 },
  { id: 53, text: "charger anker digimap 650rb qris mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 650000 },
  { id: 54, text: "earbud sony ibox 1.2jt cc bri", expectedCategory: "keinginan", expectedMethodDetail: "Credit Card", expectedAmount: 1200000 },
  { id: 55, text: "webcam logitech bhinneka 980rb transfer bni", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 980000 },

  // Transport (56–65)
  { id: 56, text: "gojek kantor 28rb gopay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet", expectedAmount: 28000 },
  { id: 57, text: "grabcar bandara 165rb cc bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", expectedAmount: 165000 },
  { id: 58, text: "grabfood ayam geprek 68rb gopay later", expectedCategory: "kebutuhan", expectedMethodDetail: "PayLater", expectedAmount: 68000 },
  { id: 59, text: "isi bensin pertamina 250rb debit bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card", expectedAmount: 250000 },
  { id: 60, text: "parkir mall 10rb cash", expectedCategory: "kebutuhan", expectedMethodDetail: "Cash", expectedAmount: 10000 },
  { id: 61, text: "tol cipularang 18.5rb flazz", expectedCategory: "kebutuhan", expectedAmount: 18500 },
  { id: 62, text: "tiket mrt jakarta 14rb emoney mandiri", expectedCategory: "kebutuhan", expectedAmount: 14000 },
  { id: 63, text: "tiket krl 5rb emoney", expectedCategory: "kebutuhan", expectedAmount: 5000 },
  { id: 64, text: "bluebird bandara 185rb qris bca", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 185000 },
  { id: 65, text: "servis ahass 480rb transfer mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 480000 },

  // Marketplace (66–75)
  { id: 66, text: "keyboard aula shopee 320rb shopee paylater", expectedCategory: "keinginan", expectedMethodDetail: "PayLater", expectedAmount: 320000 },
  { id: 67, text: "meja kerja tokopedia 1.8jt cc bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", expectedAmount: 1800000 },
  { id: 68, text: "lampu ikea tokopedia 280rb qris bca", expectedCategory: "kebutuhan", expectedMethodDetail: "QRIS", expectedAmount: 280000 },
  { id: 69, text: "casing hp lazada 95rb dana", expectedCategory: "keinginan", expectedMethodDetail: "E-Wallet", expectedAmount: 95000 },
  { id: 70, text: "tripod blibli 210rb ovo", expectedCategory: "keinginan", expectedMethodDetail: "E-Wallet", expectedAmount: 210000 },
  { id: 71, text: "helm ink tokopedia 780rb kredivo", expectedCategory: "kebutuhan", expectedMethodDetail: "PayLater", expectedAmount: 780000 },
  { id: 72, text: "powerbank anker shopee 520rb shopeepay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet", expectedAmount: 520000 },
  { id: 73, text: "meja lipat ruparupa 850rb debit mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card", expectedAmount: 850000 },
  { id: 74, text: "vacuum cleaner lazada 1.9jt cc bri", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", expectedAmount: 1900000 },
  { id: 75, text: "dispenser oxone tokopedia 1.4jt transfer bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 1400000 },

  // Langganan (76–85)
  { id: 76, text: "spotify premium 54.990 cc bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card", expectedAmount: 54990 },
  { id: 77, text: "netflix standard debit jenius", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card" },
  { id: 78, text: "youtube premium shopeepay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet" },
  { id: 79, text: "chatgpt plus cc mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card" },
  { id: 80, text: "canva pro dana", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet" },
  { id: 81, text: "google one cc bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card" },
  { id: 82, text: "icloud 200gb cc bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card" },
  { id: 83, text: "disney hotstar gopay", expectedCategory: "kebutuhan", expectedMethodDetail: "E-Wallet" },
  { id: 84, text: "microsoft 365 debit bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Debit Card" },
  { id: 85, text: "github copilot cc mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Credit Card" },

  // Tagihan (86–92)
  { id: 86, text: "pln 420rb", expectedCategory: "kebutuhan", expectedAmount: 420000 },
  { id: 87, text: "pdam 185rb", expectedCategory: "kebutuhan", expectedAmount: 185000 },
  { id: 88, text: "biznet home 425rb transfer bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 425000 },
  { id: 89, text: "bpjs auto debit bca", expectedCategory: "kebutuhan", expectedAmount: 0 },
  { id: 90, text: "first media 385rb transfer mandiri", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 385000 },
  { id: 91, text: "indihome 365rb transfer bni", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 365000 },
  { id: 92, text: "pbb rumah 1.2jt transfer bca", expectedCategory: "kebutuhan", expectedMethodDetail: "Bank Transfer", expectedAmount: 1200000 },
];

console.log(`=== RUNNING VALIDATION ON ${testCases.length} USER SCENARIOS ===\n`);

let passedCount = 0;
let failedCount = 0;
const failures: Array<{ id: number; text: string; errors: string[] }> = [];

for (const tc of testCases) {
  const parsed = parseTransaction(tc.text);
  const errors: string[] = [];

  // Check Category
  if (parsed.category.value !== tc.expectedCategory) {
    errors.push(`Category: got "${parsed.category.value}", expected "${tc.expectedCategory}"`);
  }

  // Check Method Detail if specified
  if (tc.expectedMethodDetail && parsed.paymentMethodDetail.value !== tc.expectedMethodDetail) {
    errors.push(`MethodDetail: got "${parsed.paymentMethodDetail.value}", expected "${tc.expectedMethodDetail}"`);
  }

  // Check Amount if specified and non-zero
  if (tc.expectedAmount !== undefined && tc.expectedAmount > 0 && parsed.amount.value !== tc.expectedAmount) {
    errors.push(`Amount: got ${parsed.amount.value}, expected ${tc.expectedAmount}`);
  }

  if (errors.length === 0) {
    passedCount++;
    console.log(`[PASS #${tc.id}] "${tc.text}" -> Cat: ${parsed.category.value} | Method: ${parsed.paymentMethodDetail.value} | Funding: ${parsed.fundingSource.value} | Amt: Rp ${parsed.amount.value.toLocaleString("id-ID")}`);
  } else {
    failedCount++;
    failures.push({ id: tc.id, text: tc.text, errors });
    console.log(`[FAIL #${tc.id}] "${tc.text}"`);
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
