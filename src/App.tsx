import React, { useEffect, useState, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, syncStagesProgress, getDashboardStats, INITIAL_STAGES, calculateStageTargets, processAutoSubscriptions, hashPin } from "./lib/db";
import { UserProfile, Transaction, Stage, TransactionCategory, Goal, MoneyPersonality, PaymentMethod } from "./types";
import StaircaseVisual from "./components/StaircaseVisual";
import CycleProgressRing from "./components/CycleProgressRing";
import PaceBar from "./components/PaceBar";
import ActivityHeatmap from "./components/ActivityHeatmap";
import AITransactionInput from "./components/AITransactionInput";
import StageUnlockModal from "./components/StageUnlockModal";
import Onboarding from "./components/Onboarding";
import TransactionForm, { ALL_FUNDING_SOURCES } from "./components/TransactionForm";
import TransactionList from "./components/TransactionList";
import GoalsTab from "./components/GoalsTab";
import AnalyticsTab from "./components/AnalyticsTab";
import ProfileTab from "./components/ProfileTab";
import EdukasiTab from "./components/EdukasiTab";
import Lenis from "lenis";
import { 
  getCycleInfo, 
  calculateDailyBudget, 
  computeDailySpendingSummary, 
  getDueDate,
  getStatusStyle,
  getDailyStatus,
  isSameCycle,
  getCycleStartDate
} from "./lib/dailyBudget";

import { 
  Sparkles, 
  Plus, 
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
  ArrowDownCircle
} from "lucide-react";
import { ReportTab } from "./components/ReportTab";

