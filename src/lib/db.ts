import Dexie, { Table } from "dexie";
import { Transaction, Stage, UserProfile, TransactionCategory, Goal, LivingCostEstimateCache, Subscription, PaymentMethod, AiOverride, InstallmentPlan } from "../types";
import { FundingSourceInstance } from "./paymentRegistry";
import { getDynamicActivityFromCategory } from "./categoryLabels";

export interface PaymentMethodInstanceRow extends FundingSourceInstance {
  id: string; // instance id (sama dg label unik, e.g. "BCA Visa", "Kartu BCA saya")
  createdAt?: number;
}

class SenreiDatabase extends Dexie {
  transactions!: Table<Transaction, number>;
  stages!: Table<Stage, string>;
  userProfile!: Table<UserProfile, string>;
  goals!: Table<Goal, number>;
  livingCostEstimateCache!: Table<LivingCostEstimateCache, string>;
  subscriptions!: Table<Subscription, number>;
  aiOverrides!: Table<AiOverride, string>;
  paymentMethods!: Table<PaymentMethodInstanceRow, string>;
  installmentPlans!: Table<InstallmentPlan, number>;
  learnedMerchants!: Table<LearnedMerchant, string>;
  merchantCorrections!: Table<MerchantCorrection, string>;

  constructor() {
    super("SenreiFinanceDB");
    this.version(7).stores({
      transactions: "++id, category, stageLink, goalLink, timestamp",
      stages: "id, order, status",
      userProfile: "id",
      goals: "++id, status",
      livingCostEstimateCache: "id",
      subscriptions: "++id, name, isActive, lastPostedMonth",
      aiOverrides: "inputText"
    });
    // v8: registry instance payment method personal (is_active)
    this.version(8).stores({
      transactions: "++id, category, stageLink, goalLink, timestamp",
      stages: "id, order, status",
      userProfile: "id",
      goals: "++id, status",
      livingCostEstimateCache: "id",
      subscriptions: "++id, name, isActive, lastPostedMonth",
      aiOverrides: "inputText",
      paymentMethods: "id, category, isActive"
    });
    // v9: installment_plan entity (P3b)
    this.version(9).stores({
      transactions: "++id, category, stageLink, goalLink, timestamp",
      stages: "id, order, status",
      userProfile: "id",
      goals: "++id, status",
      livingCostEstimateCache: "id",
      subscriptions: "++id, name, isActive, lastPostedMonth",
      aiOverrides: "inputText",
      paymentMethods: "id, category, isActive",
      installmentPlans: "++id, cardId, status, startDate"
    });
    // v10: learned merchants (self-learning gazetteer dari AI & koreksi user)
    this.version(10).stores({
      transactions: "++id, category, stageLink, goalLink, timestamp",
      stages: "id, order, status",
      userProfile: "id",
      goals: "++id, status",
      livingCostEstimateCache: "id",
      subscriptions: "++id, name, isActive, lastPostedMonth",
      aiOverrides: "inputText",
      paymentMethods: "id, category, isActive",
      installmentPlans: "++id, cardId, status, startDate",
      learnedMerchants: "token"
    });
    // v11: memori kebiasaan per merchant (self-learning dari simpanan/koreksi user)
    this.version(11).stores({
      transactions: "++id, category, stageLink, goalLink, timestamp",
      stages: "id, order, status",
      userProfile: "id",
      goals: "++id, status",
      livingCostEstimateCache: "id",
      subscriptions: "++id, name, isActive, lastPostedMonth",
      aiOverrides: "inputText",
      paymentMethods: "id, category, isActive",
      installmentPlans: "++id, cardId, status, startDate",
      learnedMerchants: "token",
      merchantCorrections: "key"
    });
  }
}

/** Memori kebiasaan per merchant: nilai terakhir yang dikonfirmasi user saat menyimpan. */
export interface MerchantCorrection {
  key: string;                  // merchant key (lowercase canonical)
  item?: string;                // menu/item terakhir yang dikonfirmasi
  itemCount?: number;           // berapa kali item saat ini dipertahankan
  amount?: number;              // nominal terakhir yang dikonfirmasi
  amountCount?: number;
  paymentMethodDetail?: string;
  pmCount?: number;
  fundingSource?: string;
  fundingCount?: number;
  correctedCount: number;       // total koreksi/simpanan untuk merchant ini
  updatedAt: number;
}

