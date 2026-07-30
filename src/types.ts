export enum TransactionCategory {
  Kebutuhan = "kebutuhan",
  Keinginan = "keinginan",
  Tetap = "tetap",
  Tabungan = "tabungan"
}

export enum PaymentMethod {
  QRIS = "QRIS",
  EWallet = "e-wallet",
  BNPL = "BNPL",
  Pinjol = "pinjol",
  Cash = "cash",
  Transfer = "transfer"
}

export enum MoneyPersonality {
  Avoider = "Avoider", // Menghindari uang, sering cemas
  Vigilance = "Vigilance", // Hemat berlebih, butuh rasa tenang
  Status = "Status", // Konsumtif untuk status sosial, butuh pencapaian
  Focus = "Focus" // Seimbang dan terarah
}

export type PaymentRuleType = "minimum_payment" | "fixed_installment" | "pay_full";

export interface MinimumPaymentConfig {
  minimumPercentage: number;   // Default 0.05 (5%, relaksasi BI SE BI 14/17/DASP)
  minimumNominal: number;      // Default 50000 (Rp 50.000)
  biRelaxationExpiry?: number; // Default 30 Juni 2026 (epoch ms: 1782777600000)
}

export interface FixedInstallmentConfig {
  installmentNumber?: number;  // Angsuran ke-N (misal: 1)
  totalInstallments?: number;  // Total tenor (misal: 6)
  nextDueSchedule?: number;    // Epoch ms jadwal jatuh tempo berikutnya
}

export interface AccountPaymentRuleConfig {
  paymentRule: PaymentRuleType;
  minimumConfig?: MinimumPaymentConfig;
  installmentConfig?: FixedInstallmentConfig;
}

export type DailyBudgetMode = "flat" | "weekday_weekend" | "custom";

export interface UserProfile {
  id?: string;
  name: string;
  incomeMonthly: number;
  city: string;
  customCityName?: string;
  hasBnplMethod?: boolean;
  maritalStatus: "single" | "married" | "married_with_kids";
  numChildren: number;
  moneyPersonality: MoneyPersonality;
  currencyPreference: string;
  // Custom manual targets if set by user
  customEmergencyTarget?: number;
  isEmergencyEstimasiAwal?: boolean;
  customHousingTarget?: number;
  customChildTarget?: number;
  customRetirementTarget?: number;
  isOnboarded: boolean;
  cycleStartDay?: number; // Billing cycle start date (1-28), default 1
  monthlySavingsContribution?: number; // Custom target savings monthly contribution
  billingCycles?: Record<string, { statementDay: number; dueDay: number }>; // CC/PayLater statement/due config
  staircaseDisplayModeOverride?: "locked_visible" | "locked_collapsed"; // New display mode setting override
  // Fixed monthly expenses (Revisi 4.0)
  fixedRentAmount?: number;      // Biaya kos / sewa (input eksplisit, HANYA kos)
  bufferRatio?: number;          // Buffer untuk biaya semi-tetap (default 0.10)
  preferredPaymentMethods?: string[]; // Custom list of payment methods
  preferredFundingSources?: string[]; // Custom list of funding sources
  avatarUrl?: string;                 // Custom profile picture URL or base64 string
  customAiEndpoint?: string;          // OpenAI-compatible custom AI endpoint (e.g. Ollama, OpenRouter)
  customAiKey?: string;               // Custom AI endpoint API Key
  geminiApiKey?: string;              // Gemini API Key
  customAiModel?: string;             // Custom AI endpoint model name
  aiMode?: "gemini" | "custom" | "local"; // Mode pemrosesan AI/Input
  pinLockEnabled?: boolean;           // Apakah kunci PIN aktif
  pinLockCode?: string;               // Kode PIN (string 4-6 digit)
  pinLength?: number;                 // Panjang PIN (4, 5, atau 6 digit)
  pinSecurityQuestion?: string;       // Pertanyaan keamanan untuk recovery
  pinSecurityAnswer?: string;         // Jawaban (hashed)
  customFundingSources?: { id: string; label: string; category: string }[]; // List of user-created custom funding sources
  dailyBudgetMode?: DailyBudgetMode;   // Mode budget harian ("flat" | "weekday_weekend" | "custom")
  weekdayDailyMax?: number;            // Custom limit Senin-Jumat
  weekendDailyMax?: number;            // Custom limit Sabtu-Minggu
  customDailyMax?: Record<number, number>; // Custom limit per hari (0=Minggu, 1=Senin, ..., 6=Sabtu)
  recalculatedEmergencyNotification?: { oldTarget: number; newTarget: number; cyclesCount: number };
  // Initial stage currents (savings they already have)
  customEmergencyCurrent?: number;
  customHousingCurrent?: number;
  customChildCurrent?: number;
  customRetirementCurrent?: number;
  // Active aggregate debt balance
  existing_debt_balance?: number;
  onboarding_remaining_cash?: number | null;
  onboardedAt?: number;
  lastEvaluatedMonth?: string;
}

