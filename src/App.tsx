import { CC_PAYLATER_IDS, CC_PAYLATER_CONFIG } from "./lib/paymentRegistry";
import { triggerHaptic } from "./lib/haptics";
import React, { useEffect, useState, useRef, useCallback } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, syncStagesProgress, getDashboardStats, INITIAL_STAGES, calculateStageTargets, processAutoSubscriptions, hashPin, getMonthlyInstallmentCommitment, getActiveInstallmentPlans, settleInstallmentEarly, addSubscription, updateSubscription, deleteSubscription, addGoal, updateGoal, deleteGoal } from "./lib/db";
import { addExpense, addInstallmentPlan, addDebtPayment, updateTransaction, deleteTransaction } from "./lib/transactionService";
import { ThemeProvider, useTheme } from "./lib/ThemeContext";
import { UserProfile, Transaction, Stage, TransactionCategory, Goal, MoneyPersonality, PaymentMethod } from "./types";
import StaircaseVisual from "./components/StaircaseVisual";
import CycleProgressRing from "./components/CycleProgressRing";
import PaceBar from "./components/PaceBar";
import ActivityHeatmap from "./components/ActivityHeatmap";
import AITransactionInput from "./components/AITransactionInput";
import StageUnlockModal from "./components/StageUnlockModal";
import Onboarding from "./components/Onboarding";
import TransactionForm from "./components/TransactionForm";
import TransactionList from "./components/TransactionList";
import QuickDepositModal from "./components/QuickDepositModal";
import GoalsTab from "./components/GoalsTab";
import AnalyticsTab from "./components/AnalyticsTab";
import ProfileTab from "./components/ProfileTab";
import EdukasiTab from "./components/EdukasiTab";
import Lenis from "lenis";
import { 
  getCycleInfo, 
  getEffectiveCycle,
  calculateDailyBudget,
  computeDailySpendingSummary, 
  getDueDate,
  getStatusStyle,
  getDailyStatus,
  isSameCycle,
  getCycleStartDate
} from "./lib/dailyBudget";
import { createPortal } from "react-dom";

import { 
  Sparkles, 
  Plus, 
  Home,
  Target,
  HelpCircle, 
  TrendingUp, 
  LogOut, 
  Download, 
  Info, 
  Heart,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Calculator,
  ShieldCheck,
  PiggyBank,
  ShoppingBag,
  User,
  Settings,
  LayoutGrid,
  ArrowLeftRight,
  Wallet,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  FileText,
  Receipt,
  ArrowDownCircle,
  Layers,
  Sun,
  Moon,
  Monitor,
  RefreshCw
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ReportTab } from "./components/ReportTab";
import { ToastProvider, ConfirmDialog, confirmAsync, useToast } from "./components/ui/Toast";
import MigrationAudit from "./components/MigrationAudit";
import { formatIDR } from "./lib/formatters";
import { getMerchantChannelMeta } from "./lib/categoryLabels";