/** Belajar dari simpanan/koreksi user: nilai sama → perkuat; nilai beda → ganti (reset hitungan). */
export async function learnMerchantCorrection(input: {
  key: string;
  item?: string;
  amount?: number;
  paymentMethodDetail?: string;
  fundingSource?: string;
}): Promise<void> {
  // S4: get→put dalam satu transaksi agar aman terhadap pemanggil konkuren
  await db.transaction("rw", [db.merchantCorrections], async () => {
    const existing = await db.merchantCorrections.get(input.key);
    const same = (a?: string, b?: string) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();
    const amountSame = (a?: number, b?: number) => Math.round((a || 0) / 100) === Math.round((b || 0) / 100);

// S4: field yang TIDAK diberikan (undefined) tidak menimpa nilai terkonfirmasi,
  // dan count hanya di-reset saat nilainya BENAR-BENAR berubah (bukan saat undefined).
  const mergeString = (
    given: string | undefined,
    existingVal: string | undefined,
    existingCount: number | undefined
  ): { value?: string; count?: number } => {
    if (given === undefined) {
      return existingVal !== undefined ? { value: existingVal, count: existingCount } : {};
    }
    const isSame = existingVal !== undefined && same(given, existingVal);
    return {
      value: isSame ? existingVal : given,
      count: isSame ? (existingCount || 1) + 1 : 1,
    };
  };

  const item = mergeString(input.item, existing?.item, existing?.itemCount);
  const pm = mergeString(input.paymentMethodDetail, existing?.paymentMethodDetail, existing?.pmCount);
  const fund = mergeString(input.fundingSource, existing?.fundingSource, existing?.fundingCount);

  const amountMerge = (): { value?: number; count?: number } => {
    if (input.amount === undefined) {
      return existing?.amount !== undefined ? { value: existing.amount, count: existing.amountCount } : {};
    }
    const isSame = existing?.amount !== undefined && amountSame(input.amount, existing.amount);
    return {
      value: isSame ? existing.amount : input.amount,
      count: isSame ? (existing.amountCount || 1) + 1 : 1,
    };
  };
  const amt = amountMerge();

  const base = {
    item: item.value,
    itemCount: item.count,
    amount: amt.value,
    amountCount: amt.count,
    paymentMethodDetail: pm.value,
    pmCount: pm.count,
    fundingSource: fund.value,
    fundingCount: fund.count,
  };

    await db.merchantCorrections.put({
      key: input.key,
      correctedCount: (existing?.correctedCount || 0) + 1,
      updatedAt: Date.now(),
      ...base,
    });
  });
}

/** Self-learning merchant: token -> nama merchant (dari AI atau koreksi user). */
export interface LearnedMerchant {
  token: string;            // token/keyword di teks (lowercase)
  merchant: string;         // nama merchant hasil bersih (kapitalisasi)
  confirmedCount: number;   // berapa kali dikonfirmasi (AI/correct)
  lastUsed: number;         // epoch ms terakhir
  raw?: string;
  canonical?: string;
  category?: string;
  channel?: string;
  hitCount?: number;
  updatedAt?: number;
}

import { learnMerchant as learnMerchantSSOT } from "./learnedMerchants";

/** Simpan / inkremen learned merchant (SSOT Delegate). */
export async function learnMerchant(token: string, merchant: string, category: any = "Umum", channel: any = "Offline Store"): Promise<void> {
  return learnMerchantSSOT(token, merchant, category, channel, "user_correction");
}

/** Cari merchant di learnedMerchants (substring match, case-insensitive). */
export async function findLearnedMerchant(textLower: string): Promise<string | null> {
  const all = await db.learnedMerchants.toArray();
  const sorted = all.sort((a, b) => (b.token.length) - (a.token.length));
  for (const m of sorted) {
    if (textLower.includes(m.token)) return m.merchant;
  }
  return null;
}

