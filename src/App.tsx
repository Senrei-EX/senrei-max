import React, { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, syncStagesProgress, getDashboardStats, INITIAL_STAGES, calculateStageTargets } from "./lib/db";
import { UserProfile, Transaction, Stage, TransactionCategory, Goal, MoneyPersonality } from "./types";
import StaircaseVisual from "./components/StaircaseVisual";
import CycleProgressRing from "./components/CycleProgressRing";
import PaceBar from "./components/PaceBar";
import ActivityHeatmap from "./components/ActivityHeatmap";
import AITransactionInput from "./components/AITransactionInput";
import StageUnlockModal from "./components/StageUnlockModal";
import Onboarding from "./components/Onboarding";
import TransactionForm from "./components/TransactionForm";
import TransactionList from "./components/TransactionList";
import GoalsTab from "./components/GoalsTab";
import AnalyticsTab from "./components/AnalyticsTab";
import ProfileTab from "./components/ProfileTab";
import Lenis from "lenis";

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
  Calculator,
  ShieldCheck,
  PiggyBank,
  User,
  Settings,
  LayoutGrid,
  ArrowLeftRight,
  Wallet,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle
} from "lucide-react";

export default function App() {
  const [showAddManual, setShowAddManual] = useState(false);
  const [pinVerified, setPinVerified] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [modalInputTab, setModalInputTab] = useState<"ai" | "manual">("ai");
  const [activeTab, setActiveTab] = useState<"dashboard" | "analisis" | "goals" | "edukasi" | "profil">("dashboard");
  const [goalsSubTab, setGoalsSubTab] = useState<"target" | "edukasi">("target");
  const [showLimitBreakdown, setShowLimitBreakdown] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [profileSubSection, setProfileSubSection] = useState<"profil" | "expenses" | "targets" | "preferences">("profil");
  
  // Install PWA Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallBtn, setShowInstallBtn] = useState(false);

  // Stage unlock modal state
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [completedStage, setCompletedStage] = useState<Stage | null>(null);
  const [nextStage, setNextStage] = useState<Stage | null>(null);

  // Initialize Lenis for smooth scrolling
  useEffect(() => {
    const lenis = new Lenis();
    function raf(time: number) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    return () => lenis.destroy();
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

    // Check if any stage transitioned to "completed" from "active" or "locked"
    if (Object.keys(previousStagesState).length > 0) {
      stages.forEach((s) => {
        const prevStatus = previousStagesState[s.id];
        if (s.status === "completed" && prevStatus && prevStatus !== "completed") {
          // Yay! Celebrations!
          const nextIdx = s.order; // next order matches s.order because index starts at 0, order is 1-indexed
          const nextStg = stages.find((stg) => stg.order === s.order + 1) || null;
          
          setCompletedStage(s);
          setNextStage(nextStg);
          setUnlockModalOpen(true);
        }
      });
    }

    setPreviousStagesState(currentStateMap);
  }, [stages]);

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
      };
    });

    await db.stages.bulkPut(stageUpdates);
    await syncStagesProgress();
  };

  const handleAddTransaction = async (txData: {
    amount: number;
    category: TransactionCategory;
    description: string;
    paymentMethod: any;
    stageLink?: string;
    source?: "manual" | "ai_parsed";
    rawInput?: string;
  }) => {
    const newTx: Transaction = {
      ...txData,
      timestamp: Date.now(),
      source: txData.source || "manual",
    };

    await db.transactions.add(newTx);
    await syncStagesProgress();
    setShowAddManual(false);
    setShowAddModal(false);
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

  // If user is not onboarded, show the Onboarding screen
  if (!profile || !profile.isOnboarded || !stages || stages.length === 0) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  // If PIN lock is enabled and not yet verified in this session, show the PIN Gate screen
  if (profile.pinLockEnabled && profile.pinLockCode && !pinVerified) {
    return (
      <div className="w-full max-w-md mx-auto h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 font-sans p-6 shadow-2xl relative border-x border-slate-900 overflow-hidden">
        {/* Glow */}
        <div className="absolute top-1/4 left-1/4 right-1/4 h-60 bg-teal-500/10 rounded-full filter blur-[100px] pointer-events-none -z-10" />

        <div className="w-full space-y-8 text-center max-w-[280px]">
          <div className="flex flex-col items-center gap-3">
            <div className="h-16 w-16 bg-teal-500/10 border border-teal-500/20 rounded-3xl flex items-center justify-center shadow-lg shadow-teal-500/5 animate-pulse">
              <Lock className="h-7 w-7 text-teal-400" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white mt-2">Aplikasi Terkunci</h1>
              <p className="text-xs text-slate-400 mt-1">Masukkan PIN untuk mengakses Senrei Finance</p>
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
              className="w-full text-center text-2xl tracking-[0.75em] rounded-2xl bg-slate-900 border border-slate-800 p-4 text-white focus:outline-none focus:ring-2 focus:ring-teal-500 font-mono shadow-inner"
              onChange={(e) => {
                const val = e.target.value.replace(/[^0-9]/g, "");
                if (val.length === profile.pinLockCode?.length) {
                  if (val === profile.pinLockCode) {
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

  // Active Stage Helper
  const activeStage = stages.find((s) => s.status === "active") || stages[0];

  // Calculate dynamic dashboard stats based on database query
  // Fallbacks if stats calculation has minor delays
  const today = new Date();
  const totalDaysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const currentDay = today.getDate();

  let spentKebutuhan = 0;
  let spentKeinginan = 0;
  let savedTabungan = 0;

  const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  (transactions || []).forEach((tx) => {
    if (tx.timestamp >= firstOfMonth) {
      if (tx.category === "kebutuhan") spentKebutuhan += tx.amount;
      else if (tx.category === "keinginan") spentKeinginan += tx.amount;
      else if (tx.category === "tabungan") savedTabungan += tx.amount;
    }
  });

  const allocatedKebutuhan = Math.round(profile.incomeMonthly * 0.5);
  const allocatedKeinginan = Math.round(profile.incomeMonthly * 0.3);
  const allocatedTabungan = Math.round(profile.incomeMonthly * 0.2);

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
    <div className="w-full max-w-md mx-auto h-screen bg-slate-950 flex flex-col justify-between text-slate-100 font-sans shadow-2xl relative border-x border-slate-900 overflow-hidden">
      
      {/* BACKGROUND GLOW ACCENTS */}
      <div className="absolute top-0 left-1/4 right-1/4 h-80 bg-teal-500/10 rounded-full filter blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-40 left-1/3 right-1/3 h-80 bg-cyan-500/5 rounded-full filter blur-[100px] pointer-events-none -z-10" />

      {/* STICKY HEADER */}
      <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-md border-b border-slate-900/60 p-4 flex items-center justify-between">
        <div>
          {activeTab === "profil" ? (
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-black text-[#bef264] font-sans bg-emerald-500/10 border border-emerald-500/20 h-9 w-9 flex items-center justify-center rounded-xl select-none shrink-0">洗</span>
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono leading-none">PENGATURAN</span>
                <h2 className="font-display text-sm font-black text-white tracking-tight mt-0.5">
                  Profil & AI Endpoint
                </h2>
              </div>
            </div>
          ) : activeTab === "analisis" ? (
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-black text-[#bef264] font-sans bg-emerald-500/10 border border-emerald-500/20 h-9 w-9 flex items-center justify-center rounded-xl select-none shrink-0">洗</span>
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono leading-none">ANALISIS</span>
                <h2 className="font-display text-sm font-black text-white tracking-tight mt-0.5">
                  Analisis Arus Kas
                </h2>
              </div>
            </div>
          ) : activeTab === "goals" ? (
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-black text-[#bef264] font-sans bg-emerald-500/10 border border-emerald-500/20 h-9 w-9 flex items-center justify-center rounded-xl select-none shrink-0">洗</span>
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono leading-none">TARGET FINANSIAL</span>
                <h2 className="font-display text-sm font-black text-white tracking-tight mt-0.5">
                  Tangga Sustainment
                </h2>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-black text-[#bef264] font-sans bg-emerald-500/10 border border-emerald-500/20 h-9 w-9 flex items-center justify-center rounded-xl select-none shrink-0">洗</span>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold text-slate-400 leading-none">Sore, {profile.name}! ☀️</span>
                <h2 className="font-display text-base font-black text-white tracking-tight mt-0.5">
                  Dashboard
                </h2>
              </div>
            </div>
          )}
        </div>

        {/* Action icons / Profile & Settings / Reset button */}
        <div className="flex items-center gap-2 relative">
          {showInstallBtn && (
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1 text-[10px] font-mono font-bold bg-teal-500 text-slate-950 px-2 py-1 rounded-full border border-teal-400 active:scale-95 transition-all cursor-pointer"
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
                    ? "border-teal-500 shadow-[0_0_12px_rgba(20,184,166,0.4)]"
                    : "border-slate-800 hover:border-teal-500/50"
                }`}
                referrerPolicy="no-referrer"
              />
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-500 border-2 border-slate-950"></span>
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
            <div className="absolute right-0 top-11 w-48 rounded-2xl bg-slate-900/95 border border-slate-800 shadow-2xl overflow-hidden z-50 animate-scaleIn backdrop-blur-md">
              {/* User Meta header */}
              <div className="px-4 py-3 border-b border-slate-850 bg-slate-950/40">
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Pengguna</p>
                <p className="text-xs font-bold text-slate-100 truncate mt-0.5">{profile.name}</p>
                <span className="inline-block px-1.5 py-0.5 rounded text-[8px] font-bold bg-teal-500/10 text-teal-400 border border-teal-500/10 mt-1">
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
                      ? "bg-teal-500/15 text-teal-300"
                      : "text-slate-300 hover:bg-slate-800/60 hover:text-slate-100"
                  }`}
                >
                  <User className="h-3.5 w-3.5 text-teal-400" />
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
                      ? "bg-teal-500/15 text-teal-300"
                      : "text-slate-300 hover:bg-slate-800/60 hover:text-slate-100"
                  }`}
                >
                  <Settings className="h-3.5 w-3.5 text-teal-400" />
                  <span>Setting</span>
                </button>

                <div className="h-px bg-slate-850 my-1" />

                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    handleResetApp();
                  }}
                  className="w-full px-3 py-2 rounded-xl text-left text-xs font-bold transition-all flex items-center gap-2 text-rose-400 hover:bg-rose-500/10 cursor-pointer"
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
            {/* 1. SPENDING TODAY (TOP SECTION) */}
            {(() => {
              const startOfToday = new Date();
              startOfToday.setHours(0, 0, 0, 0);
              const startOfTodayTime = startOfToday.getTime();

              let spentKebutuhanToday = 0;
              let spentKeinginanToday = 0;
              (transactions || []).forEach((tx) => {
                if (tx.timestamp >= startOfTodayTime) {
                  if (tx.category === "kebutuhan") spentKebutuhanToday += tx.amount;
                  else if (tx.category === "keinginan") spentKeinginanToday += tx.amount;
                }
              });
              const spentToday = spentKebutuhanToday + spentKeinginanToday;

              // Extract fixed monthly expenses (Revisi 4.0)
              const fixedRent = profile?.fixedRentAmount || 0;
              const fixedElectricity = profile?.fixedElectricityAmount || 0;
              const fixedLaundry = profile?.fixedLaundryAmount || 0;
              const fixedOthers = profile?.fixedOthersAmount || 0;
              const totalFixedExpenses = fixedRent + fixedElectricity + fixedLaundry + fixedOthers;

              // Remaining flexible needs
              const flexibleKebutuhan = Math.max(0, allocatedKebutuhan - totalFixedExpenses);

              // Daily limit: (Flexible Needs + Wants) / days in month
              const dailyLimit = Math.round((flexibleKebutuhan + allocatedKeinginan) / totalDaysInMonth);
              const remainingBudget = dailyLimit - spentToday;
              const dailyIncomeShare = Math.round((profile?.incomeMonthly || 0) / totalDaysInMonth);
              const percentageToday = dailyLimit > 0 ? Math.round((spentToday / dailyLimit) * 100) : 0;
              const isOverBudget = spentToday > dailyLimit;
              const remainingPercentage = dailyLimit > 0 ? Math.max(0, Math.min(100, Math.round((remainingBudget / dailyLimit) * 100))) : 0;

              return (
                <div className="p-5 rounded-[28px] bg-slate-950/80 border border-slate-900 shadow-[0_15px_30px_rgba(0,0,0,0.6)] relative overflow-hidden animate-fadeIn space-y-4">
                  
                  {/* Header with breakdown trigger */}
                  <div className="flex items-center justify-between">
                    <button
                      onClick={() => setShowLimitBreakdown(!showLimitBreakdown)}
                      className="flex items-center gap-1.5 text-[10px] font-extrabold text-[#bef264] uppercase tracking-widest font-mono cursor-pointer hover:opacity-80 active:scale-95 transition-all"
                      title="Klik untuk detail budget harian"
                    >
                      <span className="animate-pulse text-amber-400">⚡</span> SEKILAS HARI INI <HelpCircle className="h-3 w-3 text-slate-500 inline ml-0.5" />
                    </button>
                  </div>

                  {/* Main Display: Pengeluaran Hari Ini (Fokus utama, warna putih, no emoji) */}
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 font-mono block">PENGELUARAN HARI INI</span>
                    <h3 className="text-3xl font-black tracking-tight text-white font-sans">
                      {formatIDR(spentToday)}
                    </h3>
                  </div>

                  {/* Insight Card with Dark Green Background and Green Border (Indonesian microcopy) */}
                  <div className={`p-3.5 rounded-2xl border text-[11px] leading-relaxed transition-all ${
                    isOverBudget 
                      ? "bg-rose-500/10 text-rose-300 border-rose-500/20" 
                      : percentageToday > 75
                      ? "bg-amber-500/10 text-amber-300 border-amber-500/20"
                      : "bg-emerald-950/40 text-emerald-300 border-emerald-500/20"
                  }`}>
                    {isOverBudget ? (
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold text-rose-400">Pengeluaranmu melebihi batas</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {percentageToday}% dari anggaran harian telah digunakan.
                          </p>
                        </div>
                      </div>
                    ) : percentageToday > 75 ? (
                      <div className="flex items-start gap-2">
                        <Info className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold text-amber-400">Hampir mendekati batas anggaran</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {percentageToday}% dari anggaran harian telah digunakan.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-[#bef264] shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold text-emerald-300">Pengeluaranmu masih terkendali</p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {percentageToday}% dari anggaran harian telah digunakan.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Two Column Layout for Batas Harian and Sisa Hari Ini */}
                  <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-900">
                    <div className="space-y-0.5">
                      <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono">BATAS HARIAN</span>
                      <p className="text-base font-black text-slate-200 font-mono">
                        {formatIDR(dailyLimit)}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <span className="text-[9px] uppercase font-bold tracking-widest text-[#bef264] font-mono">SISA HARI INI</span>
                      <p className="text-base font-black text-[#bef264] font-mono">
                        {formatIDR(remainingBudget)}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar (Percentage Used) */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex justify-between items-center text-[10px] font-mono">
                      <span className="text-slate-500">PENGGUNAAN ANGGARAN</span>
                      <span className="text-[#bef264] font-bold">{percentageToday}% digunakan</span>
                    </div>
                    <div className="h-2 w-full bg-slate-900 rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-[#bef264] transition-all duration-500"
                        style={{ width: `${Math.min(percentageToday, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Separate Information: Budget Cycle */}
                  <div className="pt-3 border-t border-slate-900 space-y-1">
                    <span className="text-[9px] uppercase font-bold tracking-widest text-slate-500 font-mono block">SIKLUS ANGGARAN</span>
                    <p className="text-xs text-slate-400 font-medium">
                      Hari ke-<span className="font-bold text-teal-400 font-mono">{currentDay}</span> dari {totalDaysInMonth}
                    </p>
                  </div>

                  {/* Collapsible Formula & Personalization Panel (Revisi 4.0) */}
                  {showLimitBreakdown && (
                    <div className="mt-2 p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800/80 space-y-3 animate-scaleIn text-xs text-slate-300">
                      <div className="flex justify-between items-center pb-1.5 border-b border-slate-900">
                        <span className="font-bold text-teal-400 flex items-center gap-1">
                          <Calculator className="h-3.5 w-3.5" /> Kalkulator Batas Harian
                        </span>
                        <button 
                          onClick={() => setShowLimitBreakdown(false)}
                          className="text-[10px] font-mono font-bold text-slate-500 hover:text-slate-300"
                        >
                          Tutup
                        </button>
                      </div>

                      <div className="space-y-2 leading-relaxed">
                        <p className="text-[10px] text-slate-400 leading-normal">
                          Menggunakan alokasi <strong>50% Kebutuhan</strong> & <strong>30% Keinginan</strong>, lalu dikurangi <strong>biaya tetap bulanan</strong> Anda di bawah ini:
                        </p>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <div className="space-y-0.5">
                            <span className="text-[9px] text-slate-400 font-medium">Uang Kos / Sewa</span>
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-slate-500 font-mono">Rp</span>
                              <input
                                type="number"
                                value={fixedRent}
                                onChange={async (e) => {
                                  const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                  if (profile) await db.userProfile.put({ ...profile, fixedRentAmount: val });
                                }}
                                className="w-full text-[10px] font-mono rounded-lg bg-slate-900/60 border border-slate-800 p-1 pl-6 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                              />
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <span className="text-[9px] text-slate-400 font-medium">Listrik & Air</span>
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-slate-500 font-mono">Rp</span>
                              <input
                                type="number"
                                value={fixedElectricity}
                                onChange={async (e) => {
                                  const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                  if (profile) await db.userProfile.put({ ...profile, fixedElectricityAmount: val });
                                }}
                                className="w-full text-[10px] font-mono rounded-lg bg-slate-900/60 border border-slate-800 p-1 pl-6 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                              />
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <span className="text-[9px] text-slate-400 font-medium">Uang Laundry</span>
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-slate-500 font-mono">Rp</span>
                              <input
                                type="number"
                                value={fixedLaundry}
                                onChange={async (e) => {
                                  const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                  if (profile) await db.userProfile.put({ ...profile, fixedLaundryAmount: val });
                                }}
                                className="w-full text-[10px] font-mono rounded-lg bg-slate-900/60 border border-slate-800 p-1 pl-6 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                              />
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <span className="text-[9px] text-slate-400 font-medium">Lainnya / Cicilan</span>
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] text-slate-500 font-mono">Rp</span>
                              <input
                                type="number"
                                value={fixedOthers}
                                onChange={async (e) => {
                                  const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                  if (profile) await db.userProfile.put({ ...profile, fixedOthersAmount: val });
                                }}
                                className="w-full text-[10px] font-mono rounded-lg bg-slate-900/60 border border-slate-800 p-1 pl-6 text-slate-100 focus:outline-none focus:ring-1 focus:ring-teal-500"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="bg-slate-900/80 p-2.5 rounded-xl space-y-1 text-[10px] font-mono border border-slate-800/40 mt-2">
                          <div className="flex justify-between">
                            <span>Jatah Kebutuhan (50%):</span>
                            <span>{formatIDR(allocatedKebutuhan)}</span>
                          </div>
                          <div className="flex justify-between text-rose-400">
                            <span>(-) Pengeluaran Tetap:</span>
                            <span>-{formatIDR(totalFixedExpenses)}</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>Sisa Kebutuhan Fleksibel:</span>
                            <span>{formatIDR(flexibleKebutuhan)}</span>
                          </div>
                          <div className="flex justify-between text-slate-400">
                            <span>(+) Jatah Keinginan (30%):</span>
                            <span>{formatIDR(allocatedKeinginan)}</span>
                          </div>
                          <div className="flex justify-between border-t border-slate-800 pt-1 text-white font-bold">
                            <span>Total Budget Fleksibel:</span>
                            <span>{formatIDR(flexibleKebutuhan + allocatedKeinginan)}</span>
                          </div>
                          <div className="flex justify-between text-teal-400 font-black text-[10.5px] mt-1 border-t border-dashed border-slate-800 pt-1">
                            <span>Batas Harian ({totalDaysInMonth} hari):</span>
                            <span>{formatIDR(dailyLimit)} / hari</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Breakdown row */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-900/40 text-[10px] text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-teal-400" />
                      <span>Kebutuhan: <strong className="text-slate-200 font-mono font-bold">{formatIDR(spentKebutuhanToday)}</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-cyan-400" />
                      <span>Keinginan: <strong className="text-slate-200 font-mono font-bold">{formatIDR(spentKeinginanToday)}</strong></span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 2. ACTIVE PRIORITY STAGE */}
            {activeStage && (
              <div className="p-5 rounded-3xl bg-slate-900/40 border border-slate-800/80 backdrop-blur-md space-y-4 animate-fadeIn" style={{ animationDelay: "50ms" }}>
                <div className="flex items-start justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-teal-400 font-mono">Tahap Prioritas Aktif (Level {activeStage.order})</span>
                    <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                      <PiggyBank className="h-4.5 w-4.5 text-teal-400" />
                      {activeStage.name}
                    </h3>
                    {activeStage.id === "dana_pensiun" && stages.find(s => s.id === "dana_anak")?.status === "skipped" && (
                      <div className="inline-block text-[9px] font-bold text-amber-400 bg-amber-950/20 px-2 py-1 rounded border border-amber-500/20 mt-1.5 leading-normal max-w-xs">
                        ⏩ Tahap 3 (Dana Anak) dilewati otomatis sesuai status pernikahan & jumlah anak di profil Anda
                      </div>
                    )}
                  </div>
                  <div className="h-9 w-9 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20 flex items-center justify-center text-xs font-mono font-bold">
                    {Math.min(Math.round((activeStage.currentAmount / activeStage.targetAmount) * 100), 100)}%
                  </div>
                </div>

                {/* Funding bar progress */}
                <div className="space-y-1.5">
                  <div className="h-2 w-full bg-slate-950/80 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-teal-400 rounded-full transition-all duration-700"
                      style={{ width: `${Math.min((activeStage.currentAmount / activeStage.targetAmount) * 100, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>{formatIDR(activeStage.currentAmount)}</span>
                    <span className="text-slate-500">Target: {formatIDR(activeStage.targetAmount)}</span>
                  </div>
                </div>

                {/* Detailed explanation rules */}
                <div className="p-3 rounded-2xl bg-slate-950/50 border border-slate-900/80 text-[10px] text-slate-400 space-y-1.5 leading-relaxed">
                  <div className="flex items-center gap-1.5 font-bold text-teal-400">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>Aturan Pemuatan Tangga</span>
                  </div>
                  <p>{activeStage.unlockRule}</p>
                  {activeStage.id === "dana_darurat" && (
                    <p className="text-amber-400/85 font-medium leading-normal mt-1">⚠️ Aturan Senrei: Dana Darurat wajib disimpan dalam cash likuid (tabungan/deposito) demi keamanan mutlak, dan tidak boleh menerima kontribusi investasi.</p>
                  )}
                </div>
              </div>
            )}

            {/* 3. SIGNATURE TANGGA PRIORITAS COMPONENT */}
            <div className="animate-fadeIn" style={{ animationDelay: "100ms" }}>
              <StaircaseVisual 
                stages={stages} 
                profile={profile} 
                onToggleDisplayMode={handleToggleDisplayMode} 
              />
            </div>

            {/* 4. DAILY PACING PROGRESS BARS */}
            <div className="animate-fadeIn" style={{ animationDelay: "150ms" }}>
              <PaceBar 
                categories={categoriesData} 
                cycleDay={currentDay} 
                cycleLength={totalDaysInMonth} 
              />
            </div>

            {/* 5. CONTRIBUTION HEATMAP & DETAILED DAY EXPANDER */}
            <div className="animate-fadeIn" style={{ animationDelay: "200ms" }}>
              <ActivityHeatmap transactions={transactions || []} />
            </div>

            {/* RECENT HISTORIC TRANSACTION LIST */}
            <div className="animate-fadeIn" style={{ animationDelay: "225ms" }}>
              <TransactionList 
                transactions={transactions || []} 
                onDeleteTransaction={handleDeleteTransaction} 
                onUpdateTransaction={handleUpdateTransaction}
              />
            </div>
          </>
        ) : activeTab === "analisis" ? (
          <div className="animate-fadeIn">
            <AnalyticsTab transactions={transactions || []} monthlyIncome={profile?.incomeMonthly || 0} />
          </div>
        ) : activeTab === "goals" ? (
          <div className="space-y-4 animate-fadeIn">
            {/* Sliding Sub-tab for Goals/Edukasi */}
            <div className="flex p-1 bg-slate-900 border border-slate-800/80 rounded-2xl relative">
              <button
                onClick={() => setGoalsSubTab("target")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all z-10 cursor-pointer ${
                  goalsSubTab === "target"
                    ? "bg-teal-500 text-slate-950 shadow-md font-extrabold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                🎯 Target Finansial
              </button>
              <button
                onClick={() => setGoalsSubTab("edukasi")}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all z-10 cursor-pointer ${
                  goalsSubTab === "edukasi"
                    ? "bg-teal-500 text-slate-950 shadow-md font-extrabold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                📚 Edukasi Keuangan
              </button>
            </div>

            {goalsSubTab === "target" ? (
              <div className="animate-fadeIn">
                <GoalsTab goals={goals} incomeMonthly={profile?.incomeMonthly || 0} />
              </div>
            ) : (
              /* SECTION 3.4 & 3.6: Triangle of Income (Edukasi Khusus Sandwich Generation) */
              <div className="space-y-4 animate-fadeIn">
                <div className="p-5 bg-slate-900/40 rounded-3xl border border-slate-800/80 backdrop-blur-md space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20">
                      <TrendingUp className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-slate-100 tracking-tight">
                        Mengenal Triangle of Income
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Komposisi pendapatan sehat untuk mencapai Sustainment
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    Kemandirian finansial sejati tidak hanya bergantung pada gaji bulananmu. Berdasarkan framework 
                    edukasi keuangan modern, pendapatanmu idealnya ditopang oleh <strong>3 pilar segitiga</strong>:
                  </p>

                  {/* Triangle Visualization card */}
                  <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/60 relative overflow-hidden flex flex-col items-center">
                    <div className="w-0 h-0 border-l-[60px] border-l-transparent border-r-[60px] border-r-transparent border-b-[100px] border-b-teal-500/20 relative flex justify-center items-end my-4">
                      {/* Top: Active */}
                      <span className="absolute -top-6 text-[10px] font-mono font-bold text-teal-300 uppercase">1. Active Income</span>
                      {/* Bottom Left: Portfolio */}
                      <span className="absolute -bottom-5 -left-12 text-[10px] font-mono font-bold text-cyan-400 uppercase">2. Portfolio</span>
                      {/* Bottom Right: Productive */}
                      <span className="absolute -bottom-5 -right-12 text-[10px] font-mono font-bold text-indigo-400 uppercase">3. Productive</span>
                    </div>
                  </div>

                  {/* Breakdown metrics dynamically simulated from user monthly income */}
                  <div className="space-y-3 pt-3">
                    {/* 1. Active Income */}
                    <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-start gap-3">
                      <div className="w-5 h-5 rounded-md bg-teal-500/15 text-teal-400 flex items-center justify-center font-mono text-[10px] font-bold shrink-0 mt-0.5">
                        1
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-slate-200">Active Income (Gaji Pokok)</span>
                        <p className="text-[10px] text-slate-400 leading-normal">
                          Pilar utama saat memulai karir. Angka aktifmu saat ini diset sebesar{" "}
                          <strong className="text-teal-300 font-mono">{formatIDR(profile.incomeMonthly)}</strong> per bulan. 
                          Dana ini harus disalurkan dengan bijak untuk kebutuhan harian, hiburan, dan penuntasan Tangga Prioritas.
                        </p>
                      </div>
                    </div>

                    {/* 2. Portfolio Income */}
                    <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-start gap-3">
                      <div className="w-5 h-5 rounded-md bg-cyan-500/15 text-cyan-400 flex items-center justify-center font-mono text-[10px] font-bold shrink-0 mt-0.5">
                        2
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-slate-200">Portfolio Income (Aset & Investasi)</span>
                        <p className="text-[10px] text-slate-400 leading-normal">
                          Hasil dari menabung berurutan. Setelah <strong>Dana Darurat</strong> dan <strong>Tempat Tinggal</strong> terlunasi, 
                          akumulasi uangmu yang diinvestasikan pada reksa dana, obligasi, atau saham akan menghasilkan dividen dan capital gain yang terus bertumbuh otomatis.
                        </p>
                      </div>
                    </div>

                    {/* 3. Productive Income */}
                    <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-start gap-3">
                      <div className="w-5 h-5 rounded-md bg-indigo-500/15 text-indigo-400 flex items-center justify-center font-mono text-[10px] font-bold shrink-0 mt-0.5">
                        3
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-slate-200">Productive Income (Bisnis Sampingan)</span>
                        <p className="text-[10px] text-slate-400 leading-normal">
                          Pendapatan sampingan (*side hustle*) dari aset produktif, royalti, usaha waralaba, atau mengomersialkan keahlian khusus yang kamu miliki di luar jam kerja utama.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sandwich Generation check / Unmeshment alert card */}
                <div className="p-5 bg-amber-950/20 border border-amber-500/20 rounded-3xl backdrop-blur-md space-y-3.5">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <h4 className="text-sm font-bold text-amber-300 uppercase tracking-wider">
                      Misi Senrei: Hentikan Sandwich Generation
                    </h4>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Di Indonesia, banyak milenial dan Gen Z terjebak membiayai anak sekaligus orang tua di saat bersamaan. 
                    Ini dinamakan <strong>Sandwich Generation</strong>. 
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Senrei hadir dengan logika <strong>Tangga Prioritas Berurutan</strong> agar kamu dipaksa mendanai 
                    kesejahteraan hari tuamu terlebih dahulu di Tangga ke-4. Dengan lunasnya pensiunmu, kamu memutus 
                    rantai sandwich generation agar anakmu kelak tidak terbebani menyokongmu saat kamu menua.
                  </p>
                  <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 text-[10px] text-slate-400 italic">
                    “Anak kita butuh warisan berupa orang tua yang mandiri secara finansial di hari tua.” — Prita Ghozie
                  </div>
                </div>
              </div>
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

      {/* FLOATING ACTION OVERLAY MODAL */}
      {showAddModal && (
        <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800/80 rounded-3xl p-5 space-y-4 shadow-2xl relative animate-scaleIn">
            {/* Header / Tabs */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex gap-2">
                <button
                  onClick={() => setModalInputTab("ai")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    modalInputTab === "ai"
                      ? "bg-teal-500/10 text-teal-400 border border-teal-500/20"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-teal-400" /> AI Parser
                </button>
                <button
                  onClick={() => setModalInputTab("manual")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                    modalInputTab === "manual"
                      ? "bg-teal-500/10 text-teal-400 border border-teal-500/20"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5 text-teal-400" /> Manual
                </button>
              </div>

              <button
                onClick={() => setShowAddModal(false)}
                className="px-2 py-1 rounded-lg bg-slate-950/50 hover:bg-rose-500/15 hover:text-rose-400 text-slate-400 border border-slate-850 transition-colors cursor-pointer text-[10px] font-bold"
              >
                Tutup
              </button>
            </div>

            {/* Modal Body */}
            <div className="max-h-[60vh] overflow-y-auto pr-1">
              {modalInputTab === "ai" ? (
                <AITransactionInput 
                  onConfirmTransaction={handleAddTransaction} 
                  activeStageId={activeStage?.id || "dana_darurat"}
                />
              ) : (
                <TransactionForm 
                  stages={stages} 
                  goals={goals}
                  activeStageId={activeStage?.id || "dana_darurat"} 
                  onSubmit={handleAddTransaction} 
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* BRAND-NEW PREMIUM BOTTOM FLOATING NAVIGATION BAR */}
      <div className="absolute bottom-5 left-4 right-4 z-40 bg-slate-900/90 backdrop-blur-xl border border-slate-800/80 px-6 py-2 flex items-center justify-between rounded-[28px] h-16 shadow-[0_15px_35px_rgba(0,0,0,0.8)]">
        
        {/* Left Slot 1: Dashboard */}
        <button
          onClick={() => setActiveTab("dashboard")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Dashboard"
          id="nav-dashboard"
        >
          {activeTab === "dashboard" && (
            <div className="absolute inset-0 bg-lime-500/10 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <LayoutGrid className={`h-5 w-5 transition-transform ${activeTab === "dashboard" ? "text-lime-400 scale-110 drop-shadow-[0_0_8px_rgba(163,230,53,0.5)]" : "text-slate-400 group-hover:text-slate-200"}`} />
        </button>

        {/* Left Slot 2: Analisis */}
        <button
          onClick={() => setActiveTab("analisis")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Analisis Kas"
          id="nav-analisis"
        >
          {activeTab === "analisis" && (
            <div className="absolute inset-0 bg-lime-500/10 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <Wallet className={`h-5 w-5 transition-transform ${activeTab === "analisis" ? "text-lime-400 scale-110 drop-shadow-[0_0_8px_rgba(163,230,53,0.5)]" : "text-slate-400 group-hover:text-slate-200"}`} />
        </button>

        {/* Center: Prominent Circular Floating Lime-Green 'Catat' Button */}
        <div className="flex items-center justify-center">
          <button
            onClick={() => {
              setModalInputTab("ai");
              setShowAddModal(true);
            }}
            className="h-12 w-12 rounded-full bg-[#bef264] hover:bg-[#bef264]/90 text-slate-950 font-bold flex items-center justify-center shadow-[0_5px_15px_rgba(190,242,100,0.4)] active:scale-90 hover:scale-105 transition-all cursor-pointer"
            title="Catat Transaksi Baru (AI)"
            id="nav-catat"
          >
            <Plus className="h-6 w-6 text-slate-950 stroke-[3.5]" />
          </button>
        </div>

        {/* Right Slot 1: Target Saya & Edukasi */}
        <button
          onClick={() => setActiveTab("goals")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Target Finansial"
          id="nav-goals"
        >
          {activeTab === "goals" && (
            <div className="absolute inset-0 bg-lime-500/10 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <ArrowLeftRight className={`h-5 w-5 transition-transform ${activeTab === "goals" ? "text-lime-400 scale-110 drop-shadow-[0_0_8px_rgba(163,230,53,0.5)]" : "text-slate-400 group-hover:text-slate-200"}`} />
        </button>

        {/* Right Slot 2: Profil */}
        <button
          onClick={() => setActiveTab("profil")}
          className="flex flex-col items-center justify-center p-2 rounded-2xl relative group cursor-pointer transition-all active:scale-90"
          title="Profil Pengguna"
          id="nav-profil"
        >
          {activeTab === "profil" && (
            <div className="absolute inset-0 bg-lime-500/10 rounded-2xl scale-125 animate-pulse-subtle" />
          )}
          <User className={`h-5 w-5 transition-transform ${activeTab === "profil" ? "text-lime-400 scale-110 drop-shadow-[0_0_8px_rgba(163,230,53,0.5)]" : "text-slate-400 group-hover:text-slate-200"}`} />
        </button>

      </div>

    </div>
  );
}
