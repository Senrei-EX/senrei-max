import React, { useState } from "react";
import { UserProfile, MoneyPersonality } from "../types";
import { MACRO_CONTEXTS, calculateStageTargets, upsertFundingInstance } from "../lib/db";
import { 
  PAYMENT_METHOD_CATEGORIES, 
  getFundingSources, 
  DEFAULT_PREFERRED_PAYMENT_METHODS, 
  DEFAULT_PREFERRED_FUNDING_SOURCES, 
  type FundingSourceInstance 
} from "../lib/paymentRegistry";
import MoneyPersonalityQuiz from "./MoneyPersonalityQuiz";
import CustomSelect from "./ui/CustomSelect";
import { Overlay } from "./ui/Overlay";
import { formatIDR } from "../lib/formatters";
import { Sparkles, ArrowRight, User, Wallet, MapPin, Users, PiggyBank, Settings, Heart, HelpCircle, Calendar, ShieldCheck, Clock, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { getCycleInfo, calculateDailyBudget } from "../lib/dailyBudget";

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [incomeMonthly, setIncomeMonthly] = useState<number>(5000000);
  const [city, setCity] = useState("Jakarta");
  const [maritalStatus, setMaritalStatus] = useState<"single" | "married" | "married_with_kids">("single");
  const [numChildren, setNumChildren] = useState<number>(0);
  const [moneyPersonality, setMoneyPersonality] = useState<MoneyPersonality>(MoneyPersonality.Focus);

  // Fixed Monthly Expenses (Revisi 4.0)
  const [fixedRent, setFixedRent] = useState<number>(1200000);
  const [fixedElectricity, setFixedElectricity] = useState<number>(150000);
  const [fixedLaundry, setFixedLaundry] = useState<number>(100000);
  const [fixedOthers, setFixedOthers] = useState<number>(0);
  const [useManualTracking, setUseManualTracking] = useState(false);

  // Custom Targets Toggles
  const [isEmergencyManual, setIsEmergencyManual] = useState(false);
  const [customEmergency, setCustomEmergency] = useState<number>(15000000);

  const [isHousingManual, setIsHousingManual] = useState(false);
  const [customHousing, setCustomHousing] = useState<number>(30000000);

  const [isChildManual, setIsChildManual] = useState(false);
  const [customChild, setCustomChild] = useState<number>(40000000);

  const [isRetirementManual, setIsRetirementManual] = useState(false);
  const [customRetirement, setCustomRetirement] = useState<number>(150000000);

  const [cycleStartDay, setCycleStartDay] = useState<number>(25);
  const [monthlySavingsContribution, setMonthlySavingsContribution] = useState<number>(500000);
  const [fixedRentAmount, setFixedRentAmount] = useState<number>(0);

  const [customCityName, setCustomCityName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);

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

  // States for initial savings currents (Step 6)
  const [emergencyCurrent, setEmergencyCurrent] = useState<number>(0);
  const [housingCurrent, setHousingCurrent] = useState<number>(0);
  const [childCurrent, setChildCurrent] = useState<number>(0);
  const [retirementCurrent, setRetirementCurrent] = useState<number>(0);

  // State for active aggregate debt balance (Step 7)
  const [existingDebtBalance, setExistingDebtBalance] = useState<number>(0);

  // State for onboarding remaining cash (Step 4.5)
  const [onboardingRemainingCash, setOnboardingRemainingCash] = useState<number | null>(null);

  // Auto-sync savings target when income changes during onboarding
  React.useEffect(() => {
    setMonthlySavingsContribution(Math.round(incomeMonthly * 0.1));
  }, [incomeMonthly]);

  // Personalized Payment Methods & Funding Sources (Revisi 4.5)
  const [preferredPaymentMethods, setPreferredPaymentMethods] = useState<string[]>(DEFAULT_PREFERRED_PAYMENT_METHODS);
  const [preferredFundingSources, setPreferredFundingSources] = useState<string[]>(DEFAULT_PREFERRED_FUNDING_SOURCES);

  // BUG-03: instance kartu kredit / paylater konkret yang dibuat saat onboarding
  const [onboardingCards, setOnboardingCards] = useState<FundingSourceInstance[]>([]);
  const [newCardName, setNewCardName] = useState("");
  const [newCardBank, setNewCardBank] = useState("");
  const [newCardCategory, setNewCardCategory] = useState<"Kartu Kredit" | "PayLater / Limit Kredit">("Kartu Kredit");

  // Calculate default recommendations dynamically
  const tempProfile: UserProfile = {
    name,
    incomeMonthly,
    city,
    maritalStatus,
    numChildren,
    moneyPersonality,
    currencyPreference: "IDR",
    isOnboarded: false,
  };

  const defaultTargets = calculateStageTargets(tempProfile);

  const handleNextStep = () => {
    if (step === 4) {
      const cycleInfo = getCycleInfo(new Date(), cycleStartDay);
      if (cycleInfo.cycleDay > 1) {
        setStep(4.5);
      } else {
        setStep(5);
      }
    } else if (step === 4.5) {
      setStep(5);
    } else {
      setStep(step + 1);
    }
  };

  const handlePrevStep = () => {
    if (step === 5) {
      const cycleInfo = getCycleInfo(new Date(), cycleStartDay);
      if (cycleInfo.cycleDay > 1) {
        setStep(4.5);
      } else {
        setStep(4);
      }
    } else if (step === 4.5) {
      setStep(4);
    } else if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleFinish = async () => {
    // BUG-03: simpan instance kartu ke registry (tabel paymentMethods)
    for (const card of onboardingCards) {
      await upsertFundingInstance(card);
    }

    const hasBnpl = preferredPaymentMethods.includes("PayLater") ||
                    preferredFundingSources.some(x => ["SPayLater", "GoPay Later", "Kredivo"].includes(x));

    const onboardingEmergencyTarget = Math.round(3 * (incomeMonthly - monthlySavingsContribution) * 0.625);

    const finalProfile: UserProfile = {
      name: name.trim() || "Kawan Senrei",
      incomeMonthly,
      city,
      customCityName: city === "Lainnya" ? customCityName.trim() || undefined : undefined,
      hasBnplMethod: hasBnpl,
      maritalStatus,
      numChildren: maritalStatus === "married_with_kids" ? numChildren : 0,
      moneyPersonality,
      currencyPreference: "IDR",
      customEmergencyTarget: isEmergencyManual ? customEmergency : onboardingEmergencyTarget,
      isEmergencyEstimasiAwal: !isEmergencyManual,
      customHousingTarget: isHousingManual ? customHousing : undefined,
      customChildTarget: isChildManual && maritalStatus === "married_with_kids" ? customChild : undefined,
      customRetirementTarget: isRetirementManual ? customRetirement : undefined,
      // Initial Stage currents
      customEmergencyCurrent: emergencyCurrent || undefined,
      customHousingCurrent: housingCurrent || undefined,
      customChildCurrent: childCurrent || undefined,
      customRetirementCurrent: retirementCurrent || undefined,
      // Active debt balance
      existing_debt_balance: existingDebtBalance || 0,
      // Remaining cash for partial cycle
      onboarding_remaining_cash: onboardingRemainingCash,
      onboardedAt: Date.now(),
      isOnboarded: true,
      cycleStartDay,
      monthlySavingsContribution,
      fixedRentAmount: fixedRentAmount || 0,
      bufferRatio: 0.10,
      preferredPaymentMethods,
      preferredFundingSources,
      avatarUrl,
      aiMode: "local",
    };

    try {
      await onComplete(finalProfile);
    } catch (err) {
      console.error("Onboarding finish failed:", err);
      alert("Gagal menyelesaikan onboarding. Coba lagi. Detail: " + (err as Error)?.message);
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
      <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center py-10 px-4 overflow-y-auto">
      {/* Title Logo Accent with Branding Guidelines */}
      <div className="mb-6 text-center flex flex-col items-center">
        <img src="/icons/icon-192.png" alt="Senrei" className="h-16 w-16 rounded-3xl shadow-sm mb-2 shrink-0" />
        <h1 className="font-display text-2xl font-black tracking-tight text-[var(--text-primary)]">
          Senrei
        </h1>
        <p className="text-[10px] uppercase font-bold tracking-widest text-[var(--accent)] font-mono mt-1">
          Prioritize. Plan. Prosper
        </p>
      </div>

      {/* Visual Step Progress Indicator */}
      <div className="w-full max-w-md mb-6 bg-[var(--card)] border border-[var(--border)] p-3.5 rounded-2xl flex items-center justify-between text-xs text-[var(--text-secondary)] font-sans shadow-sm">
        <span className="font-semibold text-[var(--accent)]">
          Langkah {step === 4.5 ? "4 (Penyesuaian)" : step > 4.5 ? Math.floor(step) : step} dari 8
        </span>
        <div className="w-36 h-1.5 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]">
          <div className="h-full bg-[var(--accent)] rounded-full transition-all duration-300" style={{ width: `${((step === 4.5 ? 4.5 : step > 4.5 ? Math.floor(step) : step) / 8) * 100}%` }} />
        </div>
      </div>

      {step === 1 && (
        /* STEP 1: Basic Identity & Income */
        <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <User className="h-5 w-5 text-[var(--accent)]" /> Profil Finansialmu
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Kenalkan dirimu agar Senrei dapat memetakan rencana keuangan terbaik.
            </p>
          </div>

          <div className="space-y-4">
            {/* AVATAR SELECTOR & UPLOADER */}
            <div className="flex items-center gap-4 p-3.5 bg-[var(--card)] border border-[var(--border)] rounded-2xl">
              <div className="w-14 h-14 rounded-full border-2 border-[var(--accent)] overflow-hidden flex items-center justify-center bg-[var(--card)] shadow-xs aspect-square shrink-0">
                <img
                  src={avatarUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"}
                  alt="User Avatar Preview"
                  className="w-full h-full object-cover aspect-square"
                />
              </div>
              <div className="space-y-1">
                <label className="cursor-pointer bg-[var(--card)] hover:bg-[var(--tab-bar)] text-[var(--accent)] border border-[var(--border)] px-3 py-1.5 rounded-xl text-[10px] font-bold transition-all flex items-center gap-1.5 shadow-xs active:scale-95 w-max shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Foto Profil (Opsional)</span>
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
                <p className="text-[8.5px] text-[var(--text-secondary)] leading-none">Foto 1:1, maks 5MB. Tersimpan aman di browser.</p>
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
                        className="w-full accent-[var(--accent)] h-1 bg-[var(--border)] rounded-lg appearance-none cursor-pointer"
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
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Nama Panggilan</label>
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Misal: Budi"
                  className="w-full text-sm rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-[16px]"
                />
              </div>
            </div>

            {/* Income Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Penghasilan Bulanan (IDR)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-[var(--text-secondary)] font-bold">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatNumberWithDots(incomeMonthly)}
                  onChange={(e) => setIncomeMonthly(Math.max(0, parseNumberFromDots(e.target.value)))}
                  onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                  className="w-full text-sm font-mono rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3 pl-9 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-[16px]"
                />
              </div>
            </div>

            {/* City Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[var(--text-secondary)]" /> Kota Domisili
              </label>
              <CustomSelect
                value={city}
                onChange={(v) => setCity(v)}
                buttonClassName="text-sm rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3 pr-8 text-[var(--text-primary)]"
              >
                {Object.keys(MACRO_CONTEXTS).map((cityName) => (
                  <option key={cityName} value={cityName}>{cityName}</option>
                ))}
              </CustomSelect>
              {city === "Lainnya" && (
                <div className="space-y-1 mt-2 animate-fadeIn">
                  <label className="text-[10px] font-semibold text-[var(--text-secondary)]">Nama Kota Kustom (Opsional)</label>
                  <input
                    type="text"
                    value={customCityName}
                    onChange={(e) => setCustomCityName(e.target.value)}
                    className="w-full text-xs rounded-xl bg-[var(--bg)] border border-[var(--border)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    placeholder="Misal: Purwokerto"
                  />
                </div>
              )}
              <p className="text-[10px] text-[var(--text-secondary)] italic">
                Ukur UMR & biaya hidup lokal untuk validitas target.
              </p>
            </div>

          </div>

          <button
            onClick={handleNextStep}
            disabled={!name.trim()}
            className="w-full h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            Lanjut <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {step === 2 && (
        /* STEP 2: Marital & Family status */
        <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Users className="h-5 w-5 text-[var(--accent)]" /> Status Rumah Tangga
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Tangga dana anak hanya aktif jika kamu sudah berkeluarga & memiliki anak.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Status Pernikahan</label>
              <div className="grid grid-cols-1 gap-2.5">
                <button
                  onClick={() => { setMaritalStatus("single"); setNumChildren(0); }}
                  className={`p-3.5 rounded-2xl text-left border text-sm font-sans transition-all flex justify-between items-center cursor-pointer ${
                    maritalStatus === "single"
                      ? "bg-[var(--accent-light)] border-[var(--accent)] text-[var(--accent)]"
                      : "bg-[var(--bg)]/40 border-[var(--border)] text-[var(--text-secondary)]"
                  }`}
                >
                  <div>
                    <span className="font-bold block text-[var(--text-primary)]">Lajang (Single)</span>
                    <span className="text-[10px] text-[var(--text-secondary)]">Fokus utama: Dana darurat diri & investasi mandiri.</span>
                  </div>
                </button>

                <button
                  onClick={() => { setMaritalStatus("married"); setNumChildren(0); }}
                  className={`p-3.5 rounded-2xl text-left border text-sm font-sans transition-all flex justify-between items-center cursor-pointer ${
                    maritalStatus === "married"
                      ? "bg-[var(--accent-light)] border-[var(--accent)] text-[var(--accent)]"
                      : "bg-[var(--bg)]/40 border-[var(--border)] text-[var(--text-secondary)]"
                  }`}
                >
                  <div>
                    <span className="font-bold block text-[var(--text-primary)]">Menikah (Tanpa Anak)</span>
                    <span className="text-[10px] text-[var(--text-secondary)]">Fokus: Dana darurat bersama & persiapan tempat tinggal.</span>
                  </div>
                </button>

                <button
                  onClick={() => setMaritalStatus("married_with_kids")}
                  className={`p-3.5 rounded-2xl text-left border text-sm font-sans transition-all flex justify-between items-center cursor-pointer ${
                    maritalStatus === "married_with_kids"
                      ? "bg-[var(--accent-light)] border-[var(--accent)] text-[var(--accent)]"
                      : "bg-[var(--bg)]/40 border-[var(--border)] text-[var(--text-secondary)]"
                  }`}
                >
                  <div>
                    <span className="font-bold block text-[var(--text-primary)]">Menikah & Punya Anak</span>
                    <span className="text-[10px] text-[var(--text-secondary)]">Membuka tangga Dana Masa Depan Anak (Tahap 3).</span>
                  </div>
                </button>
              </div>
            </div>

            {maritalStatus === "married_with_kids" && (
              <div className="space-y-1.5 animate-scaleIn">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">Jumlah Anak</label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setNumChildren(Math.max(1, numChildren - 1))}
                    className="w-10 h-10 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--text-secondary)] flex items-center justify-center font-bold text-lg active:scale-90"
                  >
                    -
                  </button>
                  <span className="font-mono text-lg font-bold text-[var(--text-primary)] w-8 text-center">
                    {numChildren || 1}
                  </span>
                  <button
                    onClick={() => setNumChildren((numChildren || 1) + 1)}
                    className="w-10 h-10 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-[var(--text-secondary)] flex items-center justify-center font-bold text-lg active:scale-90"
                  >
                    +
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={handlePrevStep}
              className="flex-1 h-11 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] text-xs font-bold hover:bg-[var(--tab-bar)] transition-all cursor-pointer"
            >
              Kembali
            </button>
            <button
              onClick={handleNextStep}
              className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] transition-all cursor-pointer"
            >
              Lanjut <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        /* STEP 3: Money Personality Quiz */
        <div className="w-full max-w-lg animate-fadeIn">
          <MoneyPersonalityQuiz
            onComplete={(personality) => {
              setMoneyPersonality(personality);
              handleNextStep();
            }}
          />
        </div>
      )}

      {step === 4 && (
        /* STEP 4: Siklus Gajian */
        <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Calendar className="h-5 w-5 text-[var(--accent)]" /> Tanggal Gajian
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Kapan biasanya kamu menerima gaji bulanan?
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[var(--text-secondary)]">Tanggal Gajian (1-31)</label>
              <CustomSelect
                value={String(cycleStartDay)}
                onChange={(v) => setCycleStartDay(parseInt(v, 10))}
                buttonClassName="text-sm rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3 pr-8 text-[var(--text-primary)]"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>Tanggal {day}</option>
                ))}
              </CustomSelect>
              <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                Siklus budget harian Anda akan diselaraskan dengan tanggal ini agar perhitungan pacing sisa hari tetap presisi.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handlePrevStep}
              className="flex-1 h-11 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] text-xs font-bold hover:bg-[var(--tab-bar)] transition-all cursor-pointer"
            >
              Kembali
            </button>
            <button
              onClick={handleNextStep}
              className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] transition-all cursor-pointer"
            >
              Lanjut <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 4.5 && (() => {
        const cycleInfo = getCycleInfo(new Date(), cycleStartDay);
        return (
          /* STEP 4.5: Penyesuaian Siklus Pertama (Conditional Sisipan) */
          <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Clock className="h-5 w-5 text-[var(--accent)]" /> Siklus Pertama Berjalan
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Kamu mulai di hari ke-<strong>{cycleInfo.cycleDay}</strong> dari {cycleInfo.totalDays} hari siklus gajian ini.
              </p>
            </div>

            <div className="space-y-4">
              <div className="p-4 bg-[var(--warning-text)]/10/20 border border-[var(--border)] rounded-2xl space-y-2">
                <label className="text-xs font-semibold text-[var(--text-primary)] block">
                  Biar perhitungan lebih akurat, kira-kira berapa sisa uang kamu sekarang? (opsional)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-[var(--text-secondary)] font-bold">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={onboardingRemainingCash === null ? "" : formatNumberWithDots(onboardingRemainingCash)}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOnboardingRemainingCash(val === "" ? null : Math.max(0, parseNumberFromDots(val)));
                    }}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-sm font-mono rounded-2xl bg-[var(--card)] border border-[var(--border)] p-3 pl-9 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-[16px]"
                    placeholder="Masukkan sisa uang Anda"
                  />
                </div>
                <p className="text-[10px] text-[var(--text-secondary)] leading-normal">
                  Jika dikosongkan, Senrei akan membagi gaji bulanan penuh untuk siklus pertama ini. Namun estimasi bisa menjadi terlalu longgar dari kondisi sisa saldo aslimu.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handlePrevStep}
                className="flex-1 h-11 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] text-xs font-bold hover:bg-[var(--tab-bar)] transition-all cursor-pointer"
              >
                Kembali
              </button>
              <button
                onClick={handleNextStep}
                className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] transition-all cursor-pointer"
              >
                Lanjut <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {step === 5 && (
        /* STEP 5: Target Kontribusi Tabungan */
        <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <PiggyBank className="h-5 w-5 text-[var(--accent)]" /> Target Kontribusi Tabungan
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Berapa banyak dari penghasilan bulananmu yang ingin ditabung langsung ke Tangga Prioritas aktif (Dana Darurat)?
            </p>
          </div>

          <div className="space-y-4">
            <div className="p-4 bg-[var(--accent-light)]/20 border border-[var(--accent)]/20 rounded-2xl space-y-3">
              <div className="flex justify-between items-center text-xs font-bold text-[var(--text-primary)]">
                <span>Target Nabung Bulanan</span>
                <span className="font-mono text-[var(--accent)]">
                  {formatIDR(monthlySavingsContribution)} ({incomeMonthly > 0 ? Math.round((monthlySavingsContribution / incomeMonthly) * 100) : 0}%)
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.round(incomeMonthly * 0.5)}
                step={50000}
                value={monthlySavingsContribution}
                onChange={(e) => setMonthlySavingsContribution(Number(e.target.value))}
                className="w-full h-1.5 bg-[var(--border)] rounded-lg appearance-none cursor-pointer accent-[var(--accent)]"
              />
              <div className="flex justify-between text-[10px] text-slate-455">
                <span>0% (Rp 0)</span>
                <span>Saran default: 10% ({formatIDR(Math.round(incomeMonthly * 0.1))})</span>
                <span>50% ({formatIDR(Math.round(incomeMonthly * 0.5))})</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase tracking-wider block">Atur Manual Nominal</span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-[var(--text-muted)]5 font-bold">Rp</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatNumberWithDots(monthlySavingsContribution)}
                  onChange={(e) => setMonthlySavingsContribution(Math.max(0, parseNumberFromDots(e.target.value)))}
                  onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                  className="w-full text-sm font-mono rounded-2xl bg-[var(--bg)] border border-[var(--border)] p-3 pl-9 text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-[var(--text-secondary)] font-semibold uppercase tracking-wider block">Biaya Kos / Sewa (Opsional)</span>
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
              <p className="text-[10px] text-[var(--text-muted)]">Kos/sewa otomatis dipotong dari budget harian. Listrik/laundry tidak perlu diisi — ditampung buffer.</p>
            </div>

            {incomeMonthly > 0 && Math.round((monthlySavingsContribution / incomeMonthly) * 100) < 20 && (
              <div className="p-3 bg-fuchsia-50 border border-fuchsia-100 rounded-2xl flex gap-2 text-[11px] text-fuchsia-900 animate-fadeIn">
                <Sparkles className="h-4.5 w-4.5 text-fuchsia-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block text-fuchsia-950">Rekomendasi Rasio Emas (Golden Ratio)</span>
                  <span>Menyisihkan minimal **20%** adalah standar emas finansial agar target tanggamu tercapai lebih cepat. Mode saat ini baru **{Math.round((monthlySavingsContribution / incomeMonthly) * 100)}%**.</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={handlePrevStep}
              className="flex-1 h-11 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] text-xs font-bold hover:bg-[var(--tab-bar)] transition-all cursor-pointer"
            >
              Kembali
            </button>
            <button
              onClick={handleNextStep}
              className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] transition-all cursor-pointer"
            >
              Lanjut <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 6 && (() => {
        const onboardingEmergencyTarget = Math.round(3 * (incomeMonthly - monthlySavingsContribution) * 0.625);
        const monthsNeeded = (targetAmount: number, currentAmount: number = 0) => {
          if (monthlySavingsContribution <= 0) return "∞";
          const gap = Math.max(0, targetAmount - currentAmount);
          return Math.ceil(gap / monthlySavingsContribution);
        };

        const currentEmergency = isEmergencyManual ? customEmergency : onboardingEmergencyTarget;
        const currentHousing = isHousingManual ? customHousing : defaultTargets.tempat_tinggal;
        const currentChild = isChildManual ? customChild : defaultTargets.dana_anak;
        const currentRetirement = isRetirementManual ? customRetirement : defaultTargets.dana_pensiun;

        return (
          /* STEP 6: Konfigurasi Target Tangga Finansial */
          <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Settings className="h-5 w-5 text-[var(--accent)]" /> Atur Sasaran Tangga
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Sesuaikan target dana di tiap anak tangga finansial Anda (otomatis vs kustom manual).
              </p>
            </div>

            <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
              {/* 1. Dana Darurat Target */}
              <div className="p-3 rounded-2xl bg-[var(--bg)]/60 border border-[var(--border)] space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    1. Dana Darurat <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--card)] text-[var(--text-primary)] border border-[var(--border)] ml-1">Estimasi awal</span>
                  </span>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isEmergencyManual}
                      onChange={(e) => {
                        setIsEmergencyManual(e.target.checked);
                        if (e.target.checked) setCustomEmergency(onboardingEmergencyTarget);
                      }}
                      className="rounded text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
                    />
                    <span className="text-[10px] text-[var(--accent)] font-semibold font-mono">Set Manual</span>
                  </label>
                </div>

                {!isEmergencyManual ? (
                  <div className="text-xs text-[var(--text-secondary)] font-mono">
                    Rekomendasi otomatis: <strong className="text-[var(--accent)] font-bold">{formatIDR(onboardingEmergencyTarget)}</strong>
                  </div>
                ) : (
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-secondary)]">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatNumberWithDots(customEmergency)}
                      onChange={(e) => setCustomEmergency(Math.max(0, parseNumberFromDots(e.target.value)))}
                      onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                      className="w-full text-xs font-mono rounded-xl bg-[var(--card)] border border-[var(--border)] p-2 pl-8 text-[var(--text-primary)]"
                    />
                  </div>
                )}

                {/* Initial savings input */}
                <div className="space-y-1 mt-1.5">
                  <label className="text-[9px] font-semibold text-[var(--text-secondary)] block">Sudah punya tabungan untuk ini? (opsional)</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--text-muted)]">Rp</span>
                    <input
                      type="number"
                      value={emergencyCurrent || ""}
                      onChange={(e) => setEmergencyCurrent(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full text-[11px] font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 pl-6 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                      placeholder="0"
                    />
                  </div>
                </div>

                <p className="text-[10px] text-[var(--accent)] font-medium">
                  Dengan kontribusi {formatIDR(monthlySavingsContribution)}/bulan, target ini tercapai dalam ~{monthsNeeded(currentEmergency, emergencyCurrent)} bulan
                </p>
              </div>

              {/* 2. Tempat Tinggal Target */}
              <div className="p-3 rounded-2xl bg-[var(--bg)]/60 border border-[var(--border)] space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-[var(--text-primary)]">2. Tempat Tinggal</span>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isHousingManual}
                      onChange={(e) => {
                        setIsHousingManual(e.target.checked);
                        if (e.target.checked) setCustomHousing(defaultTargets.tempat_tinggal);
                      }}
                      className="rounded text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
                    />
                    <span className="text-[10px] text-[var(--accent)] font-semibold font-mono">Set Manual</span>
                  </label>
                </div>

                {!isHousingManual ? (
                  <div className="text-xs text-[var(--text-secondary)] font-mono">
                    Rekomendasi otomatis: <strong className="text-[var(--accent)] font-bold">{formatIDR(defaultTargets.tempat_tinggal)}</strong>
                  </div>
                ) : (
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-secondary)]">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatNumberWithDots(customHousing)}
                      onChange={(e) => setCustomHousing(Math.max(0, parseNumberFromDots(e.target.value)))}
                      onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                      className="w-full text-xs font-mono rounded-xl bg-[var(--card)] border border-[var(--border)] p-2 pl-8 text-[var(--text-primary)]"
                    />
                  </div>
                )}

                {/* Initial savings input */}
                <div className="space-y-1 mt-1.5">
                  <label className="text-[9px] font-semibold text-[var(--text-secondary)] block">Sudah punya tabungan untuk ini? (opsional)</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--text-muted)]">Rp</span>
                    <input
                      type="number"
                      value={housingCurrent || ""}
                      onChange={(e) => setHousingCurrent(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full text-[11px] font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 pl-6 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                      placeholder="0"
                    />
                  </div>
                </div>

                <p className="text-[10px] text-[var(--accent)] font-medium">
                  Dengan kontribusi {formatIDR(monthlySavingsContribution)}/bulan, target ini tercapai dalam ~{monthsNeeded(currentHousing, housingCurrent)} bulan
                </p>
              </div>

              {/* 3. Dana Anak Target */}
              {maritalStatus === "married_with_kids" && (
                <div className="p-3 rounded-2xl bg-[var(--bg)]/60 border border-[var(--border)] space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-bold text-[var(--text-primary)]">3. Dana Pendidikan Anak</span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChildManual}
                        onChange={(e) => {
                          setIsChildManual(e.target.checked);
                          if (e.target.checked) setCustomChild(defaultTargets.dana_anak);
                        }}
                        className="rounded text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
                      />
                      <span className="text-[10px] text-[var(--accent)] font-semibold font-mono">Set Manual</span>
                    </label>
                  </div>

                  {!isChildManual ? (
                    <div className="text-xs text-[var(--text-secondary)] font-mono">
                      Rekomendasi otomatis: <strong className="text-[var(--accent)] font-bold">{formatIDR(defaultTargets.dana_anak)}</strong>
                    </div>
                  ) : (
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-secondary)]">Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={formatNumberWithDots(customChild)}
                      onChange={(e) => setCustomChild(Math.max(0, parseNumberFromDots(e.target.value)))}
                      onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                      className="w-full text-xs font-mono rounded-xl bg-[var(--card)] border border-[var(--border)] p-2 pl-8 text-[var(--text-primary)]"
                    />
                  </div>
                )}

                {/* Initial savings input */}
                <div className="space-y-1 mt-1.5">
                  <label className="text-[9px] font-semibold text-slate-555 block">Sudah punya tabungan untuk ini? (opsional)</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--text-muted)]">Rp</span>
                    <input
                      type="number"
                      value={childCurrent || ""}
                      onChange={(e) => setChildCurrent(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full text-[11px] font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 pl-6 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                      placeholder="0"
                    />
                  </div>
                </div>

                <p className="text-[10px] text-[var(--accent)] font-medium">
                  Dengan kontribusi {formatIDR(monthlySavingsContribution)}/bulan, target ini tercapai dalam ~{monthsNeeded(currentChild, childCurrent)} bulan
                </p>
              </div>
            )}

            {/* 4. Dana Pensiun Target */}
            <div className="p-3 rounded-2xl bg-[var(--bg)]/60 border border-[var(--border)] space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-[var(--text-primary)]">4. Dana Pensiun Hari Tua</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRetirementManual}
                    onChange={(e) => {
                      setIsRetirementManual(e.target.checked);
                      if (e.target.checked) setCustomRetirement(defaultTargets.dana_pensiun);
                    }}
                    className="rounded text-[var(--text-secondary)] focus:ring-[var(--accent)]/40"
                  />
                  <span className="text-[10px] text-[var(--accent)] font-semibold font-mono">Set Manual</span>
                </label>
              </div>

              {!isRetirementManual ? (
                <div className="text-xs text-[var(--text-secondary)] font-mono">
                  Rekomendasi otomatis: <strong className="text-[var(--accent)] font-bold">{formatIDR(defaultTargets.dana_pensiun)}</strong>
                </div>
              ) : (
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-secondary)]">Rp</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={formatNumberWithDots(customRetirement)}
                    onChange={(e) => setCustomRetirement(Math.max(0, parseNumberFromDots(e.target.value)))}
                    onFocus={(e) => { if (e.target.value === "0") e.target.select(); }}
                    className="w-full text-xs font-mono rounded-xl bg-[var(--card)] border border-[var(--border)] p-2 pl-8 text-[var(--text-primary)]"
                  />
                  </div>
                )}

                {/* Initial savings input */}
                <div className="space-y-1 mt-1.5">
                  <label className="text-[9px] font-semibold text-slate-555 block">Sudah punya tabungan untuk ini? (opsional)</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[var(--text-muted)]">Rp</span>
                    <input
                      type="number"
                      value={retirementCurrent || ""}
                      onChange={(e) => setRetirementCurrent(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full text-[11px] font-mono rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 pl-6 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                      placeholder="0"
                    />
                  </div>
                </div>

                <p className="text-[10px] text-[var(--accent)] font-medium">
                  Dengan kontribusi {formatIDR(monthlySavingsContribution)}/bulan, target ini tercapai dalam ~{monthsNeeded(currentRetirement, retirementCurrent)} bulan
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--accent-light)] border border-[var(--border)] text-[var(--text-secondary)] space-y-1.5">
              <span className="text-[10px] uppercase font-black tracking-wider text-[var(--accent)] block">Personalitas Terdeteksi:</span>
              <p className="text-xs font-bold flex items-center gap-1 text-[var(--text-primary)]">
                👑 {moneyPersonality} Personality
              </p>
              <p className="text-[10px] text-slate-605 leading-normal">
                {moneyPersonality === "Vigilance" && "Senrei akan menyajikan data dengan nada yang menenangkan dan hati-hati agar Anda merasa aman."}
                {moneyPersonality === "Status" && "Senrei akan memfokuskan dashboard Anda pada peningkatan level kemandirian finansial dan perayaan prestasi."}
                {moneyPersonality === "Avoider" && "Senrei akan menyederhanakan pelacakan harian Anda dengan kuis santai & asisten AI yang tidak mendikte."}
                {moneyPersonality === "Focus" && "Dashboard seimbang yang memberikan visualisasi presisi mengenai alokasi anggaran bulanan Anda."}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handlePrevStep}
                className="flex-1 h-11 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] text-xs font-bold hover:bg-[var(--tab-bar)] transition-all cursor-pointer"
              >
                Kembali
              </button>
              <button
                onClick={handleNextStep}
                className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] transition-all cursor-pointer"
              >
                Lanjut <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })()}

      {step === 7 && (
        /* STEP 7: Personalized Accounts & Payment Methods Selection */
        <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[var(--accent)]" /> Akun & Cara Bayar
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Checklist cara bayar & rekening yang biasa Anda pakai. Input manual akan menyesuaikan secara personalized agar Anda tidak terganggu pilihan yang tidak perlu!
            </p>
          </div>

          <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
            {/* 1. Preferred Payment Methods */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--accent)] uppercase tracking-wider block">1. Cara Pembayaran Aktif</span>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHOD_CATEGORIES.map((item) => {
                  const isChecked = preferredPaymentMethods.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          setPreferredPaymentMethods(preferredPaymentMethods.filter((x) => x !== item.id));
                        } else {
                          setPreferredPaymentMethods([...preferredPaymentMethods, item.id]);
                        }
                      }}
                      className={`p-2 rounded-xl text-left border text-xs transition-all flex items-center justify-between cursor-pointer ${
                        isChecked 
                          ? "bg-[var(--accent-light)] border-[var(--accent)] text-[var(--accent)]" 
                          : "bg-[var(--bg)]/40 border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-secondary)]"
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold ${isChecked ? "bg-[var(--accent)] border-[var(--accent-hover)] text-white" : "border-[var(--border)]"}`}>
                        {isChecked && "✓"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Preferred Funding Sources */}
            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              <span className="text-xs font-bold text-[var(--accent)] uppercase tracking-wider block">2. Bank & E-Wallet Anda</span>
              <div className="grid grid-cols-2 gap-2">
                {getFundingSources([], false).map((item) => {
                  const isChecked = preferredFundingSources.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (isChecked) {
                          setPreferredFundingSources(preferredFundingSources.filter((x) => x !== item.id));
                        } else {
                          setPreferredFundingSources([...preferredFundingSources, item.id]);
                        }
                      }}
                      className={`p-2 rounded-xl text-left border text-[11px] transition-all flex items-center justify-between cursor-pointer ${
                        isChecked 
                          ? "bg-[var(--accent-light)] border-[var(--accent)] text-[var(--accent)]" 
                          : "bg-[var(--bg)]/40 border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-secondary)]"
                      }`}
                    >
                      <span className="truncate mr-1">{item.label}</span>
                      <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-[var(--accent)] border-[var(--accent-hover)] text-white" : "border-[var(--border)]"}`}>
                        {isChecked && "✓"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Conditional Aggregate Debt Input */}
            {(preferredPaymentMethods.includes("Credit Card") ||
              preferredPaymentMethods.includes("PayLater") ||
              preferredFundingSources.some((x) => ["SPayLater", "GoPay Later", "Kredivo"].includes(x))) && (
              <div className="space-y-1.5 p-3 rounded-2xl bg-[var(--warning-text)]/10/20 border border-[var(--border)] animate-fadeIn">
                <span className="text-[10px] font-bold text-[var(--warning-text)] uppercase tracking-wider block">Kewajiban Aktif</span>
                <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                  Kira-kira berapa total cicilan/utang aktif kamu sekarang? (opsional)
                </label>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-secondary)] font-bold">Rp</span>
                  <input
                    type="number"
                    value={existingDebtBalance || ""}
                    onChange={(e) => setExistingDebtBalance(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full text-xs font-mono rounded-xl bg-[var(--card)] border border-[var(--border)] p-2.5 pl-8 text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    placeholder="Contoh: 3000000"
                  />
                </div>
                <p className="text-[8.5px] text-[var(--text-secondary)] leading-normal">
                  Satu angka total utang cicilan aktif Anda. Ini digunakan untuk menghitung rasio kewajiban terhadap income sejak hari pertama.
                </p>
              </div>
            )}

            {/* 4. BUG-03: Inline form kartu kredit / paylater konkret */}
            {(preferredPaymentMethods.includes("Credit Card") || preferredPaymentMethods.includes("PayLater")) && (
              <div className="space-y-2 p-3 rounded-2xl bg-[var(--accent-light)]/15 border border-[var(--accent)]/20 animate-fadeIn">
                <span className="text-[10px] font-bold text-[var(--accent)] uppercase tracking-wider block">
                  Kartu Kredit / PayLater Anda
                </span>
                <p className="text-[8.5px] text-[var(--text-secondary)] leading-normal">
                  Isi kartu konkret agar AI bisa memetakan sumber dana dengan benar. Sudah tercentang kartu dari daftar (mis. BCA Visa, Mandiri Mastercard) juga dihitung — tombol Lanjut otomatis aktif.
                </p>

                {onboardingCards.length > 0 && (
                  <div className="space-y-1">
                    {onboardingCards.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between bg-[var(--card)] border border-[var(--border)] rounded-xl px-3 py-1.5"
                      >
                        <span className="text-[10px] text-[var(--text-primary)] font-semibold truncate">{c.label}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setOnboardingCards(onboardingCards.filter((x) => x.id !== c.id));
                            setPreferredFundingSources(preferredFundingSources.filter((x) => x !== c.id));
                          }}
                          className="text-[var(--danger-text)] text-[9px] font-bold shrink-0 ml-2 hover:underline cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[9px] text-[var(--text-secondary)] font-bold block font-sans">Nama Bank</span>
                    <input
                      type="text"
                      value={newCardBank}
                      onChange={(e) => setNewCardBank(e.target.value)}
                      placeholder="Contoh: BCA"
                      className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[9px] text-[var(--text-secondary)] font-bold block font-sans">Jenis</span>
                    <select
                      value={newCardCategory}
                      onChange={(e) => setNewCardCategory(e.target.value as "Kartu Kredit" | "PayLater / Limit Kredit")}
                      className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                    >
                      <option value="Kartu Kredit">💳 Kartu Kredit</option>
                      <option value="PayLater / Limit Kredit">💸 PayLater / BNPL</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] text-[var(--text-secondary)] font-bold block font-sans">Nama Kartu</span>
                  <input
                    type="text"
                    value={newCardName}
                    onChange={(e) => setNewCardName(e.target.value)}
                    placeholder="Contoh: CC BCA Style"
                    className="w-full text-xs rounded-lg bg-[var(--card)] border border-[var(--border)] p-1.5 focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
                  />
                </div>
                <button
                  type="button"
                  disabled={!newCardName.trim()}
                  onClick={() => {
                    const name = newCardName.trim();
                    const bank = newCardBank.trim() || name;
                    const emoji = newCardCategory === "Kartu Kredit" ? "💳" : "💸";
                    const id = `${bank} - ${name}`;
                    if (onboardingCards.some((c) => c.id.toLowerCase() === id.toLowerCase())) {
                      alert("Kartu dengan nama ini sudah ada!");
                      return;
                    }
                    const inst: FundingSourceInstance = {
                      id,
                      label: `${emoji} ${bank} - ${name}`,
                      category: newCardCategory,
                      isActive: true,
                      isPersonal: true,
                    };
                    setOnboardingCards([...onboardingCards, inst]);
                    setPreferredFundingSources([...preferredFundingSources, id]);
                    setNewCardName("");
                    setNewCardBank("");
                  }}
                  className="w-full h-9 rounded-xl bg-[var(--accent)] text-white font-bold text-xs hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  + Tambah Kartu
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={handlePrevStep}
              className="flex-1 h-11 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] text-xs font-bold hover:bg-[var(--tab-bar)] transition-all cursor-pointer"
            >
              Kembali
            </button>
            {(() => {
              const ccPlCategories = new Set(["Kartu Kredit", "PayLater / Limit Kredit"]);
              const registrySources = getFundingSources([], false);
              const hasCcPlSource =
                onboardingCards.length > 0 ||
                preferredFundingSources.some((id) =>
                  ccPlCategories.has(registrySources.find((s) => s.id === id)?.category || "")
                );
              const needsCcPl = preferredPaymentMethods.includes("Credit Card") || preferredPaymentMethods.includes("PayLater");
              return (
                <button
                  onClick={handleNextStep}
                  disabled={
                    preferredPaymentMethods.length === 0 ||
                    preferredFundingSources.length === 0 ||
                    (needsCcPl && !hasCcPlSource)
                  }
                  className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  Lanjut <ArrowRight className="h-4 w-4" />
                </button>
              );
            })()}
          </div>
        </div>
      )}

      {step === 8 && (
        /* STEP 8: Reveal Screen with Dynamic Greetings and initial Pacing Calculations */
        <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div className="space-y-4">
            {/* Dynamic Greeting */}
            {(() => {
              const currentHour = new Date().getHours();
              let greeting = "Selamat malam";
              let emoji = "🌙";
              if (currentHour >= 4 && currentHour < 11) {
                greeting = "Selamat pagi";
                emoji = "🌤️";
              } else if (currentHour >= 11 && currentHour < 15) {
                greeting = "Selamat siang";
                emoji = "☀️";
              } else if (currentHour >= 15 && currentHour < 18) {
                greeting = "Selamat sore";
                emoji = "🌇";
              }

              // Calculate initial daily budget preview
              const cycleInfo = getCycleInfo(new Date(), cycleStartDay);
              const dailyMax = calculateDailyBudget(incomeMonthly, cycleInfo.totalDays, 0, monthlySavingsContribution);

              return (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-display text-xl font-bold text-[var(--text-primary)] tracking-tight">
                      {greeting}, {name || "Kawan Senrei"}! {emoji}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-sans">
                      Perhitungan rencana keuangan pertamamu sudah siap.
                    </p>
                  </div>

                  {/* Calculated Budget Display Box */}
                  <div className="p-6 rounded-3xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-hover)] text-[var(--accent-text)] text-center space-y-2 shadow-sm border border-[var(--border)] relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-[var(--card)]/5 rounded-full translate-x-4 -translate-y-4 blur-xl" />
                    <span className="text-[10px] uppercase font-bold tracking-widest text-[var(--accent-text)] block">
                      Jatah Belanja Hari Ini
                    </span>
                    <h3 className="text-2xl font-mono font-black tracking-tight block py-1.5 text-[var(--accent-text)]">
                      {formatIDR(dailyMax)}
                    </h3>
                    <p className="text-[9px] text-[var(--accent-text)]/80 leading-normal max-w-[240px] mx-auto">
                      Estimasi awal, makin akurat setelah beberapa minggu pemakaian.
                    </p>
                  </div>

                  {/* Summary Checklist */}
                  <div className="space-y-2 bg-[var(--card)] border border-[var(--border)] p-4 rounded-2xl text-xs text-[var(--text-secondary)]">
                    <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-wider block mb-1">Ikhtisar Pengaturan:</span>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Penghasilan Bulanan:</span>
                      <span className="font-mono font-bold text-[var(--text-primary)]">{formatIDR(incomeMonthly)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Siklus Gajian:</span>
                      <span className="font-bold text-slate-850">Tanggal {cycleStartDay}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-secondary)]">Target Tabungan Bulanan:</span>
                      <span className="font-mono font-bold text-[var(--accent)]">{formatIDR(monthlySavingsContribution)}</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="flex gap-3 pt-3">
            <button
              onClick={handlePrevStep}
              className="flex-1 h-11 rounded-2xl border border-[var(--border)] text-[var(--text-secondary)] text-xs font-bold hover:bg-[var(--tab-bar)] transition-all cursor-pointer"
            >
              Kembali
            </button>
            <button
              onClick={handleFinish}
              className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent)] text-white font-bold text-sm tracking-wide hover:bg-[var(--accent-hover)] transition-all cursor-pointer"
            >
              Mulai Petualangan <Sparkles className="h-4 w-4 fill-white text-white" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