/** Ambil instance personal (row DB) untuk digabung ke registry. */
export async function getPersonalFundingInstances(): Promise<FundingSourceInstance[]> {
  const rows = await db.paymentMethods.toArray();
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    category: r.category,
    isActive: r.isActive,
    isPersonal: true,
  }));
}

/** Simpan / update 1 instance personal. */
export async function upsertFundingInstance(inst: FundingSourceInstance): Promise<void> {
  await db.paymentMethods.put({
    ...inst,
    isPersonal: true,
    createdAt: Date.now(),
  });
}

/** Hapus instance personal. */
export async function deleteFundingInstance(id: string): Promise<void> {
  await db.paymentMethods.delete(id);
}

// ─────────────────────────────────────────────────────────────
// INSTALLMENT PLAN (P3b)
// ─────────────────────────────────────────────────────────────

/** Plan cicilan aktif (belum completed/settled). */
export async function getActiveInstallmentPlans(): Promise<InstallmentPlan[]> {
  return db.installmentPlans.where("status").anyOf("active").toArray();
}

/** Total komitmen cicilan bulanan dari semua plan aktif (untuk widget P3c). */
export async function getMonthlyInstallmentCommitment(): Promise<number> {
  const plans = await getActiveInstallmentPlans();
  return plans.reduce((sum, p) => sum + (p.monthlyAmount || 0), 0);
}

/** Buat plan baru saat cicilan dibuat. */
export async function createInstallmentPlan(plan: Omit<InstallmentPlan, "id">): Promise<number> {
  return db.installmentPlans.add(plan as InstallmentPlan);
}

/**
 * Hitung window periode statement yang SEDANG berjalan untuk satu kartu.
 * - statementDay = 0 (Kredivo/same-date) → window 1 bulan terakhir s.d. hari ini.
 * - statementDay > 0 → dari statementDay bulan lalu s.d. statementDay bulan ini.
 * Transaksi di luar window tdk masuk tagihan periode berjalan.
 */
function getStatementWindow(
  cardId: string,
  billingCycles: Record<string, { statementDay: number; dueDay: number }> = {},
  now: Date = new Date()
): { start: number; end: number } {
  const cycle = billingCycles[cardId];
  const n = new Date(now);
  n.setHours(0, 0, 0, 0);
  const year = n.getFullYear();
  const month = n.getMonth();

  if (!cycle || cycle.statementDay === 0) {
    // 1 bulan terakhir s.d. hari ini — S3: clamp hari ke akhir bulan sebelumnya
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    const start = new Date(year, month - 1, Math.min(n.getDate(), prevMonthLastDay));
    start.setHours(0, 0, 0, 0);
    return { start: start.getTime(), end: n.getTime() };
  }

  const sd = cycle.statementDay;
  // Outstanding yang BISA dilunasi = statement period yang SUDAH TUTUP & TERBIT.
  // Yaitu statementDay bulan lalu s.d. statementDay bulan ini (exclusive).
  // Contoh: hari ini 19 Jul (sd=17) → periode 17 Jun – 16 Jul (tagihan terbit 17 Jul, due 2 Agt).
  // Transaksi 17 Jul – 16 Agt masuk periode BARU yg belum tutup → belum bisa dilunasi.
  let stmtYear = year;
  let stmtMonth = month - 1;
  if (stmtMonth < 0) {
    stmtMonth = 11;
    stmtYear -= 1;
  }
  // S3: statementDay 31 di bulan 30 hari → clamp ke hari terakhir bulan tsb
  const stmtStartDay = Math.min(sd, new Date(stmtYear, stmtMonth + 1, 0).getDate());
  const stmtEndDay = Math.min(sd, new Date(year, month + 1, 0).getDate());
  const start = new Date(stmtYear, stmtMonth, stmtStartDay);
  start.setHours(0, 0, 0, 0);
  // End = statementDay bulan ini (exclusive, periode sudah tutup)
  const end = new Date(year, month, stmtEndDay).getTime();
  return { start: start.getTime(), end };
}

/**
 * S8: SATU sumber kebenaran untuk outstanding non-cicilan sebuah kartu.
 * Belanja di dalam window statement → +amount; pembayaran tagihan → -amount.
 * Dipakai oleh getCardOutstanding (async, dari IndexedDB) DAN widget kartu
 * di App.tsx (sync, dari props) agar angka selalu sama di semua menu.
 */