export default function App() {
  const [showAddManual, setShowAddManual] = useState(false);
  const [pinVerified, setPinVerified] = useState(false);
  const [pinAttempts, setPinAttempts] = useState(0);
  const [pinLockedOut, setPinLockedOut] = useState(false);
  const [showPinRecovery, setShowPinRecovery] = useState(false);
  const [pinRecoveryAnswer, setPinRecoveryAnswer] = useState("");
  const [pinRecoveryError, setPinRecoveryError] = useState("");
  const MAX_PIN_ATTEMPTS = 5;
  const avatarBtnRef = useRef<HTMLButtonElement>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalInputTab, setModalInputTab] = useState<"ai" | "manual">("ai");
  const [activeTab, setActiveTab] = useState<"dashboard" | "analisis" | "report" | "goals" | "edukasi" | "profil">("dashboard");
  const [goalsSubTab, setGoalsSubTab] = useState<"target" | "edukasi">("target");
  const [showLimitBreakdown, setShowLimitBreakdown] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [profileSubSection, setProfileSubSection] = useState<"profil" | "expenses" | "targets" | "custom_ai" | "about">("profil");
  
  const [selectedTimestampForAdd, setSelectedTimestampForAdd] = useState<number | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [quickDepositStageId, setQuickDepositStageId] = useState<string | null>(null);
  
  // Install PWA Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);

  // Stage unlock modal state
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [completedStage, setCompletedStage] = useState<Stage | null>(null);
  const [nextStage, setNextStage] = useState<Stage | null>(null);

  // CC/PayLater drawer state
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);

  // Cycle evaluation states
  const [evalData, setEvalData] = useState<{
    cycleKey: string;
    saved: number;
    target: number;
    success: boolean;
    percent: number;
  } | null>(null);
  const [loadingStuck, setLoadingStuck] = useState(false);
  const [loadingError, setLoadingError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(typeof window !== "undefined" ? !navigator.onLine : false);
  const migrationRan = useRef(false);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // One-time migration: clean description existing transaksi (nominal angka + kata kerja "Beli")
  useEffect(() => {
    if (migrationRan.current) return;
    migrationRan.current = true;
    const key = "senrei_migrate_desc_v1";
    if (localStorage.getItem(key)) return;
    (async () => {
      const all = await db.transactions.toArray();
      let changed = 0;
      for (const tx of all) {
        let d = tx.description || "";
        const orig = d;
        d = d.replace(/\b\d{3,}\b/g, "").replace(/\s+/g, " ").trim();
        const verbMatch = d.match(/^(Beli|Makan|Minum|Jajan|Bayar|Nabung|Simpan|Sewa|Kontrak|Nongkrong|Belanja|Topup|Top\s+Up)\s+(.+)/i);
        if (verbMatch) d = verbMatch[2].trim();
        if (d !== orig && d.length > 0) {
          await db.transactions.update(tx.id!, { description: d });
          changed++;
        }
      }
      if (changed > 0) console.log(`Migrasi deskripsi: ${changed} transaksi diperbaiki`);
      localStorage.setItem(key, "1");
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => {
      if (!cancelled) setLoadingStuck(true);
    }, 10000);

    // If db.open() hangs (typical on installed PWA where an old service
    // worker / tab holds the previous DB version and blocks the upgrade),
    // force a reload so the new version can open cleanly.
    const hangGuard = setTimeout(() => {
      if (cancelled) return;
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) =>
          regs.forEach((r) => r.unregister().catch(() => {}))
        ).catch(() => {});
      }
      window.location.reload();
    }, 12000);

    db.open()
      .then(() => {
        clearTimeout(timeout);
        clearTimeout(hangGuard);
        hasLoadedOnce.current = true;
      })
      .catch((err) => {
        clearTimeout(timeout);
        clearTimeout(hangGuard);
        if (!cancelled) setLoadingError(err?.message || String(err));
      });
    return () => { cancelled = true; clearTimeout(timeout); clearTimeout(hangGuard); };
  }, []);

  useEffect(() => {
    if (!hasLoadedOnce.current) {
      const t = setTimeout(() => setLoadingStuck(true), 10000);
      return () => clearTimeout(t);
    }
  }, []);

  // Initialize Lenis for smooth scrolling (wrapped in try/catch for mobile safety)
  useEffect(() => {
    let lenis: any = null;
    try {
      lenis = new Lenis();
      function raf(time: number) {
        lenis.raf(time);
        requestAnimationFrame(raf);
      }
      requestAnimationFrame(raf);
    } catch (e) {
      console.warn("Lenis smooth scroll init failed (non-critical):", e);
    }
    return () => { try { lenis?.destroy(); } catch(_) {} };
  }, []);

  // Track install prompt event for PWA
  useEffect(() => {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBtn(true);
    });

    window.addEventListener("appinstalled", () => {
      setShowInstallBtn(false);
      setDeferredPrompt(null);
    });
  }, []);

  // Fetch data reactively from Dexie IndexedDB
  const profile = useLiveQuery(() => db.userProfile.get("current"));
  const stages = useLiveQuery(() => db.stages.orderBy("order").toArray());
  const transactions = useLiveQuery(() => db.transactions.toArray());
  const goals = useLiveQuery(() => db.goals.toArray()) || [];
  const subscriptions = useLiveQuery(() => db.subscriptions.toArray()) || [];
  const monthlyCommitment = useLiveQuery(() => getMonthlyInstallmentCommitment(), []) || 0;
  const activePlans = useLiveQuery(() => getActiveInstallmentPlans(), []) || [];
  const livingCostCache = useLiveQuery(() => db.livingCostEstimateCache.get("current")) || null;

  // Track whether IndexedDB has loaded at least once.
  // IMPORTANT: Only check `stages !== undefined` — useLiveQuery for an array query
  // returns `undefined` while loading, then resolves to [] or a filled array.
  // `profile` can legitimately be `undefined` even after loading (no profile yet),
  // so using it as a loading indicator causes infinite loading for new users.
  const hasLoadedOnce = useRef(false);
  if (stages !== undefined) {
    hasLoadedOnce.current = true;
  }

  // Trigger auto subscriptions processor when transactions load
  useEffect(() => {
    if (hasLoadedOnce.current) {
      processAutoSubscriptions();
    }
  }, [transactions]);

  // Check and trigger monthly savings cycle evaluation
  useEffect(() => {
    if (!hasLoadedOnce.current || !profile || !transactions || !stages) return;
    if (!profile.onboardedAt) return;

    const today = new Date();
    const startDay = profile.cycleStartDay || 1;
    const onboardedDate = new Date(profile.onboardedAt);
    const currentCycleStart = getCycleStartDate(today, startDay);

    // Only run if onboarding occurred before the current cycle
    if (onboardedDate.getTime() < currentCycleStart.getTime()) {
      const prevCycleEnd = new Date(currentCycleStart.getTime() - 12 * 60 * 60 * 1000);
      const prevCycleStart = getCycleStartDate(prevCycleEnd, startDay);
      const prevCycleKey = `${prevCycleStart.getFullYear()}-${String(prevCycleStart.getMonth() + 1).padStart(2, "0")}`;

      if (profile.lastEvaluatedMonth !== prevCycleKey) {
        const prevCycleStartMs = prevCycleStart.getTime();
        const prevCycleEndMs = currentCycleStart.getTime();

        const prevTransactions = transactions.filter(
          (tx) => tx.timestamp >= prevCycleStartMs && tx.timestamp < prevCycleEndMs
        );

        const savedTabungan = prevTransactions
          .filter((tx) => tx.category === "tabungan")
          .reduce((sum, tx) => sum + tx.amount, 0);

        const targetTabungan = profile.monthlySavingsContribution !== undefined 
          ? profile.monthlySavingsContribution 
          : Math.round(profile.incomeMonthly * 0.2);

        if (targetTabungan > 0) {
          const success = savedTabungan >= targetTabungan;
          const percent = Math.round((savedTabungan / targetTabungan) * 100);
          
          setEvalData({
            cycleKey: prevCycleKey,
            saved: savedTabungan,
            target: targetTabungan,
            success,
            percent,
          });
        }
      }
    }
  }, [profile, transactions, stages]);

  // Background Sync: Recalculate target Dana Darurat if user has >= 2 cycles of transaction data
  useEffect(() => {
    if (!transactions || !profile || !stages || transactions.length === 0) return;

    const danaDaruratStage = stages.find(s => s.id === "dana_darurat");
    if (!danaDaruratStage || !danaDaruratStage.isEstimasiAwal) return; // Hanya recalculate jika target masih estimasi awal (belum diset user)

    // Group Pokok transactions by cycles
    const cycleStartDay = profile.cycleStartDay || 25;
    
    const getCycleKeyLocal = (timestamp: number) => {
      const date = new Date(timestamp);
      let year = date.getFullYear();
      let month = date.getMonth();
      if (date.getDate() < cycleStartDay) {
        month -= 1;
        if (month < 0) {
          month = 11;
          year -= 1;
        }
      }
      return `${month}-${year}`;
    };

    const cyclePokokTotals: Record<string, number> = {};
    transactions.forEach(tx => {
      if (tx.category === "kebutuhan") {
        const key = getCycleKeyLocal(tx.timestamp || Date.now());
        cyclePokokTotals[key] = (cyclePokokTotals[key] || 0) + tx.amount;
      }
    });

    const uniqueCycles = Object.keys(cyclePokokTotals);
    if (uniqueCycles.length >= 2) {
      const totalPokok = Object.values(cyclePokokTotals).reduce((sum, val) => sum + val, 0);
      const avgPokok = totalPokok / uniqueCycles.length;
      const newTarget = Math.round(3 * avgPokok);

      const oldTarget = danaDaruratStage.targetAmount;
      const diffRatio = Math.abs(newTarget - oldTarget) / Math.max(oldTarget, 1);

      if (diffRatio >= 0.20) {
        (async () => {
          // Update IndexedDB stages table
          await db.stages.update("dana_darurat", {
            targetAmount: newTarget,
            isEstimasiAwal: false // Marked as recalculated!
          });
          // Save notification to profile
          await db.userProfile.update("current", {
            recalculatedEmergencyNotification: {
              oldTarget,
              newTarget,
              cyclesCount: uniqueCycles.length
            }
          } as any);
          console.log(`Dana Darurat recalculated from ${oldTarget} to ${newTarget} based on ${uniqueCycles.length} cycles.`);
        })();
      }
    }
  }, [transactions, stages, profile]);

  // Watch for completed stages to trigger the celebration modal!
  // We compare previous currentAmounts to see if a stage just got completed
  const [previousStagesState, setPreviousStagesState] = useState<Record<string, "locked" | "active" | "completed" | "skipped">>({});
  
  useEffect(() => {
    if (!stages || stages.length === 0) return;

    // Build current state map
    const currentStateMap: Record<string, "locked" | "active" | "completed" | "skipped"> = {};
    stages.forEach((s) => {
      currentStateMap[s.id] = s.status;
    });

    // Check if the states are actually different from the previous state
    const isDifferent = Object.keys(currentStateMap).some(
      (key) => currentStateMap[key] !== previousStagesState[key]
    );

    if (isDifferent) {
      // Check if any stage transitioned to "completed" from "active" or "locked"
      if (Object.keys(previousStagesState).length > 0) {
        stages.forEach((s) => {
          const prevStatus = previousStagesState[s.id];
          if (s.status === "completed" && prevStatus && prevStatus !== "completed") {
            // Yay! Celebrations!
            const nextStg = stages.find((stg) => stg.order === s.order + 1) || null;
            
            setCompletedStage(s);
            setNextStage(nextStg);
            setUnlockModalOpen(true);
          }
        });
      }
      setPreviousStagesState(currentStateMap);
    }
  }, [stages, previousStagesState]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User response to install prompt: ${outcome}`);
    setShowInstallBtn(false);
    setDeferredPrompt(null);
  };

  const handleOnboardingComplete = async (newProfile: UserProfile) => {
    try {
      await db.open();
      await db.userProfile.put({ ...newProfile, id: "current" });

      // Seed and calculate default targets for stages
      const targets = calculateStageTargets(newProfile);
      const stageUpdates: Stage[] = INITIAL_STAGES.map((stg) => {
        const target = targets[stg.id] || 0;
        let status: "locked" | "active" | "completed" | "skipped" = "locked";

        if (stg.id === "dana_darurat") {
          status = "active"; // Start at level 1
        }
        return {
          id: stg.id,
          order: stg.order,
          name: stg.name as any,
          targetAmount: target,
          currentAmount: 0,
          status,
          unlockRule: stg.unlockRule,
          fundingSources: {
            cashContribution: 0,
            investmentContribution: 0,
            investmentLinked: false,
          },
          isEstimasiAwal: stg.id === "dana_darurat" ? newProfile.isEmergencyEstimasiAwal : undefined,
        };
      });

      await db.stages.bulkPut(stageUpdates);
      await syncStagesProgress();
    } catch (err) {
      console.error("handleOnboardingComplete failed:", err);
      // Still persist the profile so the app can proceed to the dashboard.
      try {
        await db.userProfile.put({ ...newProfile, id: "current" });
      } catch (e2) {
        console.error("Fallback profile save also failed:", e2);
      }
      throw err;
    }
  };

  const handleAddTransaction = async (txData: {
    id?: number;
    amount: number;
    category: TransactionCategory;
    description: string;
    paymentMethod: any;
    stageLink?: string;
    goalLink?: number;
    subCategory?: any;
    investmentType?: any;
    isFixedExpense?: boolean;
    isInstallment?: boolean;
    tenor?: number;
    isCcPayment?: boolean;
    paidCardId?: string;
    source?: "manual" | "ai_parsed";
    rawInput?: string;
    aiDetails?: any;
    timestamp?: number;
  }) => {
    // P3a: dispatch ke handler terpisah (expense / cicilan / debt payment)
    if (txData.id !== undefined) {
      const updatedTx = {
        ...txData,
        id: txData.id,
        timestamp: txData.timestamp || Date.now(),
        source: txData.source || "manual",
      } as Transaction;
      await updateTransaction(updatedTx);
    } else if (txData.isCcPayment) {
      await addDebtPayment(txData);
    } else if (txData.isInstallment && (txData.tenor || 1) > 1) {
      await addInstallmentPlan(txData);
    } else {
      await addExpense(txData);
    }

    setShowAddManual(false);
    setShowAddModal(false);
    setEditingTransaction(null);
    setSelectedTimestampForAdd(null);
  };

  const handleAiParsedResult = (parsedTx: any) => {
    setEditingTransaction({
      ...parsedTx,
      source: "ai_parsed"
    });
    setModalInputTab("manual");
  };

  const handleCloseEval = async (adjustSavingsRate?: number) => {
    if (!profile || !evalData) return;
    
    const updates: Partial<UserProfile> = {
      lastEvaluatedMonth: evalData.cycleKey
    };
    
    if (adjustSavingsRate !== undefined) {
      updates.monthlySavingsContribution = Math.round(profile.incomeMonthly * adjustSavingsRate);
    }
    
    await db.userProfile.update("current", updates);
    setEvalData(null);
  };

  const handleTriggerQuickDeposit = (stageId: string) => {
    setQuickDepositStageId(stageId);
  };

  const handleQuickDepositComplete = async () => {
    await syncStagesProgress();
    setQuickDepositStageId(null);
  };

  const handleDeleteTransaction = async (id: number) => {
    await deleteTransaction(id);
  };

  const handleUpdateTransaction = async (updatedTx: Transaction) => {
    await updateTransaction(updatedTx);
  };

  const handleToggleDisplayMode = async (mode: "locked_visible" | "locked_collapsed") => {
    if (profile) {
      await db.userProfile.put({ ...profile, staircaseDisplayModeOverride: mode });
    }
  };

  const handleResetApp = async () => {
    if (await confirmAsync("Apakah kamu yakin ingin mengulang seluruh profil & data keuangan dari awal? Tindakan ini tidak bisa dibatalkan.")) {
      await db.transactions.clear();
      await db.stages.clear();
      await db.userProfile.clear();
      setPreviousStagesState({});
    }
  };

  const handleHardReset = async () => {
    if (await confirmAsync("Hapus seluruh database & cache? Ini akan mengulang aplikasi dari awal.")) {
      await db.delete();
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        for (const r of regs) await r.unregister();
      }
      caches.keys().then((keys) => keys.forEach((k) => caches.delete(k)));
      window.location.reload();
    }
  };

  // Show loading splash while IndexedDB is resolving (prevents blank screen)
  if (!hasLoadedOnce.current) {
    return (
      <div className="w-full max-w-md mx-auto h-screen bg-[var(--bg)] flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-4">
          <img src="/icons/icon-192.png" alt="Senrei" className="h-16 w-16 rounded-3xl shadow-sm shrink-0" />
          <div className="text-center">
            <p className="text-sm font-bold text-[var(--text-primary)]">Senrei</p>
            <p className="text-xs text-[var(--text-muted)] mt-1">{loadingStuck ? (loadingError ? `Error: ${loadingError}` : "Gagal memuat database.") : "Memuat data..."}</p>
          </div>
          {loadingStuck ? (
            <div className="flex flex-col items-center gap-2 mt-4">
              <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl bg-[var(--accent)] text-white text-xs font-bold cursor-pointer">Refresh Halaman</button>
              <button onClick={handleHardReset} className="px-4 py-2 rounded-xl bg-[var(--danger-text)] text-white text-xs font-bold cursor-pointer">Reset Database & Cache</button>
            </div>
          ) : (
            <div className="flex gap-1.5 mt-2">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)] animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          )}
        </div>
      </div>
    );
  }

  // Only show Onboarding screen if DB loading has finished AND profile is confirmed not onboarded
  if (hasLoadedOnce.current && (!profile || (!profile.onboardedAt && !(profile as any).isOnboarded))) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  // If profile is still resolving from IndexedDB query after initial load, render clean loading spinner
  if (!profile) {
    return (
      <div className="w-full max-w-md mx-auto h-screen bg-[var(--bg)] flex items-center justify-center text-[var(--text-primary)] font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
          <span className="text-xs font-mono text-[var(--text-muted)]">Memuat profil...</span>
        </div>
      </div>
    );
  }

  // If PIN lock is enabled and not yet verified in this session, show the PIN Gate screen
  if (profile.pinLockEnabled && profile.pinLockCode && !pinVerified) {
    if (pinLockedOut) {
      return (
        <div className="w-full max-w-md mx-auto h-screen bg-[var(--bg)] flex flex-col items-center justify-center text-[var(--text-primary)] font-sans p-6 shadow-2xl relative border-x border-[var(--border)] overflow-hidden">
          <div className="absolute top-1/4 left-1/4 right-1/4 h-60 bg-[rgba(var(--glow),0.04)] rounded-full filter blur-[100px] pointer-events-none -z-10" />
          <div className="w-full space-y-6 text-center max-w-[280px]">
            <div className="h-16 w-16 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-3xl flex items-center justify-center mx-auto">
              <Lock className="h-7 w-7 text-[var(--danger-text)]" />
            </div>
            <h1 className="text-lg font-black tracking-tight text-[var(--danger-text)]">PIN Terkunci</h1>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              Terlalu banyak percobaan gagal. Demi keamanan, aplikasi dikunci.
            </p>
            <button
              onClick={() => {
                if (window.confirm("Reset akan menghapus SEMUA data dan PIN. Lanjutkan?")) {
                  db.delete().then(() => window.location.reload());
                }
              }}
              className="w-full bg-[var(--danger-text)] hover:opacity-90 text-white font-black py-3 rounded-xl text-sm transition-all cursor-pointer"
            >
              Reset & Hapus Data
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="w-full max-w-md mx-auto h-screen bg-[var(--bg)] flex flex-col items-center justify-center text-[var(--text-primary)] font-sans p-6 shadow-2xl relative border-x border-[var(--border)] overflow-hidden">
        {/* Glow */}
        <div className="absolute top-1/4 left-1/4 right-1/4 h-60 bg-[rgba(var(--glow),0.04)] rounded-full filter blur-[100px] pointer-events-none -z-10" />

        <div className="w-full space-y-8 text-center max-w-[280px]">
          <div className="flex flex-col items-center gap-3">
            <div className="h-16 w-16 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-3xl flex items-center justify-center shadow-sm animate-pulse">
              <Lock className="h-7 w-7 text-[var(--accent)]" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-[var(--text-primary)] mt-2">Aplikasi Terkunci</h1>
              <p className="text-xs text-[var(--text-secondary)] mt-1">Masukkan PIN untuk mengakses Senrei</p>
            </div>
          </div>

          {!showPinRecovery ? (
            <div className="space-y-4">
              <input
                type="password"
                maxLength={6}
                pattern="[0-9]*"
                inputMode="numeric"
                autoFocus
                placeholder="Masukkan PIN"
                className="w-full text-center text-2xl tracking-[0.75em] rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-emerald-850 font-mono shadow-sm"
                onChange={async (e) => {
                  const val = e.target.value.replace(/[^0-9]/g, "");
                  if (val.length === 4 || val.length === 6) {
                    const hashed = await hashPin(val);
                    if (hashed === profile.pinLockCode) {
                      setPinVerified(true);
                      setPinAttempts(0);
                    } else {
                      const newAttempts = pinAttempts + 1;
                      setPinAttempts(newAttempts);
                      if (newAttempts >= MAX_PIN_ATTEMPTS) {
                        setPinLockedOut(true);
                      } else {
                        alert(`PIN Salah! Sisa percobaan: ${MAX_PIN_ATTEMPTS - newAttempts}`);
                      }
                      e.target.value = "";
                      e.target.blur();
                      setTimeout(() => e.target.focus(), 50);
                    }
                  }
                }}
              />
              {pinAttempts > 0 && (
                <p className="text-[10px] text-[var(--warning-text)] font-semibold">
                  Sisa percobaan: {MAX_PIN_ATTEMPTS - pinAttempts}
                </p>
              )}
              {profile.pinSecurityQuestion && (
                <button
                  onClick={() => { setShowPinRecovery(true); setPinRecoveryAnswer(""); setPinRecoveryError(""); }}
                  className="text-[10px] text-[var(--text-muted)] hover:text-[var(--accent)] underline underline-offset-2 transition-colors cursor-pointer"
                >
                  Lupa PIN?
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {profile.pinSecurityQuestion}
              </p>
              <input
                type="text"
                placeholder="Jawaban Anda"
                value={pinRecoveryAnswer}
                onChange={(e) => setPinRecoveryAnswer(e.target.value)}
                className="w-full text-sm rounded-2xl bg-[var(--card)] border border-[var(--border)] p-3 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-emerald-850 text-center"
              />
              {pinRecoveryError && (
                <p className="text-[10px] text-[var(--danger-text)] font-semibold">{pinRecoveryError}</p>
              )}
              <div className="flex gap-2">
                <button
                  onClick={() => setShowPinRecovery(false)}
                  className="flex-1 bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--border)] text-[var(--text-secondary)] font-black py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={async () => {
                    if (!pinRecoveryAnswer.trim()) { setPinRecoveryError("Isi jawaban terlebih dahulu."); return; }
                    const hashed = await hashPin(pinRecoveryAnswer.toLowerCase().trim());
                    if (hashed === profile.pinSecurityAnswer) {
                      // Correct answer — unlock + clear PIN for them to set new one
                      const updated = { ...profile, pinLockEnabled: false, pinLockCode: undefined, pinSecurityQuestion: undefined, pinSecurityAnswer: undefined };
                      await db.userProfile.put(updated);
                      setPinVerified(true);
                      setPinAttempts(0);
                      setShowPinRecovery(false);
                    } else {
                      setPinRecoveryError("Jawaban salah. Silakan coba lagi.");
                    }
                  }}
                  className="flex-1 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-black py-2.5 rounded-xl text-xs transition-all cursor-pointer"
                >
                  Verifikasi
                </button>
              </div>
            </div>
          )}
          <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
            Data Anda disimpan secara privat di penyimpanan lokal browser Anda.
          </p>
        </div>
      </div>
    );
  }

  // Filter out skipped stages and remap sequential order for display layer
  const visibleStages = (stages || [])
    .filter((s) => s.status !== "skipped")
    .map((s, idx) => ({
      ...s,
      order: idx + 1
    }));

  // Active Stage Helper
  const activeStage = visibleStages.find((s) => s.status === "active") || visibleStages[0];

  // Calculate dynamic dashboard stats based on database query
  const today = new Date();
  const startDay = profile?.cycleStartDay || 1;
  const cycleInfo = getCycleInfo(today, startDay);
  const cycleDay = cycleInfo.cycleDay;
  const totalDaysInMonth = cycleInfo.totalDays;

  // Partial First Cycle logic detection
  let isFirstCyclePartial = false;
  let isFirstCyclePartialSkipped = false;
  let onboardingRemainingCash: number | null = null;
  let onboardingCycleDay = 1;
  let trackedDay = cycleDay;
  let trackedLength = totalDaysInMonth;

  if (profile && profile.onboardedAt) {
    const onboardedDate = new Date(profile.onboardedAt);
    if (isSameCycle(today, onboardedDate, startDay)) {
      const onboardedCycleInfo = getCycleInfo(onboardedDate, startDay);
      if (onboardedCycleInfo.cycleDay > 1) {
        if (profile.onboarding_remaining_cash !== undefined && profile.onboarding_remaining_cash !== null) {
          isFirstCyclePartial = true;
          onboardingRemainingCash = profile.onboarding_remaining_cash;
          onboardingCycleDay = onboardedCycleInfo.cycleDay;
          
          // tracked_day (hari sejak onboarding, mulai dari 1)
          const diffTime = today.getTime() - onboardedDate.getTime();
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
          trackedDay = Math.max(1, diffDays + 1);
          
          // tracked_length = effective_length = cycle_length - cycle_day + 1
          trackedLength = totalDaysInMonth - onboardingCycleDay + 1;
          trackedDay = Math.min(trackedDay, trackedLength);
        } else {
          isFirstCyclePartialSkipped = true;
        }
      }
    }
  }

  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();

  let cycleStartMonth = day >= startDay ? month : month - 1;
  let cycleStartYear = year;
  if (cycleStartMonth < 0) {
    cycleStartMonth = 11;
    cycleStartYear--;
  }
  const clampedStartDay = Math.min(startDay, new Date(cycleStartYear, cycleStartMonth + 1, 0).getDate());
  const cycleStart = new Date(cycleStartYear, cycleStartMonth, clampedStartDay, 0, 0, 0, 0);
  const cycleStartTime = cycleStart.getTime();

  let spentKebutuhan = 0;
  let spentKeinginan = 0;
  let savedTabungan = 0;
  let spentTetap = 0;
  let bufferSpent = 0; // uang yg KELUAR dari buffer (langganan/kos/listrik manual Tetap)

  // Kos/sewa (fixedRentAmount) dipotong dari daily budget via calculateDailyBudget.
  // Untuk badge "Terpotong biaya tetap" di PaceBar.
  const fixedExpenses = profile?.fixedRentAmount || 0;

  // GUNAKAN getEffectiveCycle biar KONSISTEN dengan AnalyticsTab (harus sebelum loop)
  const eff = getEffectiveCycle(profile, today);
  const cycleBudget = eff.cycleBudget;

  (transactions || []).forEach((tx) => {
    // Only query transactions in the active cycle up to now
    // If it's a partial first cycle, only count transactions since onboarding completed
    const cycleStartConstraint = eff.isPartial ? (profile?.onboardedAt || cycleStartTime) : cycleStartTime;
    if (tx.timestamp >= cycleStartConstraint && tx.timestamp <= today.getTime()) {
      const isCardFunding = CC_PAYLATER_IDS.includes(tx.aiDetails?.fundingSource || "");
      const isCcOrPaylater = tx.paymentMethod === PaymentMethod.BNPL || 
                             tx.aiDetails?.paymentMethodDetail === "Credit Card" || 
                             tx.aiDetails?.paymentMethodDetail === "PayLater" ||
                             isCardFunding;

      // CC/PL non-cicilan TETAP masuk kategori (akrual hari itu), cicilan juga.
      // isFixedExpense (kos/listrik/langganan) -> reflektif ke spentTetap, gak potong Pokok/Jajan.
      // DAN potong buffer (karena buffer khusus biaya tetap esensial).
      if (tx.isFixedExpense) {
        spentTetap += tx.amount;
        bufferSpent += tx.amount;
      } else {
        if (tx.category === "kebutuhan") spentKebutuhan += tx.amount;
        else if (tx.category === "keinginan") spentKeinginan += tx.amount;
      }
      if (tx.category === "tabungan") savedTabungan += tx.amount;
    }
  });

  // Model 50/30/20 DINAMIS dari BUDGET BERSIH (setelah kos + buffer dikurangi).
  // Tabungan % = slider user (monthlySavingsContribution). Pokok/Jajan proporsional
  // (rasio 50:30) dari sisa (100% - tabungan%).
  const grossBasis = isFirstCyclePartial && onboardingRemainingCash !== null
    ? (onboardingRemainingCash || 0)
    : (profile?.incomeMonthly || 0);
  const kosForCalc = isFirstCyclePartial && onboardingRemainingCash !== null
    ? 0 // partial: kos udah lewat, gak dikurang lagi
    : (profile?.fixedRentAmount || 0);

  // Tabungan % dari slider (monthlySavingsContribution = NOMINAL, bukan %).
  // Konversi: nominal / incomeMonthly PENUH (bukan sisa partial). Default 20%.
  const incomeForPct = (profile?.incomeMonthly || 1);
  const tabunganPct = (profile?.monthlySavingsContribution !== undefined && profile.monthlySavingsContribution > 0)
    ? Math.min(1, profile.monthlySavingsContribution / incomeForPct)
    : 0.20;

  const budgetBersih = Math.max(0, grossBasis - kosForCalc - eff.bufferAmount);
  const allocatedTabungan = Math.round(budgetBersih * tabunganPct);

  // Sisa setelah tabungan → Pokok 50/80, Jajan 30/80 (proporsional)
  const sisaUntukKebutuhan = Math.max(0, budgetBersih - allocatedTabungan);
  const allocatedKebutuhan = Math.round(sisaUntukKebutuhan * (50 / 80));
  const allocatedKeinginan = Math.round(sisaUntukKebutuhan * (30 / 80));

  const dailyBudget = eff.dailyMax;

  // cycleBasis = budget bersih (SUDAH dikurangi buffer & kos, yang terpisah).
  // Biar Pokok/Jajan/Tabungan = 100% persis sesuai slider (50/30/20 dinamis).
  const cycleBasis = Math.max(1, budgetBersih);

  const categoriesData = {
    kebutuhan: { spent: spentKebutuhan, allocated: allocatedKebutuhan, label: "Kebutuhan" },
    keinginan: { spent: spentKeinginan, allocated: allocatedKeinginan, label: "Keinginan" },
    tabungan: { 
      spent: savedTabungan, 
      allocated: allocatedTabungan, 
      label: "Tabungan",
      activeStageName: activeStage?.name.split(" (")[0] || "Dana Darurat"
    }
  };


  return (
    <ThemeProvider>
    <ToastProvider>
      <ConfirmDialog />
      {typeof window !== "undefined" && window.location.hash === "#migration" && <MigrationAudit />}
    <div className="w-full max-w-md mx-auto h-screen bg-[var(--bg)] flex flex-col justify-between text-[var(--text-primary)] font-sans shadow-2xl relative border-x border-[var(--border)] overflow-hidden">
      
      {/* BACKGROUND GLOW ACCENTS */}
      <div className="absolute top-0 left-1/4 right-1/4 h-80 bg-[rgba(var(--glow),0.04)] rounded-full filter blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-40 left-1/3 right-1/3 h-80 bg-[rgba(var(--glow),0.04)] rounded-full filter blur-[100px] pointer-events-none -z-10" />

      {/* STICKY HEADER */}
      <header className="sticky top-0 z-40 bg-[var(--bg)]/85 backdrop-blur-md border-b border-[var(--border)] p-4 flex items-center justify-between">
        <div>
          {activeTab === "profil" ? (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-[var(--text-secondary)] font-mono leading-none">PENGATURAN</span>
                <h2 className="font-display text-sm font-black text-[var(--text-primary)] tracking-tight mt-0.5">
                  Profil & Pengaturan
                </h2>
              </div>
            </div>
          ) : activeTab === "analisis" ? (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-[var(--text-secondary)] font-mono leading-none">ANALISIS</span>
                <h2 className="font-display text-sm font-black text-[var(--text-primary)] tracking-tight mt-0.5">
                  Analisis Arus Kas
                </h2>
              </div>
            </div>
          ) : activeTab === "goals" ? (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-[var(--text-secondary)] font-mono leading-none">TARGET FINANSIAL</span>
                <h2 className="font-display text-sm font-black text-[var(--text-primary)] tracking-tight mt-0.5">
                  Tangga Sustainment
                </h2>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-[var(--text-primary)] leading-none">
                  {(() => {
                    const hour = new Date().getHours();
                    let timeGreet = "Halo";
                    if (hour < 11) timeGreet = "Pagi";
                    else if (hour < 15) timeGreet = "Siang";
                    else if (hour < 18) timeGreet = "Sore";
                    else timeGreet = "Malam";
                    return `${timeGreet}, ${profile.name}! ☀️`;
                  })()}
                </span>
                <span className="text-[10px] text-[var(--text-secondary)] font-medium mt-1">
                  {new Intl.DateTimeFormat("id-ID", {
                    weekday: "long",
                    day: "numeric",
                    month: "long"
                  }).format(new Date())}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Action icons / Profile & Settings / Reset button */}
        <div className="flex items-center gap-2 relative">
          {showInstallBtn && (
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1.5 text-[10px] font-mono font-bold bg-[var(--accent)] text-white px-2.5 py-1 rounded-full border border-[var(--accent)] active:scale-95 transition-all cursor-pointer"
            >
              <Download className="h-3 w-3" /> PWA
            </button>
          )}

          {/* USER AVATAR BUTTON */}
          <button
            onClick={() => window.location.reload()}
            className="h-9 w-9 rounded-full bg-[var(--tab-bar)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] active:scale-90 transition-all cursor-pointer shrink-0"
            title="Refresh data (iOS PWA)"
            aria-label="Refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            ref={avatarBtnRef}
            onClick={() => setShowUserMenu((prev) => !prev)}
            className="flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
            aria-label="Menu pengguna"
            aria-haspopup="menu"
            aria-expanded={showUserMenu}
          >
            <div className="relative">
              <img 
                src={profile.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"} 
                alt="User Avatar" 
                className={`h-9 w-9 rounded-full object-cover border-2 aspect-square shrink-0 transition-all duration-300 ${
                  showUserMenu || activeTab === "profil"
                    ? "border-[var(--accent)] shadow-sm"
                    : "border-[var(--border)] hover:border-[var(--accent)]/50"
                }`}
                referrerPolicy="no-referrer"
              />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[var(--accent)] border-2 border-[var(--bg)]"></span>
            </div>
          </button>

          {/* BACKDROP FOR DROPDOWN CLOSE */}
          {/* BACKDROP FOR DROPDOWN CLOSE */}
          {showUserMenu && (
            <div 
              className="fixed inset-0 z-40 bg-transparent" 
              onClick={() => setShowUserMenu(false)} 
            />
          )}

          {/* DROPDOWN MENU via portal */}
          <AnimatePresence>
          {showUserMenu && (
            <UserMenuDropdown
              profile={profile}
              activeTab={activeTab}
              profileSubSection={profileSubSection}
              setActiveTab={setActiveTab}
              setProfileSubSection={setProfileSubSection}
              setShowUserMenu={setShowUserMenu}
              handleResetApp={handleResetApp}
              avatarBtnRef={avatarBtnRef}
            />
          )}
          </AnimatePresence>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main className="max-w-md mx-auto px-4 pt-4 pb-28 space-y-4 relative min-h-[calc(100vh-4rem)]">
        {/* OFFLINE STATUS BANNER */}
        {isOffline && (
          <div className="mb-4 px-4 py-2.5 rounded-2xl bg-[var(--warning-text)]/10 border border-[var(--border)] text-[var(--warning-text)] text-xs font-semibold flex items-center justify-between shadow-xs animate-fadeIn">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[var(--warning-text)] animate-ping" />
              ⚡ Mode Luring — Transaksi Tetap Tersimpan di HP
            </span>
            <span className="text-[10px] font-mono opacity-80">OFFLINE</span>
          </div>
        )}

        <AnimatePresence mode="wait">
        {activeTab === "dashboard" && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
          >
            {/* 1. SPENDING TODAY (TOP SECTION) - REDESIGNED */}
            {(() => {
              const summary = computeDailySpendingSummary(
                profile.incomeMonthly,
                totalDaysInMonth,
                transactions || [],
                today,
                profile.fixedRentAmount || 0,
                profile.monthlySavingsContribution,
                profile.bufferRatio ?? 0.10,
                onboardingRemainingCash,
                onboardingCycleDay,
                isFirstCyclePartial
              );

              const spentToday = summary.spentToday;
              const paceToday = summary.paceToday;
              const dailyMax = summary.dailyMax;
              const statusText = summary.status;
              const spentKebutuhanToday = summary.spentKebutuhanToday;
              const spentKeinginanToday = summary.spentKeinginanToday;
              const spentTetapToday = summary.spentTetapToday;

              const style = getStatusStyle(statusText);
              const badgeColorClass = `${style.textClass} ${style.bgClass}`;

              const pctOfDaily = dailyMax > 0 ? Math.min(Math.round((paceToday / dailyMax) * 100), 100) : 0;

              return (
                <div className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm relative overflow-hidden animate-fadeIn space-y-4">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-[var(--text-secondary)] font-mono">⚡ Sekilas Hari Ini</span>
                  </div>

                  {/* Warning badge if partial cycle skipped */}
                  {isFirstCyclePartialSkipped && (
                    <div className="p-2 bg-[var(--warning-text)]/10 border border-[var(--border)] text-[var(--warning-text)] text-[10px] font-medium rounded-xl flex items-center gap-1.5 animate-fadeIn">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warning-text)]" />
                      <span>Estimasi dari gaji penuh, mungkin lebih longgar dari sisa aktual kamu.</span>
                    </div>
                  )}

                  {isFirstCyclePartial && onboardingRemainingCash !== null && (
                    <div className="p-2.5 bg-[var(--accent-light)] border border-[var(--accent)]/20 text-[var(--accent)] text-[10px] font-semibold rounded-xl flex items-start gap-1.5 animate-fadeIn">
                      <Info className="h-3.5 w-3.5 shrink-0 text-[var(--accent)] mt-0.5" />
                      <div>
                        <span className="block font-bold">Siklus Pertama (Parsial) Aktif ⚡</span>
                        <span className="font-medium text-[var(--text-primary)] block mt-0.5 leading-relaxed">
                          Jatah harian dihitung dari sisa uangmu (<strong>{formatIDR(onboardingRemainingCash)}</strong>) dikurangi jatah tabungan, lalu dibagi rata untuk sisa <strong>{trackedLength} hari</strong> hingga tanggal gajian berikutnya.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Main Display: Pengeluaran Hari Ini & Status Badge */}
                  <div className="flex items-end justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[9px] uppercase font-bold tracking-widest text-[var(--text-muted)] font-mono block">TOTAL PENGELUARAN HARI INI</span>
                      <h3 className="font-display text-3xl font-black tracking-tight text-[var(--text-primary)]">
                        {formatIDR(spentToday)}
                      </h3>
                    </div>
                    <div className={`px-2.5 py-1 rounded-full border text-[10px] font-bold tracking-wider shrink-0 uppercase ${badgeColorClass}`}>
                      {statusText}
                    </div>
                  </div>

                  {/* Daily Limit & Progress Bar */}
                  <div className="space-y-2 pt-2">
                    <div className="flex justify-between text-[11px] font-medium text-[var(--text-secondary)]">
                      <span>Budget Pacing: <strong className="text-[var(--text-primary)] font-mono font-bold">{formatIDR(paceToday)}</strong> / {formatIDR(dailyMax)}</span>
                      <span className="font-mono text-[var(--text-secondary)]">{pctOfDaily}% terpakai</span>
                    </div>
                    <div className="w-full h-2 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]">
                      <div 
                        className={`h-full rounded-full transition-all duration-550 ${
                          paceToday > dailyMax ? "bg-[var(--danger-text)]" : paceToday > dailyMax * 0.75 ? "bg-[var(--warning-text)]" : "bg-[var(--accent)]"
                        }`}
                        style={{ width: `${Math.min(pctOfDaily, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Spend ledger: Direct vs CC/PayLater */}
                  <div className="space-y-1.5 pt-1 text-[11px] font-mono">
                    <div className="flex items-center justify-between pl-1">
                      <span className="text-[var(--text-secondary)]">Cash / QRIS / Transfer</span>
                      <span className="text-emerald-600 font-bold">{formatIDR(summary.directToday)}</span>
                    </div>
                    <div className="flex items-center justify-between pl-1">
                      <span className="text-[var(--text-secondary)]">Credit Card / PayLater</span>
                      <span className="text-blue-600 font-bold">{formatIDR(summary.ccPaylaterToday)}</span>
                    </div>
                    {activePlans.length > 0 && (() => {
                      let commit = 0;
                      for (const p of activePlans) commit += (p.monthlyAmount || 0);
                      return (
                        <div className="flex items-center justify-between pt-1.5 border-t border-[var(--border-light)]">
                          <span className="text-[var(--text-muted)] uppercase tracking-wider text-[9px] font-bold">Monthly Commitment</span>
                          <span className="text-[var(--text-secondary)] font-bold">{formatIDR(commit)} ({activePlans.length})</span>
                        </div>
                      );
                    })()}

                    {/* Passive reminder: sisihkan untuk Tetap (from LivingCostEstimate, NO formula change */}
                    {(() => {
                      const clusters = livingCostCache?.result?.clusters;
                      if (!Array.isArray(clusters) || clusters.length === 0) return null;
                      let top = clusters[0];
                      for (const c of clusters) {
                        if ((c.avg || c.averageAmount || 0) > (top.avg || top.averageAmount || 0)) top = c;
                      }
                      const avg = top.avg || top.averageAmount || 0;
                      if (avg <= 0) return null;
                      return (
                        <div className="flex items-center gap-1.5 pt-1.5 border-t border-[var(--border-light)] text-[9px] text-[var(--text-muted)]">
                          <Info className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                          <span>Sisihkan ~{formatIDR(avg)}/bln untuk <strong className="font-semibold">{top.name}</strong></span>
                        </div>
                      );
                    })()}
                  </div>

                  {/* 2-col mini breakdown */}
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--border-light)] text-[10px]">
                    {/* Pokok */}
                    <div className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)] font-bold uppercase tracking-wider text-[8px] font-mono">
                        <Wallet className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                        <span>Pokok</span>
                      </div>
                      <p className="font-mono text-sm font-black text-[var(--text-primary)]">
                        {formatIDR(spentKebutuhanToday)}
                      </p>
                    </div>

                    {/* Jajan */}
                    <div className="p-2.5 rounded-xl bg-[var(--bg)]/80 border border-[var(--border)] flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 text-[var(--text-secondary)] font-bold uppercase tracking-wider text-[8px] font-mono">
                        <ShoppingBag className="h-3.5 w-3.5 text-[var(--warning-text)] shrink-0" />
                        <span>Jajan</span>
                      </div>
                      <p className="font-mono text-sm font-black text-[var(--text-primary)]">
                        {formatIDR(spentKeinginanToday)}
                      </p>
                    </div>

                    {/* Tetap (Row 3, spans 2 columns) */}
                    {spentTetapToday > 0 && (
                      <div className="col-span-2 p-2.5 rounded-xl bg-[var(--card)]/50 border border-[var(--border)]/50 flex items-center justify-between text-[var(--text-secondary)]">
                        <div className="flex items-center gap-1.5 text-[var(--text-muted)] font-bold uppercase tracking-wider text-[8px] font-mono">
                          <FileText className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                          <span>Pengeluaran Tetap</span>
                        </div>
                        <p className="font-mono text-xs font-bold text-[var(--text-secondary)]">
                          {formatIDR(spentTetapToday)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* 2. ACTIVE PRIORITY STAGE */}
            {activeStage && (
              <div className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm space-y-4 animate-fadeIn" style={{ animationDelay: "50ms" }}>
                <div className="flex items-start justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-[var(--accent)] font-mono">Tahap Prioritas Aktif (Level {activeStage.order})</span>
                    <h3 className="font-display text-lg font-black tracking-tight text-[var(--text-primary)] flex items-center gap-2">
                      <PiggyBank className="h-4.5 w-4.5 text-[var(--accent)]" />
                      {activeStage.name.split(" (")[0]}
                    </h3>
                  </div>
                  <div className="h-9 w-9 rounded-full bg-[var(--accent-light)] text-[var(--accent)] border border-[var(--accent)]/20 flex items-center justify-center text-xs font-mono font-bold">
                    {Math.min(Math.round((activeStage.currentAmount / activeStage.targetAmount) * 100), 100)}%
                  </div>
                </div>

                {/* Funding bar progress */}
                <div className="space-y-1.5">
                  <div className="h-2 w-full bg-[var(--tab-bar)] rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-[var(--accent)] rounded-full transition-all duration-700"
                      style={{ width: `${Math.min((activeStage.currentAmount / activeStage.targetAmount) * 100, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-[var(--text-secondary)] font-mono">
                    <span>{formatIDR(activeStage.currentAmount)}</span>
                    <span className="text-[var(--text-muted)]">Target: {formatIDR(activeStage.targetAmount)}</span>
                  </div>
                </div>

                {/* Detailed explanation rules */}
                <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--border-light)] text-[10px] text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-bold text-[var(--accent)]">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>Aturan Pemuatan Tangga</span>
                  </div>
                  <p>{activeStage.unlockRule}</p>
                  {activeStage.id === "dana_darurat" && (
                    <p className="text-[var(--warning-text)] font-medium leading-normal mt-1">⚠️ Aturan Senrei: Dana Darurat wajib disimpan dalam cash likuid (tabungan/deposito) demi keamanan mutlak, dan tidak boleh menerima kontribusi investasi.</p>
                  )}
                </div>
              </div>
            )}

            {/* 3. SIGNATURE TANGGA PRIORITAS COMPONENT */}
            <div className="animate-fadeIn" style={{ animationDelay: "100ms" }}>
              <StaircaseVisual 
                stages={visibleStages} 
                profile={profile} 
                onToggleDisplayMode={handleToggleDisplayMode} 
                onQuickDeposit={handleTriggerQuickDeposit}
              />
            </div>

            {/* 4. DAILY PACING PROGRESS BARS */}
            <div className="animate-fadeIn" style={{ animationDelay: "150ms" }}>
              <PaceBar 
                categories={categoriesData} 
                cycleDay={isFirstCyclePartial ? trackedDay : cycleDay} 
                cycleLength={isFirstCyclePartial ? trackedLength : totalDaysInMonth}
                moneyPersonality={profile.moneyPersonality}
                fixedExpenses={fixedExpenses}
                incomeMonthly={cycleBasis}
                bufferTotal={eff.bufferAmount}
                bufferSpent={bufferSpent}
                cycleBasis={cycleBasis}
                activeStageId={activeStage?.id || "dana_darurat"}
                onQuickDeposit={handleTriggerQuickDeposit}
              />
            </div>

            {/* standalone Trigger #4 high debt ratio alert card */}
            {(() => {
              let ccOutstanding = 0;
              (transactions || []).forEach(tx => {
                if (tx.timestamp <= today.getTime()) {
                  const isCardFunding = CC_PAYLATER_IDS.includes(tx.aiDetails?.fundingSource || "");
                  const isCcOrPaylater = tx.paymentMethod === PaymentMethod.BNPL || 
                                         tx.aiDetails?.paymentMethodDetail === "Credit Card" || 
                                         tx.aiDetails?.paymentMethodDetail === "PayLater" ||
                                         isCardFunding;
                  if (isCcOrPaylater && !tx.isCcPayment) {
                    ccOutstanding += tx.amount;
                  }
                }
              });

              const totalDebt = ccOutstanding;
              const debtRatio = profile.incomeMonthly > 0 ? totalDebt / profile.incomeMonthly : 0;
              if (debtRatio > 0.3) {
                const percentage = Math.round(debtRatio * 100);
                return (
                  <div className="p-4 rounded-2xl bg-[var(--danger-bg)] border border-[var(--danger-border)] flex items-start gap-2.5 animate-fadeIn" style={{ animationDelay: "160ms" }}>
                    <AlertTriangle className="h-5 w-5 text-[var(--danger-text)] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-[var(--danger-text)] uppercase tracking-wider block">⚠️ Peringatan Rasio Utang Tinggi (Trigger #4)</span>
                      <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                        Total kewajiban utang & cicilan aktif kamu (<strong>{formatIDR(totalDebt)}</strong>) sudah mencapai <strong>{percentage}%</strong> dari gaji bulananmu. Limit aman maksimal 30%. Harap batasi penggunaan BNPL dan stop utang baru!
                      </p>
                    </div>
                  </div>
                );
              }
              return null;
            })()}

            {/* 5. CONTRIBUTION HEATMAP & DETAILED DAY EXPANDER */}
            <div className="animate-fadeIn" style={{ animationDelay: "200ms" }}>
              <ActivityHeatmap 
                transactions={transactions || []} 
                dailyBudget={dailyBudget}
                onSelectDayTransactions={(day) => setSelectedDay(day)}
                onAddTransactionAtTimestamp={(ts) => {
                  setSelectedTimestampForAdd(ts);
                  setEditingTransaction(null);
                  setShowAddModal(true);
                  setModalInputTab("manual");
                }}
                onEditTransaction={(tx) => {
                  setEditingTransaction(tx);
                  setSelectedTimestampForAdd(null);
                  setShowAddModal(true);
                  setModalInputTab("manual");
                }}
                onDeleteTransaction={handleDeleteTransaction}
              />
            </div>

            {/* WIDGET: Total Komitmen Cicilan Bulanan (P3c) + early payoff */}
            <InstallmentCommitmentWidget
              plans={activePlans}
              monthlyCommitment={monthlyCommitment}
            />

            {/* RECENT HISTORIC TRANSACTION LIST */}
            <div className="animate-fadeIn" style={{ animationDelay: "225ms" }}>
              <TransactionList 
                transactions={transactions || []} 
                onDeleteTransaction={handleDeleteTransaction} 
                onUpdateTransaction={handleUpdateTransaction}
                selectedDay={selectedDay ?? undefined}
                onResetToToday={() => setSelectedDay(null)}
                onQuickDeposit={handleTriggerQuickDeposit}
                onAddTransaction={(ts) => {
                  setSelectedTimestampForAdd(ts);
                  setEditingTransaction(null);
                  setShowAddModal(true);
                  setModalInputTab("manual");
                }}
              />
            </div>

            {/* 7. CC & PAYLATER OUTSTANDING DEBTS CARD */}
            {(() => {
              const activeCards = CC_PAYLATER_CONFIG.filter(c => profile.preferredFundingSources?.includes(c.id));
              if (activeCards.length === 0) return null;

              // Sumber 1: CC/PL non-cicilan -> dari transactions (Skenario 2 & 4)
              const nonInstallmentDebt: Record<string, number> = {};
              activeCards.forEach(c => { nonInstallmentDebt[c.id] = 0; });
              // Sumber 2: Cicilan -> dari installment_plan (Skenario 3, konsisten dgn paidCycles)
              const installmentDebt: Record<string, number> = {};
              activePlans.forEach(p => {
                if (nonInstallmentDebt[p.cardId] === undefined) return;
                const paid = (p.paidCycles || 0) * (p.monthlyAmount || 0);
                installmentDebt[p.cardId] = Math.max(0, (p.totalAmount || 0) - paid);
              });

              const cardDebts = activeCards.map(card => {
                // CC/PL non-cicilan: akumulasi purchase, kurangi debt_payment
                (transactions || []).forEach(tx => {
                  if (tx.timestamp > today.getTime()) return;
                  if (tx.isInstallment) return; // cicilan di-handle dari installment_plan
                  if (tx.aiDetails?.fundingSource !== card.id) return;
                  if (tx.isCcPayment === true && tx.paidCardId === card.id) {
                    nonInstallmentDebt[card.id] -= tx.amount;
                  } else if (tx.isCcPayment !== true) {
                    nonInstallmentDebt[card.id] += tx.amount;
                  }
                });

                const outstanding = Math.max(0, nonInstallmentDebt[card.id] + (installmentDebt[card.id] || 0));
                const due = getDueDate(today, card.id, profile.billingCycles || {});
                
                const startOfToday = new Date(today);
                startOfToday.setHours(0, 0, 0, 0);
                const dueZero = new Date(due);
                dueZero.setHours(0, 0, 0, 0);

                const diffTime = dueZero.getTime() - startOfToday.getTime();
                const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

                return {
                  id: card.id,
                  label: card.label,
                  outstanding,
                  due,
                  diffDays
                };
              }).filter(c => c.outstanding > 0);

              return (
                <div className="p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm space-y-4 animate-fadeIn" style={{ animationDelay: "175ms" }}>
                  <div className="flex items-center gap-1.5 border-b border-[var(--border-light)] pb-2">
                    <CreditCard className="h-4.5 w-4.5 text-[var(--text-primary)]" />
                    <div>
                      <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider leading-none">Kewajiban CC & PayLater</h4>
                      <p className="text-[9px] text-[var(--text-secondary)] mt-1 leading-none">Tagihan jatuh tempo terdekat berdasarkan siklus</p>
                    </div>
                  </div>

                  {(() => {
                    const totalDebt = cardDebts.reduce((sum, c) => sum + c.outstanding, 0);
                    const debtRatio = profile.incomeMonthly > 0 ? totalDebt / profile.incomeMonthly : 0;
                    if (debtRatio > 0.3) {
                      const percentage = Math.round(debtRatio * 100);
                      return (
                        <div className="p-3 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl flex items-start gap-2.5 animate-fadeIn">
                          <AlertTriangle className="h-4 w-4 text-[var(--danger-text)] shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <span className="text-[9px] font-bold text-[var(--danger-text)] uppercase tracking-wider block">⚠️ Peringatan Rasio Utang Tinggi (Trigger #4)</span>
                            <p className="text-[10px] text-[var(--text-primary)] leading-normal">
                              Total utang aktif kamu (<strong>{formatIDR(totalDebt)}</strong>) sudah mencapai <strong>{percentage}%</strong> dari gaji bulananmu. Limit aman maksimal 30%. Harap segera rem belanja non-esensial!
                            </p>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {cardDebts.length === 0 ? (
                    <div className="py-2 text-center text-xs font-medium text-[var(--accent)] bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl flex items-center justify-center gap-1.5">
                      <span>🎉 Semua tagihan CC & PayLater lunas!</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cardDebts.map(card => {
                        let badgeClass = "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20";
                        let progressText = "";

                        if (card.diffDays < 0) {
                          badgeClass = "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)] font-bold";
                          progressText = `Terlambat ${Math.abs(card.diffDays)} hari!`;
                        } else if (card.diffDays === 0) {
                          badgeClass = "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)] font-bold animate-pulse";
                          progressText = "Jatuh tempo HARI INI!";
                        } else if (card.diffDays <= 5) {
                          badgeClass = "text-[var(--warning-text)] bg-[var(--warning-text)]/10 border-[var(--border)] font-bold";
                          progressText = `${card.diffDays} hari lagi`;
                        } else {
                          badgeClass = "text-[var(--text-secondary)] bg-[var(--card)] border-[var(--border)]";
                          progressText = `${card.diffDays} hari lagi`;
                        }

                        const formattedDueDate = new Intl.DateTimeFormat("id-ID", {
                          day: "numeric",
                          month: "short"
                        }).format(card.due);

                        const isExpanded = expandedCardId === card.id;

                        const allCardTxs = (transactions || []).filter(tx =>
                          tx.aiDetails?.fundingSource === card.id && tx.timestamp <= today.getTime()
                        );
                        const installmentTxs = allCardTxs.filter(tx => tx.isInstallment === true);
                        const regularTxs = allCardTxs.filter(tx => !tx.isInstallment && !tx.isCcPayment);
                        const paymentTxs = (transactions || []).filter(tx =>
                          tx.isCcPayment === true && tx.paidCardId === card.id && tx.timestamp <= today.getTime()
                        );

                        const monthlyInstallmentTotal = installmentTxs.reduce((sum, tx) => {
                          return sum + tx.amount;
                        }, 0);

                        return (
                          <div key={card.id} className="rounded-xl border border-[var(--border)] overflow-hidden">
                            <button
                              onClick={() => setExpandedCardId(isExpanded ? null : card.id)}
                              className="w-full p-3 bg-[var(--card)] flex items-center justify-between gap-3 hover:bg-[var(--tab-bar)] transition-colors"
                            >
                              <div className="space-y-0.5 text-left">
                                <span className="text-[10px] font-bold text-[var(--text-primary)] block">{card.label}</span>
                                <p className="text-xs font-mono font-black text-[var(--text-primary)] leading-none">
                                  {formatIDR(card.outstanding)}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <span className={`px-2 py-0.5 rounded-full border text-[9px] uppercase tracking-wider font-bold ${badgeClass}`}>
                                  {progressText}
                                </span>
                                <div className="flex items-center gap-1 text-[8px] text-[var(--text-secondary)] font-mono">
                                  <span>Due: {formattedDueDate}</span>
                                  <ChevronDown className={`h-3 w-3 text-[var(--text-muted)] transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                                </div>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="border-t border-[var(--border)] bg-[var(--card)] p-3 space-y-3 animate-scaleIn">

                                {installmentTxs.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="text-[9px] font-black text-[var(--warning-text)] uppercase tracking-wider flex items-center gap-1">
                                      <Receipt className="h-3 w-3" /> Cicilan Aktif
                                    </span>
                                    {installmentTxs.map(tx => {
                                      const perMonth = tx.amount;
                                      const idx = tx.installmentIndex || 1;
                                      const total = tx.tenor || 1;
                                      const remaining = total - idx + 1;
                                      const progressPct = Math.round((idx / total) * 100);
                                      const badgeColor = remaining <= 1 ? "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20"
                                        : remaining <= 4 ? "text-[var(--warning-text)] bg-[var(--warning-text)]/10 border-[var(--border)]"
                                        : "text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)]";
                                      return (
                                        <div key={tx.id} className="p-2.5 bg-[var(--warning-text)]/10/50 border border-[var(--border)] rounded-xl space-y-1.5">
                                          <div className="flex items-start justify-between gap-2">
                                            <span className="text-[10px] font-semibold text-[var(--text-primary)] leading-snug">{tx.description}</span>
                                            <span className={`text-[8px] px-1.5 py-0.5 rounded-full border font-bold shrink-0 ${badgeColor}`}>
                                              Sisa {remaining} bln
                                            </span>
                                          </div>
                                          <div className="flex items-center justify-between text-[9px] text-[var(--text-secondary)]">
                                            <span className="font-mono font-bold text-[var(--warning-text)]">{formatIDR(perMonth)}<span className="font-normal">/bln</span></span>
                                            <span>Bulan {idx}/{total}</span>
                                          </div>
                                          <div className="w-full bg-[var(--border)] rounded-full h-1">
                                            <div className="bg-[var(--warning-text)]/100 h-1 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {regularTxs.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="text-[9px] font-black text-[var(--text-secondary)] uppercase tracking-wider flex items-center gap-1">
                                      <ShoppingBag className="h-3 w-3" /> Tagihan & Pengeluaran
                                    </span>
                                    {regularTxs.slice(0, 8).map(tx => (
                                      <div key={tx.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--border-light)] last:border-0">
                                        <div className="min-w-0">
                                          <span className="text-[10px] font-medium text-[var(--text-primary)] block truncate">{tx.description}</span>
                                          <div className="flex items-center gap-1 mt-0.5">
                                            {tx.aiDetails?.merchantChannel && (
                                              <span className="text-[8px] text-fuchsia-600 font-medium">
                                                {getMerchantChannelMeta(tx.aiDetails?.merchantChannel).emoji}
                                              </span>
                                            )}
                                            <span className="text-[8px] text-[var(--text-muted)] font-mono">
                                              {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(tx.timestamp))}
                                            </span>
                                          </div>
                                        </div>
                                        <span className="text-[10px] font-mono font-bold text-[var(--text-primary)] shrink-0">{formatIDR(tx.amount)}</span>
                                      </div>
                                    ))}
                                    {regularTxs.length > 8 && (
                                      <p className="text-[9px] text-[var(--text-muted)] text-center">+{regularTxs.length - 8} transaksi lainnya</p>
                                    )}
                                  </div>
                                )}

                                {paymentTxs.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="text-[9px] font-black text-[var(--accent)] uppercase tracking-wider flex items-center gap-1">
                                      <ArrowDownCircle className="h-3 w-3" /> Riwayat Pelunasan
                                    </span>
                                    {paymentTxs.map(tx => (
                                      <div key={tx.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--border-light)] last:border-0">
                                        <div>
                                          <span className="text-[10px] font-medium text-[var(--accent)] block">{tx.description}</span>
                                          <span className="text-[8px] text-[var(--text-muted)] font-mono">
                                            {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(tx.timestamp))}
                                          </span>
                                        </div>
                                        <span className="text-[10px] font-mono font-bold text-[var(--accent)] shrink-0">−{formatIDR(tx.amount)}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="pt-2 border-t border-[var(--border)] space-y-1">
                                  {monthlyInstallmentTotal > 0 && (
                                    <div className="flex justify-between text-[9px]">
                                      <span className="text-[var(--text-secondary)]">Cicilan bulan ini</span>
                                      <span className="font-mono font-bold text-[var(--warning-text)]">{formatIDR(monthlyInstallmentTotal)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between text-[9px]">
                                    <span className="text-[var(--text-secondary)]">Total belum lunas</span>
                                    <span className="font-mono font-bold text-[var(--text-primary)]">{formatIDR(card.outstanding)}</span>
                                  </div>
                                  {installmentTxs.length === 0 && regularTxs.length === 0 && paymentTxs.length === 0 && (
                                    <p className="text-[9px] text-[var(--text-muted)] text-center py-1">Belum ada rincian transaksi tercatat via AI parser</p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}
          </motion.div>
        )}
        {activeTab === "analisis" && (
          <motion.div
            key="analisis"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
          >
            <AnalyticsTab transactions={transactions || []} monthlyIncome={profile?.incomeMonthly || 0} profile={profile} subscriptions={subscriptions || []} goals={goals || []} />
          </motion.div>
        )}
        {activeTab === "report" && (
          <motion.div
            key="report"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
          >
            <ReportTab />
          </motion.div>
        )}
        {activeTab === "goals" && (
          <motion.div
            key="goals"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="space-y-4"
          >
            {/* Sliding Sub-tab for Goals/Edukasi */}
            <div className="flex p-1 bg-[var(--tab-bar)] border border-[var(--border)] rounded-2xl relative">
              <button
                onClick={() => setGoalsSubTab("target")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all z-10 cursor-pointer ${
                  goalsSubTab === "target"
                    ? "bg-[var(--accent)] text-white shadow-sm font-extrabold"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                🎯 Target Finansial
              </button>
              <button
                onClick={() => setGoalsSubTab("edukasi")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all z-10 cursor-pointer ${
                  goalsSubTab === "edukasi"
                    ? "bg-[var(--accent)] text-white shadow-sm font-extrabold"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                📚 Edukasi Keuangan
              </button>
            </div>

            {goalsSubTab === "target" ? (
              <div className="animate-fadeIn">
                <GoalsTab goals={goals} incomeMonthly={profile?.incomeMonthly || 0} stages={stages} monthlySavingsContribution={profile?.monthlySavingsContribution} />
              </div>
            ) : (
              <EdukasiTab 
                monthlyIncome={profile?.incomeMonthly || 0} 
                moneyPersonality={profile?.moneyPersonality || "Focus"} 
              />
            )}
          </motion.div>
        )}
        {activeTab === "profil" && (
          <motion.div
            key="profil"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
          >
            <ProfileTab profile={profile} onResetApp={handleResetApp} initialSection={profileSubSection} />
          </motion.div>
        )}
        </AnimatePresence>
      </main>

      {/* REACTIONAL MILESTONE CELEBRATION MODAL */}
      <StageUnlockModal
        isOpen={unlockModalOpen}
        onClose={() => setUnlockModalOpen(false)}
        completedStage={completedStage}
        nextStage={nextStage}
        moneyPersonality={profile.moneyPersonality}
      />

      {/* MONTHLY SAVINGS CYCLE EVALUATION MODAL */}
      <AnimatePresence>
      {evalData && (
        <motion.div
          key="eval-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            key="eval-card"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-sm bg-[var(--card)] border border-[var(--border)] rounded-3xl p-6 space-y-5 shadow-xl relative text-center"
          >
            {evalData.success ? (
              <>
                {/* CASE A: SUCCESS CELEBRATION */}
                <div className="mx-auto w-16 h-16 rounded-full bg-[var(--accent-light)] border border-[var(--accent)]/20 flex items-center justify-center text-[var(--accent)] animate-bounce">
                  <Sparkles className="h-8 w-8 fill-[var(--accent)] text-[var(--accent)]" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-extrabold tracking-widest text-[var(--accent)] font-mono">🏆 SELEBRASI TABUNGAN</span>
                  <h3 className="font-display text-lg font-black text-[var(--text-primary)] leading-tight">Luar Biasa! Target Tercapai</h3>
                  <p className="text-xs text-[var(--text-secondary)] px-2 leading-relaxed">
                    Bulan lalu Anda berhasil menabung sebesar <strong className="text-[var(--accent)] font-mono font-bold">{formatIDR(evalData.saved)}</strong> ({evalData.percent}% dari target bulanan).
                  </p>
                </div>

                <div className="p-3.5 bg-[var(--accent-light)] border border-[var(--border)] rounded-2xl text-[11px] text-[var(--text-primary)] text-left leading-relaxed">
                  <span className="font-bold block text-[var(--accent)] mb-0.5">Tantangan Naik Kelas 🚀</span>
                  <span>Karena keuanganmu sedang sehat, apakah Anda ingin menaikkan target tabungan bulanan secara permanen menjadi **15%** atau **20%** agar impian tercapai lebih cepat?</span>
                </div>

                <div className="space-y-2.5 pt-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleCloseEval(0.15)}
                      className="h-10 rounded-2xl bg-[var(--accent)]/85 hover:bg-[var(--accent)] text-white font-bold text-xs transition-all cursor-pointer shadow-sm"
                    >
                      Naik ke 15%
                    </button>
                    <button
                      onClick={() => handleCloseEval(0.2)}
                      className="h-10 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-xs transition-all cursor-pointer shadow-sm"
                    >
                      Rasio Emas (20%)
                    </button>
                  </div>
                  <button
                    onClick={() => handleCloseEval()}
                    className="w-full h-9 rounded-xl border border-[var(--border)] hover:bg-[var(--tab-bar)] text-[var(--text-secondary)] text-xs font-bold transition-all cursor-pointer"
                  >
                    Tetap Target Lama
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* CASE B: FAIL EVALUATION */}
                <div className="mx-auto w-16 h-16 rounded-full bg-[var(--danger-bg)] border border-[var(--danger-border)] flex items-center justify-center text-[var(--danger-text)]">
                  <PiggyBank className="h-8 w-8 text-[var(--danger-text)]" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-extrabold tracking-widest text-[var(--danger-text)] font-mono">⚠️ EVALUASI TABUNGAN</span>
                  <h3 className="font-display text-lg font-black text-[var(--text-primary)] leading-tight">Tabungan Belum Maksimal</h3>
                  <p className="text-xs text-[var(--text-secondary)] px-2 leading-relaxed">
                    Bulan lalu Anda baru menabung sebesar <strong className="text-[var(--danger-text)] font-mono font-bold">{formatIDR(evalData.saved)}</strong> dari target <strong className="font-mono font-bold">{formatIDR(evalData.target)}</strong> ({evalData.percent}%).
                  </p>
                </div>

                <div className="p-3.5 bg-[var(--warning-text)]/10/50 border border-[var(--border)] rounded-2xl text-[11px] text-[var(--warning-text)] text-left leading-relaxed">
                  <span className="font-bold block text-[var(--warning-text)] mb-0.5">Penyesuaian Tangga Cerdas 🏦</span>
                  <span>Kekurangan tabungan ini **tidak akan dipotong paksa** dari budget belanja bulan ini. Sebagai gantinya, estimasi target tanggamu disesuaikan secara otomatis agar batas harian hidup Anda tetap longgar & realistis.</span>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => handleCloseEval()}
                    className="w-full h-11 rounded-2xl bg-[var(--accent)] text-white font-black text-xs uppercase tracking-wider hover:bg-[var(--accent-hover)] transition-all cursor-pointer shadow-md"
                  >
                    Mengerti & Lanjutkan
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* FLOATING ACTION OVERLAY MODAL */}
      <AnimatePresence>
      {showAddModal && (
        <motion.div
          key="fab-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => { setShowAddModal(false); setEditingTransaction(null); setSelectedTimestampForAdd(null); }}
        >
          <motion.div
            key="fab-card"
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-sm bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 space-y-4 shadow-xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header / Tabs */}
            <div className="flex items-center justify-between border-b border-[var(--border-light)] pb-2.5">
              <div className="flex gap-2">
                <button
                  onClick={() => setModalInputTab("ai")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    modalInputTab === "ai"
                      ? "bg-[var(--accent-light)] text-[var(--accent)] border border-[var(--accent)]/20"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" /> AI Parser
                </button>
                <button
                  onClick={() => setModalInputTab("manual")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    modalInputTab === "manual"
                      ? "bg-[var(--accent-light)] text-[var(--accent)] border border-[var(--accent)]/20"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 text-[var(--accent)]" /> Manual
                </button>
              </div>

              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingTransaction(null);
                  setSelectedTimestampForAdd(null);
                }}
                className="px-2 py-1 rounded-lg bg-[var(--tab-bar)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger-text)] text-[var(--text-secondary)] border border-[var(--border)] transition-colors cursor-pointer text-[10px] font-bold"
              >
                Tutup
              </button>
            </div>

            {/* Modal Body */}
            <div className="max-h-[60vh] overflow-y-auto pr-1">
              <AnimatePresence mode="wait">
                {modalInputTab === "ai" && (
                  <motion.div
                    key="ai"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.12 }}
                  >
                    <AITransactionInput 
                      onParsedResult={handleAiParsedResult} 
                      activeStageId={activeStage?.id || "dana_darurat"}
                    />
                  </motion.div>
                )}
                {modalInputTab === "manual" && (
                  <motion.div
                    key="manual"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.12 }}
                  >
                    <TransactionForm 
                      stages={stages} 
                      goals={goals}
                      activeStageId={activeStage?.id || "dana_darurat"} 
                      initialData={editingTransaction}
                      initialTimestamp={selectedTimestampForAdd}
                      onSubmit={handleAddTransaction} 
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {quickDepositStageId && (() => {
        const stage = stages?.find(s => s.id === quickDepositStageId);
        if (!stage) return null;
        return (
          <QuickDepositModal
            stageId={quickDepositStageId}
            stageName={stage.name.split(" (")[0]}
            profile={profile}
            onClose={() => setQuickDepositStageId(null)}
            onDepositComplete={handleQuickDepositComplete}
          />
        );
      })()}

      {/* BRAND-NEW PREMIUM BOTTOM FLOATING NAVIGATION BAR */}
      <div className="absolute left-4 right-4 z-40 bg-[var(--card)]/90 backdrop-blur-xl border border-[var(--border)] px-6 py-2 flex items-center justify-between rounded-[28px] h-16 shadow-[0_10px_30px_rgba(0,0,0,0.06)]"
        style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}>
        
        {/* Slot 1: Home (Dashboard Utama) */}
        <button
          onClick={() => { triggerHaptic("light"); setActiveTab("dashboard"); }}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Dashboard Utama"
          id="nav-dashboard"
        >
          {activeTab === "dashboard" && (
            <div className="absolute inset-0 bg-[var(--accent-light)] rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <Home className={`h-5 w-5 transition-all ${activeTab === "dashboard" ? "text-[var(--accent)] scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]"}`} />
          {activeTab === "dashboard" && (
            <span className="w-1 h-1 rounded-full bg-[var(--accent)] mt-0.5 absolute -bottom-1" />
          )}
        </button>

        {/* Slot 2: TrendingUp (Analisis Arus Kas & Pacing) */}
        <button
          onClick={() => { triggerHaptic("light"); setActiveTab("analisis"); }}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Analisis Arus Kas & Pacing"
          id="nav-analisis"
        >
          {activeTab === "analisis" && (
            <div className="absolute inset-0 bg-[var(--accent-light)] rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <TrendingUp className={`h-5 w-5 transition-all ${activeTab === "analisis" ? "text-[var(--accent)] scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]"}`} />
          {activeTab === "analisis" && (
            <span className="w-1 h-1 rounded-full bg-[var(--accent)] mt-0.5 absolute -bottom-1" />
          )}
        </button>

        {/* Center: Prominent Circular Floating Accent 'Catat' Button */}
        <div className="flex items-center justify-center relative">
          <button
            onClick={() => {
              triggerHaptic("medium");
              setModalInputTab("ai");
              setShowAddModal(true);
            }}
            className="h-12 w-12 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold flex items-center justify-center shadow-[0_5px_18px_rgba(6,95,70,0.35)] active:scale-90 hover:scale-105 transition-all cursor-pointer"
            title="Catat Transaksi Baru (AI / Manual)"
            id="nav-catat"
          >
            <Plus className="h-6 w-6 text-white stroke-[3.5]" />
          </button>
        </div>

        {/* Slot 4: Sparkles (Laporan AI & Biaya Rutin) */}
        <button
          onClick={() => { triggerHaptic("light"); setActiveTab("report"); }}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Laporan AI & Biaya Rutin"
          id="nav-report"
        >
          {activeTab === "report" && (
            <div className="absolute inset-0 bg-[var(--accent-light)] rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <Sparkles className={`h-5 w-5 transition-all ${activeTab === "report" ? "text-[var(--accent)] scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]"}`} />
          {activeTab === "report" && (
            <span className="w-1 h-1 rounded-full bg-[var(--accent)] mt-0.5 absolute -bottom-1" />
          )}
        </button>

        {/* Slot 5: Target (Target Finansial & Tangga Prioritas) */}
        <button
          onClick={() => { triggerHaptic("light"); setActiveTab("goals"); }}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Target Finansial & Tangga Prioritas"
          id="nav-goals"
        >
          {activeTab === "goals" && (
            <div className="absolute inset-0 bg-[var(--accent-light)] rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <Target className={`h-5 w-5 transition-all ${activeTab === "goals" ? "text-[var(--accent)] scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]"}`} />
          {activeTab === "goals" && (
            <span className="w-1 h-1 rounded-full bg-[var(--accent)] mt-0.5 absolute -bottom-1" />
          )}
        </button>



      </div>
      </div>
    </ToastProvider>
    </ThemeProvider>
  );
}

/* ─── User Menu Dropdown ─── */
interface UserMenuDropdownProps {
  profile: UserProfile | undefined;
  activeTab: string;
  profileSubSection: string;
  setActiveTab: (tab: "dashboard" | "analisis" | "report" | "goals" | "edukasi" | "profil") => void;
  setProfileSubSection: (section: "profil" | "expenses" | "targets" | "custom_ai" | "about") => void;
  setShowUserMenu: (v: boolean) => void;
  handleResetApp: () => void;
  avatarBtnRef: React.RefObject<HTMLButtonElement | null>;
}
function UserMenuDropdown({ profile, activeTab, profileSubSection, setActiveTab, setProfileSubSection, setShowUserMenu, handleResetApp, avatarBtnRef }: UserMenuDropdownProps) {
  const { mode, setMode } = useTheme();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: 0, right: 0, openUp: false });

  /* Position the dropdown relative to the avatar button */
  const updatePosition = useCallback(() => {
    if (!avatarBtnRef.current) return;
    const rect = avatarBtnRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropdownH = 420;
    const openUp = spaceBelow < dropdownH;
    setPosition({
      top: openUp ? rect.top - 8 : rect.bottom + 8,
      right: window.innerWidth - rect.right,
      openUp,
    });
  }, [avatarBtnRef]);

  useEffect(() => {
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [updatePosition]);

  /* Close on Escape + focus back */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowUserMenu(false);
        avatarBtnRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [setShowUserMenu, avatarBtnRef]);

  if (!profile) return null;

  const personalityLabel =
    profile.moneyPersonality === MoneyPersonality.Focus
      ? "Personality: Focus"
      : profile.moneyPersonality === MoneyPersonality.Vigilance
        ? "Personality: Vigilance"
        : profile.moneyPersonality === MoneyPersonality.Status
          ? "Personality: Status"
          : "Personality: Avoider";

  const themeOptions = [
    { value: "light" as const, icon: Sun, label: "Terang" },
    { value: "dark" as const, icon: Moon, label: "Gelap" },
    { value: "system" as const, icon: Monitor, label: "Sistem" },
  ];

  const menu = (
    <motion.div
      ref={dropdownRef}
      role="menu"
      initial={{ opacity: 0, y: position.openUp ? 4 : -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: position.openUp ? 4 : -4 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      style={{ top: position.top, right: position.right }}
      className="fixed z-50 w-[264px] p-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xl overflow-visible"
    >
      {/* Accent top strip */}
      <div className="absolute -top-px left-4 right-4 h-0.5 rounded-full bg-[var(--accent)]" />
      {/* Account Card — klikable ke Profil */}
      <button
        role="menuitem"
        onClick={() => {
          setActiveTab("profil");
          setProfileSubSection("profil");
          setShowUserMenu(false);
        }}
        className="w-full flex items-center gap-3 p-2.5 rounded-xl transition-all duration-150 cursor-pointer text-left bg-transparent hover:bg-[var(--tab-bar)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        <img
          src={profile.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"}
          alt=""
          className="h-10 w-10 rounded-full object-cover shrink-0"
          referrerPolicy="no-referrer"
        />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-[var(--text-primary)] truncate leading-tight">{profile.name}</p>
          <span className="inline-block mt-0.5 text-[10px] font-semibold text-[var(--accent)] bg-[var(--accent-light)] px-1.5 py-0.5 rounded-md border border-[var(--accent)]/15 leading-tight">
            {personalityLabel}
          </span>
        </div>
        <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
      </button>

      {/* Divider */}
      <div className="h-px bg-[var(--border-light)] my-2" role="separator" />

      {/* Menu Items */}
      <div className="space-y-0.5">
        {/* Pengaturan */}
        <button
          role="menuitem"
          onClick={() => {
            setActiveTab("profil");
            setProfileSubSection("profil");
            setShowUserMenu(false);
          }}
          className={`w-full h-11 px-3 rounded-xl text-left text-xs font-bold transition-all duration-150 flex items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
            activeTab === "profil" && profileSubSection === "profil"
              ? "bg-[var(--accent-light)] text-[var(--accent)] ring-1 ring-inset ring-[var(--accent)]/20"
              : "text-[var(--text-primary)] hover:bg-[var(--tab-bar)]"
          }`}
        >
          <Settings className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <span>Pengaturan</span>
        </button>

        {/* Tentang */}
        <button
          role="menuitem"
          onClick={() => {
            setActiveTab("profil");
            setProfileSubSection("about");
            setShowUserMenu(false);
          }}
          className={`w-full h-11 px-3 rounded-xl text-left text-xs font-bold transition-all duration-150 flex items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
            activeTab === "profil" && profileSubSection === "about"
              ? "bg-[var(--accent-light)] text-[var(--accent)] ring-1 ring-inset ring-[var(--accent)]/20"
              : "text-[var(--text-primary)] hover:bg-[var(--tab-bar)]"
          }`}
        >
          <Info className="h-4 w-4 text-[var(--accent)] shrink-0" />
          <span>Tentang</span>
        </button>
      </div>

      {/* Divider */}
      <div className="h-px bg-[var(--border-light)] my-2" role="separator" />

      {/* Tema Section */}
      <div className="px-3 py-1.5">
        <div className="flex items-center gap-3 mb-2.5">
          {mode === "dark" ? <Moon className="h-4 w-4 text-[var(--accent)] shrink-0" /> : mode === "system" ? <Monitor className="h-4 w-4 text-[var(--accent)] shrink-0" /> : <Sun className="h-4 w-4 text-[var(--accent)] shrink-0" />}
          <span className="text-xs font-bold text-[var(--text-primary)]">Tema</span>
        </div>
        <div className="flex gap-1 p-0.5 rounded-lg bg-[var(--tab-bar)] border border-[var(--border)]" role="radiogroup" aria-label="Pilihan tema">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const isActive = mode === opt.value;
            return (
              <button
                key={opt.value}
                role="radio"
                aria-checked={isActive}
                onClick={() => setMode(opt.value)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-[10px] font-bold transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] ${
                  isActive
                    ? "bg-[var(--accent)] text-[var(--accent-text)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--card)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-[var(--border-light)] my-2" role="separator" />

      {/* Keluar */}
      <button
        role="menuitem"
        onClick={() => {
          setShowUserMenu(false);
          handleResetApp();
        }}
        className="w-full h-11 px-3 rounded-xl text-left text-xs font-bold transition-all duration-150 flex items-center gap-3 cursor-pointer text-[var(--text-secondary)] hover:text-[var(--danger-text)] hover:bg-[var(--danger-bg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--danger-text)]"
      >
        <LogOut className="h-4 w-4 shrink-0" />
        <span>Keluar</span>
      </button>
    </motion.div>
  );

  return createPortal(menu, document.body);
}

/* ─── P3b: Widget komitmen cicilan + tombol lunasi dipercepat ─── */
function InstallmentCommitmentWidget({
  plans,
  monthlyCommitment,
}: {
  plans: any[];
  monthlyCommitment: number;
}) {
  const { showToast } = useToast();

  const handleSettleEarly = async (plan: any) => {
    const remaining = (plan.totalAmount || 0) - (plan.monthlyAmount || 0) * (plan.paidCycles || 0);
    const ok = await confirmAsync(
      `Lunasi cicilan "${plan.description}" lebih awal? Sisa ${formatIDR(Math.max(0, remaining))} akan ditandai lunas.`
    );
    if (!ok) return;
    try {
      await settleInstallmentEarly(plan.id as number);
      showToast("Cicilan dilunasi lebih awal.", "success");
    } catch (err) {
      console.error(err);
      showToast("Gagal melunasi cicilan.", "error");
    }
  };

  return (
    <div className="animate-fadeIn space-y-2" style={{ animationDelay: "210ms" }}>
      <div className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[var(--warning-text)]" />
          <div>
            <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider block leading-none">Total Komitmen Cicilan Bulanan</span>
            <span className="text-[9px] text-[var(--text-muted)]">dari {Array.isArray(plans) ? plans.length : 0} cicilan aktif</span>
          </div>
        </div>
        <span className="text-base font-mono font-black text-[var(--warning-text)] leading-none">
          {formatIDR(monthlyCommitment)}<span className="text-[10px] font-normal text-[var(--text-muted)]">/bln</span>
        </span>
      </div>

      {Array.isArray(plans) && plans.length > 0 && (
        <div className="p-3 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-sm space-y-2">
          {plans.map((plan) => {
            const paid = plan.paidCycles || 0;
            const remaining = Math.max(0, (plan.totalAmount || 0) - (plan.monthlyAmount || 0) * paid);
            return (
              <div key={plan.id} className="flex items-center justify-between gap-2 border-b border-[var(--border)] last:border-0 pb-2 last:pb-0">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[var(--text-primary)] truncate">{plan.description}</p>
                  <p className="text-[8.5px] text-[var(--text-muted)]">
                    {formatIDR(plan.monthlyAmount)}/bln · {paid}/{plan.tenor} lunas · sisa {formatIDR(remaining)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSettleEarly(plan)}
                  className="shrink-0 h-7 px-2.5 rounded-lg bg-[var(--accent-light)] text-[var(--accent)] text-[9px] font-bold hover:bg-[var(--accent)] hover:text-white transition-all cursor-pointer"
                >
                  Lunasi
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
