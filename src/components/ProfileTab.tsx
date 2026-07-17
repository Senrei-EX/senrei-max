import React, { useState, useEffect, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { UserProfile, MoneyPersonality, Subscription, PaymentMethod, TransactionCategory } from "../types";
import { db, syncStagesProgress, MACRO_CONTEXTS, calculateStageTargets, processAutoSubscriptions } from "../lib/db";
import { 
  User, 
  Wallet, 
  MapPin, 
  Users, 
  Settings, 
  TrendingUp, 
  AlertTriangle,
  RotateCcw,
  Check,
  ShieldCheck,
  ChevronRight,
  Sparkles,
  Info,
  Upload,
  Brain,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  Plus,
  Trash2,
  Play,
  Pause,
  Calendar,
  CreditCard,
  ChevronDown,
  ChevronUp
} from "lucide-react";

interface ProfileTabProps {
  profile: UserProfile;
  onResetApp: () => void;
  initialSection?: "profil" | "expenses" | "targets" | "preferences" | "custom_ai" | "security";
}

const ALL_PAYMENT_METHODS = [
  { id: "Cash", label: "💵 Cash / Tunai" },
  { id: "QRIS", label: "📱 QRIS Scan" },
  { id: "Bank Transfer", label: "🏦 Bank Transfer" },
  { id: "Debit Card", label: "💳 Debit Card" },
  { id: "Credit Card", label: "💳 Credit Card" },
  { id: "E-Wallet", label: "📲 E-Wallet" },
  { id: "PayLater", label: "💸 PayLater / BNPL" },
  { id: "Voucher / Gift Card", label: "🎁 Voucher" },
  { id: "Balance", label: "🪙 Saldo Akun" },
  { id: "Auto Debit", label: "🧾 Auto Debit" },
  { id: "Paid by Someone Else", label: "👤 Dibayarin Teman" },
  { id: "Unpaid / Debt", label: "⏳ Utang / Bon" }
];

const ALL_FUNDING_SOURCES = [
  { id: "Cash Wallet", label: "💵 Dompet Tunai", category: "Tunai / Kas Kecil" },
  { id: "Petty Cash", label: "🪙 Petty Cash / Laci", category: "Tunai / Kas Kecil" },
  { id: "BCA", label: "🏦 BCA", category: "Bank Account" },
  { id: "Mandiri", label: "🏦 Mandiri", category: "Bank Account" },
  { id: "BNI", label: "🏦 BNI", category: "Bank Account" },
  { id: "BRI", label: "🏦 BRI", category: "Bank Account" },
  { id: "CIMB Niaga", label: "🏦 CIMB Niaga", category: "Bank Account" },
  { id: "Permata", label: "🏦 Permata", category: "Bank Account" },
  { id: "Danamon", label: "🏦 Danamon", category: "Bank Account" },
  { id: "OCBC", label: "🏦 OCBC", category: "Bank Account" },
  { id: "Maybank", label: "🏦 Maybank", category: "Bank Account" },
  { id: "Jago", label: "🏦 Bank Jago", category: "Bank Account" },
  { id: "SeaBank", label: "🏦 SeaBank", category: "Bank Account" },
  { id: "blu by BCA Digital", label: "🏦 blu by BCA Digital", category: "Bank Account" },
  { id: "Bank Neo Commerce", label: "🏦 Bank Neo Commerce", category: "Bank Account" },
  { id: "Bank Syariah Indonesia", label: "🕌 Bank Syariah Indonesia", category: "Bank Account" },
  { id: "BCA Visa", label: "💳 BCA Visa", category: "Kartu Kredit" },
  { id: "Mandiri Mastercard", label: "💳 Mandiri Mastercard", category: "Kartu Kredit" },
  { id: "BRI Tokopedia Card", label: "💳 BRI Tokopedia Card", category: "Kartu Kredit" },
  { id: "CIMB JCB", label: "💳 CIMB JCB", category: "Kartu Kredit" },
  { id: "GoPay", label: "📲 GoPay", category: "E-Wallet" },
  { id: "OVO", label: "📲 OVO", category: "E-Wallet" },
  { id: "DANA", label: "📲 DANA", category: "E-Wallet" },
  { id: "ShopeePay", label: "📲 ShopeePay", category: "E-Wallet" },
  { id: "LinkAja", label: "📲 LinkAja", category: "E-Wallet" },
  { id: "AstraPay", label: "📲 AstraPay", category: "E-Wallet" },
  { id: "Sakuku", label: "📲 Sakuku", category: "E-Wallet" },
  { id: "SPayLater", label: "💸 SPayLater", category: "PayLater / Limit Kredit" },
  { id: "GoPay Later", label: "💸 GoPay Later", category: "PayLater / Limit Kredit" },
  { id: "Kredivo", label: "💸 Kredivo", category: "PayLater / Limit Kredit" },
  { id: "Akulaku", label: "💸 Akulaku", category: "PayLater / Limit Kredit" },
  { id: "Indodana", label: "💸 Indodana", category: "PayLater / Limit Kredit" },
  { id: "Traveloka PayLater", label: "💸 Traveloka PayLater", category: "PayLater / Limit Kredit" },
  { id: "OVO PayLater", label: "💸 OVO PayLater", category: "PayLater / Limit Kredit" }
];

export default function ProfileTab({ profile, onResetApp, initialSection = "profil" }: ProfileTabProps) {
  const [activeSection, setActiveSection] = useState<"profil" | "expenses" | "targets" | "preferences" | "custom_ai" | "security">(initialSection as any);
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

  // Custom AI Endpoint Config
  const [customAiEndpoint, setCustomAiEndpoint] = useState(profile.customAiEndpoint || "");
  const [customAiKey, setCustomAiKey] = useState(profile.customAiKey || "");
  const [geminiApiKey, setGeminiApiKey] = useState((profile as any).geminiApiKey || "");
  const [customAiModel, setCustomAiModel] = useState(profile.customAiModel || "");
  const [aiMode, setAiMode] = useState<"gemini" | "custom" | "local">(profile.aiMode || "local");
  const [showAiKey, setShowAiKey] = useState(false);
  const [isTestingConnection, setIsTestingConnection] = useState(false);
  const [testConnectionResult, setTestConnectionResult] = useState<{ success: boolean; message: string } | null>(null);

  const [cycleStartDay, setCycleStartDay] = useState<number>(profile.cycleStartDay || 1);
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
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showToast, setShowToast] = useState(false);

  // Sync state if profile prop changes
  useEffect(() => {
    setName(profile.name);
    setIncomeMonthly(profile.incomeMonthly);
    setCity(profile.city);
    setMaritalStatus(profile.maritalStatus);
    setNumChildren(profile.numChildren || 0);
    setMoneyPersonality(profile.moneyPersonality);
    setAvatarUrl(profile.avatarUrl);
    setCustomAiEndpoint(profile.customAiEndpoint || "");
    setCustomAiKey(profile.customAiKey || "");
    setGeminiApiKey((profile as any).geminiApiKey || "");
    setCustomAiModel(profile.customAiModel || "");
    setAiMode(profile.aiMode || "local");
    setCycleStartDay(profile.cycleStartDay || 1);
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
  }, [profile]);

  // Reset test connection feedback when config changes
  useEffect(() => {
    setTestConnectionResult(null);
  }, [aiMode, customAiEndpoint, customAiKey, geminiApiKey, customAiModel]);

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

  const handleSaveProfile = async () => {
    if (pinLockEnabled && pinLockCode.length !== 4 && pinLockCode.length !== 6) {
      alert("PIN harus berupa 4 atau 6 digit angka!");
      return;
    }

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
      fixedRentAmount: 0,
      fixedElectricityAmount: 0,
      fixedLaundryAmount: 0,
      fixedOthersAmount: 0,
      preferredPaymentMethods,
      preferredFundingSources,
      customFundingSources,
      avatarUrl,
      customAiEndpoint: customAiEndpoint.trim() || undefined,
      customAiKey: customAiKey.trim() || undefined,
      geminiApiKey: geminiApiKey.trim() || undefined,
      customAiModel: customAiModel.trim() || undefined,
      aiMode,
      pinLockEnabled,
      pinLockCode: pinLockEnabled ? pinLockCode : undefined,
    };

    // Update in DB
    await db.userProfile.put(finalProfile);

    // Dynamic targets update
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
    await syncStagesProgress();

    setSaveSuccess(true);
    setShowToast(true);
    setTimeout(() => {
      setSaveSuccess(false);
      setShowToast(false);
    }, 3000);
  };

  const handleTestConnection = async () => {
    setIsTestingConnection(true);
    setTestConnectionResult(null);

    const formatAiError = (errorStr: string): string => {
      if (!errorStr) return "Kunci API salah atau tidak merespon (sistem beralih ke local fallback).";
      const lowerStr = errorStr.toLowerCase();

      // 1. Quota Exceeded / Rate Limit
      if (lowerStr.includes("quota") || lowerStr.includes("resource_exhausted") || lowerStr.includes("429")) {
        const match = errorStr.match(/retry in ([\d.]+)\s*s/i) || errorStr.match(/retryDelay":"(\d+)s"/i);
        const seconds = match ? Math.round(parseFloat(match[1])) : null;
        return seconds 
          ? `Kuota API Anda sedang limit. Silakan tunggu sekitar ${seconds} detik.`
          : "Kuota API Anda sedang limit. Silakan tunggu sejenak.";
      }

      // 2. Invalid API Key
      if (lowerStr.includes("api_key_invalid") || lowerStr.includes("invalid key") || lowerStr.includes("invalid api key")) {
        return "Kunci API Gemini tidak valid. Silakan periksa kembali API Key Anda.";
      }

      // 3. Timeout
      if (lowerStr.includes("timeout") || lowerStr.includes("batas waktu")) {
        return "Koneksi gagal karena melebihi batas waktu (timeout 10 detik).";
      }

      // 4. Failed to Fetch / Network Error
      if (lowerStr.includes("failed to fetch") || lowerStr.includes("fetch failed") || lowerStr.includes("network") || lowerStr.includes("econnrefused")) {
        return "Gagal menghubungkan ke server (masalah jaringan atau server offline).";
      }

      return `Koneksi Gagal: Kunci API salah atau tidak merespon.`;
    };

    try {
      const response = await fetch("/api/parse-transaction", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          text: "tes 10rb",
          customAiEndpoint: aiMode === "custom" ? customAiEndpoint.trim() : undefined,
          customAiKey: aiMode === "gemini" ? geminiApiKey.trim() : customAiKey.trim(),
          customAiModel: aiMode === "custom" ? customAiModel.trim() : undefined,
          aiMode: aiMode,
          isTestConnection: true,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned status code ${response.status}`);
      }

      const data = await response.json();
      if (data && !data.isFallback) {
        setTestConnectionResult({
          success: true,
          message: `Koneksi Berhasil! Model AI aktif dan merespon dengan cepat.`,
        });
      } else if (data && data.isFallback) {
        console.error("[Gemini Connection Test Full Error]:", data.aiError);
        setTestConnectionResult({
          success: false,
          message: `Koneksi Gagal: ${formatAiError(data.aiError)}`,
        });
      } else {
        setTestConnectionResult({
          success: false,
          message: "Koneksi Gagal: Format data respon AI tidak sesuai spesifikasi.",
        });
      }
    } catch (err: any) {
      console.error("[Gemini Connection Test Network Error]:", err);
      setTestConnectionResult({
        success: false,
        message: `${formatAiError(err.message)}`,
      });
    } finally {
      setIsTestingConnection(false);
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
    if (window.confirm("Apakah Anda yakin ingin menghapus langganan ini? Transaksi bulanan yang sudah ter-post tidak akan terhapus.")) {
      await db.subscriptions.delete(id);
    }
  };

  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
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
      {/* Toast Notification */}
      {showToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[999] w-72 bg-emerald-800 text-white p-3 rounded-2xl shadow-2xl flex items-center gap-2.5 border border-emerald-700/50 animate-slideDown">
          <ShieldCheck className="h-5 w-5 text-teal-300 shrink-0" />
          <span className="text-xs font-bold font-sans">Perubahan berhasil disimpan!</span>
        </div>
      )}

      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Settings className="h-5 w-5 text-emerald-700" /> Profil & Pengaturan
          </h2>
          <p className="text-xs text-slate-500">
            Kustomisasi foto profil, target tangga prioritas, & custom AI endpoint Anda.
          </p>
        </div>
      </div>

      {/* SECTIONS TABS */}
      <div className="flex gap-1.5 p-1 bg-slate-100 border border-slate-205 rounded-2xl overflow-x-auto scrollbar-none">
        {[
          { id: "profil", label: "Identitas" },
          { id: "expenses", label: "Biaya Tetap" },
          { id: "targets", label: "Target Tangga" },
          { id: "preferences", label: "Akun" },
          { id: "custom_ai", label: "AI Endpoint" },
          { id: "security", label: "Kunci PIN" }
        ].map((sec) => (
          <button
            key={sec.id}
            onClick={() => setActiveSection(sec.id as any)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 transition-all cursor-pointer ${
              activeSection === sec.id
                ? "bg-emerald-800 text-white shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {sec.label}
          </button>
        ))}
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 space-y-4">
        
        {activeSection === "profil" && (
          <div className="space-y-4 animate-fadeIn">
            
            {/* AVATAR SELECTOR & UPLOADER */}
            <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-150 gap-3.5 relative overflow-hidden">
              <div className="relative shrink-0">
                <div className="w-20 h-20 rounded-full border-2 border-emerald-700 overflow-hidden flex items-center justify-center bg-white shadow-sm aspect-square shrink-0">
                  <img
                    src={avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"}
                    alt="User Avatar Preview"
                    className="w-full h-full object-cover aspect-square shrink-0"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
              <div className="flex flex-col items-center gap-1">
                <label className="cursor-pointer bg-white hover:bg-slate-50 text-emerald-800 border border-slate-200 hover:border-emerald-700/30 px-3.5 py-1.5 rounded-xl text-[10px] font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95 shrink-0">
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
                <p className="text-[8.5px] text-slate-500 font-sans text-center mt-1">Saran: foto persegi 1:1, max 5MB. Tersimpan otomatis di browser.</p>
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
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 w-full max-w-sm shadow-xl space-y-4 animate-scaleIn">
                    <div className="text-center">
                      <h3 className="text-xs font-bold text-slate-800">Sesuaikan Foto Profil</h3>
                      <p className="text-[9px] text-slate-500 mt-0.5">Geser foto untuk memposisikan, gunakan slider untuk zoom.</p>
                    </div>

                    {/* Circular Crop Frame Area */}
                    <div className="flex justify-center">
                      <div 
                        className="relative w-[240px] h-[240px] rounded-full overflow-hidden bg-slate-100 border border-slate-200 cursor-grab select-none active:cursor-grabbing shrink-0 aspect-square"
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
                    <div className="flex items-center gap-3 px-2 bg-slate-50 p-2.5 rounded-xl border border-slate-150">
                      <ZoomOut className="h-3.5 w-3.5 text-slate-400 shrink-0" />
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
                        className="w-full accent-emerald-800 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                      />
                      <ZoomIn className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setCropImageSrc(null)}
                        className="flex-1 py-2 rounded-xl text-[10px] font-bold border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 active:scale-98 transition-all"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleCropSave}
                        className="flex-1 py-2 rounded-xl text-[10px] font-bold bg-emerald-800 hover:bg-emerald-900 active:scale-98 text-white transition-all shadow-sm shadow-emerald-900/10"
                      >
                        Potong & Simpan
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Name Input */}
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Nama Panggilan</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
              />
            </div>

            {/* Income Input */}
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Penghasilan Bulanan (IDR)</label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-slate-400">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatNumberWithDots(incomeMonthly)}
                  onChange={(e) => setIncomeMonthly(Math.max(0, parseNumberFromDots(e.target.value)))}
                  onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                  className="w-full text-xs rounded-xl bg-slate-55 border border-slate-200 pl-8 pr-3 py-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono font-medium"
                />
              </div>
            </div>

            {/* City Input */}
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Kota Tinggal (Penyesuaian Makro)</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-xs rounded-xl bg-slate-55 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium cursor-pointer"
              >
                {Object.keys(MACRO_CONTEXTS).map((cityName) => (
                  <option key={cityName} value={cityName}>{cityName}</option>
                ))}
              </select>
            </div>

            {/* Marital Status */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Status Hubungan</label>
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
                        ? "bg-emerald-50 border-emerald-250 text-emerald-800 font-bold" 
                        : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700"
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
                <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Jumlah Anak</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="6"
                    value={numChildren}
                    onChange={(e) => setNumChildren(parseInt(e.target.value, 10))}
                    className="flex-1 accent-emerald-800 cursor-pointer"
                  />
                  <span className="font-mono text-xs font-bold text-emerald-850 bg-emerald-50 px-3 py-1 rounded-lg border border-emerald-100 shrink-0">
                    {numChildren} Anak
                  </span>
                </div>
              </div>
            )}

            {/* Money Personality */}
            <div className="space-y-1">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Karakter Finansial Anda</label>
              <select
                value={moneyPersonality}
                onChange={(e) => setMoneyPersonality(e.target.value as MoneyPersonality)}
                className="w-full text-xs rounded-xl bg-slate-55 border border-slate-200 p-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium cursor-pointer"
              >
                <option value={MoneyPersonality.Focus}>⚖️ Focus (Seimbang & Rasional)</option>
                <option value={MoneyPersonality.Vigilance}>🛡️ Vigilance (Sangat Hemat / Cemas)</option>
                <option value={MoneyPersonality.Status}>💎 Status (Konsumtif / Gengsi Sosial)</option>
                <option value={MoneyPersonality.Avoider}>🙈 Avoider (Menghindari Urusan Uang)</option>
              </select>
            </div>
          </div>
        )}

        {activeSection === "expenses" && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-center py-6 space-y-2">
              <TrendingUp className="h-8 w-8 text-slate-400 mx-auto" />
              <h4 className="text-xs font-bold text-slate-800">Biaya Tetap Otomatis</h4>
              <p className="text-[10px] text-slate-600 leading-relaxed max-w-[280px] mx-auto font-sans">
                Senrei tidak lagi meminta input biaya tetap manual. Mesin AI secara otomatis mengelompokkan dan melacak pengeluaran rutin Anda (seperti kos, listrik, internet, Netflix, laundry) melalui pencatatan transaksi berkategori <strong>"Tetap"</strong>. Laporannya dapat Anda evaluasi secara real-time di tab <strong>Report</strong>!
              </p>
            </div>

            {/* 5. Billing Cycle Start Day */}
            <div className="space-y-1 pt-3 border-t border-slate-100 mt-2">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                Tanggal Mulai Siklus Budget (Gaji)
              </label>
              <p className="text-[9px] text-slate-450 leading-relaxed mb-1.5">
                Siklus perhitungan batas harian dan anggaran bulanan Anda akan dihitung mulai tanggal ini setiap bulannya (1–28).
              </p>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[11px] font-bold text-slate-400">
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
                  className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 pl-9 pr-3 py-2.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono font-medium"
                />
              </div>
            </div>

            {/* 5.5. Subscriptions Manager (Berlangganan Otomatis) */}
            <div className="space-y-3 pt-3 border-t border-slate-100 mt-2">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-[10px] text-slate-550 uppercase tracking-wider font-bold block">
                    Langganan Bulanan (Subscriptions)
                  </label>
                  <p className="text-[8.5px] text-slate-450 mt-0.5 leading-tight">
                    Catat pengeluaran rutin secara otomatis setiap bulan
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddSubForm(!showAddSubForm)}
                  className="px-2.5 py-1 rounded-xl bg-emerald-800 text-white text-[9px] font-bold flex items-center gap-1 hover:bg-emerald-900 active:scale-95 transition-all shadow-sm cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Tambah
                </button>
              </div>

              {/* Form Tambah Langganan Baru */}
              {showAddSubForm && (
                <form onSubmit={handleAddSubscription} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-3 animate-slideDown text-xs">
                  <div className="text-[10px] font-bold text-slate-700 uppercase tracking-wide border-b border-slate-150 pb-1">
                    Tambah Langganan Baru
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Nama */}
                    <div className="col-span-2 space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold block">Nama Langganan</span>
                      <input
                        type="text"
                        value={subName}
                        onChange={(e) => setSubName(e.target.value)}
                        placeholder="Contoh: Netflix, Spotify Premium"
                        required
                        className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-medium"
                      />
                    </div>

                    {/* Nominal Kustom */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold block">Nominal Bulanan</span>
                      <div className="relative">
                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-450 font-mono">Rp</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={formatNumberWithDots(subAmount)}
                          onChange={(e) => setSubAmount(parseNumberFromDots(e.target.value))}
                          placeholder="0"
                          required
                          className="w-full text-xs rounded-lg bg-white border border-slate-200 pl-7 pr-2 py-2 text-slate-850 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono font-semibold"
                        />
                      </div>
                    </div>

                    {/* Tanggal Tagihan (1-28) */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold block">Tanggal Tagih Bulanan</span>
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
                        className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono font-medium"
                      />
                    </div>

                    {/* Siklus Tagihan */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold block">Siklus Tagihan</span>
                      <select
                        value={subBillingIntervalMonths}
                        onChange={(e) => setSubBillingIntervalMonths(Number(e.target.value))}
                        className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 cursor-pointer"
                      >
                        <option value={1}>🔁 Setiap Bulan (1 Bln)</option>
                        <option value={3}>🔁 Setiap 3 Bulan</option>
                        <option value={6}>🔁 Setiap 6 Bulan</option>
                        <option value={12}>📅 Setiap Tahun (12 Bln)</option>
                      </select>
                    </div>

                    {/* Cara Bayar */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold block">Cara Bayar</span>
                      <select
                        value={subPaymentMethod}
                        onChange={(e) => {
                          const pm = e.target.value as PaymentMethod;
                          setSubPaymentMethod(pm);
                          if (pm === PaymentMethod.Cash) setSubFundingSource("Cash Wallet");
                          else if (pm === PaymentMethod.QRIS || pm === PaymentMethod.EWallet) setSubFundingSource("GoPay");
                          else if (pm === PaymentMethod.BNPL) setSubFundingSource("SPayLater");
                        }}
                        className="w-full text-[10px] rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 cursor-pointer"
                      >
                        <option value={PaymentMethod.QRIS}>📱 QRIS Scan</option>
                        <option value={PaymentMethod.EWallet}>📲 E-Wallet</option>
                        <option value={PaymentMethod.Cash}>💵 Cash / Tunai</option>
                        <option value={PaymentMethod.Transfer}>🏦 Bank Transfer / Debit</option>
                        <option value={PaymentMethod.BNPL}>💸 Kartu Kredit / PayLater</option>
                      </select>
                    </div>

                    {/* Sumber Dana */}
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold block">Sumber Dana</span>
                      <select
                        value={subFundingSource}
                        onChange={(e) => setSubFundingSource(e.target.value)}
                        className="w-full text-[10px] rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 cursor-pointer"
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
                      </select>
                    </div>

                    {/* Kategori */}
                    <div className="col-span-2 space-y-1">
                      <span className="text-[9px] text-slate-500 font-bold block">Klasifikasi Anggaran</span>
                      <select
                        value={subCategory}
                        onChange={(e) => setSubCategory(e.target.value as any)}
                        className="w-full text-xs rounded-lg bg-white border border-slate-200 p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 cursor-pointer"
                      >
                        <option value={TransactionCategory.Kebutuhan}>Kebutuhan Pokok (50% Anggaran)</option>
                        <option value={TransactionCategory.Keinginan}>Keinginan / Jajan (30% Anggaran)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1.5 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => setShowAddSubForm(false)}
                      className="flex-1 py-1.5 rounded-lg border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 active:scale-98 transition-all cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-1.5 rounded-lg bg-emerald-800 text-white font-bold hover:bg-emerald-900 active:scale-98 transition-all cursor-pointer"
                    >
                      Simpan Langganan
                    </button>
                  </div>
                </form>
              )}

              {/* List of Subscriptions */}
              <div className="space-y-2">
                {subscriptions.length === 0 ? (
                  <div className="p-3 text-center bg-slate-50 border border-slate-200 rounded-xl text-[10px] text-slate-500 font-sans">
                    Belum ada langganan otomatis terdaftar.
                  </div>
                ) : (
                  subscriptions.map((sub) => {
                    const isCc = sub.paymentMethod === PaymentMethod.BNPL;
                    return (
                      <div key={sub.id} className={`p-3 border rounded-xl flex items-center justify-between gap-3 transition-all ${sub.isActive ? "bg-white border-slate-200" : "bg-slate-50/50 border-slate-150 opacity-60"}`}>
                        <div className="space-y-1 text-left">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold text-slate-800">{sub.name}</span>
                            <span className={`px-1.5 py-0.2 rounded-full border text-[7.5px] font-black uppercase tracking-wider ${sub.category === "kebutuhan" ? "text-emerald-800 bg-emerald-50 border-emerald-100" : "text-cyan-800 bg-cyan-50 border-cyan-100"}`}>
                              {sub.category === "kebutuhan" ? "Pokok" : "Jajan"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1 text-[8.5px] text-slate-450">
                            <span className="font-mono bg-slate-100 px-1 py-0.2 rounded text-slate-700 flex items-center gap-0.5">
                              <Calendar className="h-2.5 w-2.5" /> Tgl {sub.billingDay}
                            </span>
                            {sub.billingIntervalMonths && sub.billingIntervalMonths > 1 && (
                              <span className="bg-purple-50 border border-purple-100 text-purple-750 px-1 py-0.2 rounded font-black">
                                {sub.billingIntervalMonths === 3 ? "3 Bulanan" : sub.billingIntervalMonths === 6 ? "6 Bulanan" : sub.billingIntervalMonths === 12 ? "Tahunan" : `${sub.billingIntervalMonths} Bln`}
                              </span>
                            )}
                            <span className="bg-slate-100 px-1 py-0.2 rounded text-slate-700 flex items-center gap-0.5">
                              <CreditCard className="h-2.5 w-2.5" /> {isCc ? "CC / PayLater" : "Debit / Tunai"} ({sub.fundingSource})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right space-y-0.5">
                            <span className="text-[11px] font-mono font-black text-slate-800 block">
                              {formatIDR(sub.amount)}
                            </span>
                            {sub.lastPostedMonth && (
                              <span className="text-[8px] text-slate-450 font-mono">
                                Posted: {sub.lastPostedMonth}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 border-l border-slate-150 pl-2">
                            <button
                              type="button"
                              onClick={() => handleToggleSub(sub)}
                              title={sub.isActive ? "Matikan Auto-Post" : "Aktifkan Auto-Post"}
                              className={`p-1.5 rounded-lg border transition-all active:scale-90 cursor-pointer ${sub.isActive ? "text-amber-700 bg-amber-50 border-amber-100 hover:bg-amber-100" : "text-emerald-700 bg-emerald-50 border-emerald-100 hover:bg-emerald-100"}`}
                            >
                              {sub.isActive ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSub(sub.id!)}
                              title="Hapus Langganan"
                              className="p-1.5 rounded-lg border text-rose-600 bg-rose-50 border-rose-100 hover:bg-rose-100 active:scale-90 transition-all cursor-pointer"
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
            <div className="space-y-2 pt-3 border-t border-slate-100 mt-2">
              <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                Siklus Tagihan CC & PayLater
              </label>
              <p className="text-[9px] text-slate-450 leading-relaxed">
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
                    <div key={card.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                      <span className="text-[10px] font-bold text-slate-700">{card.label}</span>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <span className="text-[9px] text-slate-500 font-bold block">Tgl Tagihan (Statement)</span>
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
                            className="w-full text-xs font-mono rounded-lg bg-white border border-slate-200 p-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-800"
                          />
                        </div>
                        <div className="space-y-1">
                          <span className="text-[9px] text-slate-500 font-bold block">Tgl Jatuh Tempo (Due)</span>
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
                            className="w-full text-xs font-mono rounded-lg bg-white border border-slate-200 p-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-800"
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
                <div className="p-4 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-[10px] text-slate-500 font-sans mt-2">
                  Belum ada Kartu Kredit atau PayLater yang aktif. Aktifkan kartu Anda terlebih dahulu di sub-tab <strong>"Akun"</strong> di menu atas.
                </div>
              )}
              
              <p className="text-[9px] text-slate-500 mt-2.5 leading-normal font-sans">
                💡 <strong>Tip</strong>: Kartu kredit atau PayLater baru hanya akan muncul di daftar konfigurasi di atas jika Anda telah mencentangnya sebagai rekening aktif pada sub-tab <strong>"Akun"</strong>.
              </p>
            </div>
          </div>
        )}

        {activeSection === "targets" && (
          <div className="space-y-4 animate-fadeIn max-h-[380px] overflow-y-auto pr-1">
            <div className="p-3 bg-emerald-50 border border-emerald-100/50 rounded-xl">
              <p className="text-[10px] text-slate-700 leading-normal">
                🛡️ Secara bawaan, Senrei menghitung target berdasarkan formula aman (Macro & UMR). Namun, Anda bisa **menimpa target** tersebut di sini jika memiliki nominal kustom yang Anda incar!
              </p>
            </div>

            {/* 1. Dana Darurat */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-850 block">Tahap 1: Dana Darurat</span>
                  <span className="text-[9px] text-slate-500 font-medium">Rekomendasi: {formatIDR(defaultTargets.dana_darurat)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEmergencyManual(!isEmergencyManual)}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                    isEmergencyManual 
                      ? "bg-emerald-50 border-emerald-250 text-emerald-800 font-bold"
                      : "bg-white border-slate-200 text-slate-550 hover:bg-slate-50"
                  }`}
                >
                  {isEmergencyManual ? "Kustom ✓" : "Rekomendasi"}
                </button>
              </div>

              {isEmergencyManual && (
                <div className="relative animate-slideDown">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] font-bold text-slate-400">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customEmergency)}
                    onChange={(e) => setCustomEmergency(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-lg bg-white border border-slate-200 pl-8 pr-2.5 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                  />
                </div>
              )}
            </div>

            {/* 2. Tempat Tinggal */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-855 block">Tahap 2: Tempat Tinggal</span>
                  <span className="text-[9px] text-slate-500 font-medium">Rekomendasi: {formatIDR(defaultTargets.tempat_tinggal)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHousingManual(!isHousingManual)}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                    isHousingManual 
                      ? "bg-emerald-50 border-emerald-255 text-emerald-800 font-bold"
                      : "bg-white border-slate-200 text-slate-550 hover:bg-slate-50"
                  }`}
                >
                  {isHousingManual ? "Kustom ✓" : "Rekomendasi"}
                </button>
              </div>

              {isHousingManual && (
                <div className="relative animate-slideDown">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customHousing)}
                    onChange={(e) => setCustomHousing(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-lg bg-white border border-slate-200 pl-8 pr-2.5 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                  />
                </div>
              )}
            </div>

            {/* 3. Dana Anak */}
            {maritalStatus === "married_with_kids" && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold text-slate-855 block">Tahap 3: Dana Pendidikan Anak</span>
                    <span className="text-[9px] text-slate-500 font-medium">Rekomendasi: {formatIDR(defaultTargets.dana_anak)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsChildManual(!isChildManual)}
                    className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                      isChildManual 
                        ? "bg-emerald-50 border-emerald-250 text-emerald-800 font-bold"
                        : "bg-white border-slate-200 text-slate-550 hover:bg-slate-50"
                    }`}
                  >
                    {isChildManual ? "Kustom ✓" : "Rekomendasi"}
                  </button>
                </div>

                {isChildManual && (
                  <div className="relative animate-slideDown">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatNumberWithDots(customChild)}
                      onChange={(e) => setCustomChild(Math.max(0, parseNumberFromDots(e.target.value)))}
                      onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                      className="w-full text-xs rounded-lg bg-white border border-slate-200 pl-8 pr-2.5 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                    />
                  </div>
                )}
              </div>
            )}

            {/* 4. Dana Pensiun */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-slate-855 block">Tahap 4: Dana Pensiun</span>
                  <span className="text-[9px] text-slate-500 font-medium">Rekomendasi: {formatIDR(defaultTargets.dana_pensiun)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRetirementManual(!isRetirementManual)}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                    isRetirementManual 
                      ? "bg-emerald-50 border-emerald-250 text-emerald-800 font-bold"
                      : "bg-white border-slate-200 text-slate-555 hover:bg-slate-50"
                  }`}
                >
                  {isRetirementManual ? "Kustom ✓" : "Rekomendasi"}
                </button>
              </div>

              {isRetirementManual && (
                <div className="relative animate-slideDown">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-400">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customRetirement)}
                    onChange={(e) => setCustomRetirement(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs rounded-lg bg-white border border-slate-200 pl-8 pr-2.5 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeSection === "preferences" && (
          <div className="space-y-4 animate-fadeIn max-h-[380px] overflow-y-auto pr-1">
            <div className="p-3 bg-emerald-50 border border-emerald-100/50 rounded-xl">
              <p className="text-[10px] text-slate-700 leading-normal">
                ⚙️ Checklist cara bayar & rekening yang biasa Anda gunakan. Opsi input manual akan menyaring pilihan Anda agar proses pencatatan tidak terganggu opsi tak penting!
              </p>
            </div>

            {/* 1. Preferred Payment Methods */}
            <div className="space-y-2">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Cara Pembayaran Aktif</span>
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
                          ? "bg-emerald-50 border-emerald-250 text-emerald-800 font-bold" 
                          : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      <span className="truncate mr-1">{item.label}</span>
                      <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-emerald-800 border-emerald-700 text-white" : "border-slate-300"}`}>
                        {isChecked && "✓"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            {/* 2. Preferred Funding Sources */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">Daftar Rekening & Dompet Digital</span>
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
                            ? "bg-emerald-50 border-emerald-250 text-emerald-800 font-bold" 
                            : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        <span className="truncate mr-1">{item.label}</span>
                        <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-emerald-800 border-emerald-700 text-white" : "border-slate-300"}`}>
                          {isChecked && "✓"}
                        </span>
                      </button>
                      
                      {isCustom && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Hapus custom rekening/kartu "${item.id}"?`)) {
                              setCustomFundingSources(customFundingSources.filter(c => c.id !== item.id));
                              setPreferredFundingSources(preferredFundingSources.filter(x => x !== item.id));
                            }
                          }}
                          className="absolute -top-1.5 -right-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[7px] font-black shadow-sm cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add Custom Funding Source Form */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 mt-2">
                <span className="text-[9px] font-bold text-slate-700 block uppercase tracking-wider">➕ Tambah Rekening / Kartu Baru</span>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[9px] text-slate-500 font-bold block font-sans">Nama Kartu/Bank</span>
                    <input
                      type="text"
                      placeholder="Contoh: CC BNI Style"
                      id="custom-source-name"
                      className="w-full text-xs rounded-lg bg-white border border-slate-200 p-1.5 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] text-slate-500 font-bold block font-sans">Jenis</span>
                    <select
                      id="custom-source-category"
                      className="w-full text-xs rounded-lg bg-white border border-slate-200 p-1.5 focus:outline-none"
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
                  className="w-full py-1.5 bg-emerald-800 text-white rounded-lg text-xs font-bold hover:bg-emerald-900 transition-colors cursor-pointer"
                >
                  Tambahkan Rekening/Kartu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CUSTOM AI ENDPOINT TAB */}
        {activeSection === "custom_ai" && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-3 bg-emerald-50 border border-emerald-100/50 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800 text-xs">
                <Brain className="h-4 w-4 shrink-0" />
                <span>Custom AI & Pengaturan Mesin Input</span>
              </div>
              <p className="text-[10px] text-slate-700 leading-normal">
                Senrei mendukung penguraian transaksi berbasis AI (baik Gemini bawaan maupun custom endpoint Anda seperti Ollama/DeepSeek), serta opsi pengurai offline lokal untuk privasi penuh.
              </p>
            </div>

            {/* AI Processing Mode Selection */}
            <div className="space-y-2">
              <label className="text-[10px] text-emerald-850 uppercase tracking-wider font-extrabold block">
                Pilih Mesin Pengurai Teks:
              </label>
              <div className="grid grid-cols-1 gap-2">
                {[
                  {
                    id: "local",
                    title: "🔒 Mode Lokal Offline (Tanpa AI)",
                    desc: "Pencatatan cerdas instan langsung di browser HP menggunakan aturan pola (RegEx). Aman & privat."
                  },
                  {
                    id: "gemini",
                    title: "🤖 Google Gemini API (Pribadi)",
                    desc: "Gunakan model Gemini 3.5-Flash resmi dengan memasukkan API Key Anda sendiri dari Google AI Studio."
                  },
                  {
                    id: "custom",
                    title: "🔌 Custom AI Endpoint (Mandiri)",
                    desc: "Hubungkan ke server API OpenAI-compatible Anda (Ollama, LM Studio, DeepSeek, dll)."
                  }
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setAiMode(mode.id as any)}
                    className={`p-3 text-left rounded-2xl border transition-all flex items-start gap-3 cursor-pointer ${
                      aiMode === mode.id
                        ? "bg-emerald-50 border-emerald-250 text-emerald-850 font-bold animate-pulse-subtle"
                        : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100/60"
                    }`}
                  >
                    <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      aiMode === mode.id ? "border-emerald-800" : "border-slate-300"
                    }`}>
                      {aiMode === mode.id && <div className="w-2 h-2 rounded-full bg-emerald-800" />}
                    </div>
                    <div>
                      <span className="text-xs font-bold block">{mode.title}</span>
                      <span className="text-[10px] text-slate-550 mt-0.5 block leading-normal">{mode.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {aiMode === "gemini" && (
              <div className="space-y-3 pt-2 border-t border-slate-200 animate-slideDown">
                <div className="p-3 bg-emerald-50 border border-emerald-100/50 rounded-xl space-y-1">
                  <span className="text-[10px] font-bold text-emerald-800 block">ℹ️ Petunjuk Kunci API Gemini</span>
                  <p className="text-[10px] text-slate-550 leading-normal">
                    Mode ini mengirim teks transaksi ke Google Gemini menggunakan Kunci API pribadi Anda. Kunci ini akan disimpan aman di browser lokal Anda.
                  </p>
                </div>
                {/* Custom Gemini API Key */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">API Key Gemini Pribadi</label>
                  <div className="relative">
                    <input
                      type={showAiKey ? "text" : "password"}
                      placeholder="Masukkan Kunci API Gemini Anda (AIzaSy...)"
                      value={geminiApiKey}
                      onChange={(e) => setGeminiApiKey(e.target.value)}
                      className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 pr-10 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAiKey(!showAiKey)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    >
                      {showAiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <p className="text-[9px] text-slate-450">
                    Dapatkan kunci API gratis di <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer" className="text-emerald-850 underline font-bold">Google AI Studio</a>.
                  </p>
                </div>

                {/* Connection Test Button & Status */}
                <div className="space-y-2 pt-2 border-t border-slate-150">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={isTestingConnection || !geminiApiKey.trim()}
                    className="w-full h-9 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-55 text-slate-700 font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <Sparkles className={`h-3.5 w-3.5 text-emerald-800 ${isTestingConnection ? "animate-spin" : ""}`} />
                    {isTestingConnection ? "Menghubungkan..." : "Tes Koneksi API"}
                  </button>

                  {testConnectionResult && (
                    <div className={`p-2.5 rounded-xl text-[10.5px] leading-normal border animate-fadeIn ${
                      testConnectionResult.success 
                        ? "bg-emerald-50 border-emerald-100 text-emerald-800 font-semibold" 
                        : "bg-rose-50 border-rose-100 text-rose-800"
                    }`}>
                      {testConnectionResult.message}
                    </div>
                  )}
                </div>
              </div>
            )}

            {aiMode === "local" && (
              <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl space-y-1 animate-slideDown">
                <span className="text-[10px] font-bold text-amber-800 block">🔒 Catatan Mode Lokal Offline</span>
                <p className="text-[10px] text-slate-600 leading-normal">
                  Sempurna untuk dijalankan sebagai aplikasi lokal (PWA) di browser HP Anda secara privat! Teks transaksi akan diproses instan 100% offline langsung di perangkat Anda menggunakan pencocokan kata kunci pintar (RegEx) tanpa mengirim data ke server manapun. Sangat aman dan bebas dari backdoor!
                </p>
              </div>
            )}

            {aiMode === "custom" && (
              <div className="space-y-4 pt-2 border-t border-slate-200 animate-slideDown">
                <span className="text-[10px] font-bold text-emerald-850 uppercase tracking-wider block">Konfigurasi Endpoint Kustom</span>
                
                {/* Custom AI Endpoint URL */}
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Base URL / Endpoint</label>
                    <span className="text-[9px] text-slate-400 italic">Harus sesuai server lokal / cloud Anda</span>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g., http://localhost:11434/v1 atau https://api.deepseek.com/v1"
                    value={customAiEndpoint}
                    onChange={(e) => setCustomAiEndpoint(e.target.value)}
                    className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                  />
                </div>

                {/* Custom API Key */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">API Key Mandiri</label>
                  <div className="relative">
                    <input
                      type={showAiKey ? "text" : "password"}
                      placeholder={customAiEndpoint.includes("localhost") || customAiEndpoint.includes("127.0.0.1") ? "Opsional untuk server lokal" : "Masukkan API Key Anda"}
                      value={customAiKey}
                      onChange={(e) => setCustomAiKey(e.target.value)}
                      className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 pr-10 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAiKey(!showAiKey)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    >
                      {showAiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Custom AI Model name */}
                <div className="space-y-1">
                  <div className="flex justify-between items-center">
                    <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Nama Model</label>
                    <span className="text-[9px] text-slate-400 italic">Default: gpt-4o-mini</span>
                  </div>
                  <input
                    type="text"
                    placeholder="e.g., llama3, qwen2.5, deepseek-chat, mistral"
                    value={customAiModel}
                    onChange={(e) => setCustomAiModel(e.target.value)}
                    className="w-full text-xs rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                  />
                </div>

                {/* Quick Presets Guide */}
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-[9px] text-slate-500 space-y-1 font-sans">
                  <p className="font-bold text-slate-700 text-[9.5px]">💡 Petunjuk Singkat Setup Lokal:</p>
                  <p>• **Ollama (Lokal)**: Set Base URL ke `http://localhost:11434/v1`, biarkan API Key kosong, set Model ke `llama3` atau `mistral` (pastikan Ollama sudah berjalan dan model telah di-pull).</p>
                  <p>• **LM Studio**: Set Base URL ke `http://localhost:1234/v1`, biarkan API Key kosong, biarkan Model sesuai yang di-load.</p>
                  <p>• **DeepSeek**: Set Base URL ke `https://api.deepseek.com/v1`, masukkan API Key DeepSeek Anda, set Model ke `deepseek-chat`.</p>
                </div>

                {/* Connection Test Button & Status */}
                <div className="space-y-2 pt-2 border-t border-slate-150">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={isTestingConnection || !customAiEndpoint.trim()}
                    className="w-full h-9 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-55 text-slate-700 font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                  >
                    <Sparkles className={`h-3.5 w-3.5 text-emerald-800 ${isTestingConnection ? "animate-spin" : ""}`} />
                    {isTestingConnection ? "Menghubungkan..." : "Tes Koneksi API"}
                  </button>

                  {testConnectionResult && (
                    <div className={`p-2.5 rounded-xl text-[10.5px] leading-normal border animate-fadeIn ${
                      testConnectionResult.success 
                        ? "bg-emerald-50 border-emerald-100 text-emerald-800 font-semibold" 
                        : "bg-rose-50 border-rose-100 text-rose-800"
                    }`}>
                      {testConnectionResult.message}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeSection === "security" && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-3 bg-emerald-50 border border-emerald-100/50 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-emerald-805 text-xs">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-800" />
                <span>Kunci PIN Keamanan Aplikasi</span>
              </div>
              <p className="text-[10px] text-slate-750 leading-normal">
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
                    ? "bg-emerald-50 border-emerald-250 text-emerald-800 font-bold"
                    : "bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    pinLockEnabled ? "border-emerald-800" : "border-slate-350"
                  }`}>
                    {pinLockEnabled && <div className="w-2 h-2 rounded-full bg-emerald-800" />}
                  </div>
                  <span className="text-xs font-bold">Aktifkan Kunci PIN</span>
                </div>
                <span className="text-[10px] uppercase font-mono tracking-widest">{pinLockEnabled ? "AKTIF" : "NONAKTIF"}</span>
              </button>

              {pinLockEnabled && (
                <div className="space-y-2 pt-2 border-t border-slate-200 animate-slideDown">
                  <label className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Buat / Masukkan PIN Baru (4 atau 6 Digit Angka)</label>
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
                    className="w-full text-center text-lg tracking-widest rounded-xl bg-slate-55 border border-slate-200 p-2.5 text-slate-800 placeholder:text-slate-450 focus:outline-none focus:ring-1 focus:ring-emerald-800 font-mono"
                  />
                  <span className="text-[9px] text-slate-500 block leading-normal">
                    *Harap diingat baik-baik. Jika lupa, Anda harus mengulang aplikasi dari awal untuk mengaksesnya kembali.
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SAVE BUTTON */}
        <div className="pt-2">
          <button
            onClick={handleSaveProfile}
            disabled={preferredPaymentMethods.length === 0 || preferredFundingSources.length === 0}
            className="w-full h-11 flex items-center justify-center gap-2 rounded-2xl bg-emerald-800 hover:bg-emerald-700 text-white font-bold text-sm tracking-wide disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            <Check className="h-4 w-4" /> Simpan Perubahan
          </button>

          {saveSuccess && (
            <p className="text-center text-[10px] text-emerald-800 font-bold tracking-wide mt-2 animate-pulse">
              🎉 Profil & Target Tangga berhasil diperbarui & disinkronisasi!
            </p>
          )}
        </div>
      </div>

      {/* DANGEROUS SECTION: RESET */}
      <div className="bg-rose-50 border border-rose-100 rounded-2xl p-4 space-y-2">
        <h3 className="text-xs font-bold text-rose-800 uppercase tracking-wider flex items-center gap-1.5">
          <AlertTriangle className="h-4 w-4 text-rose-700" /> Zona Berbahaya
        </h3>
        <p className="text-[10px] text-slate-600 leading-normal">
          Mengulang aplikasi akan menghapus seluruh catatan transaksi, kemajuan tahapan tangga prioritas, dan data kustom dari memori browser Anda.
        </p>
        <button
          onClick={onResetApp}
          className="h-9 px-4 flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 hover:bg-rose-100/50 text-rose-700 font-bold text-[10px] transition-all cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" /> Mengulang Dari Awal
        </button>
      </div>
    </div>
  );
}