export function computeNonInstallmentBalance(
  cardId: string,
  billingCycles: Record<string, { statementDay: number; dueDay: number }> = {},
  transactions: Transaction[],
  now: Date = new Date()
): number {
  const { start, end } = getStatementWindow(cardId, billingCycles, now);
  let debt = 0;
  transactions.forEach((tx) => {
    if (tx.isInstallment) return; // cicilan di-handle dari installment_plan
    if (tx.isCcPayment === true && tx.paidCardId === cardId) {
      debt -= tx.amount;
      return;
    }
    if (tx.aiDetails?.fundingSource !== cardId) return;
    if (tx.timestamp < start || tx.timestamp >= end) return;
    debt += tx.amount;
  });
  return debt;
}

/**
 * Outstanding kartu = saldo non-cicilan window statement berjalan + sisa cicilan aktif.
 * Dipakai untuk auto-fill nominal saat user mencatat "Pembayaran Tagihan".
 */
export async function getCardOutstanding(cardId: string): Promise<number> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const profile = await db.userProfile.get("current");
  const billingCycles = profile?.billingCycles || {};

  const txs = await db.transactions
    .filter((tx) => {
      if (tx.isInstallment) return false; // cicilan di-handle dari installment_plan
      // Pembayaran tagihan kartu ini wajib lolos filter agar bisa mengurangi outstanding
      if (tx.isCcPayment === true && tx.paidCardId === cardId) return true;
      if (tx.aiDetails?.fundingSource !== cardId) return false;
      return true;
    })
    .toArray();

  let debt = computeNonInstallmentBalance(cardId, billingCycles, txs, today);

  const plans = await getActiveInstallmentPlans();
  plans.forEach((p) => {
    if (p.cardId !== cardId) return;
    const paid = (p.paidCycles || 0) * (p.monthlyAmount || 0);
    debt += Math.max(0, (p.totalAmount || 0) - paid);
  });

  return Math.max(0, debt);
}

/** Info siklus statement kartu: window, due date, status (belum_terbit / aktif / overdue). */
export function getStatementInfo(
  cardId: string,
  billingCycles: Record<string, { statementDay: number; dueDay: number }> = {},
  now: Date = new Date()
): { start: number; end: number; due: number; status: "belum_terbit" | "aktif" | "overdue" } {
  const cycle = billingCycles[cardId];
  const { start, end } = getStatementWindow(cardId, billingCycles, now);
  if (!cycle || cycle.statementDay === 0) {
    return { start, end, due: end, status: "aktif" };
  }
  const n = new Date(now);
  n.setHours(0, 0, 0, 0);

  // Due date = dueDay di bulan SETELAH statement end (end = sd bulan ini → due bulan depan)
  const endD = new Date(end);
  let dueYear = endD.getFullYear();
  let dueMonth = endD.getMonth() + 1; // bulan setelah end
  if (dueMonth > 11) { dueMonth = 0; dueYear += 1; }
  const due = new Date(dueYear, dueMonth, cycle.dueDay).getTime();

  let status: "belum_terbit" | "aktif" | "overdue" = "aktif";
  if (n.getTime() < start) status = "belum_terbit";
  else if (n.getTime() > due) status = "overdue";

  return { start, end, due, status };
}

/** Tandai 1 siklus lunas (naik paidCycles; kalau penuh → completed). */
export async function markInstallmentCyclePaid(planId: number): Promise<void> {
  const plan = await db.installmentPlans.get(planId);
  if (!plan) return;
  const paidCycles = Math.min(plan.tenor, (plan.paidCycles || 0) + 1);
  const status = paidCycles >= plan.tenor ? "completed" : plan.status;
  await db.installmentPlans.update(planId, { paidCycles, status });
}

/** Pelunasan dipercepat: sisa siklus otomatis paid, status settled_early. */
export async function settleInstallmentEarly(planId: number): Promise<void> {
  const plan = await db.installmentPlans.get(planId);
  if (!plan) return;
  await db.installmentPlans.update(planId, {
    paidCycles: plan.tenor,
    status: "settled_early",
  });
}

