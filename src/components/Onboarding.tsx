import React, { useState } from "react";
import { UserProfile, MoneyPersonality } from "../types";
import { MACRO_CONTEXTS, calculateStageTargets } from "../lib/db";
import MoneyPersonalityQuiz from "./MoneyPersonalityQuiz";
import { Sparkles, ArrowRight, User, Wallet, MapPin, Users, PiggyBank, Settings, Heart, HelpCircle } from "lucide-react";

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

  // Personalized Payment Methods & Funding Sources (Revisi 4.5)
  const [preferredPaymentMethods, setPreferredPaymentMethods] = useState<string[]>([
    "Cash", "QRIS", "Bank Transfer", "E-Wallet"
  ]);
  const [preferredFundingSources, setPreferredFundingSources] = useState<string[]>([
    "Cash Wallet", "BCA", "GoPay", "DANA", "OVO"
  ]);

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
    setStep(step + 1);
  };

  const handlePrevStep = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleFinish = () => {
    const finalProfile: UserProfile = {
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
      fixedRentAmount: fixedRent,
      fixedElectricityAmount: fixedElectricity,
      fixedLaundryAmount: fixedLaundry,
      fixedOthersAmount: fixedOthers,
      preferredPaymentMethods,
      preferredFundingSources,
      aiMode: "gemini",
    };

    onComplete(finalProfile);
  };

  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center py-10 px-4">
      {/* Title Logo Accent */}
      <div className="mb-8 text-center">
        <h1 className="font-display text-3xl font-black tracking-tight text-slate-900 flex items-center gap-2 justify-center">
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-800 to-emerald-800">Senrei</span> Finance
        </h1>
        <p className="text-xs text-slate-500 font-sans tracking-wide mt-1">
          Tangga Prioritas Finansial • Offline-First PWA
        </p>
      </div>

      {step === 1 && (
        /* STEP 1: Basic Identity & Income */
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <User className="h-5 w-5 text-emerald-800" /> Profil Finansialmu
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Kenalkan dirimu agar Senrei dapat memetakan rencana keuangan terbaik.
            </p>
          </div>

          <div className="space-y-4">
            {/* Name Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Nama Panggilan</label>
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Misal: Andi"
                  className="w-full text-sm rounded-2xl bg-[#FAF8F5] border border-slate-200 p-3 text-slate-900 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-800/40 text-[16px]"
                />
              </div>
            </div>

            {/* Income Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600">Penghasilan Bulanan (IDR)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 font-bold">Rp</span>
                <input
                  type="number"
                  value={incomeMonthly}
                  onChange={(e) => setIncomeMonthly(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full text-sm font-mono rounded-2xl bg-[#FAF8F5] border border-slate-200 p-3 pl-9 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-800/40 text-[16px]"
                />
              </div>
            </div>

            {/* City Selection */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-600 flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-500" /> Kota Domisili
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full text-sm rounded-2xl bg-[#FAF8F5] border border-slate-200 p-3 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-800/40 cursor-pointer"
              >
                {Object.keys(MACRO_CONTEXTS).map((cityName) => (
                  <option key={cityName} value={cityName}>{cityName}</option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500 italic">
                Ukur UMR & biaya hidup lokal untuk validitas target.
              </p>
            </div>

            {/* Pengeluaran Tetap Wajib Bulanan (Revisi 4.0) */}
            <div className="border-t border-slate-100 pt-4 mt-2 space-y-3">
              <div>
                <h3 className="text-xs font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-1">
                  <Wallet className="h-3.5 w-3.5" /> Pengeluaran Tetap Wajib (Bulanan)
                </h3>
                <p className="text-[10px] text-slate-600 leading-relaxed mt-0.5">
                  Uang kos, listrik, laundry, dll. akan otomatis memotong alokasi <strong>Pokok (50%)</strong> sebelum menghitung batas belanja harian agar aman!
                </p>
              </div>

              {/* Checkbox to use manual tracking (optional fixed expenses) */}
              <div className="flex items-start gap-2.5 p-3 bg-emerald-50/15 border border-emerald-100/50 rounded-xl">
                <input
                  type="checkbox"
                  id="use-manual-tracking"
                  checked={useManualTracking}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setUseManualTracking(checked);
                    if (checked) {
                      setFixedRent(0);
                      setFixedElectricity(0);
                      setFixedLaundry(0);
                      setFixedOthers(0);
                    } else {
                      setFixedRent(1200000);
                      setFixedElectricity(150000);
                      setFixedLaundry(100000);
                      setFixedOthers(0);
                    }
                  }}
                  className="w-4.5 h-4.5 rounded text-emerald-800 focus:ring-emerald-800/40 border-slate-300 mt-0.5 cursor-pointer"
                />
                <label htmlFor="use-manual-tracking" className="text-xs font-medium text-slate-700 cursor-pointer select-none">
                  Saya ingin mencatat semua biaya bulanan secara manual di aplikasi (Biaya Tetap = Rp 0)
                  <span className="block text-[9px] font-normal text-slate-500 mt-0.5 leading-normal">
                    Pilih ini jika Anda ingin menginput tagihan bulanan secara manual saat jatuh tempo.
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 font-medium">Uang Kos / Sewa</span>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 font-bold">Rp</span>
                    <input
                      type="number"
                      value={fixedRent}
                      disabled={useManualTracking}
                      onChange={(e) => setFixedRent(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className={`w-full text-xs font-mono rounded-xl bg-[#FAF8F5] border border-slate-200 p-2 pl-7 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 ${useManualTracking ? 'opacity-40 cursor-not-allowed bg-slate-100' : ''}`}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 font-medium">Uang Listrik / Air</span>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 font-bold">Rp</span>
                    <input
                      type="number"
                      value={fixedElectricity}
                      disabled={useManualTracking}
                      onChange={(e) => setFixedElectricity(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className={`w-full text-xs font-mono rounded-xl bg-[#FAF8F5] border border-slate-200 p-2 pl-7 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 ${useManualTracking ? 'opacity-40 cursor-not-allowed bg-slate-100' : ''}`}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 font-medium">Uang Laundry</span>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 font-bold">Rp</span>
                    <input
                      type="number"
                      value={fixedLaundry}
                      disabled={useManualTracking}
                      onChange={(e) => setFixedLaundry(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className={`w-full text-xs font-mono rounded-xl bg-[#FAF8F5] border border-slate-200 p-2 pl-7 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 ${useManualTracking ? 'opacity-40 cursor-not-allowed bg-slate-100' : ''}`}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-slate-600 font-medium">Kewajiban Lainnya</span>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 font-bold">Rp</span>
                    <input
                      type="number"
                      value={fixedOthers}
                      disabled={useManualTracking}
                      onChange={(e) => setFixedOthers(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className={`w-full text-xs font-mono rounded-xl bg-[#FAF8F5] border border-slate-200 p-2 pl-7 text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-800 ${useManualTracking ? 'opacity-40 cursor-not-allowed bg-slate-100' : ''}`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleNextStep}
            disabled={!name.trim()}
            className="w-full h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-800 text-white font-bold text-sm tracking-wide hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
          >
            Lanjut <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {step === 2 && (
        /* STEP 2: Marital & Family status */
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-800" /> Status Rumah Tangga
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Tangga dana anak hanya aktif jika kamu sudah berkeluarga & memiliki anak.
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600">Status Pernikahan</label>
              <div className="grid grid-cols-1 gap-2.5">
                <button
                  onClick={() => { setMaritalStatus("single"); setNumChildren(0); }}
                  className={`p-3.5 rounded-2xl text-left border text-sm font-sans transition-all flex justify-between items-center cursor-pointer ${
                    maritalStatus === "single"
                      ? "bg-emerald-50 border-emerald-700 text-emerald-800"
                      : "bg-[#FAF8F5]/40 border-slate-200 text-slate-600"
                  }`}
                >
                  <div>
                    <span className="font-bold block text-slate-800">Lajang (Single)</span>
                    <span className="text-[10px] text-slate-500">Fokus utama: Dana darurat diri & investasi mandiri.</span>
                  </div>
                </button>

                <button
                  onClick={() => { setMaritalStatus("married"); setNumChildren(0); }}
                  className={`p-3.5 rounded-2xl text-left border text-sm font-sans transition-all flex justify-between items-center cursor-pointer ${
                    maritalStatus === "married"
                      ? "bg-emerald-50 border-emerald-700 text-emerald-800"
                      : "bg-[#FAF8F5]/40 border-slate-200 text-slate-600"
                  }`}
                >
                  <div>
                    <span className="font-bold block text-slate-800">Menikah (Tanpa Anak)</span>
                    <span className="text-[10px] text-slate-500">Fokus: Dana darurat bersama & persiapan tempat tinggal.</span>
                  </div>
                </button>

                <button
                  onClick={() => setMaritalStatus("married_with_kids")}
                  className={`p-3.5 rounded-2xl text-left border text-sm font-sans transition-all flex justify-between items-center cursor-pointer ${
                    maritalStatus === "married_with_kids"
                      ? "bg-emerald-50 border-emerald-700 text-emerald-800"
                      : "bg-[#FAF8F5]/40 border-slate-200 text-slate-600"
                  }`}
                >
                  <div>
                    <span className="font-bold block text-slate-800">Menikah & Punya Anak</span>
                    <span className="text-[10px] text-slate-500">Membuka tangga Dana Masa Depan Anak (Tahap 3).</span>
                  </div>
                </button>
              </div>
            </div>

            {maritalStatus === "married_with_kids" && (
              <div className="space-y-1.5 animate-scaleIn">
                <label className="text-xs font-semibold text-slate-600">Jumlah Anak</label>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setNumChildren(Math.max(1, numChildren - 1))}
                    className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-slate-200 text-slate-650 flex items-center justify-center font-bold text-lg active:scale-90"
                  >
                    -
                  </button>
                  <span className="font-mono text-lg font-bold text-slate-900 w-8 text-center">
                    {numChildren || 1}
                  </span>
                  <button
                    onClick={() => setNumChildren((numChildren || 1) + 1)}
                    className="w-10 h-10 rounded-xl bg-[#FAF8F5] border border-slate-200 text-slate-650 flex items-center justify-center font-bold text-lg active:scale-90"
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
              className="flex-1 h-11 rounded-2xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
            >
              Kembali
            </button>
            <button
              onClick={handleNextStep}
              className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-800 text-white font-bold text-sm tracking-wide hover:bg-emerald-700 transition-all cursor-pointer"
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
        /* STEP 4: Review recommended targets & customizable options */
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <Settings className="h-5 w-5 text-emerald-800" /> Atur Sasaran Tangga
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Sesuaikan target dana di tiap anak tangga finansial Anda (otomatis vs kustom manual).
            </p>
          </div>

          <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
            {/* 1. Dana Darurat Target */}
            <div className="p-3 rounded-2xl bg-[#FAF8F5]/60 border border-slate-200 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">1. Dana Darurat</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isEmergencyManual}
                    onChange={(e) => {
                      setIsEmergencyManual(e.target.checked);
                      if (e.target.checked) setCustomEmergency(defaultTargets.dana_darurat);
                    }}
                    className="rounded text-teal-500 focus:ring-emerald-800/40"
                  />
                  <span className="text-[10px] text-emerald-800 font-semibold font-mono">Set Manual</span>
                </label>
              </div>

              {!isEmergencyManual ? (
                <div className="text-xs text-slate-600 font-mono">
                  Rekomendasi otomatis: <strong className="text-emerald-800 font-bold">{formatIDR(defaultTargets.dana_darurat)}</strong>
                </div>
              ) : (
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">Rp</span>
                  <input
                    type="number"
                    value={customEmergency}
                    onChange={(e) => setCustomEmergency(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 p-2 pl-8 text-slate-900"
                  />
                </div>
              )}
            </div>

            {/* 2. Tempat Tinggal Target */}
            <div className="p-3 rounded-2xl bg-[#FAF8F5]/60 border border-slate-200 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">2. Tempat Tinggal</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isHousingManual}
                    onChange={(e) => {
                      setIsHousingManual(e.target.checked);
                      if (e.target.checked) setCustomHousing(defaultTargets.tempat_tinggal);
                    }}
                    className="rounded text-teal-500 focus:ring-emerald-800/40"
                  />
                  <span className="text-[10px] text-emerald-800 font-semibold font-mono">Set Manual</span>
                </label>
              </div>

              {!isHousingManual ? (
                <div className="text-xs text-slate-600 font-mono">
                  Rekomendasi otomatis: <strong className="text-emerald-800 font-bold">{formatIDR(defaultTargets.tempat_tinggal)}</strong>
                </div>
              ) : (
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">Rp</span>
                  <input
                    type="number"
                    value={customHousing}
                    onChange={(e) => setCustomHousing(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 p-2 pl-8 text-slate-900"
                  />
                </div>
              )}
            </div>

            {/* 3. Dana Anak Target */}
            {maritalStatus === "married_with_kids" && (
              <div className="p-3 rounded-2xl bg-[#FAF8F5]/60 border border-slate-200 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-800">3. Dana Pendidikan Anak</span>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isChildManual}
                      onChange={(e) => {
                        setIsChildManual(e.target.checked);
                        if (e.target.checked) setCustomChild(defaultTargets.dana_anak);
                      }}
                      className="rounded text-teal-500 focus:ring-emerald-800/40"
                    />
                    <span className="text-[10px] text-emerald-800 font-semibold font-mono">Set Manual</span>
                  </label>
                </div>

                {!isChildManual ? (
                  <div className="text-xs text-slate-600 font-mono">
                    Rekomendasi otomatis: <strong className="text-emerald-800 font-bold">{formatIDR(defaultTargets.dana_anak)}</strong>
                  </div>
                ) : (
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">Rp</span>
                    <input
                      type="number"
                      value={customChild}
                      onChange={(e) => setCustomChild(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 p-2 pl-8 text-slate-900"
                    />
                  </div>
                )}
              </div>
            )}

            {/* 4. Dana Pensiun Target */}
            <div className="p-3 rounded-2xl bg-[#FAF8F5]/60 border border-slate-200 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">4. Dana Pensiun Hari Tua</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isRetirementManual}
                    onChange={(e) => {
                      setIsRetirementManual(e.target.checked);
                      if (e.target.checked) setCustomRetirement(defaultTargets.dana_pensiun);
                    }}
                    className="rounded text-teal-500 focus:ring-emerald-800/40"
                  />
                  <span className="text-[10px] text-emerald-800 font-semibold font-mono">Set Manual</span>
                </label>
              </div>

              {!isRetirementManual ? (
                <div className="text-xs text-slate-600 font-mono">
                  Rekomendasi otomatis: <strong className="text-emerald-800 font-bold">{formatIDR(defaultTargets.dana_pensiun)}</strong>
                </div>
              ) : (
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">Rp</span>
                  <input
                    type="number"
                    value={customRetirement}
                    onChange={(e) => setCustomRetirement(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 p-2 pl-8 text-slate-900"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-700/20 text-slate-650 space-y-1.5">
            <span className="text-[10px] uppercase font-black tracking-wider text-emerald-800 block">Personalitas Terdeteksi:</span>
            <p className="text-xs font-bold flex items-center gap-1 text-slate-900">
              👑 {moneyPersonality} Personality
            </p>
            <p className="text-[10px] text-slate-600 leading-normal">
              {moneyPersonality === "Vigilance" && "Senrei akan menyajikan data dengan nada yang menenangkan dan hati-hati agar Anda merasa aman."}
              {moneyPersonality === "Status" && "Senrei akan memfokuskan dashboard Anda pada peningkatan level kemandirian finansial dan perayaan prestasi."}
              {moneyPersonality === "Avoider" && "Senrei akan menyederhanakan pelacakan harian Anda dengan kuis santai & asisten AI yang tidak mendikte."}
              {moneyPersonality === "Focus" && "Dashboard seimbang yang memberikan visualisasi presisi mengenai alokasi anggaran bulanan Anda."}
            </p>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handlePrevStep}
              className="flex-1 h-11 rounded-2xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
            >
              Kembali
            </button>
            <button
              onClick={handleNextStep}
              className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-800 text-white font-bold text-sm tracking-wide hover:bg-emerald-700 transition-all cursor-pointer"
            >
              Lanjut Personalize <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {step === 5 && (
        /* STEP 5: Personalized Accounts & Payment Methods Selection */
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5 animate-fadeIn">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 flex items-center gap-2">
              <Wallet className="h-5 w-5 text-emerald-800" /> Akun & Cara Bayar
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Checklist cara bayar & rekening yang biasa Anda pakai. Input manual akan menyesuaikan secara personalized agar Anda tidak terganggu pilihan yang tidak perlu!
            </p>
          </div>

          <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
            {/* 1. Preferred Payment Methods */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">1. Cara Pembayaran Aktif</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "Cash", label: "💵 Cash / Tunai" },
                  { id: "QRIS", label: "📱 QRIS Scan" },
                  { id: "Bank Transfer", label: "🏦 Bank Transfer" },
                  { id: "Debit Card", label: "💳 Debit Card" },
                  { id: "Credit Card", label: "💳 Credit Card" },
                  { id: "E-Wallet", label: "📲 E-Wallet" },
                  { id: "PayLater", label: "💸 PayLater / BNPL" }
                ].map((item) => {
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
                          ? "bg-emerald-50 border-emerald-700 text-emerald-800" 
                          : "bg-[#FAF8F5]/40 border-slate-200 text-slate-500 hover:text-slate-650"
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold ${isChecked ? "bg-emerald-800 border-teal-400 text-white" : "border-slate-300"}`}>
                        {isChecked && "✓"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Preferred Funding Sources */}
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">2. Bank & E-Wallet Anda</span>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "Cash Wallet", label: "💵 Dompet Tunai" },
                  { id: "Petty Cash", label: "🪙 Petty Cash / Laci" },
                  { id: "BCA", label: "🏦 BCA" },
                  { id: "Mandiri", label: "🏦 Mandiri" },
                  { id: "BNI", label: "🏦 BNI" },
                  { id: "BRI", label: "🏦 BRI" },
                  { id: "Jago", label: "🏦 Bank Jago" },
                  { id: "SeaBank", label: "🏦 SeaBank" },
                  { id: "blu by BCA Digital", label: "🏦 blu by BCA" },
                  { id: "Bank Syariah Indonesia", label: "🕌 BSI" },
                  { id: "GoPay", label: "📲 GoPay" },
                  { id: "OVO", label: "📲 OVO" },
                  { id: "DANA", label: "📲 DANA" },
                  { id: "ShopeePay", label: "📲 ShopeePay" },
                  { id: "SPayLater", label: "💸 SPayLater" },
                  { id: "GoPay Later", label: "💸 GoPay Later" },
                  { id: "Kredivo", label: "💸 Kredivo" }
                ].map((item) => {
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
                          ? "bg-emerald-50 border-emerald-700 text-emerald-800" 
                          : "bg-[#FAF8F5]/40 border-slate-200 text-slate-500 hover:text-slate-650"
                      }`}
                    >
                      <span className="truncate mr-1">{item.label}</span>
                      <span className={`w-3.5 h-3.5 rounded flex items-center justify-center border text-[8px] font-bold shrink-0 ${isChecked ? "bg-emerald-800 border-teal-400 text-white" : "border-slate-300"}`}>
                        {isChecked && "✓"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handlePrevStep}
              className="flex-1 h-11 rounded-2xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-all cursor-pointer"
            >
              Kembali
            </button>
            <button
              onClick={handleFinish}
              disabled={preferredPaymentMethods.length === 0 || preferredFundingSources.length === 0}
              className="flex-[2] h-11 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-800 text-white font-bold text-sm tracking-wide hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              Selesai & Masuk Dasbor <Sparkles className="h-4 w-4 fill-white text-white" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