export default function App() {
  const [showAddManual, setShowAddManual] = useState(false);
  const [pinVerified, setPinVerified] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalInputTab, setModalInputTab] = useState<"ai" | "manual">("ai");
  const [activeTab, setActiveTab] = useState<"dashboard" | "analisis" | "report" | "goals" | "edukasi" | "profil">("dashboard");
  const [goalsSubTab, setGoalsSubTab] = useState<"target" | "edukasi">("target");
  const [showLimitBreakdown, setShowLimitBreakdown] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [profileSubSection, setProfileSubSection] = useState<"profil" | "expenses" | "targets" | "preferences" | "custom_ai" | "security">("profil");
  
  const [selectedTimestampForAdd, setSelectedTimestampForAdd] = useState<number | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<any | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  
  // Install PWA Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);

  // Stage unlock modal state
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [completedStage, setCompletedStage] = useState<Stage | null>(null);
  const [nextStage, setNextStage] = useState<Stage | null>(null);

  // CC/PayLater drawer state
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);

  // Cycle evaluation and quick deposit states
  const [evalData, setEvalData] = useState<{
    cycleKey: string;
    saved: number;
    target: number;
    success: boolean;
    percent: number;
  } | null>(null);
  const [quickDepositStageId, setQuickDepositStageId] = useState<string | null>(null);
  const [quickDepositAmount, setQuickDepositAmount] = useState("");
  const [quickDepositSource, setQuickDepositSource] = useState("BCA");
  const [loadingStuck, setLoadingStuck] = useState(false);
  const [loadingError, setLoadingError] = useState<string | null>(null);

  useEffect(() => {
    db.open().catch((err) => {
      setLoadingError(err?.message || String(err));
    });
  }, []);

  useEffect(() => {
    if (!hasLoadedOnce.current) {
      const t = setTimeout(() => setLoadingStuck(true), 10000);
      return () => clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    if (quickDepositStageId === null) {
      setQuickDepositAmount("");
    }
  }, [quickDepositStageId]);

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
    if (!danaDaruratStage || !danaDaruratStage.isEstimasiAwal) return;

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
    const tenor = txData.tenor || 1;
    const isInstallment = txData.isInstallment;
    const finalTimestamp = txData.timestamp || Date.now();

    if (txData.id !== undefined) {
      // Edit Mode
      const updatedTx = {
        ...txData,
        id: txData.id,
        timestamp: finalTimestamp,
        source: txData.source || "manual",
      } as Transaction;
      await db.transactions.put(updatedTx);
    } else {
      // Add Mode
      if (isInstallment && tenor > 1) {
        const monthlyAmount = Math.round(txData.amount / tenor);
        const baseDate = new Date(finalTimestamp);
        for (let i = 0; i < tenor; i++) {
          const t = new Date(baseDate.getTime());
          t.setMonth(baseDate.getMonth() + i);
          const newTx: Transaction = {
            ...txData,
            amount: monthlyAmount,
            description: `${txData.description} (Bulan ${i + 1}/${tenor})`,
            timestamp: t.getTime(),
            source: txData.source || "manual",
            isInstallment: true,
            tenor,
            installmentIndex: i + 1,
          };
          await db.transactions.add(newTx);
        }
      } else {
        const newTx: Transaction = {
          ...txData,
          timestamp: finalTimestamp,
          source: txData.source || "manual",
        } as Transaction;
        await db.transactions.add(newTx);

        // Auto-Register to Subscriptions Manager if category/sifatnya Subscription
        const isSubscriptionType = txData.isFixedExpense || txData.aiDetails?.merchantChannel === "Subscription";
        if (isSubscriptionType) {
          const subName = (txData.aiDetails?.item || txData.description).trim();
          
          // Cek apakah subName sudah ada di tabel subscriptions
          const existing = await db.subscriptions.where("name").equalsIgnoreCase(subName).first();
          if (!existing) {
            const txDate = new Date(finalTimestamp);
            const billingDay = Math.max(1, Math.min(28, txDate.getDate()));
            const currentYearMonth = `${txDate.getFullYear()}-${String(txDate.getMonth() + 1).padStart(2, "0")}`;
            
            // Tentukan funding source
            let fundingSource = txData.aiDetails?.fundingSource || "BCA";
            if (txData.paymentMethod === PaymentMethod.Cash && fundingSource === "BCA") {
              fundingSource = "Cash Wallet";
            } else if (txData.paymentMethod === PaymentMethod.BNPL && fundingSource === "BCA") {
              fundingSource = "SPayLater";
            }

            await db.subscriptions.add({
              name: subName,
              amount: txData.amount,
              category: txData.category,
              paymentMethod: txData.paymentMethod,
              fundingSource: fundingSource,
              billingDay: billingDay,
              isActive: true,
              lastPostedMonth: currentYearMonth // tandai agar bulan berjalan ini tidak di-post ulang
            });
            console.log(`[Auto-Subscription Registered] Successfully registered: ${subName} on billing day: ${billingDay}`);
          }
        }
      }
    }
    
    // Save AI override learning
    if (txData.source === "ai_parsed" && txData.rawInput && txData.rawInput.trim()) {
      const existing = await db.aiOverrides.get(txData.rawInput.trim());
      await db.aiOverrides.put({
        inputText: txData.rawInput.trim(),
        overrides: {
          category: txData.category,
          description: txData.description,
          paymentMethod: txData.paymentMethod,
          stageLink: txData.stageLink,
          subCategory: txData.subCategory,
          investmentType: txData.investmentType,
          isFixedExpense: txData.isFixedExpense,
          amount: txData.amount,
        },
        hitCount: (existing?.hitCount || 0) + 1,
        updatedAt: Date.now(),
      });
    }

    await syncStagesProgress();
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

  const handleQuickDepositSubmit = async (amount: number, fundingSource: string) => {
    if (!quickDepositStageId || amount <= 0) return;
    
    const stage = stages?.find(s => s.id === quickDepositStageId);
    if (!stage) return;

    await db.transactions.add({
      amount,
      category: TransactionCategory.Tabungan,
      subCategory: "cash",
      description: `Setor tabungan ${stage.name.split(" (")[0]}`,
      paymentMethod: PaymentMethod.Transfer,
      timestamp: Date.now(),
      stageLink: quickDepositStageId,
      source: "manual",
      aiDetails: {
        item: `Tabungan ${stage.name.split(" (")[0]}`,
        merchant: null,
        location: "Dompet Senrei",
        merchantChannel: null,
        activity: "menabung",
        explanation: "Setoran tabungan mandiri dari menu pintasan setor cepat",
        fundingSource: fundingSource,
        paymentMethodDetail: null,
        merchantCategory: null
      }
    });

    await syncStagesProgress();
    setQuickDepositStageId(null);
  };

  const handleDeleteTransaction = async (id: number) => {
    await db.transactions.delete(id);
    await syncStagesProgress();
  };

  const handleUpdateTransaction = async (updatedTx: Transaction) => {
    if (updatedTx.id !== undefined) {
      await db.transactions.put(updatedTx);
      await syncStagesProgress();
    }
  };

  const handleToggleDisplayMode = async (mode: "locked_visible" | "locked_collapsed") => {
    if (profile) {
      await db.userProfile.put({ ...profile, staircaseDisplayModeOverride: mode });
    }
  };

  const handleResetApp = async () => {
    if (confirm("Apakah kamu yakin ingin mengulang seluruh profil & data keuangan dari awal? Tindakan ini tidak bisa dibatalkan.")) {
      await db.transactions.clear();
      await db.stages.clear();
      await db.userProfile.clear();
      setPreviousStagesState({});
    }
  };

  const handleHardReset = async () => {
    if (confirm("Hapus seluruh database & cache? Ini akan mengulang aplikasi dari awal.")) {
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
      <div className="w-full max-w-md mx-auto h-screen bg-[#FAF8F5] flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-4">
          <img src="/icons/icon-192.png" alt="Senrei" className="h-16 w-16 rounded-3xl shadow-sm shrink-0" />
          <div className="text-center">
            <p className="text-sm font-bold text-slate-700">Senrei</p>
            <p className="text-xs text-slate-400 mt-1">{loadingStuck ? (loadingError ? `Error: ${loadingError}` : "Gagal memuat database.") : "Memuat data..."}</p>
          </div>
          {loadingStuck ? (
            <div className="flex flex-col items-center gap-2 mt-4">
              <button onClick={() => window.location.reload()} className="px-4 py-2 rounded-xl bg-emerald-800 text-white text-xs font-bold cursor-pointer">Refresh Halaman</button>
              <button onClick={handleHardReset} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">Reset Database & Cache</button>
            </div>
          ) : (
            <div className="flex gap-1.5 mt-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-800 animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-800 animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-800 animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          )}
        </div>
      </div>
    );
  }

  // If user is not onboarded, show the Onboarding screen
  if (!profile || !profile.isOnboarded || !stages || stages.length === 0) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  // If PIN lock is enabled and not yet verified in this session, show the PIN Gate screen
  if (profile.pinLockEnabled && profile.pinLockCode && !pinVerified) {
    return (
      <div className="w-full max-w-md mx-auto h-screen bg-[#FAF8F5] flex flex-col items-center justify-center text-slate-800 font-sans p-6 shadow-2xl relative border-x border-slate-200 overflow-hidden">
        {/* Glow */}
        <div className="absolute top-1/4 left-1/4 right-1/4 h-60 bg-emerald-500/5 rounded-full filter blur-[100px] pointer-events-none -z-10" />

        <div className="w-full space-y-8 text-center max-w-[280px]">
          <div className="flex flex-col items-center gap-3">
            <div className="h-16 w-16 bg-emerald-50 border border-emerald-100 rounded-3xl flex items-center justify-center shadow-sm animate-pulse">
              <Lock className="h-7 w-7 text-emerald-800" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-slate-900 mt-2">Aplikasi Terkunci</h1>
              <p className="text-xs text-slate-500 mt-1">Masukkan PIN untuk mengakses Senrei</p>
            </div>
          </div>

          <div className="space-y-4">
            <input
              type="password"
              maxLength={6}
              pattern="[0-9]*"
              inputMode="numeric"
              autoFocus
              placeholder="Masukkan PIN"
              className="w-full text-center text-2xl tracking-[0.75em] rounded-2xl bg-white border border-slate-200 p-4 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-850 font-mono shadow-sm"
              onChange={async (e) => {
                const val = e.target.value.replace(/[^0-9]/g, "");
                if (val.length === 4 || val.length === 6) {
                  const hashed = await hashPin(val);
                  if (hashed === profile.pinLockCode) {
                    setPinVerified(true);
                  } else {
                    alert("PIN Salah!");
                    e.target.value = "";
                  }
                }
              }}
            />
          </div>
          <p className="text-[10px] text-slate-500 leading-normal">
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

  const fixedExpenses = (profile?.fixedRentAmount || 0) + 
                        (profile?.fixedElectricityAmount || 0) + 
                        (profile?.fixedLaundryAmount || 0) + 
                        (profile?.fixedOthersAmount || 0);

  const CC_PAYLATER_IDS = [
    "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB",
    "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana",
    "Traveloka PayLater", "OVO PayLater"
  ];

  (transactions || []).forEach((tx) => {
    // Only query transactions in the active cycle up to now
    // If it's a partial first cycle, only count transactions since onboarding completed
    const cycleStartConstraint = isFirstCyclePartial ? (profile?.onboardedAt || cycleStartTime) : cycleStartTime;
    if (tx.timestamp >= cycleStartConstraint && tx.timestamp <= today.getTime()) {
      const isCardFunding = CC_PAYLATER_IDS.includes(tx.aiDetails?.fundingSource || "");
      const isCcOrPaylater = tx.paymentMethod === PaymentMethod.BNPL || 
                             tx.aiDetails?.paymentMethodDetail === "Credit Card" || 
                             tx.aiDetails?.paymentMethodDetail === "PayLater" ||
                             isCardFunding;

      // Card purchases don't immediately reduce disposable cash, unless it is a monthly installment
      const countsInCashBudget = !isCcOrPaylater || tx.isInstallment === true;

      const ignoreMonthly = fixedExpenses > 0 && tx.isFixedExpense;
      if (!ignoreMonthly && countsInCashBudget) {
        if (tx.category === "kebutuhan") spentKebutuhan += tx.amount;
        else if (tx.category === "keinginan") spentKeinginan += tx.amount;
      }
      if (tx.category === "tabungan") savedTabungan += tx.amount;
    }
  });

  const savingsRate = (profile?.incomeMonthly || 0) > 0 
    ? (profile?.monthlySavingsContribution !== undefined ? profile.monthlySavingsContribution : Math.round(profile.incomeMonthly * 0.2)) / profile.incomeMonthly 
    : 0.2;
  const normalSpendingRate = 1 - savingsRate;
  const partialSavings = onboardingRemainingCash !== null 
    ? Math.round(onboardingRemainingCash * savingsRate) 
    : 0;
  const partialSpendingCash = onboardingRemainingCash !== null 
    ? Math.max(0, onboardingRemainingCash - partialSavings) 
    : 0;

  const allocatedKebutuhan = isFirstCyclePartial && onboardingRemainingCash !== null
    ? Math.round(partialSpendingCash * 0.625)
    : Math.max(0, Math.round((profile?.incomeMonthly || 0) * normalSpendingRate * 0.625) - fixedExpenses);

  const allocatedKeinginan = isFirstCyclePartial && onboardingRemainingCash !== null
    ? Math.round(partialSpendingCash * 0.375)
    : Math.round((profile?.incomeMonthly || 0) * normalSpendingRate * 0.375);

  const allocatedTabungan = isFirstCyclePartial && onboardingRemainingCash !== null
    ? partialSavings
    : (profile?.monthlySavingsContribution !== undefined ? profile.monthlySavingsContribution : Math.round((profile?.incomeMonthly || 0) * 0.2));

  const dailyBudget = totalDaysInMonth > 0
    ? Math.round((allocatedKebutuhan + allocatedKeinginan) / totalDaysInMonth)
    : 0;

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

  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num).replace(/\s+/g, "");
  };

  return (
    <div className="w-full max-w-md mx-auto h-screen bg-[#FAF8F5] flex flex-col justify-between text-slate-800 font-sans shadow-2xl relative border-x border-slate-200 overflow-hidden">
      
      {/* BACKGROUND GLOW ACCENTS */}
      <div className="absolute top-0 left-1/4 right-1/4 h-80 bg-emerald-500/5 rounded-full filter blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-40 left-1/3 right-1/3 h-80 bg-amber-500/5 rounded-full filter blur-[100px] pointer-events-none -z-10" />

      {/* STICKY HEADER */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/85 backdrop-blur-md border-b border-slate-200 p-4 flex items-center justify-between">
        <div>
          {activeTab === "profil" ? (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono leading-none">PENGATURAN</span>
                <h2 className="font-display text-sm font-black text-slate-900 tracking-tight mt-0.5">
                  Profil & Pengaturan
                </h2>
              </div>
            </div>
          ) : activeTab === "analisis" ? (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono leading-none">ANALISIS</span>
                <h2 className="font-display text-sm font-black text-slate-900 tracking-tight mt-0.5">
                  Analisis Arus Kas
                </h2>
              </div>
            </div>
          ) : activeTab === "goals" ? (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono leading-none">TARGET FINANSIAL</span>
                <h2 className="font-display text-sm font-black text-slate-900 tracking-tight mt-0.5">
                  Tangga Sustainment
                </h2>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <img src="/icons/icon-192.png" alt="Senrei" className="h-9 w-9 rounded-xl shrink-0" />
              <div className="flex flex-col">
                <span className="text-xs font-bold text-slate-800 leading-none">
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
                <span className="text-[10px] text-slate-550 font-medium mt-1">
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
              className="flex items-center gap-1.5 text-[10px] font-mono font-bold bg-emerald-800 text-white px-2.5 py-1 rounded-full border border-emerald-700 active:scale-95 transition-all cursor-pointer"
            >
              <Download className="h-3 w-3" /> PWA
            </button>
          )}

          {/* USER AVATAR BUTTON */}
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-1.5 focus:outline-none cursor-pointer active:scale-95 transition-transform"
          >
            <div className="relative">
              <img 
                src={profile.avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"} 
                alt="User Avatar" 
                className={`h-9 w-9 rounded-full object-cover border-2 aspect-square shrink-0 transition-all duration-300 ${
                  showUserMenu || activeTab === "profil"
                    ? "border-emerald-700 shadow-sm"
                    : "border-slate-200 hover:border-emerald-700/50"
                }`}
                referrerPolicy="no-referrer"
              />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-600 border-2 border-[#FAF8F5]"></span>
            </div>
          </button>

          {/* BACKDROP FOR DROPDOWN CLOSE */}
          {showUserMenu && (
            <div 
              className="fixed inset-0 z-40 bg-transparent" 
              onClick={() => setShowUserMenu(false)} 
            />
          )}

          {/* DROPDOWN MENU */}
          {showUserMenu && (
            <div className="absolute right-0 top-11 w-48 rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden z-50 animate-scaleIn backdrop-blur-md">
              {/* User Meta header */}
              <div className="px-4 py-3 border-b border-slate-100 bg-[#FAF8F5]/60">
                <p className="text-[10px] text-slate-550 font-bold uppercase tracking-wider">Pengguna</p>
                <p className="text-xs font-bold text-slate-800 truncate mt-0.5">{profile.name}</p>
                <span className="inline-block px-1.5 py-0.5 rounded text-[8px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-100 mt-1">
                  💡 {profile.moneyPersonality === MoneyPersonality.Focus ? "Personality: Focus" : profile.moneyPersonality === MoneyPersonality.Vigilance ? "Personality: Vigilance" : profile.moneyPersonality === MoneyPersonality.Status ? "Personality: Status" : "Personality: Avoider"}
                </span>
              </div>

              {/* Items */}
              <div className="p-1.5 space-y-0.5">
                <button
                  onClick={() => {
                    setActiveTab("profil");
                    setProfileSubSection("profil");
                    setShowUserMenu(false);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    activeTab === "profil" && profileSubSection === "profil"
                      ? "bg-emerald-50 text-emerald-800"
                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <User className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Profil</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("profil");
                    setProfileSubSection("preferences");
                    setShowUserMenu(false);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    activeTab === "profil" && profileSubSection === "preferences"
                      ? "bg-emerald-50 text-emerald-800"
                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Settings className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Setting</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab("profil");
                    setProfileSubSection("custom_ai");
                    setShowUserMenu(false);
                  }}
                  className={`w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    activeTab === "profil" && profileSubSection === "custom_ai"
                      ? "bg-emerald-50 text-emerald-800"
                      : "text-slate-700 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                  <span>AI Endpoint</span>
                </button>

                <div className="h-px bg-slate-100 my-1" />

                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    handleResetApp();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center gap-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* PRIMARY CONTENTS CONTAINER */}
      <main className="flex-1 p-4 space-y-5 overflow-y-auto pb-32">
        
        {activeTab === "dashboard" ? (
          <>
            {/* 1. SPENDING TODAY (TOP SECTION) - REDESIGNED */}
            {(() => {
              const summary = computeDailySpendingSummary(
                profile.incomeMonthly,
                totalDaysInMonth,
                transactions || [],
                today,
                fixedExpenses,
                profile.monthlySavingsContribution,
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
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm relative overflow-hidden animate-fadeIn space-y-4">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 font-mono">⚡ Sekilas Hari Ini</span>
                  </div>

                  {/* Warning badge if partial cycle skipped */}
                  {isFirstCyclePartialSkipped && (
                    <div className="p-2 bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-medium rounded-xl flex items-center gap-1.5 animate-fadeIn">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>Estimasi dari gaji penuh, mungkin lebih longgar dari sisa aktual kamu.</span>
                    </div>
                  )}

                  {isFirstCyclePartial && onboardingRemainingCash !== null && (
                    <div className="p-2.5 bg-emerald-50 border border-emerald-150 text-emerald-800 text-[10px] font-semibold rounded-xl flex items-start gap-1.5 animate-fadeIn">
                      <Info className="h-3.5 w-3.5 shrink-0 text-emerald-700 mt-0.5" />
                      <div>
                        <span className="block font-bold">Siklus Pertama (Parsial) Aktif ⚡</span>
                        <span className="font-medium text-slate-700 block mt-0.5 leading-relaxed">
                          Jatah harian dihitung dari sisa uangmu (<strong>{formatIDR(onboardingRemainingCash)}</strong>) dikurangi jatah tabungan, lalu dibagi rata untuk sisa <strong>{trackedLength} hari</strong> hingga tanggal gajian berikutnya.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Main Display: Pengeluaran Hari Ini & Status Badge */}
                  <div className="flex items-end justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[9px] uppercase font-bold tracking-widest text-slate-400 font-mono block">TOTAL PENGELUARAN HARI INI</span>
                      <h3 className="font-display text-3xl font-black tracking-tight text-slate-900">
                        {formatIDR(spentToday)}
                      </h3>
                    </div>
                    <div className={`px-2.5 py-1 rounded-full border text-[10px] font-bold tracking-wider shrink-0 uppercase ${badgeColorClass}`}>
                      {statusText}
                    </div>
                  </div>

                  {/* Daily Limit & Progress Bar */}
                  <div className="space-y-2 pt-2">
                    <div className="flex justify-between text-[11px] font-medium text-slate-500">
                      <span>Pacing Belanja: <strong className="text-slate-850 font-mono font-bold">{formatIDR(paceToday)}</strong> / {formatIDR(dailyMax)}</span>
                      <span className="font-mono text-slate-550">{pctOfDaily}% terpakai</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                      <div 
                        className={`h-full rounded-full transition-all duration-550 ${
                          paceToday > dailyMax ? "bg-rose-600" : paceToday > dailyMax * 0.75 ? "bg-amber-600" : "bg-emerald-800"
                        }`}
                        style={{ width: `${Math.min(pctOfDaily, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* 2-col mini breakdown */}
                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-[10px]">
                    {/* Pokok */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-150 flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 text-slate-500 font-bold uppercase tracking-wider text-[8px] font-mono">
                        <Wallet className="h-3.5 w-3.5 text-emerald-800 shrink-0" />
                        <span>Pokok</span>
                      </div>
                      <p className="font-mono text-sm font-black text-slate-800">
                        {formatIDR(spentKebutuhanToday)}
                      </p>
                    </div>

                    {/* Jajan */}
                    <div className="p-2.5 rounded-xl bg-[#FAF8F5]/80 border border-slate-200 flex flex-col gap-1.5">
                      <div className="flex items-center gap-1.5 text-slate-500 font-bold uppercase tracking-wider text-[8px] font-mono">
                        <ShoppingBag className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                        <span>Jajan</span>
                      </div>
                      <p className="font-mono text-sm font-black text-slate-800">
                        {formatIDR(spentKeinginanToday)}
                      </p>
                    </div>

                    {/* Tetap (Row 3, spans 2 columns) */}
                    {spentTetapToday > 0 && (
                      <div className="col-span-2 p-2.5 rounded-xl bg-slate-50/50 border border-slate-200/50 flex items-center justify-between text-slate-500">
                        <div className="flex items-center gap-1.5 text-slate-400 font-bold uppercase tracking-wider text-[8px] font-mono">
                          <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span>Pengeluaran Tetap</span>
                        </div>
                        <p className="font-mono text-xs font-bold text-slate-500">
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
              <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 animate-fadeIn" style={{ animationDelay: "50ms" }}>
                <div className="flex items-start justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-800 font-mono">Tahap Prioritas Aktif (Level {activeStage.order})</span>
                    <h3 className="font-display text-lg font-black tracking-tight text-slate-900 flex items-center gap-2">
                      <PiggyBank className="h-4.5 w-4.5 text-emerald-700" />
                      {activeStage.name.split(" (")[0]}
                    </h3>
                  </div>
                  <div className="h-9 w-9 rounded-full bg-emerald-50 text-emerald-850 border border-emerald-100 flex items-center justify-center text-xs font-mono font-bold">
                    {Math.min(Math.round((activeStage.currentAmount / activeStage.targetAmount) * 100), 100)}%
                  </div>
                </div>

                {/* Funding bar progress */}
                <div className="space-y-1.5">
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-800 rounded-full transition-all duration-700"
                      style={{ width: `${Math.min((activeStage.currentAmount / activeStage.targetAmount) * 100, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>{formatIDR(activeStage.currentAmount)}</span>
                    <span className="text-slate-400">Target: {formatIDR(activeStage.targetAmount)}</span>
                  </div>
                </div>

                {/* Detailed explanation rules */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-[10px] text-slate-600 space-y-1.5 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>Aturan Pemuatan Tangga</span>
                  </div>
                  <p>{activeStage.unlockRule}</p>
                  {activeStage.id === "dana_darurat" && (
                    <p className="text-amber-800 font-medium leading-normal mt-1">⚠️ Aturan Senrei: Dana Darurat wajib disimpan dalam cash likuid (tabungan/deposito) demi keamanan mutlak, dan tidak boleh menerima kontribusi investasi.</p>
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
              />
            </div>

            {/* standalone Trigger #4 high debt ratio alert card */}
            {(() => {
              const CC_PAYLATER_IDS = [
                "BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB",
                "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana",
                "Traveloka PayLater", "OVO PayLater"
              ];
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

              const totalDebt = (profile.existing_debt_balance || 0) + ccOutstanding;
              const debtRatio = profile.incomeMonthly > 0 ? totalDebt / profile.incomeMonthly : 0;
              if (debtRatio > 0.3) {
                const percentage = Math.round(debtRatio * 100);
                return (
                  <div className="p-4 rounded-2xl bg-rose-50 border border-rose-250 flex items-start gap-2.5 animate-fadeIn" style={{ animationDelay: "160ms" }}>
                    <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <span className="text-xs font-bold text-rose-800 uppercase tracking-wider block">⚠️ Peringatan Rasio Utang Tinggi (Trigger #4)</span>
                      <p className="text-xs text-slate-700 leading-relaxed">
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

            {/* RECENT HISTORIC TRANSACTION LIST */}
            <div className="animate-fadeIn" style={{ animationDelay: "225ms" }}>
              <TransactionList 
                transactions={transactions || []} 
                onDeleteTransaction={handleDeleteTransaction} 
                onUpdateTransaction={handleUpdateTransaction}
                selectedDay={selectedDay ?? undefined}
                onResetToToday={() => setSelectedDay(null)}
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
              const CC_PAYLATER_CONFIG = [
                { id: "BCA Visa", label: "💳 BCA Visa" },
                { id: "Mandiri Mastercard", label: "💳 Mandiri Mastercard" },
                { id: "BRI Tokopedia Card", label: "💳 BRI Tokopedia Card" },
                { id: "CIMB JCB", label: "💳 CIMB JCB" },
                { id: "SPayLater", label: "💸 SPayLater" },
                { id: "GoPay Later", label: "💸 GoPay Later" },
                { id: "Kredivo", label: "💸 Kredivo" },
                { id: "Akulaku", label: "💸 Akulaku" },
                { id: "Indodana", label: "💸 Indodana" },
                { id: "Traveloka PayLater", label: "💸 Traveloka PayLater" },
                { id: "OVO PayLater", label: "💸 OVO PayLater" }
              ];

              const activeCards = CC_PAYLATER_CONFIG.filter(c => profile.preferredFundingSources?.includes(c.id));
              if (activeCards.length === 0) return null;

              const cardDebts = activeCards.map(card => {
                let totalPurchases = 0;
                let totalPayments = 0;

                (transactions || []).forEach(tx => {
                  if (tx.timestamp <= today.getTime()) {
                    if (tx.aiDetails?.fundingSource === card.id) {
                      totalPurchases += tx.amount;
                    }
                    if (tx.isCcPayment === true && tx.paidCardId === card.id) {
                      totalPayments += tx.amount;
                    }
                  }
                });

                const outstanding = Math.max(0, totalPurchases - totalPayments);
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
                <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4 animate-fadeIn" style={{ animationDelay: "175ms" }}>
                  <div className="flex items-center gap-1.5 border-b border-slate-100 pb-2">
                    <CreditCard className="h-4.5 w-4.5 text-slate-700" />
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider leading-none">Kewajiban CC & PayLater</h4>
                      <p className="text-[9px] text-slate-450 mt-1 leading-none">Tagihan jatuh tempo terdekat berdasarkan siklus</p>
                    </div>
                  </div>

                  {(() => {
                    const totalDebt = (profile.existing_debt_balance || 0) + cardDebts.reduce((sum, c) => sum + c.outstanding, 0);
                    const debtRatio = profile.incomeMonthly > 0 ? totalDebt / profile.incomeMonthly : 0;
                    if (debtRatio > 0.3) {
                      const percentage = Math.round(debtRatio * 100);
                      return (
                        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 animate-fadeIn">
                          <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            <span className="text-[9px] font-bold text-rose-700 uppercase tracking-wider block">⚠️ Peringatan Rasio Utang Tinggi (Trigger #4)</span>
                            <p className="text-[10px] text-slate-700 leading-normal">
                              Total utang aktif kamu (<strong>{formatIDR(totalDebt)}</strong>) sudah mencapai <strong>{percentage}%</strong> dari gaji bulananmu. Limit aman maksimal 30%. Harap segera rem belanja non-esensial!
                            </p>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  {cardDebts.length === 0 ? (
                    <div className="py-2 text-center text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center justify-center gap-1.5">
                      <span>🎉 Semua tagihan CC & PayLater lunas!</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cardDebts.map(card => {
                        let badgeClass = "text-emerald-800 bg-emerald-50 border-emerald-100";
                        let progressText = "";

                        if (card.diffDays < 0) {
                          badgeClass = "text-rose-600 bg-rose-50 border-rose-100 font-bold";
                          progressText = `Terlambat ${Math.abs(card.diffDays)} hari!`;
                        } else if (card.diffDays === 0) {
                          badgeClass = "text-rose-600 bg-rose-50 border-rose-100 font-bold animate-pulse";
                          progressText = "Jatuh tempo HARI INI!";
                        } else if (card.diffDays <= 5) {
                          badgeClass = "text-amber-700 bg-amber-50 border-amber-100 font-bold";
                          progressText = `${card.diffDays} hari lagi`;
                        } else {
                          badgeClass = "text-slate-655 bg-slate-50 border-slate-150";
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
                          <div key={card.id} className="rounded-xl border border-slate-200 overflow-hidden">
                            <button
                              onClick={() => setExpandedCardId(isExpanded ? null : card.id)}
                              className="w-full p-3 bg-slate-50 flex items-center justify-between gap-3 hover:bg-slate-100 transition-colors"
                            >
                              <div className="space-y-0.5 text-left">
                                <span className="text-[10px] font-bold text-slate-700 block">{card.label}</span>
                                <p className="text-xs font-mono font-black text-slate-800 leading-none">
                                  {formatIDR(card.outstanding)}
                                </p>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <span className={`px-2 py-0.5 rounded-full border text-[9px] uppercase tracking-wider font-bold ${badgeClass}`}>
                                  {progressText}
                                </span>
                                <div className="flex items-center gap-1 text-[8px] text-slate-450 font-mono">
                                  <span>Due: {formattedDueDate}</span>
                                  <ChevronDown className={`h-3 w-3 text-slate-400 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                                </div>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="border-t border-slate-150 bg-white p-3 space-y-3 animate-scaleIn">

                                {installmentTxs.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="text-[9px] font-black text-amber-700 uppercase tracking-wider flex items-center gap-1">
                                      <Receipt className="h-3 w-3" /> Cicilan Aktif
                                    </span>
                                    {installmentTxs.map(tx => {
                                      const perMonth = tx.amount;
                                      const idx = tx.installmentIndex || 1;
                                      const total = tx.tenor || 1;
                                      const remaining = total - idx + 1;
                                      const progressPct = Math.round((idx / total) * 100);
                                      const badgeColor = remaining <= 1 ? "text-emerald-700 bg-emerald-50 border-emerald-100"
                                        : remaining <= 4 ? "text-amber-700 bg-amber-50 border-amber-100"
                                        : "text-rose-600 bg-rose-50 border-rose-100";
                                      return (
                                        <div key={tx.id} className="p-2.5 bg-amber-50/50 border border-amber-100 rounded-xl space-y-1.5">
                                          <div className="flex items-start justify-between gap-2">
                                            <span className="text-[10px] font-semibold text-slate-700 leading-snug">{tx.description}</span>
                                            <span className={`text-[8px] px-1.5 py-0.5 rounded-full border font-bold shrink-0 ${badgeColor}`}>
                                              Sisa {remaining} bln
                                            </span>
                                          </div>
                                          <div className="flex items-center justify-between text-[9px] text-slate-500">
                                            <span className="font-mono font-bold text-amber-800">{formatIDR(perMonth)}<span className="font-normal">/bln</span></span>
                                            <span>Bulan {idx}/{total}</span>
                                          </div>
                                          <div className="w-full bg-slate-200 rounded-full h-1">
                                            <div className="bg-amber-500 h-1 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {regularTxs.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="text-[9px] font-black text-slate-600 uppercase tracking-wider flex items-center gap-1">
                                      <ShoppingBag className="h-3 w-3" /> Tagihan & Pengeluaran
                                    </span>
                                    {regularTxs.slice(0, 8).map(tx => (
                                      <div key={tx.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
                                        <div className="min-w-0">
                                          <span className="text-[10px] font-medium text-slate-700 block truncate">{tx.description}</span>
                                          <div className="flex items-center gap-1 mt-0.5">
                                            {tx.aiDetails?.merchantChannel && (
                                              <span className="text-[8px] text-fuchsia-600 font-medium">
                                                {tx.aiDetails.merchantChannel === "Marketplace" ? "🛍️" : tx.aiDetails.merchantChannel === "Online Store" ? "🌐" : "🏪"}
                                              </span>
                                            )}
                                            <span className="text-[8px] text-slate-400 font-mono">
                                              {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(tx.timestamp))}
                                            </span>
                                          </div>
                                        </div>
                                        <span className="text-[10px] font-mono font-bold text-slate-700 shrink-0">{formatIDR(tx.amount)}</span>
                                      </div>
                                    ))}
                                    {regularTxs.length > 8 && (
                                      <p className="text-[9px] text-slate-400 text-center">+{regularTxs.length - 8} transaksi lainnya</p>
                                    )}
                                  </div>
                                )}

                                {paymentTxs.length > 0 && (
                                  <div className="space-y-1.5">
                                    <span className="text-[9px] font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1">
                                      <ArrowDownCircle className="h-3 w-3" /> Riwayat Pelunasan
                                    </span>
                                    {paymentTxs.map(tx => (
                                      <div key={tx.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
                                        <div>
                                          <span className="text-[10px] font-medium text-emerald-700 block">{tx.description}</span>
                                          <span className="text-[8px] text-slate-400 font-mono">
                                            {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(tx.timestamp))}
                                          </span>
                                        </div>
                                        <span className="text-[10px] font-mono font-bold text-emerald-600 shrink-0">−{formatIDR(tx.amount)}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                <div className="pt-2 border-t border-slate-150 space-y-1">
                                  {monthlyInstallmentTotal > 0 && (
                                    <div className="flex justify-between text-[9px]">
                                      <span className="text-slate-500">Cicilan bulan ini</span>
                                      <span className="font-mono font-bold text-amber-700">{formatIDR(monthlyInstallmentTotal)}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between text-[9px]">
                                    <span className="text-slate-500">Total belum lunas</span>
                                    <span className="font-mono font-bold text-slate-800">{formatIDR(card.outstanding)}</span>
                                  </div>
                                  {installmentTxs.length === 0 && regularTxs.length === 0 && paymentTxs.length === 0 && (
                                    <p className="text-[9px] text-slate-400 text-center py-1">Belum ada rincian transaksi tercatat via AI parser</p>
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
          </>
        ) : activeTab === "analisis" ? (
          <div className="animate-fadeIn">
            <AnalyticsTab transactions={transactions || []} monthlyIncome={profile?.incomeMonthly || 0} profile={profile} />
          </div>
        ) : activeTab === "report" ? (
          <div className="animate-fadeIn">
            <ReportTab />
          </div>
        ) : activeTab === "goals" ? (
          <div className="space-y-4 animate-fadeIn">
            {/* Sliding Sub-tab for Goals/Edukasi */}
            <div className="flex p-1 bg-slate-100 border border-slate-200 rounded-2xl relative">
              <button
                onClick={() => setGoalsSubTab("target")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all z-10 cursor-pointer ${
                  goalsSubTab === "target"
                    ? "bg-emerald-800 text-white shadow-sm font-extrabold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                🎯 Target Finansial
              </button>
              <button
                onClick={() => setGoalsSubTab("edukasi")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all z-10 cursor-pointer ${
                  goalsSubTab === "edukasi"
                    ? "bg-emerald-800 text-white shadow-sm font-extrabold"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                📚 Edukasi Keuangan
              </button>
            </div>

            {goalsSubTab === "target" ? (
              <div className="animate-fadeIn">
                <GoalsTab goals={goals} incomeMonthly={profile?.incomeMonthly || 0} stages={stages} />
              </div>
            ) : (
              <EdukasiTab 
                monthlyIncome={profile?.incomeMonthly || 0} 
                moneyPersonality={profile?.moneyPersonality || "Focus"} 
              />
            )}
          </div>
        ) : (
          <div className="animate-fadeIn">
            <ProfileTab profile={profile} onResetApp={handleResetApp} initialSection={profileSubSection} />
          </div>
        )}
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
      {evalData && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-3xl p-6 space-y-5 shadow-xl relative animate-scaleIn text-center">
            {evalData.success ? (
              <>
                {/* CASE A: SUCCESS CELEBRATION */}
                <div className="mx-auto w-16 h-16 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-800 animate-bounce">
                  <Sparkles className="h-8 w-8 fill-emerald-800 text-emerald-800" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-extrabold tracking-widest text-emerald-800 font-mono">🏆 SELEBRASI TABUNGAN</span>
                  <h3 className="font-display text-lg font-black text-slate-900 leading-tight">Luar Biasa! Target Tercapai</h3>
                  <p className="text-xs text-slate-600 px-2 leading-relaxed">
                    Bulan lalu Anda berhasil menabung sebesar <strong className="text-emerald-800 font-mono font-bold">{formatIDR(evalData.saved)}</strong> ({evalData.percent}% dari target bulanan).
                  </p>
                </div>

                <div className="p-3.5 bg-fuchsia-50/50 border border-fuchsia-100 rounded-2xl text-[11px] text-fuchsia-900 text-left leading-relaxed">
                  <span className="font-bold block text-fuchsia-950 mb-0.5">Tantangan Naik Kelas 🚀</span>
                  <span>Karena keuanganmu sedang sehat, apakah Anda ingin menaikkan target tabungan bulanan secara permanen menjadi **15%** atau **20%** agar impian tercapai lebih cepat?</span>
                </div>

                <div className="space-y-2.5 pt-2">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleCloseEval(0.15)}
                      className="h-10 rounded-2xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-xs transition-all cursor-pointer shadow-sm"
                    >
                      Naik ke 15%
                    </button>
                    <button
                      onClick={() => handleCloseEval(0.2)}
                      className="h-10 rounded-2xl bg-[#065f46] hover:bg-[#065f46]/90 text-white font-bold text-xs transition-all cursor-pointer shadow-sm"
                    >
                      Rasio Emas (20%)
                    </button>
                  </div>
                  <button
                    onClick={() => handleCloseEval()}
                    className="w-full h-9 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-650 text-xs font-bold transition-all cursor-pointer"
                  >
                    Tetap Target Lama
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* CASE B: FAIL EVALUATION */}
                <div className="mx-auto w-16 h-16 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                  <PiggyBank className="h-8 w-8 text-rose-600" />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-extrabold tracking-widest text-rose-600 font-mono">⚠️ EVALUASI TABUNGAN</span>
                  <h3 className="font-display text-lg font-black text-slate-900 leading-tight">Tabungan Belum Maksimal</h3>
                  <p className="text-xs text-slate-600 px-2 leading-relaxed">
                    Bulan lalu Anda baru menabung sebesar <strong className="text-rose-600 font-mono font-bold">{formatIDR(evalData.saved)}</strong> dari target <strong className="font-mono font-bold">{formatIDR(evalData.target)}</strong> ({evalData.percent}%).
                  </p>
                </div>

                <div className="p-3.5 bg-amber-50/50 border border-amber-100 rounded-2xl text-[11px] text-amber-800 text-left leading-relaxed">
                  <span className="font-bold block text-amber-900 mb-0.5">Penyesuaian Tangga Cerdas 🏦</span>
                  <span>Kekurangan tabungan ini **tidak akan dipotong paksa** dari budget belanja bulan ini. Sebagai gantinya, estimasi target tanggamu disesuaikan secara otomatis agar batas harian hidup Anda tetap longgar & realistis.</span>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => handleCloseEval()}
                    className="w-full h-11 rounded-2xl bg-slate-900 text-white font-black text-xs uppercase tracking-wider hover:bg-slate-800 transition-all cursor-pointer shadow-md"
                  >
                    Mengerti & Lanjutkan
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* QUICK SAVINGS DEPOSIT SHORTCUT MODAL */}
      {quickDepositStageId && (() => {
        const stage = stages?.find(s => s.id === quickDepositStageId);
        if (!stage) return null;

        const formatNumberWithDotsLocal = (num: number): string => {
          return new Intl.NumberFormat("id-ID").format(num);
        };

        const parseNumberFromDotsLocal = (str: string): number => {
          const clean = str.replace(/[^\d]/g, "");
          return parseInt(clean, 10) || 0;
        };

        const handleNominalChange = (val: string) => {
          const parsed = parseNumberFromDotsLocal(val);
          setQuickDepositAmount(parsed > 0 ? formatNumberWithDotsLocal(parsed) : "");
        };

        const cleanAmount = parseNumberFromDotsLocal(quickDepositAmount);

        return (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
            <div className="w-full max-w-sm bg-white border border-slate-200 rounded-3xl p-5 space-y-4 shadow-xl relative animate-scaleIn text-left">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1">
                  <PiggyBank className="h-4 w-4" /> Setor Tabungan Cepat
                </span>
                <button
                  onClick={() => setQuickDepositStageId(null)}
                  className="text-[10px] font-bold text-slate-500 hover:text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200 cursor-pointer"
                >
                  Batal
                </button>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] text-slate-655 font-bold uppercase tracking-wider block">Target Tangga</span>
                <div className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xs">
                  {stage.name.split(" (")[0]}
                </div>
              </div>

              {/* Nominal Input */}
              <div className="space-y-1">
                <span className="text-[10px] text-slate-655 font-bold uppercase tracking-wider block">Nominal Tabungan</span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-505 font-bold">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Masukkan nominal setoran..."
                    value={quickDepositAmount}
                    onChange={(e) => handleNominalChange(e.target.value)}
                    className="w-full text-xs font-mono font-bold rounded-2xl bg-white border border-slate-250 p-3 pl-8 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-800/40"
                  />
                </div>
              </div>

              {/* Funding Source Selection */}
              <div className="space-y-1">
                <span className="text-[10px] text-slate-655 font-bold uppercase tracking-wider block">Sumber Dana</span>
                <select
                  value={quickDepositSource}
                  onChange={(e) => setQuickDepositSource(e.target.value)}
                  className="w-full text-xs rounded-2xl bg-white border border-slate-250 p-3 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/40 cursor-pointer font-medium"
                >
                  {["Tunai / Kas Kecil", "Bank Account", "E-Wallet"].map((catName) => {
                    const combinedSources = [
                      ...ALL_FUNDING_SOURCES,
                      ...(profile?.customFundingSources || [])
                    ];
                    const sourcesInCat = combinedSources.filter((s) => s.category === catName);
                    if (sourcesInCat.length === 0) return null;
                    return (
                      <optgroup key={catName} label={catName}>
                        {sourcesInCat.map((s) => (
                          <option key={s.id} value={s.id}>{s.label}</option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              {/* Action Button */}
              <div className="pt-2">
                <button
                  onClick={() => handleQuickDepositSubmit(cleanAmount, quickDepositSource)}
                  disabled={cleanAmount <= 0}
                  className="w-full h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-850 hover:bg-emerald-800 text-white font-bold text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer shadow-md"
                >
                  <Sparkles className="h-3.5 w-3.5 fill-white text-white" />
                  Setor Sekarang
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* FLOATING ACTION OVERLAY MODAL */}
      {showAddModal && (
        <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xl relative animate-scaleIn">
            {/* Header / Tabs */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex gap-2">
                <button
                  onClick={() => setModalInputTab("ai")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    modalInputTab === "ai"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-100"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-emerald-700" /> AI Parser
                </button>
                <button
                  onClick={() => setModalInputTab("manual")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    modalInputTab === "manual"
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-100"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-700" /> Manual
                </button>
              </div>

              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingTransaction(null);
                  setSelectedTimestampForAdd(null);
                }}
                className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-500 border border-slate-200 transition-colors cursor-pointer text-[10px] font-bold"
              >
                Tutup
              </button>
            </div>

            {/* Modal Body */}
            <div className="max-h-[60vh] overflow-y-auto pr-1">
              {modalInputTab === "ai" ? (
                <AITransactionInput 
                  onParsedResult={handleAiParsedResult} 
                  activeStageId={activeStage?.id || "dana_darurat"}
                />
              ) : (
                <TransactionForm 
                  stages={stages} 
                  goals={goals}
                  activeStageId={activeStage?.id || "dana_darurat"} 
                  initialData={editingTransaction}
                  initialTimestamp={selectedTimestampForAdd}
                  onSubmit={handleAddTransaction} 
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* BRAND-NEW PREMIUM BOTTOM FLOATING NAVIGATION BAR */}
      <div className="absolute bottom-5 left-4 right-4 z-40 bg-white/90 backdrop-blur-xl border border-slate-200 px-6 py-2 flex items-center justify-between rounded-[28px] h-16 shadow-[0_10px_30px_rgba(0,0,0,0.06)]">
        
        {/* Left Slot 1: Dashboard */}
        <button
          onClick={() => setActiveTab("dashboard")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Dashboard"
          id="nav-dashboard"
        >
          {activeTab === "dashboard" && (
            <div className="absolute inset-0 bg-emerald-50 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <LayoutGrid className={`h-5 w-5 transition-transform ${activeTab === "dashboard" ? "text-emerald-850 scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-slate-400 group-hover:text-slate-600"}`} />
        </button>

        {/* Left Slot 2: Analisis */}
        <button
          onClick={() => setActiveTab("analisis")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Analisis Kas"
          id="nav-analisis"
        >
          {activeTab === "analisis" && (
            <div className="absolute inset-0 bg-emerald-50 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <Wallet className={`h-5 w-5 transition-transform ${activeTab === "analisis" ? "text-emerald-850 scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-slate-400 group-hover:text-slate-600"}`} />
        </button>

        {/* Center: Prominent Circular Floating Lime-Green 'Catat' Button */}
        <div className="flex items-center justify-center">
          <button
            onClick={() => {
              setModalInputTab("ai");
              setShowAddModal(true);
            }}
            className="h-12 w-12 rounded-full bg-emerald-800 hover:bg-emerald-700 text-white font-bold flex items-center justify-center shadow-[0_5px_15px_rgba(6,95,70,0.3)] active:scale-90 hover:scale-105 transition-all cursor-pointer"
            title="Catat Transaksi Baru (AI)"
            id="nav-catat"
          >
            <Plus className="h-6 w-6 text-white stroke-[3.5]" />
          </button>
        </div>

        {/* Right Slot 0: Report */}
        <button
          onClick={() => setActiveTab("report")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Laporan Evaluasi"
          id="nav-report"
        >
          {activeTab === "report" && (
            <div className="absolute inset-0 bg-emerald-50 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <FileText className={`h-5 w-5 transition-transform ${activeTab === "report" ? "text-emerald-850 scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-slate-400 group-hover:text-slate-600"}`} />
        </button>

        {/* Right Slot 1: Target Saya & Edukasi */}
        <button
          onClick={() => setActiveTab("goals")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Target Finansial"
          id="nav-goals"
        >
          {activeTab === "goals" && (
            <div className="absolute inset-0 bg-emerald-50 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <ArrowLeftRight className={`h-5 w-5 transition-transform ${activeTab === "goals" ? "text-emerald-850 scale-110 drop-shadow-[0_0_8px_rgba(6,95,70,0.25)]" : "text-slate-400 group-hover:text-slate-600"}`} />
        </button>



      </div>
    </div>
  );
}
