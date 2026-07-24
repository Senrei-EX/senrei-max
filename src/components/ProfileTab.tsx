import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { UserProfile, MoneyPersonality, Subscription, PaymentMethod, TransactionCategory } from "../types";
import { db, syncStagesProgress, MACRO_CONTEXTS, calculateStageTargets, processAutoSubscriptions, hashPin } from "../lib/db";
import { PAYMENT_METHOD_CATEGORIES, getFundingSources } from "../lib/paymentRegistry";
import { confirmAsync, useToast } from "./ui/Toast";
import CustomSelect from "./ui/CustomSelect";
import { formatIDR } from "../lib/formatters";
import { Overlay } from "./ui/Overlay";
import { motion } from "motion/react";
import { PERSONA_MAP } from "./MoneyPersonalityQuiz";
import { useTheme } from "../lib/ThemeContext";
import {
  User, 
  Wallet, 
  Home,
  MapPin, 
  Users, 
  Settings, 
  TrendingUp, 
  AlertTriangle,
  RotateCcw,
  Check,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  Info,
  Upload,
  ZoomIn,
  ZoomOut,
  Plus,
  Trash2,
  Play,
  Pause,
  Calendar,
  CreditCard,
  ChevronDown,
  ChevronUp,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Download
} from "lucide-react";

interface ProfileTabProps {
  profile: UserProfile;
  onResetApp: () => void;
  initialSection?: "profil" | "expenses" | "targets" | "custom_ai" | "about";
}

// Payment method & funding source dikelola di paymentRegistry.ts (SSOT P1).
const ALL_PAYMENT_METHODS = PAYMENT_METHOD_CATEGORIES;
const ALL_FUNDING_SOURCES = getFundingSources([], false);