export interface Transaction {
  id?: number;
  amount: number;
  category: TransactionCategory;
  subCategory?: "cash" | "investasi"; // For tabungan category (Revisi 3.4)
  investmentType?: "reksadana" | "saham" | "obligasi" | "emas"; // For savings instrument type
  description: string;
  stageLink?: string; // Menyambungkan ke Stage ID jika kategori = tabungan
  goalLink?: number;  // Menyambungkan ke Goal ID jika kategori = tabungan untuk Goal kustom
  timestamp: number; // EPOCH ms
  paymentMethod: PaymentMethod;
  source: "manual" | "ai_parsed";
  isFixedExpense?: boolean; // Exclude from daily pacing limit (Revisi 4.0+)
  isInstallment?: boolean; // Apakah ini pembayaran cicilan bulanan
  tenor?: number; // Jumlah bulan cicilan
  installmentIndex?: number; // Indeks angsuran (misal: 1 untuk Bulan 1/12)
  isCcPayment?: boolean; // Apakah ini pembayaran tagihan CC/PayLater
  paidCardId?: string; // ID Kartu CC/PayLater yang dilunasi
  isBillPayment?: boolean; // Apakah ini pembayaran tagihan utilitas/rutin non-CC (PLN, PDAM, PBB, dll)
  billType?: string; // Jenis tagihan ("pbb", "pdam", "pln", "indihome", "bpjs", dll)
  rawInput?: string; // Input teks mentah jika dari AI
  aiDetails?: {
    activity?: string;    // e.g., "makan", "beli", "nabung"
    item?: string;        // e.g., "nasi padang", "kopi", "reksadana"
    location?: string;    // e.g., "RM Sederhana", "Starbucks", "Bibit"
    explanation?: string; // e.g., "Kategori keinginan karena jajan kopi non-esensial"
    paymentMethodDetail?: string; // e.g., "QRIS", "Cash", "Debit Card", etc.
    fundingSource?: string;       // e.g., "BCA", "GoPay", "Cash Wallet", etc.
    merchantChannel?: string;     // e.g., "Offline Store", "Online Store", etc.
    merchant?: string;            // e.g., "RM Sederhana", "Starbucks", etc.
    merchantCategory?: string;    // e.g., "Makanan Pokok", "Kopi & Cemilan", "Gaya Hidup", etc.
    isBillPayment?: boolean;      // Status tagihan utilitas
    billType?: string;            // Jenis tagihan utilitas
    merchantResolution?: any;     // Metadata resolusi merchant
    _oldFundingSource?: string;   // Migration backup
  };
}

export interface Goal {
  id?: number;
  name: string;              // "Motor baru", "Liburan ke Bali", dll
  targetAmount: number;
  currentAmount: number;
  targetDate?: string;       // YYYY-MM-DD (OPSIONAL)
  subCategory?: "cash" | "investasi";  // preferensi jenis tabungan (opsional)
  fundingSources: {
    cashContribution: number;
    investmentContribution: number;
  };
  status: "active" | "completed";
}

export interface Stage {
  id: string; // 'dana_darurat' | 'tempat_tinggal' | 'dana_anak' | 'dana_pensiun'
  order: number; // 1-4
  name: string;
  targetAmount: number;
  currentAmount: number;
  status: "locked" | "active" | "completed" | "skipped";
  unlockRule: string;
  fundingSources: {
    cashContribution: number;
    investmentContribution: number;
    investmentLinked: boolean;
  };
  isEstimasiAwal?: boolean; // Penanda target estimasi awal untuk recalculate otomatis
}

export interface MacroContext {
  city: string;
  umrLocal: number;
  inflationRate: number;
  avgCostOfLiving: number;
}

export interface LivingCostEstimateCache {
  id: string; // 'current'
  generated_at: number;
  result: {
    narrative: string;
    clusters: any[];
  };
  based_on_transaction_count: number;
}

export interface AiOverride {
  inputText: string;
  overrides: {
    category?: string;
    description?: string;
    paymentMethod?: PaymentMethod;
    stageLink?: string;
    subCategory?: "cash" | "investasi";
    investmentType?: string;
    isFixedExpense?: boolean;
    amount?: number;
  };
  hitCount?: number;
  updatedAt: number;
}

export interface Subscription {
  id?: number;
  name: string;
  amount: number;
  category: TransactionCategory;
  paymentMethod: PaymentMethod;
  fundingSource: string;
  billingDay: number;
  isActive: boolean;
  lastPostedMonth?: string; // Format "YYYY-MM"
  billingIntervalMonths?: number; // 1 = bulanan, 3 = 3 bulanan, 6 = 6 bulanan, 12 = tahunan
}

/** Status per siklus cicilan (P3b). */
export type InstallmentCycleStatus = "pending" | "paid" | "overdue";

export interface InstallmentPlan {
  id?: number;
  cardId: string;            // paidCardId / fundingSource kartu kredit/paylater
  description: string;
  totalAmount: number;
  tenor: number;             // jumlah bulan
  monthlyAmount: number;     // cicilan per bulan
  startDate: number;         // epoch ms (Bulan 1)
  paidCycles: number;        // jumlah siklus sudah dibayar
  status: "active" | "completed" | "settled_early";
  createdAt?: number;
}
