import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { Award, ArrowRight, ShieldCheck, Heart, Sparkles, X } from "lucide-react";
import { Stage } from "../types";

interface StageUnlockModalProps {
  isOpen: boolean;
  onClose: () => void;
  completedStage: Stage | null;
  nextStage: Stage | null;
  moneyPersonality: string;
}

export default function StageUnlockModal({
  isOpen,
  onClose,
  completedStage,
  nextStage,
  moneyPersonality,
}: StageUnlockModalProps) {
  if (!isOpen || !completedStage) return null;

  // Personalized encouraging message based on Money Personality
  const getCongratulationText = () => {
    switch (moneyPersonality) {
      case "Vigilance":
        return "Satu langkah lebih tenang! Tabunganmu kini aman terproteksi. Kamu hebat dalam merencanakan rasa aman.";
      case "Status":
        return "Pencapaian luar biasa! Level finansialmu resmi naik tingkat. Kamu membuktikan komitmen sejatimu.";
      case "Avoider":
        return "Ternyata tidak seseram itu, kan? Langkah demi langkah kecilmu terbayar lunas. Teruskan konsistensimu!";
      case "Focus":
      default:
        return "Luar biasa! Target tercapai dengan sangat presisi dan terarah. Fondasi keuanganmu semakin kokoh.";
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

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        />

        {/* Modal Card */}
        <motion.div
          initial={{ scale: 0.9, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.9, y: 20, opacity: 0 }}
          className="relative w-full max-w-md overflow-hidden rounded-3xl bg-slate-900 border border-teal-500/30 p-6 shadow-2xl z-10"
        >
          {/* Confetti decoration */}
          <div className="absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-teal-500 via-slate-900 to-slate-950" />

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute right-4 top-4 p-1 rounded-full bg-slate-950/40 text-slate-400 hover:text-slate-100 border border-slate-800"
          >
            <X className="h-4 w-4" />
          </button>

          {/* Trophy Header */}
          <div className="flex flex-col items-center text-center mt-4">
            <motion.div
              animate={{ rotate: [0, -10, 10, -10, 10, 0] }}
              transition={{ repeat: Infinity, duration: 3, repeatDelay: 1 }}
              className="p-4 rounded-full bg-teal-500/10 border-2 border-teal-400/30 text-teal-400 mb-4"
            >
              <Award className="h-10 w-10 fill-teal-500/20" />
            </motion.div>

            <h2 className="font-display text-2xl font-black tracking-tight text-white flex items-center gap-1.5">
              <Sparkles className="h-5 w-5 text-teal-400 animate-spin" />
              Tangga Selesai!
            </h2>
            <p className="text-xs font-mono text-teal-400 mt-1 uppercase tracking-widest">
              {completedStage.name}
            </p>
          </div>

          <div className="my-5 bg-slate-950/40 p-4 rounded-2xl border border-slate-800/80 text-center">
            <p className="text-xs text-slate-400 leading-relaxed italic">
              "{getCongratulationText()}"
            </p>
            <p className="text-sm font-mono font-bold text-slate-200 mt-2.5">
              Total Terkumpul: {formatIDR(completedStage.currentAmount)}
            </p>
          </div>

          {/* Milestone Information / Next Stage */}
          {nextStage ? (
            <div className="space-y-3.5 mb-6">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500">
                Tahap Selanjutnya:
              </span>
              <div className="flex items-center gap-3 bg-slate-800/40 p-3 rounded-2xl border border-slate-700/50">
                <div className="w-8 h-8 rounded-lg bg-teal-500/10 text-teal-400 flex items-center justify-center font-bold">
                  {nextStage.order}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <h4 className="text-sm font-bold text-slate-100 truncate">{nextStage.name}</h4>
                  <p className="text-[10px] text-slate-400 truncate">Target: {formatIDR(nextStage.targetAmount)}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-teal-400 shrink-0" />
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-teal-950/20 border border-teal-500/30 text-center mb-6">
              <p className="text-xs font-bold text-teal-400">🎉 SELAMAT! MANDIRI FINANSIAL SEJATI 🎉</p>
              <p className="text-[10px] text-slate-400 mt-1">Kamu telah menyelesaikan seluruh 4 tingkat Tangga Prioritas Keuangan!</p>
            </div>
          )}

          {/* Unmeshment Check / Prita Ghozie Guardrail Alert */}
          {completedStage.id === "dana_anak" && (
            <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-500/30 space-y-2 mb-6 text-left">
              <h4 className="text-xs font-bold text-amber-400 flex items-center gap-1.5 uppercase tracking-wider">
                <ShieldCheck className="h-4 w-4" /> Financial Unmeshment Guardrail
              </h4>
              <p className="text-[10px] text-slate-300 leading-relaxed">
                <strong>Ingat saran Prita Ghozie:</strong> Masa depan pendidikan anak memang penting, tetapi 
                <strong> JANGAN mengorbankan dana pensiun hari tuamu sendiri</strong> demi membiayai anak secara berlebihan. 
                Sebab anak bisa mengajukan beasiswa, sedangkan kamu tidak bisa mengajukan beasiswa untuk masa pensiunmu!
              </p>
              <p className="text-[9px] text-slate-500 flex items-center gap-1">
                <Heart className="h-3 w-3 text-rose-500 fill-rose-500" /> Lindungi dirimu agar tidak melahirkan sandwich generation baru.
              </p>
            </div>
          )}

          {/* Action Button */}
          <button
            onClick={onClose}
            className="w-full h-11 rounded-2xl bg-teal-500 text-slate-950 font-bold text-sm tracking-wide shadow-lg shadow-teal-500/10 hover:bg-teal-400 transition-colors cursor-pointer"
          >
            Lanjut Naik Tangga
          </button>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