export default function ProfileTab({ profile, onResetApp, initialSection = "profil" }: ProfileTabProps) {
  const { mode, setMode, accent, setAccent } = useTheme();
  const { showToast } = useToast();
  const [activeSection, setActiveSection] = useState<"profil" | "expenses" | "targets" | "custom_ai" | "about">(initialSection as any);
  const prevInitialSectionRef = useRef(initialSection);

  // Sync initialSection prop only when it actually changes from the parent
  useEffect(() => {
    if (initialSection && prevInitialSectionRef.current !== initialSection) {
      setActiveSection(initialSection as any);
      prevInitialSectionRef.current = initialSection;
    }
  }, [initialSection]);

  const [name, setName] = useState(profile.name);
  const [incomeMonthly, setIncomeMonthly] = useState<number>(profile.incomeMonthly);
  const [city, setCity] = useState(profile.city);
  const [maritalStatus, setMaritalStatus] = useState<"single" | "married" | "married_with_kids">(profile.maritalStatus);
  const [numChildren, setNumChildren] = useState<number>(profile.numChildren || 0);
  const [moneyPersonality, setMoneyPersonality] = useState<MoneyPersonality>(profile.moneyPersonality);
  
  // Stage data untuk overlay Tentang
  const allStages = useLiveQuery(() => db.stages.orderBy("order").toArray()) || [];
  const visibleStages = allStages.filter((s) => s.status !== "skipped").map((s, idx) => ({ ...s, order: idx + 1 }));
  const completedStages = visibleStages.filter((s) => s.status === "completed");
  const activeStages = visibleStages.filter((s) => s.status === "active");
  const completedCount = completedStages.length;
  const allDone = activeStages.length === 0 && completedCount > 0;
  const activeStage = activeStages[0] || null;
  const activePos = activeStage ? visibleStages.findIndex((s) => s.id === activeStage.id) + 1 : -1;

  // CYCLE = total hari pakai Senrei (hari ke-1 pas onboard, besok 2, dst).
  const startRef = profile?.onboardedAt ? new Date(profile.onboardedAt) : new Date();
  const now = new Date();
  const msPerDay = 24 * 60 * 60 * 1000;
  const dayDiff = Math.floor((now.getTime() - startRef.getTime()) / msPerDay);
  const cycleN = Math.max(1, dayDiff + 1);
  const activeId = activeStage?.id || "";
  const pathTitle = allDone
    ? "ALL VOWS"
    : activeId === "dana_darurat" ? "EMERGENCY"
    : activeId === "tempat_tinggal" ? "HOME"
    : activeId === "dana_anak" ? "FAMILY"
    : activeId === "dana_pensiun" ? "RETIREMENT"
    : "ALL VOWS";
  const rankTitle = allDone
    ? "GRAND MENTOR"
    : activePos === 1 ? "NOVICE"
    : activePos === 2 ? "ASSASSIN"
    : activePos === 3 ? "MASTER ASSASSIN"
    : activePos === 4 ? "MENTOR"
    : "";
  
  // AI Endpoint
  const [customAiEndpoint, setCustomAiEndpoint] = useState(profile.customAiEndpoint || "");
  const [customAiKey, setCustomAiKey] = useState(profile.customAiKey || "");
  const [geminiApiKey, setGeminiApiKey] = useState(profile.geminiApiKey || "");
  const [customAiModel, setCustomAiModel] = useState(profile.customAiModel || "");
  const [aiMode, setAiMode] = useState<"gemini" | "custom" | "local">(profile.aiMode || "local");
  
  // Custom Profile Photo
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(profile.avatarUrl);

  // Crop Modal States & Handlers
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragStart({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      setDragStart({
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y
      });
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    setPosition({
      x: e.touches[0].clientX - dragStart.x,
      y: e.touches[0].clientY - dragStart.y
    });
  };

  const handleCropSave = () => {
    if (!cropImageSrc) return;

    const img = new Image();
    img.src = cropImageSrc;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 256, 256);

      const boxSize = 240;
      const imgWidth = img.naturalWidth;
      const imgHeight = img.naturalHeight;

      const scaleBase = Math.max(boxSize / imgWidth, boxSize / imgHeight);
      const baseWidth = imgWidth * scaleBase;
      const baseHeight = imgHeight * scaleBase;

      const zoomedWidth = baseWidth * zoom;
      const zoomedHeight = baseHeight * zoom;

      const xOffset = (boxSize - zoomedWidth) / 2 + position.x;
      const yOffset = (boxSize - zoomedHeight) / 2 + position.y;

      const drawScale = 256 / boxSize;

      ctx.save();
      ctx.drawImage(
        img,
        xOffset * drawScale,
        yOffset * drawScale,
        zoomedWidth * drawScale,
        zoomedHeight * drawScale
      );
      ctx.restore();

      const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.8);
      setAvatarUrl(compressedDataUrl);
      setCropImageSrc(null);
    };
  };

  const [cycleStartDay, setCycleStartDay] = useState<number>(profile.cycleStartDay || 1);
  const [fixedRentAmount, setFixedRentAmount] = useState<number>(profile.fixedRentAmount || 0);
  const [bufferRatio, setBufferRatio] = useState<number>(profile.bufferRatio ?? 0.10);
  const [savingsContribution, setSavingsContribution] = useState<number>(
    profile.monthlySavingsContribution !== undefined ? profile.monthlySavingsContribution : Math.round((profile.incomeMonthly || 0) * 0.1)
  );
  const [billingCycles, setBillingCycles] = useState<Record<string, { statementDay: number; dueDay: number }>>(
    profile.billingCycles || {
      "SPayLater": { statementDay: 15, dueDay: 25 },
      "GoPay Later": { statementDay: 15, dueDay: 1 },
      "Kredivo": { statementDay: 0, dueDay: 0 },
      "BCA Visa": { statementDay: 10, dueDay: 25 }
    }
  );

  // Custom Targets Toggles & Manual Inputs
  const [isEmergencyManual, setIsEmergencyManual] = useState(profile.customEmergencyTarget !== undefined);
  const [customEmergency, setCustomEmergency] = useState<number>(profile.customEmergencyTarget || 15000000);

  const [isHousingManual, setIsHousingManual] = useState(profile.customHousingTarget !== undefined);
  const [customHousing, setCustomHousing] = useState<number>(profile.customHousingTarget || 30000000);

  const [isChildManual, setIsChildManual] = useState(profile.customChildTarget !== undefined);
  const [customChild, setCustomChild] = useState<number>(profile.customChildTarget || 40000000);

  const [isRetirementManual, setIsRetirementManual] = useState(profile.customRetirementTarget !== undefined);
  const [customRetirement, setCustomRetirement] = useState<number>(profile.customRetirementTarget || 150000000);

  // Preferences
  const [preferredPaymentMethods, setPreferredPaymentMethods] = useState<string[]>(
    profile.preferredPaymentMethods || ["Cash", "QRIS", "Bank Transfer", "E-Wallet"]
  );
  const [preferredFundingSources, setPreferredFundingSources] = useState<string[]>(
    profile.preferredFundingSources || ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"]
  );
  const [customFundingSources, setCustomFundingSources] = useState<{ id: string; label: string; category: string }[]>(
    profile.customFundingSources || []
  );

  // Subscriptions reactive query
  const subscriptions = useLiveQuery(() => db.subscriptions.toArray()) || [];

  // Subscription management states
  const [showAddSubForm, setShowAddSubForm] = useState(false);
  const [subName, setSubName] = useState("");
  const [subAmount, setSubAmount] = useState<number>(0);
  const [subBillingDay, setSubBillingDay] = useState<number>(5);
  const [subCategory, setSubCategory] = useState<TransactionCategory>(TransactionCategory.Kebutuhan);
  const [subPaymentMethod, setSubPaymentMethod] = useState<PaymentMethod>(PaymentMethod.QRIS);
  const [subFundingSource, setSubFundingSource] = useState("BCA");
  const [subBillingIntervalMonths, setSubBillingIntervalMonths] = useState<number>(1);

  const [pinLockEnabled, setPinLockEnabled] = useState(profile.pinLockEnabled || false);
  const [pinLockCode, setPinLockCode] = useState(profile.pinLockCode || "");
  const [pinSecurityQuestion, setPinSecurityQuestion] = useState(profile.pinSecurityQuestion || "");
  const [pinSecurityAnswer, setPinSecurityAnswer] = useState(profile.pinSecurityAnswer || "");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);

  // Sync state if profile prop changes
  useEffect(() => {
    setName(profile.name);
    setIncomeMonthly(profile.incomeMonthly);
    setCity(profile.city);
    setMaritalStatus(profile.maritalStatus);
    setNumChildren(profile.numChildren || 0);
    setMoneyPersonality(profile.moneyPersonality);
    setAvatarUrl(profile.avatarUrl);
    setCycleStartDay(profile.cycleStartDay || 1);
    setSavingsContribution(profile.monthlySavingsContribution !== undefined ? profile.monthlySavingsContribution : Math.round((profile.incomeMonthly || 0) * 0.1));
    setBillingCycles(profile.billingCycles || {
      "SPayLater": { statementDay: 15, dueDay: 25 },
      "GoPay Later": { statementDay: 15, dueDay: 1 },
      "Kredivo": { statementDay: 0, dueDay: 0 },
      "BCA Visa": { statementDay: 10, dueDay: 25 }
    });
    setIsEmergencyManual(profile.customEmergencyTarget !== undefined);
    setCustomEmergency(profile.customEmergencyTarget || 15000000);
    setIsHousingManual(profile.customHousingTarget !== undefined);
    setCustomHousing(profile.customHousingTarget || 30000000);
    setIsChildManual(profile.customChildTarget !== undefined);
    setCustomChild(profile.customChildTarget || 40000000);
    setIsRetirementManual(profile.customRetirementTarget !== undefined);
    setCustomRetirement(profile.customRetirementTarget || 150000000);
    setPreferredPaymentMethods(profile.preferredPaymentMethods || ["Cash", "QRIS", "Bank Transfer", "E-Wallet"]);
    setPreferredFundingSources(profile.preferredFundingSources || ["Cash Wallet", "BCA", "GoPay", "DANA", "OVO"]);
    setCustomFundingSources(profile.customFundingSources || []);
    setPinLockEnabled(profile.pinLockEnabled || false);
    setPinLockCode(profile.pinLockCode || "");
    setPinSecurityQuestion(profile.pinSecurityQuestion || "");
    setPinSecurityAnswer(profile.pinSecurityAnswer || "");
    setCustomAiEndpoint(profile.customAiEndpoint || "");
    setCustomAiKey(profile.customAiKey || "");
    setGeminiApiKey(profile.geminiApiKey || "");
    setCustomAiModel(profile.customAiModel || "");
    setAiMode(profile.aiMode || "local");
  }, [profile]);

  // Handle live calculation recommendations for previewing targets
  const tempProfile: UserProfile = {
    name,
    incomeMonthly,
    city,
    maritalStatus,
    numChildren,
    moneyPersonality,
    currencyPreference: "IDR",
    isOnboarded: true,
  };
  const defaultTargets = calculateStageTargets(tempProfile);

  const handleTestConnection = async () => {
    setTestResult(null);
    setTesting(true);
    try {
      const payload: any = { isTestConnection: true, aiMode };
      if (aiMode === "gemini") {
        payload.customAiKey = geminiApiKey.trim();
      }
      if (aiMode === "custom") {
        payload.customAiEndpoint = customAiEndpoint;
        payload.customAiKey = customAiKey;
        payload.customAiModel = customAiModel;
      }
      const res = await fetch("/api/parse-transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let data: any;
      try {
        data = await res.json();
      } catch {
        const text = await res.text().catch(() => "");
        setTestResult({ success: false, message: `Server mengembalikan respons bukan-JSON (${res.status}): ${text.slice(0, 120)}` });
        return;
      }
      if (data.success) {
        setTestResult({ success: true, message: aiMode === "local" ? "Mode lokal aktif ✓" : "Koneksi berhasil ✓" });
      } else {
        setTestResult({ success: false, message: data.aiError || `Koneksi gagal (${res.status})` });
      }
    } catch (err: any) {
      setTestResult({ success: false, message: err.message || "Gagal menghubungi server" });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveProfile = async () => {
    if (pinLockEnabled && pinLockCode.length !== 4 && pinLockCode.length !== 6) {
      alert("PIN harus berupa 4 atau 6 digit angka!");
      return;
    }
    try {

    const finalProfile: UserProfile = {
      ...profile,
      id: "current",
      name: name.trim() || "Kawan Senrei",
      incomeMonthly,
      city,
      maritalStatus,
      numChildren: maritalStatus === "married_with_kids" ? numChildren : 0,
      moneyPersonality,
      currencyPreference: "IDR",
      customEmergencyTarget: isEmergencyManual ? customEmergency : undefined,
      customHousingTarget: isHousingManual ? customHousing : undefined,
      customChildTarget: isChildManual && maritalStatus === "married_with_kids" ? customChild : undefined,
      customRetirementTarget: isRetirementManual ? customRetirement : undefined,
      isOnboarded: true,
      cycleStartDay,
      billingCycles,
      fixedRentAmount: fixedRentAmount || 0,
      bufferRatio: bufferRatio ?? 0.10,
      monthlySavingsContribution: savingsContribution,
      preferredPaymentMethods,
      preferredFundingSources,
      customFundingSources,
      avatarUrl,
      pinLockEnabled,
      pinLockCode: pinLockEnabled ? await hashPin(pinLockCode) : undefined,
      pinSecurityQuestion: pinLockEnabled ? pinSecurityQuestion : undefined,
      pinSecurityAnswer: pinLockEnabled && pinSecurityAnswer ? await hashPin(pinSecurityAnswer.toLowerCase().trim()) : undefined,
      geminiApiKey: geminiApiKey.trim() || undefined,
      customAiEndpoint: customAiEndpoint.trim() || undefined,
      customAiKey: customAiKey.trim() || undefined,
      customAiModel: customAiModel.trim() || undefined,
      aiMode,
    };

    // Update in DB
    await db.userProfile.put(finalProfile);

    // Dynamic targets update
    try {
      const targets = calculateStageTargets(finalProfile);
      const existingStages = await db.stages.orderBy("order").toArray();
      
      // Update stage targets directly
      const updatedStages = existingStages.map((stg) => {
        const target = targets[stg.id] || 0;
        let status = stg.status;
        // If we skipped the child fund stage due to marital status change
      if (stg.id === "dana_anak") {
        if (maritalStatus !== "married_with_kids") {
          status = "skipped";
        } else if (status === "skipped") {
          status = "locked";
        }
      }
      return {
        ...stg,
        targetAmount: target,
        status,
      };
    });

      await db.stages.bulkPut(updatedStages);
      try { await syncStagesProgress(); } catch (_) {}
    } catch (err) {
      console.error("Gagal menyimpan target tahapan:", err);
    }

    setSaveSuccess(true);
    showToast("Perubahan berhasil disimpan", "success");
    setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error("Gagal menyimpan profil:", err);
      showToast("Gagal menyimpan perubahan. Coba lagi.", "error");
    }
  };

  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) {
      alert("Nama langganan tidak boleh kosong!");
      return;
    }
    if (subAmount <= 0) {
      alert("Nominal tagihan harus lebih dari Rp 0!");
      return;
    }

    const newSub: Subscription = {
      name: subName.trim(),
      amount: subAmount,
      category: subCategory,
      paymentMethod: subPaymentMethod,
      fundingSource: subFundingSource,
      billingDay: subBillingDay,
      isActive: true,
      billingIntervalMonths: subBillingIntervalMonths
    };

    await db.subscriptions.add(newSub);

    // Reset Form
    setSubName("");
    setSubAmount(0);
    setSubBillingDay(5);
    setSubCategory(TransactionCategory.Kebutuhan);
    setSubPaymentMethod(PaymentMethod.QRIS);
    setSubFundingSource("BCA");
    setSubBillingIntervalMonths(1);
    setShowAddSubForm(false);
    
    // Auto post straight away if billing day is today or past today
    await processAutoSubscriptions();
  };

  const handleToggleSub = async (sub: Subscription) => {
    await db.subscriptions.update(sub.id!, {
      isActive: sub.isActive ? false : true
    });
    await processAutoSubscriptions();
  };

  const handleDeleteSub = async (id: number) => {
    if (await confirmAsync("Apakah Anda yakin ingin menghapus langganan ini? Transaksi bulanan yang sudah ter-post tidak akan terhapus.")) {
      await db.subscriptions.delete(id);
    }
  };

  // Backup: ekspor seluruh tabel DB ke file JSON
  const handleExportBackup = async () => {
    try {
      const backup = {
        version: 1,
        exportedAt: Date.now(),
        transactions: await db.transactions.toArray(),
        stages: await db.stages.toArray(),
        userProfile: await db.userProfile.toArray(),
        goals: await db.goals.toArray(),
        subscriptions: await db.subscriptions.toArray(),
        paymentMethods: await db.paymentMethods.toArray(),
        installmentPlans: await db.installmentPlans.toArray(),
        learnedMerchants: await db.learnedMerchants.toArray(),
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `senrei-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Backup berhasil diekspor.", "success");
    } catch (e) {
      showToast("Gagal mengekspor backup.", "error");
    }
  };

  // Restore: pulihkan dari file JSON (overwrite tiap tabel)
  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (data.transactions) await db.transactions.bulkPut(data.transactions);
      if (data.stages) await db.stages.bulkPut(data.stages);
      if (data.userProfile) await db.userProfile.bulkPut(data.userProfile);
      if (data.goals) await db.goals.bulkPut(data.goals);
      if (data.subscriptions) await db.subscriptions.bulkPut(data.subscriptions);
      if (data.paymentMethods) await db.paymentMethods.bulkPut(data.paymentMethods);
      if (data.installmentPlans) await db.installmentPlans.bulkPut(data.installmentPlans);
      if (data.learnedMerchants) await db.learnedMerchants.bulkPut(data.learnedMerchants);
      await syncStagesProgress();
      showToast("Backup berhasil dipulihkan. Muat ulang aplikasi.", "success");
      setTimeout(() => location.reload(), 1200);
    } catch (err) {
      showToast("File backup tidak valid.", "error");
    } finally {
      e.target.value = "";
    }
  };


  const formatNumberWithDots = (num: number): string => {
    return new Intl.NumberFormat("id-ID").format(num);
  };

  const parseNumberFromDots = (str: string): number => {
    const clean = str.replace(/[^\d]/g, "");
    return parseInt(clean, 10) || 0;
  };

  return (
    <div className="space-y-4 animate-fadeIn pb-8 relative">
      {/* ABOUT OVERLAY — fullscreen dark screen, render via portal ke body biar fixed works */}
      {activeSection === "about" && createPortal(
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[60] bg-[#0B1511] flex flex-col items-center px-6 py-16"
        >
          {/* Back button */}
          <button
            onClick={() => setActiveSection("profil")}
            className="absolute top-6 left-4 w-8 h-8 flex items-center justify-center text-white/40 hover:text-white/80 transition-colors cursor-pointer"
            aria-label="Kembali ke Pengaturan"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          {/* TOP: Wordmark + Sigil (shrink-0) */}
          <div className="flex flex-col items-center shrink-0">
            <p className="text-[9px] tracking-[0.35em] uppercase text-[#C4983E]/50 font-sans mb-5">
              SENREI
            </p>
            <div className="w-[88px] h-[88px] rounded-2xl border border-[#C4983E]/30 flex items-center justify-center shadow-[0_0_40px_rgba(196,152,62,0.15)]">
              <img src="/senrei-mark-128.png" alt="Senrei" className="h-9 w-auto" />
            </div>
          </div>

          {/* Gap ke MEMORY */}
          <div className="mt-10" />

          {/* BLOK 1: MEMORY */}
          <div className="shrink-0 text-center">
            <p className="text-[9px] tracking-[0.35em] uppercase text-[#C4983E]/50 font-sans mb-3">
              MEMORY — CYCLE <span className="font-mono">{cycleN}</span>
            </p>
            <p className="font-display text-base text-white/80 leading-relaxed mt-2">
              THE PATH OF {pathTitle}
            </p>
          </div>

          {/* BLOK 2: RANK */}
          <div className="shrink-0 text-center mt-8">
            <p className="text-[9px] tracking-[0.35em] uppercase text-[#C4983E]/50 font-sans mb-3">
              CURRENT RANK
            </p>
            <p className="font-display text-xl font-semibold text-[#C4983E] leading-tight">{rankTitle}</p>
          </div>

          {/* Divider pendek */}
          <div className="mx-auto w-10 h-px bg-[var(--card)]/10 my-8 shrink-0" />

          {/* BLOK 2: Kartu Kelas (dinamis) */}
          <div className="shrink-0 text-center">
            <p className="text-[9px] tracking-[0.35em] uppercase text-[#C4983E]/50 font-sans mb-3">
              CLASS DETECTED
            </p>
              {(() => {
                const entry = profile.moneyPersonality ? PERSONA_MAP[profile.moneyPersonality] : null;
                if (entry) {
                  return (
                    <>
                      <p className="font-display text-xl font-semibold text-[#C4983E] leading-tight">{entry.name}</p>
                      <p className="font-display text-sm italic text-white/80 leading-relaxed mt-2 max-w-xs px-4">
                        &ldquo;{entry.flavor}&rdquo;
                      </p>
                    </>
                  );
                }
                return (
                  <div>
                    <p className="text-xs text-white/40">Profils not yet detected</p>
                    <button onClick={() => setActiveSection("profil")} className="mt-3 text-[10px] tracking-wide uppercase text-[#C4983E]/70 hover:text-[#C4983E] transition-colors cursor-pointer">
                      Take the Quiz
                    </button>
                  </div>
                );
              })()}
          </div>

          {/* Push credit ke bawah */}
          <div className="flex-1" />

          {/* BOTTOM: Versi + Credit */}
          <div className="shrink-0 text-center text-xs text-white/70 font-sans space-y-1">
            <p className="font-mono font-medium">v0.4.0 "Animus"</p>
            <p className="text-[10px] text-white/60 italic">Forged Through a Leap of Faith — Robbi</p>
          </div>
        </motion.div>,
        document.body
      )}

      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[var(--text-primary)] flex items-center gap-2">
            <Settings className="h-5 w-5 text-[var(--accent)]" /> Profil & Pengaturan
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Kustomisasi foto profil, target tangga prioritas, & preferensi akun Anda.
          </p>
        </div>
      </div>

      {/* SECTIONS TABS */}
      <div className="flex gap-1.5 p-1 bg-[var(--tab-bar)] border border-slate-205 rounded-2xl overflow-x-auto scrollbar-none">
        {[
          { id: "profil", label: "Akun & Identitas" },
          { id: "expenses", label: "Biaya Tetap" },
          { id: "targets", label: "Target Tangga" },
          { id: "custom_ai", label: "AI Endpoint" },
          { id: "about", label: "Tentang" }
        ].map((sec) => (
          <button
            key={sec.id}
            onClick={() => setActiveSection(sec.id as any)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
              activeSection === sec.id
                ? "bg-[var(--accent)] text-white shadow-sm"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="bg-[var(--card)] border border-[var(--border)] shadow-sm rounded-2xl p-5 space-y-4">
        
        {activeSection === "profil" && (
          <div className="space-y-4 animate-fadeIn">
            
            {/* AVATAR SELECTOR & UPLOADER */}
            <div className="flex flex-col items-center justify-center p-4 bg-[var(--card)] rounded-2xl border border-[var(--border)] gap-3.5 relative overflow-hidden">
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-full border-2 border-emerald-700 overflow-hidden flex items-center justify-center bg-[var(--card)] shadow-sm aspect-square shrink-0">
                  <img
                    src={avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"}
                    alt="User Avatar Preview"
                    className="w-full h-full object-cover aspect-square shrink-0"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
              <div className="flex flex-col items-center gap-1">
                <label className="cursor-pointer bg-[var(--card)] hover:bg-[var(--tab-bar)] text-[var(--accent)] border border-[var(--border)] hover:border-emerald-700/30 px-3.5 py-1.5 rounded-xl text-[10px] font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0">
                  <Upload className="h-3 w-3" />
                  <span>Ganti Foto Profil</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                          const img = new Image();
                          img.src = reader.result as string;
                          img.onload = () => {
                            setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
                            setCropImageSrc(reader.result as string);
                            setZoom(1);
                            setPosition({ x: 0, y: 0 });
                          };
                        };
                        reader.readAsDataURL(file);
                        e.target.value = ""; // Reset
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <p className="text-[8.5px] text-[var(--text-secondary)] font-sans text-center mt-1">Saran: foto persegi 1:1, max 5MB. Tersimpan otomatis di browser.</p>
              </div>
            </div>

            {/* CROP MODAL OVERLAY */}
            {(() => {
              if (!cropImageSrc) return null;
              const boxSize = 240;
              const scaleBase = imageSize.width > 0 && imageSize.height > 0
                ? Math.max(boxSize / imageSize.width, boxSize / imageSize.height)
                : 1;
              const baseWidth = imageSize.width * scaleBase;
              const baseHeight = imageSize.height * scaleBase;

              return (
                <Overlay>
                  <div className="bg-[var(--card)] rounded-2xl border border-[var(--border)] p-5 w-full max-w-sm shadow-xl space-y-4 animate-scaleIn">
                    <div className="text-center">
                      <h3 className="text-xs font-bold text-[var(--text-primary)]">Sesuaikan Foto Profil</h3>
                      <p className="text-[9px] text-[var(--text-secondary)] mt-0.5">Geser foto untuk memposisikan, gunakan slider untuk zoom.</p>
                    </div>

                    {/* Circular Crop Frame Area */}
                    <div className="flex justify-center">
                      <div 
                        className="relative w-[240px] h-[240px] rounded-full overflow-hidden bg-[var(--tab-bar)] border border-[var(--border)] cursor-grab select-none active:cursor-grabbing shrink-0 aspect-square"
                        onMouseDown={handleMouseDown}
                        onMouseMove={handleMouseMove}
                        onMouseUp={handleMouseUp}
                        onMouseLeave={handleMouseUp}
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleMouseUp}
                      >
                        {/* Image Inside Circle */}
                        <div 
                          className="absolute pointer-events-none"
                          style={{
                            width: `${baseWidth * zoom}px`,
                            height: `${baseHeight * zoom}px`,
                            left: `${(boxSize - baseWidth * zoom) / 2 + position.x}px`,
                            top: `${(boxSize - baseHeight * zoom) / 2 + position.y}px`,
                          }}
                        >
                          <img
                            src={cropImageSrc}
                            alt="Original Upload"
                            className="w-full h-full object-cover pointer-events-none max-w-none"
                            draggable={false}
                          />
                        </div>

                        {/* Dark Outer Mask Overlay */}
                        <div className="absolute inset-0 border-[6px] border-white/40 pointer-events-none rounded-full" />
                      </div>
                    </div>

                    {/* Zoom Slider Control */}
                    <div className="flex items-center gap-3 px-2 bg-[var(--card)] p-2.5 rounded-xl border border-[var(--border)]">
                      <ZoomOut className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                      <input
                        type="range"
                        min="1"
                        max="3"
                        step="0.01"
                        value={zoom}
                        onChange={(e) => {
                          const newZoom = parseFloat(e.target.value);
                          setZoom(newZoom);
                        }}
                        className="w-full accent-emerald-800 h-1 bg-[var(--border)] rounded-lg appearance-none cursor-pointer"
                      />
                      <ZoomIn className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setCropImageSrc(null)}
                        className="flex-1 py-2 rounded-xl text-[10px] font-bold border border-[var(--border)] text-[var(--text-secondary)] bg-[var(--card)] hover:bg-[var(--tab-bar)] active:scale-98 transition-all"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleCropSave}
                        className="flex-1 py-2 rounded-xl text-[10px] font-bold bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:scale-98 text-white transition-all shadow-sm shadow-emerald-900/10"
                      >
                        Potong & Simpan
                      </button>
                    </div>
                  </div>
                </Overlay>
              );
            })()}

            {/* Name Input */}
            <div className="space-y-1">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Nama Panggilan</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-medium"
              />
            </div>

            {/* Income Input */}
            <div className="space-y-1">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Penghasilan Bulanan (IDR)</label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-[var(--text-muted)]">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatNumberWithDots(incomeMonthly)}
                  onChange={(e) => setIncomeMonthly(Math.max(0, parseNumberFromDots(e.target.value)))}
                  onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                  className="w-full text-xs rounded-xl bg-slate-55 border border-[var(--border)] pl-8 pr-3 py-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-medium"
                />
              </div>
            </div>

            {/* City Input */}
            <div className="space-y-1">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Kota Tinggal (Penyesuaian Makro)</label>
              <CustomSelect
                value={city}
                onChange={(v) => setCity(v)}
                buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
              >
                {Object.keys(MACRO_CONTEXTS).map((cityName) => (
                  <option key={cityName} value={cityName}>{cityName}</option>
                ))}
              </CustomSelect>
            </div>

            {/* Marital Status */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Status Hubungan</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "single", label: "Single" },
                  { id: "married", label: "Menikah" },
                  { id: "married_with_kids", label: "Punya Anak" }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMaritalStatus(item.id as any)}
                    className={`py-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                      maritalStatus === item.id 
                        ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold" 
                        : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Number of kids */}
            {maritalStatus === "married_with_kids" && (
              <div className="space-y-1 animate-slideDown">
                <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Jumlah Anak</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="6"
                    value={numChildren}
                    onChange={(e) => setNumChildren(parseInt(e.target.value, 10))}
                    className="flex-1 accent-emerald-800 cursor-pointer"
                  />
                  <span className="font-mono text-xs font-bold text-[var(--accent)] bg-[var(--accent-light)] px-3 py-1 rounded-lg border border-[var(--accent)]/20 shrink-0">
                    {numChildren} Anak
                  </span>
                </div>
              </div>
            )}

            {/* Money Personality */}
            <div className="space-y-1">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Karakter Finansial Anda</label>
              <CustomSelect
                value={moneyPersonality}
                onChange={(v) => setMoneyPersonality(v as MoneyPersonality)}
                buttonClassName="text-xs rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 pr-8 text-[var(--text-primary)] font-medium"
              >
                <option value={MoneyPersonality.Focus}>⚖️ Focus (Seimbang & Rasional)</option>
                <option value={MoneyPersonality.Vigilance}>🛡️ Vigilance (Sangat Hemat / Cemas)</option>
                <option value={MoneyPersonality.Status}>💎 Status (Konsumtif / Gengsi Sosial)</option>
                <option value={MoneyPersonality.Avoider}>🙈 Avoider (Menghindari Urusan Uang)</option>
              </CustomSelect>
            </div>

            {/* Tema Aplikasi & Palet Warna Aksen (Material You Style) */}
            <div className="space-y-3 p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-2xl">
              <div className="space-y-2">
                <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">Tema Tampilan Aplikasi</span>
                <div className="flex gap-1 p-1 rounded-xl bg-[var(--tab-bar)] border border-[var(--border)]">
                  {[
                    { value: "light" as const, label: "☀ Terang" },
                    { value: "dark" as const, label: "☾ Gelap" },
                    { value: "system" as const, label: "▣ Sistem" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMode(opt.value)}
                      className={`flex-1 px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        mode === opt.value
                          ? "bg-[var(--accent)] text-[var(--accent-text)] shadow-sm"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Palet Warna Aksen */}
              <div className="space-y-2 pt-2 border-t border-[var(--border-light)]">
                <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">Palet Warna Aksen (Material You)</span>
                <div className="grid grid-cols-5 gap-1.5">
                  {[
                    { id: "emerald", label: "Emerald", color: "#065F46" },
                    { id: "rose", label: "Pink 🌸", color: "#E11D48" },
                    { id: "violet", label: "Violet", color: "#7C3AED" },
                    { id: "blue", label: "Ocean", color: "#2563EB" },
                    { id: "amber", label: "Amber", color: "#D97706" },
                  ].map((p) => {
                    const isSelected = accent === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setAccent(p.id as any)}
                        className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-[var(--accent-light)] border-[var(--accent)] shadow-xs scale-105"
                            : "bg-[var(--card)] border-[var(--border)] hover:border-[var(--accent)]/40"
                        }`}
                      >
                        <div
                          className={`w-6 h-6 rounded-full shadow-xs transition-transform ${
                            isSelected ? "scale-110 ring-2 ring-offset-2 ring-offset-[var(--card)]" : ""
                          }`}
                          style={{ backgroundColor: p.color }}
                        />
                        <span className={`text-[9px] font-bold ${isSelected ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`}>
                          {p.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <hr className="border-t border-[var(--border-light)] my-1" />

            {/* === BAGIAN AKUN: Cara Bayar & Rekening (dulu tab "Akun") === */}
            <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl">
              <p className="text-[10px] text-[var(--text-primary)] leading-normal">
                ⚙️ Checklist cara bayar & rekening yang biasa Anda gunakan. Opsi input manual akan menyaring pilihan Anda agar proses pencatatan tidak terganggu opsi tak penting!
              </p>
            </div>

            {/* 1. Preferred Payment Methods */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">Cara Pembayaran Aktif</span>
              <div className="grid grid-cols-2 gap-1.5">
                {ALL_PAYMENT_METHODS.map((item) => {
                  const isChecked = preferredPaymentMethods.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          if (preferredPaymentMethods.length > 1) {
                            setPreferredPaymentMethods(preferredPaymentMethods.filter((x) => x !== item.id));
                          }
                        } else {
                          setPreferredPaymentMethods([...preferredPaymentMethods, item.id]);
                        }
                      }}
                      className={`p-2 rounded-xl text-left border text-[10px] transition-all flex items-center justify-between cursor-pointer ${
                        isChecked
                          ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold"
                          : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate mr-1">{item.label}</span>
                      <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-[var(--accent)] border-emerald-700 text-white" : "border-[var(--border)]"}`}>
                        {isChecked && "✓"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Preferred Funding Sources */}
            <div className="space-y-3 pt-2 border-t border-[var(--border)]">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">Daftar Rekening & Dompet Digital</span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  ...ALL_FUNDING_SOURCES,
                  ...customFundingSources
                ].map((item) => {
                  const isChecked = preferredFundingSources.includes(item.id);
                  const isCustom = customFundingSources.some(c => c.id === item.id);
                  return (
                    <div key={item.id} className="relative group">
                      <button
                        type="button"
                        onClick={() => {
                          if (isChecked) {
                            if (preferredFundingSources.length > 1) {
                              setPreferredFundingSources(preferredFundingSources.filter((x) => x !== item.id));
                            }
                          } else {
                            setPreferredFundingSources([...preferredFundingSources, item.id]);
                          }
                        }}
                        className={`w-full p-2 rounded-xl text-left border text-[10px] transition-all flex items-center justify-between cursor-pointer ${
                          isChecked
                            ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold"
                            : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="truncate mr-1">{item.label}</span>
                        <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-[var(--accent)] border-emerald-700 text-white" : "border-[var(--border)]"}`}>
                          {isChecked && "✓"}
                        </span>
                      </button>

                      {isCustom && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (await confirmAsync(`Hapus custom rekening/kartu "${item.id}"?`)) {
                              setCustomFundingSources(customFundingSources.filter(c => c.id !== item.id));
                              setPreferredFundingSources(preferredFundingSources.filter(x => x !== item.id));
                            }
                          }}
                          className="absolute -top-1.5 -right-1.5 bg-[var(--danger-bg)]0 hover:bg-[var(--danger-text)] text-white rounded-full w-4 h-4 flex items-center justify-center text-[7px] font-black shadow-sm cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Custom Funding Source Form */}
              <div className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-2.5 mt-2">
                <span className="text-[9px] font-bold text-[var(--text-primary)] block uppercase tracking-wider">➕ Tambah Rekening / Kartu Baru</span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[9px] text-[var(--text-secondary)] font-bold block font-sans">Nama Kartu/Bank</span>
                    <input
                      type="text"
                      placeholder="Contoh: CC BNI Style"
                      id="custom-source-name"
                      className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] text-[var(--text-secondary)] font-bold block font-sans">Jenis</span>
                    <select
                      id="custom-source-category"
                      className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none"
                    >
                      <option value="Kartu Kredit">💳 Kartu Kredit</option>
                      <option value="PayLater / Limit Kredit">💸 PayLater / BNPL</option>
                      <option value="Bank Account">🏦 Rekening Bank</option>
                      <option value="E-Wallet">📲 E-Wallet</option>
                      <option value="Tunai / Kas Kecil">💵 Tunai / Kas</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nameInput = document.getElementById("custom-source-name") as HTMLInputElement;
                    const catSelect = document.getElementById("custom-source-category") as HTMLSelectElement;
                    if (!nameInput || !catSelect) return;
                    const name = nameInput.value.trim();
                    const category = catSelect.value;
                    if (!name) {
                      alert("Nama rekening/kartu tidak boleh kosong!");
                      return;
                    }

                    const combined = [
                      ...ALL_FUNDING_SOURCES,
                      ...customFundingSources
                    ];
                    if (combined.some(c => c.id.toLowerCase() === name.toLowerCase())) {
                      alert("Rekening/kartu dengan nama ini sudah ada!");
                      return;
                    }

                    let emoji = "🏦";
                    if (category === "Kartu Kredit") emoji = "💳";
                    else if (category === "PayLater / Limit Kredit") emoji = "💸";
                    else if (category === "E-Wallet") emoji = "📲";
                    else if (category === "Tunai / Kas Kecil") emoji = "💵";

                    const newSource = {
                      id: name,
                      label: `${emoji} ${name}`,
                      category
                    };

                    setCustomFundingSources([...customFundingSources, newSource]);
                    setPreferredFundingSources([...preferredFundingSources, name]);
                    nameInput.value = "";
                  }}
                  className="w-full py-1.5 bg-[var(--accent)] text-white rounded-lg text-xs font-bold hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                >
                  Tambahkan Rekening/Kartu
                </button>
              </div>
            </div>

            {/* Theme Toggle — 3 modes */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">Tema Aplikasi</span>
              <div className="flex gap-1 p-1 rounded-xl bg-[var(--tab-bar)] border border-[var(--border)]">
                {[
                  { value: "light" as const, label: "☀ Terang" },
                  { value: "dark" as const, label: "☾ Gelap" },
                  { value: "system" as const, label: "▣ Sistem" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setMode(opt.value)}
                    className={`flex-1 px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      mode === opt.value
                        ? "bg-[var(--accent)] text-[var(--accent-text)] shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <hr className="border-t border-[var(--border-light)] my-1" />

            {/* === BACKUP & RESTORE (satu-satunya lokasi) === */}
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-2">
              <h3 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-1.5">
                <Download className="h-4 w-4 text-[var(--accent)]" /> Backup & Pulihkan Data
              </h3>
              <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">
                Simpan salinan data Anda (transaksi, target, langganan, tahapan) ke file. Pulihkan jika ganti perangkat atau cache browser terhapus.
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleExportBackup}
                  className="flex-1 py-2 rounded-xl bg-[var(--accent-light)] border border-[var(--accent)]/20 text-[var(--accent)] text-[11px] font-bold hover:bg-[var(--accent)]/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="h-3 w-3" /> Ekspor Backup
                </button>
                <button
                  onClick={() => document.getElementById("import-backup-input")?.click()}
                  className="flex-1 py-2 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--text-secondary)] text-[11px] font-bold hover:text-[var(--text-primary)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="h-3 w-3" /> Pulihkan
                </button>
                <input id="import-backup-input" type="file" accept="application/json" className="hidden" onChange={handleImportBackup} />
              </div>
            </div>

            <hr className="border-t border-[var(--border-light)] my-1" />

            {/* === KUNCI PIN (paling bawah Akun & Identitas) === */}
            <div className="space-y-4">
              <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-[var(--accent)] text-xs">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                  <span>Kunci PIN Keamanan Aplikasi</span>
                </div>
                <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                  Kunci PIN melindungi catatan keuangan Anda di perangkat ini agar tidak sembarang dibuka oleh orang lain yang meminjam HP/PC Anda.
                </p>
              </div>

              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setPinLockEnabled(!pinLockEnabled);
                    if (pinLockEnabled) {
                      setPinLockCode("");
                    }
                  }}
                  className={`w-full p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
                    pinLockEnabled
                      ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold"
                      : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      pinLockEnabled ? "border-[var(--accent)]" : "border-[var(--border)]"
                    }`}>
                      {pinLockEnabled && <div className="w-2 h-2 rounded-full bg-[var(--accent)]" />}
                    </div>
                    <span className="text-xs font-bold">Aktifkan Kunci PIN</span>
                  </div>
                  <span className="text-[10px] uppercase font-mono tracking-widest">{pinLockEnabled ? "AKTIF" : "NONAKTIF"}</span>
                </button>

                {pinLockEnabled && (
                  <div className="space-y-2 pt-2 border-t border-[var(--border)] animate-slideDown">
                    <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Buat / Masukkan PIN Baru (4 atau 6 Digit Angka)</label>
                    <input
                      type="password"
                      maxLength={6}
                      pattern="[0-9]*"
                      inputMode="numeric"
                      placeholder="Masukkan PIN Anda"
                      value={pinLockCode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, "");
                        setPinLockCode(val);
                      }}
                      className="w-full text-center text-lg tracking-widest rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono"
                    />

                    <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold mt-3 block">Pertanyaan Keamanan (untuk recovery PIN)</label>
                    <select
                      value={pinSecurityQuestion}
                      onChange={(e) => setPinSecurityQuestion(e.target.value)}
                      className="w-full text-sm rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    >
                      <option value="">-- Pilih Pertanyaan --</option>
                      <option value="Siapa nama hewan peliharaan pertama Anda?">Siapa nama hewan peliharaan pertama Anda?</option>
                      <option value="Apa nama kota kelahiran ibu Anda?">Apa nama kota kelahiran ibu Anda?</option>
                      <option value="Apa makanan favorit Anda?">Apa makanan favorit Anda?</option>
                      <option value="Apa merek handphone pertama Anda?">Apa merek handphone pertama Anda?</option>
                      <option value="Siapa nama guru SD favorit Anda?">Siapa nama guru SD favorit Anda?</option>
                    </select>

                    <input
                      type="text"
                      placeholder="Jawaban Anda (tidak case-sensitive)"
                      value={pinSecurityAnswer}
                      onChange={(e) => setPinSecurityAnswer(e.target.value)}
                      className="w-full text-sm rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />

                    <span className="text-[9px] text-[var(--text-secondary)] block leading-normal">
                      *Simpan jawaban baik-baik. Jika lupa PIN, jawab pertanyaan ini untuk mereset PIN.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeSection === "expenses" && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 bg-[var(--card)] border border-[var(--border)] rounded-2xl space-y-4">
              <div className="flex items-center gap-2">
                <Home className="h-5 w-5 text-[var(--accent)]" />
                <h4 className="text-xs font-bold text-[var(--text-primary)]">Biaya Tetap (Kos / Sewa)</h4>
              </div>
              <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed -mt-2">
                Kos/sewa dipotong langsung dari budget harian. Listrik, laundry, dan langganan tidak perlu diisi — ditampung otomatis oleh buffer.
              </p>

              {/* Kos / Sewa */}
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase tracking-wider block">Biaya Kos / Sewa per Bulan</span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-[var(--text-muted)] font-bold">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(fixedRentAmount)}
                    onChange={(e) => setFixedRentAmount(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    placeholder="0"
                    className="w-full text-sm font-mono rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3 pl-9 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                  />
                </div>
              </div>

              {/* Persen Tabungan Bulanan */}
              <div className="space-y-1 pt-3 border-t border-[var(--border-light)] mt-2">
                <div className="flex justify-between items-center text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <span>Target Kontribusi Tabungan</span>
                  <span className="font-mono text-[var(--accent)]">
                    {Math.round((savingsContribution / Math.max(1, profile.incomeMonthly || 1)) * 100)}%
                    <span className="text-[var(--text-muted)] ml-1 normal-case font-normal">{formatIDR(savingsContribution)}/bln</span>
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.5}
                  step={0.01}
                  value={savingsContribution / Math.max(1, profile.incomeMonthly || 1)}
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    setSavingsContribution(Math.round((profile.incomeMonthly || 0) * pct));
                  }}
                  className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-[var(--accent)]"
                />
                <div className="flex justify-between text-[9px] text-[var(--text-muted)]">
                  <span>5%</span>
                  <span>Default 10%</span>
                  <span>50%</span>
                </div>
                <p className="text-[9px] text-[var(--text-secondary)] leading-relaxed mt-1">
                  Persentase dari gaji yang dialokasikan ke Tabungan Aktif setiap siklus. Naikkan untuk capai target lebih cepat.
                </p>
                <p className="text-[9px] text-[var(--text-muted)] leading-relaxed mt-0.5 italic">
                  Aktual di budget bersih (setelah buffer & biaya tetap): {formatIDR(Math.round((profile.incomeMonthly || 0) * (savingsContribution / Math.max(1, profile.incomeMonthly || 1)) * (1 - (profile.bufferRatio || 0.10)) - (profile.fixedRentAmount || 0)))}
                </p>
              </div>

              {/* Buffer Ratio */}
              <div className="space-y-1">
                <div className="flex justify-between items-center text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  <span>Buffer Biaya Semi-Tetap</span>
                  <span className="font-mono text-[var(--accent)]">{Math.round((bufferRatio ?? 0.10) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.3}
                  step={0.01}
                  value={bufferRatio ?? 0.10}
                  onChange={(e) => setBufferRatio(Number(e.target.value))}
                  className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-[var(--accent)]"
                />
                <div className="flex justify-between text-[9px] text-[var(--text-muted)]">
                  <span>0%</span>
                  <span>Default 10%</span>
                  <span>30%</span>
                </div>
              </div>
            </div>

            {/* 5. Billing Cycle Start Day */}
            <div className="space-y-1 pt-3 border-t border-[var(--border-light)] mt-2">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">
                Tanggal Mulai Siklus Budget (Gaji)
              </label>
              <p className="text-[9px] text-[var(--text-secondary)] leading-relaxed mb-1.5">
                Siklus perhitungan batas harian dan anggaran bulanan Anda akan dihitung mulai tanggal ini setiap bulannya (1–28).
              </p>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-[var(--text-muted)]">
                  Tgl
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  min={1}
                  max={28}
                  value={cycleStartDay === 0 ? "" : cycleStartDay}
                  onFocus={(e) => { if (e.target.value === "0") e.target.value = ""; }}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, "");
                    const val = raw === "" ? 1 : Math.max(1, Math.min(28, parseInt(raw, 10)));
                    setCycleStartDay(val);
                  }}
                  className="w-full text-xs rounded-xl bg-[var(--card)] border border-[var(--border)] pl-9 pr-3 py-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-medium"
                />
              </div>
            </div>

            {/* 5.5. Subscriptions Manager (Berlangganan Otomatis) */}
            <div className="space-y-3 pt-3 border-t border-[var(--border-light)] mt-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold block">
                    Langganan Bulanan (Subscriptions)
                  </label>
                  <p className="text-[8.5px] text-[var(--text-secondary)] mt-0.5 leading-tight">
                    Catat pengeluaran rutin secara otomatis setiap bulan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddSubForm(!showAddSubForm)}
                  className="px-2.5 py-1 rounded-xl bg-[var(--accent)] text-white text-[9px] font-bold flex items-center gap-1 hover:bg-[var(--accent-hover)] active:scale-95 transition-all shadow-sm cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Tambah
                </button>
              </div>

              {/* Form Tambah Langganan Baru */}
              {showAddSubForm && (
                <form onSubmit={handleAddSubscription} className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-3 animate-slideDown text-xs">
                  <div className="text-[10px] font-bold text-[var(--text-primary)] uppercase tracking-wide border-b border-[var(--border)] pb-1">
                    Tambah Langganan Baru
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Nama */}
                    <div className="col-span-2 space-y-1">
                      <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Nama Langganan</span>
                      <input
                        type="text"
                        value={subName}
                        onChange={(e) => setSubName(e.target.value)}
                        placeholder="Contoh: Netflix, Spotify Premium"
                        required
                        className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-medium"
                      />
                    </div>

                    {/* Nominal Kustom */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Nominal Bulanan</span>
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-[var(--text-secondary)] font-mono">Rp</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatNumberWithDots(subAmount)}
                          onChange={(e) => setSubAmount(parseNumberFromDots(e.target.value))}
                          placeholder="0"
                          required
                          className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-7 pr-2 py-2 text-slate-850 focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-semibold"
                        />
                      </div>
                    </div>

                    {/* Tanggal Tagihan (1-28) */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Tanggal Tagih Bulanan</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        min={1}
                        max={28}
                        value={subBillingDay}
                        onFocus={(e) => { if (e.target.value === "0") e.target.value = ""; }}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "");
                          const val = raw === "" ? 1 : Math.max(1, Math.min(28, parseInt(raw, 10)));
                          setSubBillingDay(val);
                        }}
                        required
                        className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono font-medium"
                      />
                    </div>

                    {/* Siklus Tagihan */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Siklus Tagihan</span>
                      <CustomSelect
                        value={String(subBillingIntervalMonths)}
                        modal
                        onChange={(v) => setSubBillingIntervalMonths(Number(v))}
                        buttonClassName="text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)]"
                      >
                        <option value="1">🔁 Setiap Bulan (1 Bln)</option>
                        <option value="3">🔁 Setiap 3 Bulan</option>
                        <option value="6">🔁 Setiap 6 Bulan</option>
                        <option value="12">📅 Setiap Tahun (12 Bln)</option>
                      </CustomSelect>
                    </div>

                    {/* Cara Bayar */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Cara Bayar</span>
                      <CustomSelect
                        value={subPaymentMethod}
                        modal
                        onChange={(v) => {
                          const pm = v as PaymentMethod;
                          setSubPaymentMethod(pm);
                          if (pm === PaymentMethod.Cash) setSubFundingSource("Cash Wallet");
                          else if (pm === PaymentMethod.QRIS || pm === PaymentMethod.EWallet) setSubFundingSource("GoPay");
                          else if (pm === PaymentMethod.BNPL) setSubFundingSource("SPayLater");
                        }}
                        buttonClassName="text-[10px] rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)]"
                      >
                        <option value={PaymentMethod.QRIS}>📱 QRIS Scan</option>
                        <option value={PaymentMethod.EWallet}>📲 E-Wallet</option>
                        <option value={PaymentMethod.Cash}>💵 Cash / Tunai</option>
                        <option value={PaymentMethod.Transfer}>🏦 Bank Transfer / Debit</option>
                        <option value={PaymentMethod.BNPL}>💸 Kartu Kredit / PayLater</option>
                      </CustomSelect>
                    </div>

                    {/* Sumber Dana */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Sumber Dana</span>
                      <CustomSelect
                        value={subFundingSource}
                        modal
                        onChange={(v) => setSubFundingSource(v)}
                        buttonClassName="text-[10px] rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)]"
                      >
                        {["Tunai / Kas Kecil", "Bank Account", "Kartu Kredit", "E-Wallet", "PayLater / Limit Kredit"].map((catName) => {
                          const combined = [
                            ...ALL_FUNDING_SOURCES,
                            ...customFundingSources
                          ];
                          const filtered = combined.filter(s => s.category === catName);
                          if (filtered.length === 0) return null;
                          return (
                            <optgroup key={catName} label={catName}>
                              {filtered.map(s => (
                                <option key={s.id} value={s.id}>{s.label}</option>
                              ))}
                            </optgroup>
                          );
                        })}
                      </CustomSelect>
                    </div>

                    {/* Kategori */}
                    <div className="col-span-2 space-y-1">
                      <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Klasifikasi Anggaran</span>
                      <CustomSelect
                        value={subCategory}
                        modal
                        onChange={(v) => setSubCategory(v as any)}
                        buttonClassName="text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-2 pr-8 text-[var(--text-primary)]"
                      >
                        <option value={TransactionCategory.Kebutuhan}>Kebutuhan Pokok (50% Anggaran)</option>
                        <option value={TransactionCategory.Keinginan}>Keinginan / Jajan (30% Anggaran)</option>
                      </CustomSelect>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1.5 border-t border-[var(--border)]">
                    <button
                      type="button"
                      onClick={() => setShowAddSubForm(false)}
                      className="flex-1 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-secondary)] bg-[var(--card)] hover:bg-[var(--tab-bar)] active:scale-98 transition-all cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-1.5 rounded-lg bg-[var(--accent)] text-white font-bold hover:bg-[var(--accent-hover)] active:scale-98 transition-all cursor-pointer"
                    >
                      Simpan Langganan
                    </button>
                  </div>
                </form>
              )}

              {/* List of Subscriptions */}
              <div className="space-y-2">
                {subscriptions.length === 0 ? (
                  <div className="p-3 text-center bg-[var(--card)] border border-[var(--border)] rounded-xl text-[10px] text-[var(--text-secondary)] font-sans">
                    Belum ada langganan otomatis terdaftar.
                  </div>
                ) : (
                  subscriptions.map((sub) => {
                    const isCc = sub.paymentMethod === PaymentMethod.BNPL;
                    return (
                      <div key={sub.id} className={`p-3 border rounded-xl flex items-center justify-between gap-3 transition-all ${sub.isActive ? "bg-[var(--card)] border-[var(--border)]" : "bg-[var(--card)]/50 border-[var(--border)] opacity-60"}`}>
                        <div className="space-y-1 text-left">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold text-[var(--text-primary)]">{sub.name}</span>
                            <span className={`px-1.5 py-0.2 rounded-full border text-[7.5px] font-black uppercase tracking-wider ${sub.category === "kebutuhan" ? "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20" : "text-cyan-800 bg-cyan-50 border-cyan-100"}`}>
                              {sub.category === "kebutuhan" ? "Pokok" : "Jajan"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1 text-[8.5px] text-[var(--text-secondary)]">
                            <span className="font-mono bg-[var(--tab-bar)] px-1 py-0.2 rounded text-[var(--text-primary)] flex items-center gap-0.5">
                              <Calendar className="h-2.5 w-2.5" /> Tgl {sub.billingDay}
                            </span>
                            {sub.billingIntervalMonths && sub.billingIntervalMonths > 1 && (
                              <span className="bg-purple-50 border border-purple-100 text-purple-750 px-1 py-0.2 rounded font-black">
                                {sub.billingIntervalMonths === 3 ? "3 Bulanan" : sub.billingIntervalMonths === 6 ? "6 Bulanan" : sub.billingIntervalMonths === 12 ? "Tahunan" : `${sub.billingIntervalMonths} Bln`}
                              </span>
                            )}
                            <span className="bg-[var(--tab-bar)] px-1 py-0.2 rounded text-[var(--text-primary)] flex items-center gap-0.5">
                              <CreditCard className="h-2.5 w-2.5" /> {isCc ? "CC / PayLater" : "Debit / Tunai"} ({sub.fundingSource})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right space-y-0.5">
                            <span className="text-[11px] font-mono font-black text-[var(--text-primary)] block">
                              {formatIDR(sub.amount)}
                            </span>
                            {sub.lastPostedMonth && (
                              <span className="text-[8px] text-[var(--text-secondary)] font-mono">
                                Posted: {sub.lastPostedMonth}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 border-l border-[var(--border)] pl-2">
                            <button
                              type="button"
                              onClick={() => handleToggleSub(sub)}
                              title={sub.isActive ? "Matikan Auto-Post" : "Aktifkan Auto-Post"}
                              className={`p-1.5 rounded-lg border transition-all active:scale-90 cursor-pointer ${sub.isActive ? "text-[var(--warning-text)] bg-[var(--warning-text)]/10 border-amber-100 hover:bg-[var(--warning-text)]/20" : "text-[var(--accent)] bg-[var(--accent-light)] border-[var(--accent)]/20 hover:bg-[var(--accent-light)]"}`}
                            >
                              {sub.isActive ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSub(sub.id!)}
                              title="Hapus Langganan"
                              className="p-1.5 rounded-lg border text-[var(--danger-text)] bg-[var(--danger-bg)] border-[var(--danger-border)] hover:bg-[var(--danger-bg)] active:scale-90 transition-all cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* 6. CC & PayLater Billing Cycles Config */}
            <div className="space-y-2 pt-3 border-t border-[var(--border-light)] mt-2">
              <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">
                Siklus Tagihan CC & PayLater
              </label>
              <p className="text-[9px] text-[var(--text-secondary)] leading-relaxed">
                Tentukan Tanggal Tagihan (Statement) & Jatuh Tempo (Due) per kartu. Isi 0 jika jatuh tempo dihitung 30 hari dari tanggal belanja (seperti Kredivo).
              </p>
              
              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {[
                  { id: "BCA Visa", label: "💳 BCA Visa", category: "Kartu Kredit" },
                  { id: "Mandiri Mastercard", label: "💳 Mandiri Mastercard", category: "Kartu Kredit" },
                  { id: "BRI Tokopedia Card", label: "💳 BRI Tokopedia Card", category: "Kartu Kredit" },
                  { id: "CIMB JCB", label: "💳 CIMB JCB", category: "Kartu Kredit" },
                  { id: "SPayLater", label: "💸 SPayLater", category: "PayLater / Limit Kredit" },
                  { id: "GoPay Later", label: "💸 GoPay Later", category: "PayLater / Limit Kredit" },
                  { id: "Kredivo", label: "💸 Kredivo", category: "PayLater / Limit Kredit" },
                  { id: "Akulaku", label: "💸 Akulaku", category: "PayLater / Limit Kredit" },
                  { id: "Indodana", label: "💸 Indodana", category: "PayLater / Limit Kredit" },
                  { id: "Traveloka PayLater", label: "💸 Traveloka PayLater", category: "PayLater / Limit Kredit" },
                  { id: "OVO PayLater", label: "💸 OVO PayLater", category: "PayLater / Limit Kredit" },
                  ...customFundingSources
                ].filter(card => preferredFundingSources.includes(card.id) && (card.category === "Kartu Kredit" || card.category === "PayLater / Limit Kredit")).map(card => {
                  const currentCycle = billingCycles[card.id] || { statementDay: 15, dueDay: 25 };
                  return (
                    <div key={card.id} className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-2">
                      <span className="text-[10px] font-bold text-[var(--text-primary)]">{card.label}</span>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Tgl Tagihan (Statement)</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min={0}
                            max={28}
                            value={currentCycle.statementDay === 0 ? "0" : currentCycle.statementDay}
                            onFocus={(e) => { if (e.target.value === "0") e.target.value = ""; }}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              const val = raw === "" ? 0 : Math.max(0, Math.min(28, parseInt(raw, 10)));
                              setBillingCycles({
                                ...billingCycles,
                                [card.id]: { ...currentCycle, statementDay: val }
                              });
                            }}
                            onBlur={(e) => {
                              if (e.target.value === "") {
                                setBillingCycles({
                                  ...billingCycles,
                                  [card.id]: { ...currentCycle, statementDay: 0 }
                                });
                              }
                            }}
                            className="w-full text-xs font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] text-[var(--text-secondary)] font-bold block">Tgl Jatuh Tempo (Due)</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min={0}
                            max={28}
                            value={currentCycle.dueDay === 0 ? "0" : currentCycle.dueDay}
                            onFocus={(e) => { if (e.target.value === "0") e.target.value = ""; }}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              const val = raw === "" ? 0 : Math.max(0, Math.min(28, parseInt(raw, 10)));
                              setBillingCycles({
                                ...billingCycles,
                                [card.id]: { ...currentCycle, dueDay: val }
                              });
                            }}
                            onBlur={(e) => {
                              if (e.target.value === "") {
                                setBillingCycles({
                                  ...billingCycles,
                                  [card.id]: { ...currentCycle, dueDay: 0 }
                                });
                              }
                            }}
                            className="w-full text-xs font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {preferredFundingSources.filter(id => {
                const pre = ["BCA Visa", "Mandiri Mastercard", "BRI Tokopedia Card", "CIMB JCB", "SPayLater", "GoPay Later", "Kredivo", "Akulaku", "Indodana", "Traveloka PayLater", "OVO PayLater"];
                const isCustomCcPayLater = customFundingSources.some(c => c.id === id && (c.category === "Kartu Kredit" || c.category === "PayLater / Limit Kredit"));
                return pre.includes(id) || isCustomCcPayLater;
              }).length === 0 && (
                <div className="p-4 text-center bg-[var(--card)] border border-dashed border-[var(--border)] rounded-2xl text-[10px] text-[var(--text-secondary)] font-sans mt-2">
                  Belum ada Kartu Kredit atau PayLater yang aktif. Aktifkan kartu Anda terlebih dahulu di sub-tab <strong>"Akun"</strong> di menu atas.
                </div>
              )}
              
              <p className="text-[9px] text-[var(--text-secondary)] mt-2.5 leading-normal font-sans">
                💡 <strong>Tip</strong>: Kartu kredit atau PayLater baru hanya akan muncul di daftar konfigurasi di atas jika Anda telah mencentangnya sebagai rekening aktif pada sub-tab <strong>"Akun"</strong>.
              </p>
            </div>
          </div>
        )}

        {activeSection === "targets" && (
          <div className="space-y-4 animate-fadeIn max-h-[380px] overflow-y-auto pr-1">
            <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl">
              <p className="text-[10px] text-[var(--text-primary)] leading-normal">
                🛡️ Secara bawaan, Senrei menghitung target berdasarkan formula aman (Macro & UMR). Namun, Anda bisa **menimpa target** tersebut di sini jika memiliki nominal kustom yang Anda incar!
              </p>
            </div>

            {/* 1. Dana Darurat */}
            <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-850 block">Tahap 1: Dana Darurat</span>
                  <span className="text-[9px] text-[var(--text-secondary)] font-medium">Rekomendasi: {formatIDR(defaultTargets.dana_darurat)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEmergencyManual(!isEmergencyManual)}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                    isEmergencyManual 
                      ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold"
                      : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--card)]"
                  }`}
                >
                  {isEmergencyManual ? "Kustom ✓" : "Rekomendasi"}
                </button>
              </div>

              {isEmergencyManual && (
                <div className="relative animate-slideDown">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] font-bold text-[var(--text-muted)]">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customEmergency)}
                    onChange={(e) => setCustomEmergency(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-8 pr-2.5 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono"
                  />
                </div>
              )}
            </div>

            {/* 2. Tempat Tinggal */}
            <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-855 block">Tahap 2: Tempat Tinggal</span>
                  <span className="text-[9px] text-[var(--text-secondary)] font-medium">Rekomendasi: {formatIDR(defaultTargets.tempat_tinggal)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHousingManual(!isHousingManual)}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                    isHousingManual 
                      ? "bg-[var(--accent-light)] border-emerald-255 text-[var(--accent)] font-bold"
                      : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--card)]"
                  }`}
                >
                  {isHousingManual ? "Kustom ✓" : "Rekomendasi"}
                </button>
              </div>

              {isHousingManual && (
                <div className="relative animate-slideDown">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--text-muted)]">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customHousing)}
                    onChange={(e) => setCustomHousing(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-8 pr-2.5 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono"
                  />
                </div>
              )}
            </div>

            {/* 3. Dana Anak */}
            {maritalStatus === "married_with_kids" && (
              <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-slate-855 block">Tahap 3: Dana Pendidikan Anak</span>
                    <span className="text-[9px] text-[var(--text-secondary)] font-medium">Rekomendasi: {formatIDR(defaultTargets.dana_anak)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsChildManual(!isChildManual)}
                    className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                      isChildManual 
                        ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold"
                        : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--card)]"
                    }`}
                  >
                    {isChildManual ? "Kustom ✓" : "Rekomendasi"}
                  </button>
                </div>

                {isChildManual && (
                  <div className="relative animate-slideDown">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--text-muted)]">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatNumberWithDots(customChild)}
                      onChange={(e) => setCustomChild(Math.max(0, parseNumberFromDots(e.target.value)))}
                      onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                      className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-8 pr-2.5 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono"
                    />
                  </div>
                )}
              </div>
            )}

            {/* 4. Dana Pensiun */}
            <div className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-855 block">Tahap 4: Dana Pensiun</span>
                  <span className="text-[9px] text-[var(--text-secondary)] font-medium">Rekomendasi: {formatIDR(defaultTargets.dana_pensiun)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRetirementManual(!isRetirementManual)}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                    isRetirementManual 
                      ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold"
                      : "bg-[var(--card)] border-[var(--border)] text-slate-555 hover:bg-[var(--card)]"
                  }`}
                >
                  {isRetirementManual ? "Kustom ✓" : "Rekomendasi"}
                </button>
              </div>

              {isRetirementManual && (
                <div className="relative animate-slideDown">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--text-muted)]">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customRetirement)}
                    onChange={(e) => setCustomRetirement(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] pl-8 pr-2.5 py-2 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {false && (
          <div className="space-y-4 animate-fadeIn max-h-[380px] overflow-y-auto pr-1">
            <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl">
              <p className="text-[10px] text-[var(--text-primary)] leading-normal">
                ⚙️ Checklist cara bayar & rekening yang biasa Anda gunakan. Opsi input manual akan menyaring pilihan Anda agar proses pencatatan tidak terganggu opsi tak penting!
              </p>
            </div>

            {/* 1. Preferred Payment Methods */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">Cara Pembayaran Aktif</span>
              <div className="grid grid-cols-2 gap-1.5">
                {ALL_PAYMENT_METHODS.map((item) => {
                  const isChecked = preferredPaymentMethods.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          if (preferredPaymentMethods.length > 1) {
                            setPreferredPaymentMethods(preferredPaymentMethods.filter((x) => x !== item.id));
                          }
                        } else {
                          setPreferredPaymentMethods([...preferredPaymentMethods, item.id]);
                        }
                      }}
                      className={`p-2 rounded-xl text-left border text-[10px] transition-all flex items-center justify-between cursor-pointer ${
                        isChecked 
                          ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold" 
                          : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate mr-1">{item.label}</span>
                      <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-[var(--accent)] border-emerald-700 text-white" : "border-[var(--border)]"}`}>
                        {isChecked && "✓"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            {/* 2. Preferred Funding Sources */}
            <div className="space-y-3 pt-2 border-t border-[var(--border)]">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">Daftar Rekening & Dompet Digital</span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  ...ALL_FUNDING_SOURCES,
                  ...customFundingSources
                ].map((item) => {
                  const isChecked = preferredFundingSources.includes(item.id);
                  const isCustom = customFundingSources.some(c => c.id === item.id);
                  return (
                    <div key={item.id} className="relative group">
                      <button
                        type="button"
                        onClick={() => {
                          if (isChecked) {
                            if (preferredFundingSources.length > 1) {
                              setPreferredFundingSources(preferredFundingSources.filter((x) => x !== item.id));
                            }
                          } else {
                            setPreferredFundingSources([...preferredFundingSources, item.id]);
                          }
                        }}
                        className={`w-full p-2 rounded-xl text-left border text-[10px] transition-all flex items-center justify-between cursor-pointer ${
                          isChecked 
                            ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold" 
                            : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <span className="truncate mr-1">{item.label}</span>
                        <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-[var(--accent)] border-emerald-700 text-white" : "border-[var(--border)]"}`}>
                          {isChecked && "✓"}
                        </span>
                      </button>
                      
                      {isCustom && (
                        <button
                          type="button"
                          onClick={async (e) => {
                            e.stopPropagation();
                            if (await confirmAsync(`Hapus custom rekening/kartu "${item.id}"?`)) {
                              setCustomFundingSources(customFundingSources.filter(c => c.id !== item.id));
                              setPreferredFundingSources(preferredFundingSources.filter(x => x !== item.id));
                            }
                          }}
                          className="absolute -top-1.5 -right-1.5 bg-[var(--danger-bg)]0 hover:bg-[var(--danger-text)] text-white rounded-full w-4 h-4 flex items-center justify-center text-[7px] font-black shadow-sm cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Custom Funding Source Form */}
              <div className="p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl space-y-2.5 mt-2">
                <span className="text-[9px] font-bold text-[var(--text-primary)] block uppercase tracking-wider">➕ Tambah Rekening / Kartu Baru</span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[9px] text-[var(--text-secondary)] font-bold block font-sans">Nama Kartu/Bank</span>
                    <input
                      type="text"
                      placeholder="Contoh: CC BNI Style"
                      id="custom-source-name"
                      className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] text-[var(--text-secondary)] font-bold block font-sans">Jenis</span>
                    <select
                      id="custom-source-category"
                      className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none"
                    >
                      <option value="Kartu Kredit">💳 Kartu Kredit</option>
                      <option value="PayLater / Limit Kredit">💸 PayLater / BNPL</option>
                      <option value="Bank Account">🏦 Rekening Bank</option>
                      <option value="E-Wallet">📲 E-Wallet</option>
                      <option value="Tunai / Kas Kecil">💵 Tunai / Kas</option>
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nameInput = document.getElementById("custom-source-name") as HTMLInputElement;
                    const catSelect = document.getElementById("custom-source-category") as HTMLSelectElement;
                    if (!nameInput || !catSelect) return;
                    const name = nameInput.value.trim();
                    const category = catSelect.value;
                    if (!name) {
                      alert("Nama rekening/kartu tidak boleh kosong!");
                      return;
                    }
                    
                    const combined = [
                      ...ALL_FUNDING_SOURCES,
                      ...customFundingSources
                    ];
                    if (combined.some(c => c.id.toLowerCase() === name.toLowerCase())) {
                      alert("Rekening/kartu dengan nama ini sudah ada!");
                      return;
                    }

                    let emoji = "🏦";
                    if (category === "Kartu Kredit") emoji = "💳";
                    else if (category === "PayLater / Limit Kredit") emoji = "💸";
                    else if (category === "E-Wallet") emoji = "📲";
                    else if (category === "Tunai / Kas Kecil") emoji = "💵";

                    const newSource = {
                      id: name,
                      label: `${emoji} ${name}`,
                      category
                    };

                    setCustomFundingSources([...customFundingSources, newSource]);
                    setPreferredFundingSources([...preferredFundingSources, name]);
                    nameInput.value = "";
                  }}
                  className="w-full py-1.5 bg-[var(--accent)] text-white rounded-lg text-xs font-bold hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                >
                  Tambahkan Rekening/Kartu
                </button>
              </div>
            </div>

            {/* Theme Toggle — 3 modes */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider">Tema Aplikasi</span>
              <div className="flex gap-1 p-1 rounded-xl bg-[var(--tab-bar)] border border-[var(--border)]">
                {[
                  { value: "light" as const, label: "☀ Terang" },
                  { value: "dark" as const, label: "☾ Gelap" },
                  { value: "system" as const, label: "▣ Sistem" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setMode(opt.value)}
                    className={`flex-1 px-2 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                      mode === opt.value
                        ? "bg-[var(--accent)] text-[var(--accent-text)] shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Palet Warna Aksen (Material You Style) */}
            <div className="space-y-2 pt-3 border-t border-[var(--border)]">
              <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">Palet Warna Aksen</span>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { id: "emerald", label: "Emerald", color: "#065F46" },
                  { id: "rose", label: "Pink", color: "#E11D48" },
                  { id: "violet", label: "Violet", color: "#7C3AED" },
                  { id: "blue", label: "Ocean", color: "#2563EB" },
                  { id: "amber", label: "Amber", color: "#D97706" },
                ].map((p) => {
                  const isSelected = accent === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAccent(p.id as any)}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? "bg-[var(--accent-light)] border-[var(--accent)] shadow-xs scale-105"
                          : "bg-[var(--card)] border-[var(--border)] hover:border-[var(--accent)]/40"
                      }`}
                    >
                      <div
                        className={`w-6 h-6 rounded-full shadow-xs transition-transform ${
                          isSelected ? "scale-110 ring-2 ring-offset-2 ring-offset-[var(--card)]" : ""
                        }`}
                        style={{ backgroundColor: p.color, borderColor: isSelected ? p.color : "transparent" }}
                      />
                      <span className={`text-[9px] font-bold ${isSelected ? "text-[var(--accent)]" : "text-[var(--text-secondary)]"}`}>
                        {p.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeSection === "custom_ai" && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[var(--accent)] text-xs">
                <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>Pengaturan AI / Kecerdasan Buatan</span>
              </div>
              <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                Konfigurasi mode pemrosesan transaksi otomatis dan AI Endpoint untuk fitur input pintar.
              </p>
            </div>

            <div className="space-y-3">
              {/* AI Mode Selector */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Mode AI</label>
                <div className="flex gap-1.5 p-1 bg-[var(--tab-bar)] border border-slate-205 rounded-xl">
                  {[
                    { id: "local", label: "Lokal (Offline)" },
                    { id: "gemini", label: "Gemini API" },
                    { id: "custom", label: "Kustom Endpoint" },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setAiMode(mode.id as any)}
                      className={`flex-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                        aiMode === mode.id
                          ? "bg-[var(--accent)] text-white shadow-sm"
                          : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {aiMode === "gemini" && (
                <div className="space-y-2 p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl">
                  <p className="text-[10px] text-[var(--text-primary)] font-bold flex items-center gap-1">
                    <Info className="h-3 w-3" /> Menggunakan Gemini API
                  </p>
                  <p className="text-[9px] text-[var(--text-secondary)] leading-relaxed">
                    Masukkan API Key Gemini Anda di bawah. Key disimpan di browser lokal dan tidak dikirim ke server pihak ketiga.
                  </p>
                  <input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => setGeminiApiKey(e.target.value)}
                    placeholder="Masukkan Gemini API Key"
                    className="w-full rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />
                  <p className="text-[9px] text-[var(--text-secondary)]">
                    Dapatkan API Key gratis di{" "}
                    <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noopener noreferrer" className="text-[var(--accent)] underline font-bold">Google AI Studio</a>.
                  </p>
                </div>
              )}

              {aiMode === "custom" && (
                <div className="space-y-3 p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl">
                  <p className="text-[10px] text-[var(--text-primary)] font-bold flex items-center gap-1">
                    <Info className="h-3 w-3" /> Kustom Endpoint (OpenAI-compatible)
                  </p>
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Endpoint URL</label>
                    <input
                      type="text"
                      value={customAiEndpoint}
                      onChange={(e) => setCustomAiEndpoint(e.target.value)}
                      placeholder="https://api.openrouter.ai/v1/chat/completions"
                      className="w-full rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">API Key</label>
                    <input
                      type="password"
                      value={customAiKey}
                      onChange={(e) => setCustomAiKey(e.target.value)}
                      placeholder="API Key"
                      className="w-full rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Nama Model</label>
                    <input
                      type="text"
                      value={customAiModel}
                      onChange={(e) => setCustomAiModel(e.target.value)}
                      placeholder="gpt-4o, claude-3-opus, dll"
                      className="w-full rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                </div>
              )}

              {aiMode === "local" && (
                <div className="space-y-2 p-3 bg-[var(--card)] border border-[var(--border)] rounded-xl">
                  <p className="text-[10px] text-[var(--text-primary)] font-bold flex items-center gap-1">
                    <Info className="h-3 w-3" /> Mode Lokal (Offline)
                  </p>
                  <p className="text-[9px] text-[var(--text-secondary)] leading-relaxed">
                    Transaksi diproses langsung di perangkat Anda tanpa koneksi internet. Parsing lokal menggunakan aturan berbasis kata kunci — cepat dan privasi terjaga.
                  </p>
                </div>
              )}

              {/* Test Connection Button */}
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="w-full h-10 flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed transition-all cursor-pointer"
              >
                {testing ? (
                  <><RefreshCw className="h-3.5 w-3.5 animate-spin" /> Menguji...</>
                ) : (
                  <><RefreshCw className="h-3.5 w-3.5" /> Test Koneksi</>
                )}
              </button>

              {testResult && (
                <div className={`p-3 rounded-xl text-[10px] font-bold flex items-start gap-2 ${
                  testResult.success
                    ? "bg-[var(--accent-light)] border border-[var(--accent)]/20 text-[var(--accent)]"
                    : "bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger-text)]"
                }`}>
                  {testResult.success ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /> : <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />}
                  <span>{testResult.message}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {false && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-3 bg-[var(--accent-light)] border border-[var(--accent)]/20 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-[var(--accent)] text-xs">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--accent)]" />
                <span>Kunci PIN Keamanan Aplikasi</span>
              </div>
              <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                Kunci PIN melindungi catatan keuangan Anda di perangkat ini agar tidak sembarang dibuka oleh orang lain yang meminjam HP/PC Anda.
              </p>
            </div>

            <div className="space-y-4">
              {/* Enable PIN Switch */}
              <button
                type="button"
                onClick={() => {
                  setPinLockEnabled(!pinLockEnabled);
                  if (pinLockEnabled) {
                    setPinLockCode("");
                  }
                }}
                className={`w-full p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer transition-all ${
                  pinLockEnabled
                    ? "bg-[var(--accent-light)] border-emerald-250 text-[var(--accent)] font-bold"
                    : "bg-[var(--card)] border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    pinLockEnabled ? "border-[var(--accent)]" : "border-[var(--border)]"
                  }`}>
                    {pinLockEnabled && <div className="w-2 h-2 rounded-full bg-[var(--accent)]" />}
                  </div>
                  <span className="text-xs font-bold">Aktifkan Kunci PIN</span>
                </div>
                <span className="text-[10px] uppercase font-mono tracking-widest">{pinLockEnabled ? "AKTIF" : "NONAKTIF"}</span>
              </button>

              {pinLockEnabled && (
                <div className="space-y-2 pt-2 border-t border-[var(--border)] animate-slideDown">
                  <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold">Buat / Masukkan PIN Baru (4 atau 6 Digit Angka)</label>
                  <input
                    type="password"
                    maxLength={6}
                    pattern="[0-9]*"
                    inputMode="numeric"
                    placeholder="Masukkan PIN Anda"
                    value={pinLockCode}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[^0-9]/g, "");
                      setPinLockCode(val);
                    }}
                    className="w-full text-center text-lg tracking-widest rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)] font-mono"
                  />

                  <label className="text-[10px] text-[var(--text-secondary)] uppercase tracking-wider font-bold mt-3 block">Pertanyaan Keamanan (untuk recovery PIN)</label>
                  <select
                    value={pinSecurityQuestion}
                    onChange={(e) => setPinSecurityQuestion(e.target.value)}
                    className="w-full text-sm rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  >
                    <option value="">-- Pilih Pertanyaan --</option>
                    <option value="Siapa nama hewan peliharaan pertama Anda?">Siapa nama hewan peliharaan pertama Anda?</option>
                    <option value="Apa nama kota kelahiran ibu Anda?">Apa nama kota kelahiran ibu Anda?</option>
                    <option value="Apa makanan favorit Anda?">Apa makanan favorit Anda?</option>
                    <option value="Apa merek handphone pertama Anda?">Apa merek handphone pertama Anda?</option>
                    <option value="Siapa nama guru SD favorit Anda?">Siapa nama guru SD favorit Anda?</option>
                  </select>

                  <input
                    type="text"
                    placeholder="Jawaban Anda (tidak case-sensitive)"
                    value={pinSecurityAnswer}
                    onChange={(e) => setPinSecurityAnswer(e.target.value)}
                    className="w-full text-sm rounded-xl bg-slate-55 border border-[var(--border)] p-2.5 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />

                  <span className="text-[9px] text-[var(--text-secondary)] block leading-normal">
                    *Simpan jawaban baik-baik. Jika lupa PIN, jawab pertanyaan ini untuk mereset PIN.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SAVE BUTTON — disembunyikan saat tab Tentang */}
        {activeSection !== "about" && (
        <div className="pt-2">
          <button
            onClick={handleSaveProfile}
            disabled={preferredPaymentMethods.length === 0 || preferredFundingSources.length === 0}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-bold text-sm tracking-wide disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <Check className="h-4 w-4" /> Simpan Perubahan
          </button>
        </div>
        )}
      </div>

      {/* VERSION FOOTER (tampil di semua halaman Settings) */}
      <p className="text-center text-[9px] text-[var(--text-muted)] font-sans">
        Senrei <span className="font-mono font-medium">v0.4.0 "Animus"</span>
      </p>
    </div>
  );
}


