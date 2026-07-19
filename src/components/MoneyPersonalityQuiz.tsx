import React, { useState } from "react";
import { motion } from "motion/react";
import { Sparkles, ArrowRight, ArrowLeft, Shield, Award, AlertCircle, TrendingUp } from "lucide-react";
import { MoneyPersonality } from "../types";

interface Question {
  id: number;
  text: string;
  options: {
    text: string;
    type: MoneyPersonality;
  }[];
}

const QUESTIONS: Question[] = [
  {
    id: 1,
    text: "Bagaimana perasaanmu ketika membuka aplikasi m-banking atau e-wallet?",
    options: [
      { text: "Cemas, kadang sengaja menunda melihat saldo karena takut.", type: MoneyPersonality.Avoider },
      { text: "Tenang karena saya selalu mencatat dan menghemat pengeluaran.", type: MoneyPersonality.Vigilance },
      { text: "Bersemangat memikirkan apa yang bisa saya beli atau checkout.", type: MoneyPersonality.Status },
      { text: "Biasa saja, karena saya sudah membagi anggaran sesuai porsinya.", type: MoneyPersonality.Focus },
    ],
  },
  {
    id: 2,
    text: "Ketika mendapat bonus kerja atau THR, tindakan pertamamu adalah...",
    options: [
      { text: "Bingung, uangnya menguap begitu saja tanpa saya sadari.", type: MoneyPersonality.Avoider },
      { text: "Langsung simpan penuh ke tabungan esensial karena takut habis.", type: MoneyPersonality.Vigilance },
      { text: "Membeli barang incaran yang bisa meningkatkan performa gaya hidup.", type: MoneyPersonality.Status },
      { text: "Membagi rata: melunasi tangga aktif, kebutuhan esensial, & self-reward.", type: MoneyPersonality.Focus },
    ],
  },
  {
    id: 3,
    text: "Apa ketakutan terbesar kamu seputar masa depan keuangan?",
    options: [
      { text: "Mengurus keuangan, rasanya rumit sekali dan bikin pusing.", type: MoneyPersonality.Avoider },
      { text: "Tidak punya dana darurat yang cukup saat krisis menimpa.", type: MoneyPersonality.Vigilance },
      { text: "Dianggap tidak sukses atau tertinggal dibanding circle sosial.", type: MoneyPersonality.Status },
      { text: "Salah mengambil keputusan investasi jangka panjang.", type: MoneyPersonality.Focus },
    ],
  },
  {
    id: 4,
    text: "Bagaimana caramu memandang barang mewah atau bermerek?",
    options: [
      { text: "Bagus saja, tapi saya jarang merencanakannya.", type: MoneyPersonality.Avoider },
      { text: "Pemborosan! Banyak alternatif murah yang fungsinya sama.", type: MoneyPersonality.Vigilance },
      { text: "Simbol kerja keras dan penting untuk menunjang citra diri.", type: MoneyPersonality.Status },
      { text: "Boleh dibeli jika alokasi dana khusus 'keinginan' mencukupi.", type: MoneyPersonality.Focus },
    ],
  },
  {
    id: 5,
    text: "Bagaimana kebiasaan menabungmu selama ini?",
    options: [
      { text: "Sangat jarang, hampir selalu habis di tengah bulan.", type: MoneyPersonality.Avoider },
      { text: "Sangat ketat, kadang merasa bersalah kalau harus jajan enak.", type: MoneyPersonality.Vigilance },
      { text: "Nabung kalau sisa saja, tapi sering ditarik kembali.", type: MoneyPersonality.Status },
      { text: "Disiplin menyisihkan di awal bulan secara otomatis.", type: MoneyPersonality.Focus },
    ],
  },
];

interface MoneyPersonalityQuizProps {
  onComplete: (personality: MoneyPersonality) => void;
}

// Display name + deskripsi persona (tema perjalanan, terinspirasi filosofi assassins).
// Enum internal tetap tidak diubah.
export const PERSONA_MAP: Record<MoneyPersonality, { name: string; flavor: string }> = {
  [MoneyPersonality.Avoider]: {
    name: "THE INITIATE",
    flavor: "Engkau masih menghindari realitas finansial, baru memulai membangun kebiasaan. Langkah pertamamu adalah berani melihat yang selama ini engkau hindari.",
  },
  [MoneyPersonality.Vigilance]: {
    name: "THE OBSERVER",
    flavor: "Engkau sangat waspada dan teliti menjaga setiap rupiah, bak benteng yang tak tertembus. Namun waspadalah agar kehati-hatian tidak mengurungmu dalam keragu-raguan.",
  },
  [MoneyPersonality.Status]: {
    name: "THE CHASER",
    flavor: "Engkau terdorong oleh pencapaian dan pengakuan, rentan mengejar status hingga lupa pada porsi yang sejati. Pahami bahwa nilai tidak diukur dari gemerlap semu.",
  },
  [MoneyPersonality.Focus]: {
    name: "THE MENTOR",
    flavor: "Engkau disiplin, konsisten, dan mampu mengelola keuangan dengan tajam. Fokusmu kini: menyempurnakan rencana jangka panjang bak seorang yang membimbing jalannya sendiri.",
  },
};