function dbExec<T>(fn: () => Promise<T>): Promise<T | null> {
  return fn().catch((err) => { console.error("DB error:", err); return null; });
}

const PIN_SALT_PREFIX = "Senrei_v040_Animus_Salt_";

export async function hashPin(pin: string, customSalt = PIN_SALT_PREFIX): Promise<string> {
  const enc = new TextEncoder().encode(`${customSalt}${pin}`);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function verifyPin(enteredText: string, storedHash?: string): Promise<boolean> {
  if (!storedHash) return false;
  // 1. Try salted hash first
  const salted = await hashPin(enteredText, PIN_SALT_PREFIX);
  if (salted === storedHash) return true;

  // 2. Translucent backward compatibility for unsalted legacy hashes
  const legacyEnc = new TextEncoder().encode(enteredText);
  const legacyBuf = await crypto.subtle.digest("SHA-256", legacyEnc);
  const legacyHash = Array.from(new Uint8Array(legacyBuf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return legacyHash === storedHash;
}

export const db = new SenreiDatabase();

// PWA safety: if another tab / service worker holds an older DB version,
// the schema upgrade gets BLOCKED and db.open() hangs forever (manifest as
// "Gagal memuat database" on mobile PWA after a deploy). Close & reload
// so the new version can upgrade cleanly.
db.on("versionchange", () => {
  console.warn("Versi database diperbarui di tab/PWA lain. Menutup koneksi lama & memperbarui halaman.");
  db.close();
  if (typeof window !== "undefined") {
    setTimeout(() => window.location.reload(), 200);
  }
});
db.on("blocked", () => {
  console.warn("Pembaruan database tertunda karena tab/PWA lain sedang aktif.");
});

// Default Cities data for Macro Context in Indonesia
export const MACRO_CONTEXTS: Record<string, { umr: number; costOfLiving: number }> = {
  Jakarta: { umr: 5067381, costOfLiving: 4500000 },
  Surabaya: { umr: 4725479, costOfLiving: 3800000 },
  Bandung: { umr: 4209309, costOfLiving: 3500000 },
  Medan: { umr: 3769082, costOfLiving: 3200000 },
  Makassar: { umr: 3645000, costOfLiving: 3100000 },
  Yogyakarta: { umr: 2125814, costOfLiving: 2000000 },
  Lainnya: { umr: 3000000, costOfLiving: 2500000 },
};

export const INITIAL_STAGES: Omit<Stage, "targetAmount" | "currentAmount" | "fundingSources">[] = [
  {
    id: "dana_darurat",
    order: 1,
    status: "active",
    name: "Dana Darurat (Tahap 1)",
    unlockRule: "Terkumpul 100% dari target dana darurat sebelum membuka dana tempat tinggal.",
  },
  {
    id: "tempat_tinggal",
    order: 2,
    status: "locked",
    name: "Tempat Tinggal (Tahap 2)",
    unlockRule: "Terkumpul DP rumah / sewa aman sebelum melanjutkan ke dana masa depan anak.",
  },
  {
    id: "dana_anak",
    order: 3,
    status: "locked",
    name: "Dana Masa Depan Anak (Tahap 3)",
    unlockRule: "Terkumpul jaminan biaya pendidikan dasar anak sebelum dana pensiun hari tua.",
  },
  {
    id: "dana_pensiun",
    order: 4,
    status: "locked",
    name: "Dana Pensiun (Tahap 4)",
    unlockRule: "Mencapai kemandirian finansial sejati tanpa membebani generasi penerus.",
  },
];

/**
 * Calculates target amounts based on user profile or manual custom input
 */
export function calculateStageTargets(profile: UserProfile): Record<string, number> {
  const cityData = MACRO_CONTEXTS[profile.city] || MACRO_CONTEXTS["Lainnya"];
  
  // 1. Dana Darurat Target (Default: 3x-6x pengeluaran bulanan)
  // Let's assume default monthly expense is 60% of monthly income or at least local UMR.
  const estimatedExpense = Math.max(profile.incomeMonthly * 0.6, cityData.costOfLiving);
  const kidsMultiplier = profile.maritalStatus === "married_with_kids" ? 1.5 : profile.maritalStatus === "married" ? 1.2 : 1.0;
  const recommendedEmergency = Math.round(estimatedExpense * 3 * kidsMultiplier);
  const emergencyTarget = profile.customEmergencyTarget !== undefined 
    ? profile.customEmergencyTarget 
    : recommendedEmergency;

  // 2. Tempat Tinggal (Default: 6x income bulanan untuk DP/sewa, atau custom)
  const recommendedHousing = Math.round(profile.incomeMonthly * 6);
  const housingTarget = profile.customHousingTarget !== undefined
    ? profile.customHousingTarget
    : recommendedHousing;

  // 3. Dana Anak (Default: Rp 40.000.000 per anak, atau custom)
  const numChildren = profile.numChildren || 0;
  const recommendedChildFund = numChildren > 0 ? numChildren * 35000000 : 0;
  const childTarget = profile.customChildTarget !== undefined
    ? profile.customChildTarget
    : recommendedChildFund;

  // 4. Dana Pensiun (Default: 300x estimatedExpense ≈ 25 tahun × 12 bulan, basis Trinity Study / 4% SWR)
  const recommendedRetirement = Math.round(estimatedExpense * 300);
  const retirementTarget = profile.customRetirementTarget !== undefined
    ? profile.customRetirementTarget
    : recommendedRetirement;

  return {
    dana_darurat: emergencyTarget,
    tempat_tinggal: housingTarget,
    dana_anak: childTarget,
    dana_pensiun: retirementTarget,
  };
}

/**
 * Recalculates current saved amounts for each stage and updates progress & statuses
 */
export async function syncStagesProgress() {
  const profile = await db.userProfile.get("current");
  if (!profile) return;

  const targets = calculateStageTargets(profile);
  
  // Get only tabungan transactions for stage progress calculation
  const transactions = await db.transactions.where("category").equals("tabungan").toArray();
  const savingsCashByStage: Record<string, number> = {
    dana_darurat: 0,
    tempat_tinggal: 0,
    dana_anak: 0,
    dana_pensiun: 0,
  };
  const savingsInvestByStage: Record<string, number> = {
    dana_darurat: 0,
    tempat_tinggal: 0,
    dana_anak: 0,
    dana_pensiun: 0,
  };

  // Get all custom goals
  const goalsList = await db.goals.toArray();
  const savingsCashByGoal: Record<number, number> = {};
  const savingsInvestByGoal: Record<number, number> = {};

  goalsList.forEach((g) => {
    if (g.id !== undefined) {
      savingsCashByGoal[g.id] = 0;
      savingsInvestByGoal[g.id] = 0;
    }
  });

  transactions.forEach((tx) => {
    if (tx.stageLink) {
      // S5: semua stage (termasuk dana_darurat & dana_anak) memisahkan cash vs investasi
      if (tx.subCategory === "investasi") {
        if (savingsInvestByStage[tx.stageLink] !== undefined) {
          savingsInvestByStage[tx.stageLink] += tx.amount;
        }
      } else {
        if (savingsCashByStage[tx.stageLink] !== undefined) {
          savingsCashByStage[tx.stageLink] += tx.amount;
        }
      }
    } else if (tx.goalLink !== undefined) {
      if (savingsCashByGoal[tx.goalLink] !== undefined) {
        if (tx.subCategory === "investasi") {
          savingsInvestByGoal[tx.goalLink] += tx.amount;
        } else {
          savingsCashByGoal[tx.goalLink] += tx.amount;
        }
      }
    }
  });

  // Calculate new statuses based on sequential rules
  const stageUpdates: Stage[] = [];
  let previousCompleted = true;

  for (const stgRef of INITIAL_STAGES) {
    const target = targets[stgRef.id] || 0;
    const cash = savingsCashByStage[stgRef.id] || 0;
    const invest = savingsInvestByStage[stgRef.id] || 0;
    
    // Initial amount already saved by the user (onboarding input)
    let initialCurrent = 0;
    if (stgRef.id === "dana_darurat") initialCurrent = profile.customEmergencyCurrent || 0;
    else if (stgRef.id === "tempat_tinggal") initialCurrent = profile.customHousingCurrent || 0;
    else if (stgRef.id === "dana_anak") initialCurrent = profile.customChildCurrent || 0;
    else if (stgRef.id === "dana_pensiun") initialCurrent = profile.customRetirementCurrent || 0;

    const current = initialCurrent + cash + invest;
    
    let status: "locked" | "active" | "completed" | "skipped" = "locked";
    
    if (stgRef.id === "dana_anak" && profile.maritalStatus !== "married_with_kids") {
      // Rule 3b: Dana Anak is conditional. If not married_with_kids, skipped!
      status = "skipped";
    } else if (current >= target && target > 0) {
      status = "completed";
    } else if (previousCompleted) {
      status = "active";
      previousCompleted = false;
    } else {
      status = "locked";
    }

    stageUpdates.push({
      id: stgRef.id,
      order: stgRef.order,
      name: stgRef.name,
      targetAmount: target,
      currentAmount: current,
      status,
      unlockRule: stgRef.unlockRule,
      fundingSources: {
        cashContribution: cash,
        investmentContribution: invest,
        investmentLinked: invest > 0,
      }
    });
  }

  // Save the updated stages back to IndexedDB
  await db.stages.bulkPut(stageUpdates);

  // Save goals updates back to IndexedDB
  const goalUpdates: Goal[] = [];
  for (const g of goalsList) {
    if (g.id === undefined) continue;
    const cash = savingsCashByGoal[g.id] || 0;
    const invest = savingsInvestByGoal[g.id] || 0;
    const current = cash + invest;
    const status = current >= g.targetAmount ? "completed" : "active";

    goalUpdates.push({
      ...g,
      currentAmount: current,
      fundingSources: {
        cashContribution: cash,
        investmentContribution: invest,
      },
      status,
    });
  }
  if (goalUpdates.length > 0) {
    await db.goals.bulkPut(goalUpdates);
  }
}

/**
 * Quick access helpers for dashboard statistics
 */
// T10: guard reentrancy — jangan pernah ada dua run processAutoSubscriptions tumpang tindih
// (React StrictMode double-mount, atau trigger dari perubahan transactions saat run pertama jalan).
let autoSubProcessing = false;

export async function processAutoSubscriptions() {
  if (autoSubProcessing) return;
  autoSubProcessing = true;
  try {
    const activeSubs = (await db.subscriptions.toArray()).filter((s) => Boolean(s.isActive));
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonthStr = String(today.getMonth() + 1).padStart(2, "0");
    const currentYearMonth = `${currentYear}-${currentMonthStr}`; // e.g. "2026-07"

    for (const sub of activeSubs) {
      const interval = sub.billingIntervalMonths || 1;

      // 1. Cek apakah sudah waktunya dipost berdasarkan interval bulan
      if (sub.lastPostedMonth) {
        if (sub.lastPostedMonth === currentYearMonth) {
          continue;
        }

        const [lastYear, lastMonth] = sub.lastPostedMonth.split("-").map(Number);
        const monthsDiff = (currentYear - lastYear) * 12 + ((today.getMonth() + 1) - lastMonth);

        if (monthsDiff < interval) {
          continue;
        }
      }

      // 2. Jika tanggal hari ini sudah mencapai/melewati tanggal billing day
      if (today.getDate() >= sub.billingDay) {
        // S3: billingDay 31 di bulan 30 hari → clamp ke akhir bulan
        const billingDayClamped = Math.min(sub.billingDay, new Date(currentYear, today.getMonth() + 1, 0).getDate());
        const txDate = new Date(currentYear, today.getMonth(), billingDayClamped, 8, 0, 0, 0);

        const newTx: Transaction = {
          amount: sub.amount,
          category: sub.category,
          description: `Langganan ${sub.name}`,
          paymentMethod: sub.paymentMethod,
          source: "manual",
          isFixedExpense: true,
          timestamp: txDate.getTime(),
          aiDetails: {
            activity: "Langganan",
            item: sub.name,
            fundingSource: sub.fundingSource,
            paymentMethodDetail: sub.paymentMethod === PaymentMethod.BNPL ? "PayLater" : (sub.paymentMethod === PaymentMethod.Cash ? "Cash" : "Bank Transfer"),
            merchantChannel: "Subscription"
          }
        };

        // T10: check-then-act ATOMIK — cek otoritatif lastPostedMonth dilakukan di dalam
        // transaksi (baca ulang sub). Dexie menserialkan transaksi rw, sehingga pemanggilan
        // konkuren tidak akan pernah me-post dobel.
        await db.transaction("rw", [db.transactions, db.subscriptions], async () => {
          const freshSub = await db.subscriptions.get(sub.id!);
          if (!freshSub || !Boolean(freshSub.isActive)) return;
          if (freshSub.lastPostedMonth === currentYearMonth) return;
          if (freshSub.lastPostedMonth) {
            const [freshLastYear, freshLastMonth] = freshSub.lastPostedMonth.split("-").map(Number);
            const freshMonthsDiff = (currentYear - freshLastYear) * 12 + ((today.getMonth() + 1) - freshLastMonth);
            if (freshMonthsDiff < (freshSub.billingIntervalMonths || 1)) return;
          }
          await db.transactions.add(newTx);
          await db.subscriptions.update(sub.id!, {
            lastPostedMonth: currentYearMonth
          });
        });
        
        console.log(`[Subscription Auto-Post] Successfully posted sub: ${sub.name} (Amount: ${sub.amount}) for date: ${sub.billingDay}`);
      }
    }
    
    // Sync targets and stages progress after inserting
    await syncStagesProgress();
  } catch (error) {
    console.error("[Subscription Auto-Post] Error processing subscriptions:", error);
  } finally {
    autoSubProcessing = false;
  }
}

// -------------------------------------------------------------
// CRUD: SUBSCRIPTIONS
// -------------------------------------------------------------
export async function addSubscription(sub: Omit<Subscription, "id">): Promise<number> {
  return await db.subscriptions.add(sub as Subscription);
}

export async function updateSubscription(id: number, changes: Partial<Subscription>): Promise<void> {
  await db.subscriptions.update(id, changes);
}

export async function deleteSubscription(id: number): Promise<void> {
  await db.subscriptions.delete(id);
}

// -------------------------------------------------------------
// CRUD: GOALS
// -------------------------------------------------------------
export async function addGoal(goal: Omit<Goal, "id">): Promise<number> {
  return await db.goals.add(goal as Goal);
}

export async function updateGoal(id: number, changes: Partial<Goal>): Promise<void> {
  await db.goals.update(id, changes);
}

export async function deleteGoal(id: number): Promise<void> {
  await db.goals.delete(id);
}

// -------------------------------------------------------------
// MIGRATION: Auto-update existing transaction activities
// -------------------------------------------------------------
export async function migrateExistingTransactionActivities(): Promise<void> {
  try {
    const txs = await db.transactions.toArray();
    let updatedCount = 0;

    for (const tx of txs) {
      if (!tx.id) continue;
      const currentActivity = tx.aiDetails?.activity;
      const merchantCategory = tx.aiDetails?.merchantCategory;
      const isCcPayment = tx.isCcPayment;
      const category = tx.category;

      const isSubscription = tx.aiDetails?.merchantChannel === "Subscription" || tx.isFixedExpense;
      const dynamicActivity = getDynamicActivityFromCategory(merchantCategory, category, isCcPayment, isSubscription);

      // Upgrade if activity was hardcoded "Makan" or "Bayar" when merchantCategory is specific (e.g. Kopi & Cemilan -> Jajan)
      if (currentActivity === "Makan" || currentActivity === "Bayar" || !currentActivity) {
        if (currentActivity !== dynamicActivity) {
          const newAiDetails = {
            ...(tx.aiDetails || {}),
            activity: dynamicActivity,
          };
          await db.transactions.update(tx.id, { aiDetails: newAiDetails });
          updatedCount++;
        }
      }
    }

    if (updatedCount > 0) {
      console.log(`[Auto-Migration] Updated ${updatedCount} transactions with dynamic activity labels.`);
    }
  } catch (err) {
    console.error("[Auto-Migration] Error migrating transaction activities:", err);
  }
}