export default function MoneyPersonalityQuiz({ onComplete }: MoneyPersonalityQuizProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<MoneyPersonality[]>([]);
  const [result, setResult] = useState<MoneyPersonality | null>(null);

  const handleAnswerSelect = (type: MoneyPersonality) => {
    const updatedAnswers = [...answers];
    updatedAnswers[currentStep] = type;
    setAnswers(updatedAnswers);

    if (currentStep < QUESTIONS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      // Calculate dominant personality type
      const counts: Record<MoneyPersonality, number> = {
        [MoneyPersonality.Avoider]: 0,
        [MoneyPersonality.Vigilance]: 0,
        [MoneyPersonality.Status]: 0,
        [MoneyPersonality.Focus]: 0,
      };

      updatedAnswers.forEach((ans) => {
        counts[ans] = (counts[ans] || 0) + 1;
      });

      // Find the key with the highest count
      let dominant: MoneyPersonality = MoneyPersonality.Focus;
      let maxCount = -1;

      Object.entries(counts).forEach(([key, val]) => {
        if (val > maxCount) {
          maxCount = val;
          dominant = key as MoneyPersonality;
        }
      });

      setResult(dominant);
    }
  };

  if (result) {
    const persona = PERSONA_MAP[result];
    return (
      <div className="w-full max-w-lg mx-auto bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm text-center animate-fadeIn space-y-4">
        <span className="text-[9px] tracking-[0.35em] uppercase text-[var(--accent)]/60 font-sans block">
          Profil Perjalananmu
        </span>
        <h3 className="font-display text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          {persona.name}
        </h3>
        <p className="font-display text-sm italic text-[var(--text-secondary)] leading-relaxed max-w-xs mx-auto">
          &ldquo;{persona.flavor}&rdquo;
        </p>
        <button
          onClick={() => onComplete(result)}
          className="mt-2 w-full h-11 flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] text-white font-bold text-sm transition-all cursor-pointer"
        >
          Lanjutkan Perjalanan <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const q = QUESTIONS[currentStep];
  const progressPercent = Math.round(((currentStep + 1) / QUESTIONS.length) * 100);

  // Helper to describe selected option style if answered before
  const getSelectedType = () => answers[currentStep];

  return (
    <div className="w-full max-w-lg mx-auto bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm">
      {/* Quiz Progress Header */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-mono text-[var(--accent)] font-bold uppercase tracking-wider flex items-center gap-1">
          <Sparkles className="h-3.5 w-3.5 animate-pulse" /> Money Personality Quiz
        </span>
        <span className="text-xs font-mono text-[var(--text-secondary)]">
          Pertanyaan {currentStep + 1} dari {QUESTIONS.length}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-[var(--tab-bar)] rounded-full overflow-hidden mb-6">
        <div 
          className="h-full bg-[var(--accent)] rounded-full transition-all duration-300" 
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Question Text */}
      <div className="mb-6">
        <h3 className="font-display text-xl font-bold text-[var(--text-primary)] tracking-tight leading-snug">
          {q.text}
        </h3>
      </div>

      {/* Options List */}
      <div className="flex flex-col gap-3">
        {q.options.map((opt, idx) => {
          const isSelected = getSelectedType() === opt.type;
          return (
            <button
              key={idx}
              onClick={() => handleAnswerSelect(opt.type)}
              className={`w-full p-4 rounded-2xl text-left text-sm font-sans border transition-all duration-150 flex items-center justify-between group cursor-pointer ${
                isSelected
                  ? "bg-[var(--accent-light)] border-emerald-700 text-[var(--accent)] shadow-md shadow-teal-500/5"
                  : "bg-[var(--tab-bar)]/40 border-slate-800/80 text-[var(--text-primary)] hover:bg-[var(--tab-bar)]/80 hover:border-[var(--text-primary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <span className="leading-relaxed pr-3">{opt.text}</span>
              <ArrowRight className={`h-4 w-4 shrink-0 transition-transform ${
                isSelected ? "text-[var(--accent)] translate-x-1" : "text-[var(--text-secondary)] group-hover:text-[var(--text-muted)]"
              }`} />
            </button>
          );
        })}
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between mt-6 pt-4 border-t border-[var(--border-light)]">
        <button
          onClick={handlePrev}
          disabled={currentStep === 0}
          className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-0 disabled:cursor-not-allowed transition-opacity cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Kembali
        </button>
        <span className="text-[10px] text-[var(--text-secondary)] italic">
          Hasil kuis akan mempersonalisasi saran microcopy asisten Senrei Anda.
        </span>
      </div>
    </div>
  );
}
