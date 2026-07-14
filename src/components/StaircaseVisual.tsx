import React, { useState } from "react";
import { motion } from "motion/react";
import { Stage, UserProfile } from "../types";
import { Lock, CheckCircle, Flame, ArrowUpRight, HelpCircle, Eye, EyeOff } from "lucide-react";

interface StaircaseVisualProps {
  stages: Stage[];
  profile: UserProfile;
  onToggleDisplayMode: (newMode: "locked_visible" | "locked_collapsed") => void;
}

export default function StaircaseVisual({ stages, profile, onToggleDisplayMode }: StaircaseVisualProps) {
  const [expandedStageId, setExpandedStageId] = useState<string | null>(null);

  // Determine display mode based on money personality and manual override
  const defaultDisplayMode = (profile.moneyPersonality === "Status" || profile.moneyPersonality === "Focus")
    ? "locked_visible"
    : "locked_collapsed";
  const displayMode = profile.staircaseDisplayModeOverride || defaultDisplayMode;

  // Find the current active stage to list in references
  const activeStage = stages.find((s) => s.status === "active") || stages[0];

  // Group and separate stages based on display mode
  const sortedStages = [...stages].sort((a, b) => b.order - a.order);
  const lockedStages = sortedStages.filter((s) => s.status === "locked");
  
  // In locked_collapsed, we only display stages that are NOT locked, and collapse locked ones
  const displayedStages = displayMode === "locked_collapsed"
    ? sortedStages.filter((s) => s.status !== "locked")
    : sortedStages;

  // Helper to format currency
  const formatIDR = (num: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  return (
    <div className="relative w-full py-6 px-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-display text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            Tangga Prioritas
            <span className="text-xs bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-100 font-sans font-normal">
              Urut
            </span>
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Tekan kartu tangga untuk info & detail breakdown kontribusi
          </p>
        </div>
        
        {/* Manual display mode override button */}
        <button
          onClick={() => {
            const nextMode = displayMode === "locked_visible" ? "locked_collapsed" : "locked_visible";
            onToggleDisplayMode(nextMode);
          }}
          className="flex items-center gap-1.5 text-[10px] bg-slate-50 hover:bg-slate-900 text-slate-600 font-mono font-bold px-2.5 py-1.5 rounded-xl border border-slate-200 active:scale-95 transition-all cursor-pointer"
          title="Ubah mode tampilan tangga"
        >
          {displayMode === "locked_collapsed" ? (
            <>
              <Eye className="h-3 w-3 text-emerald-800" />
              <span>Semua</span>
            </>
          ) : (
            <>
              <EyeOff className="h-3 w-3 text-slate-550" />
              <span>Ringkas</span>
            </>
          )}
        </button>
      </div>

      {/* Staircase container with vertical step connector */}
      <div className="relative flex flex-col gap-4 pl-2">
        {/* Draw vertical connecting line between stairs */}
        <div className="absolute left-9 top-6 bottom-6 w-0.5 bg-gradient-to-b from-slate-200 via-emerald-800/20 to-slate-200" />

        {/* 1. If in locked_collapsed mode, render the collapsed card representing all locked stages at the top */}
        {displayMode === "locked_collapsed" && lockedStages.length > 0 && (
          <motion.div
            style={{ marginLeft: `${(Math.max(...lockedStages.map(s => s.order)) - 1) * 8}px` }}
            className="relative z-10 p-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/20 text-slate-550 flex items-center gap-3 select-none"
            id="collapsed-locked-stages"
            whileHover={{ x: 2 }}
          >
            <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
              <Lock className="h-4 w-4 text-slate-600" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-slate-600 font-display flex items-center gap-1">
                Tahap Terkunci ({lockedStages.length})
              </h4>
              <p className="text-[10px] text-slate-550 mt-0.5 truncate leading-tight">
                {lockedStages.map(s => s.name.split(" (")[0]).reverse().join(" • ")}
              </p>
              <p className="text-[9px] text-emerald-800/80 mt-1 font-sans font-medium">
                Selesaikan tahap {activeStage?.name.split(" (")[0]} untuk membuka tangga ini.
              </p>
            </div>
          </motion.div>
        )}

        {/* 2. Render visible/displayed stages */}
        {displayedStages.map((stage) => {
          const isActive = stage.status === "active";
          const isCompleted = stage.status === "completed";
          const isLocked = stage.status === "locked";
          const isSkipped = stage.status === "skipped";
          
          const progressPercent = stage.targetAmount > 0 
            ? Math.min(Math.round((stage.currentAmount / stage.targetAmount) * 100), 100) 
            : 0;

          // Distinct visual theme per state
          let cardBg = "bg-slate-800/30 border-slate-200/60 opacity-60";
          let badgeStyle = "bg-slate-800 text-slate-600";
          let textColor = "text-slate-600";
          let titleColor = "text-slate-700 font-medium";

          if (isActive) {
            cardBg = "bg-emerald-50/50 border-emerald-700 shadow-sm";
            badgeStyle = "bg-emerald-800 text-white font-bold";
            textColor = "text-emerald-800 font-bold";
            titleColor = "text-slate-800 font-bold text-base";
          } else if (isCompleted) {
            cardBg = "bg-emerald-50/30 border-emerald-100";
            badgeStyle = "bg-emerald-100 text-emerald-800 border border-emerald-200";
            textColor = "text-emerald-800";
            titleColor = "text-slate-700 font-medium";
          } else if (isSkipped) {
            // Skipped stage visual treatment (Revisi 3.2)
            cardBg = "bg-slate-50/10 border-dashed border-slate-200 opacity-40";
            badgeStyle = "bg-slate-900 text-slate-600 border border-slate-200";
            textColor = "text-slate-550";
            titleColor = "text-slate-550 line-through decoration-slate-700 font-medium";
          }

          const isExpanded = expandedStageId === stage.id;

          return (
            <motion.div
              key={stage.id}
              onClick={() => {
                // Toggle expanded state
                setExpandedStageId(isExpanded ? null : stage.id);
              }}
              style={{ marginLeft: `${(stage.order - 1) * 8}px` }}
              className={`relative z-10 p-4 rounded-2xl border ${cardBg} cursor-pointer transition-all duration-300 hover:scale-[1.01] active:scale-95`}
              whileHover={{ x: 4 }}
              id={`stair-step-${stage.id}`}
            >
              <div className="flex items-start gap-4">
                {/* Step Indicator */}
                <div className={`relative flex items-center justify-center w-10 h-10 rounded-xl shrink-0 font-display font-black text-xs ${badgeStyle}`}>
                  {isCompleted ? (
                    <CheckCircle className="h-5 w-5" />
                  ) : isLocked ? (
                    <Lock className="h-3.5 w-3.5" />
                  ) : isSkipped ? (
                    <span>-</span>
                  ) : (
                    <span>{stage.order}</span>
                  )}

                  {/* Flame/Beacon icon for Active item */}
                  {isActive && (
                    <span className="absolute -top-1 -right-1 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-800"></span>
                    </span>
                  )}
                </div>

                {/* Step Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={`font-display tracking-tight font-bold text-sm sm:text-base leading-tight break-words ${titleColor}`}>
                      {stage.name.split(" (")[0]}
                    </h4>
                    {isActive && (
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-teal-400/10 text-emerald-800 border border-teal-400/20 flex items-center gap-0.5 shrink-0 animate-pulse">
                        <Flame className="h-2.5 w-2.5 fill-teal-300" /> Aktif
                      </span>
                    )}
                    {isCompleted && (
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-800/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                        Lunas
                      </span>
                    )}
                    {isSkipped && (
                      <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-50 text-slate-550 border border-slate-200 shrink-0">
                        Tidak Berlaku
                      </span>
                    )}
                  </div>

                  {/* Skipped Stage Description wording as per 3b */}
                  {isSkipped ? (
                    <p className="text-[10px] text-slate-550 italic mt-1 leading-normal font-sans">
                      🚫 Tidak berlaku untuk profil kamu saat ini (lajang / belum berkeluarga).
                    </p>
                  ) : stage.targetAmount > 0 ? (
                    <div className="mt-2">
                      <div className="flex items-baseline justify-between gap-1 text-[11px] font-mono mb-1">
                        <span className={textColor}>{formatIDR(stage.currentAmount)}</span>
                        <span className="text-slate-550 text-[10px]">dari {formatIDR(stage.targetAmount)}</span>
                      </div>

                      {/* Progress Track */}
                      <div className="w-full h-1.5 bg-slate-50/80 rounded-full overflow-hidden border border-slate-200/40">
                        <motion.div
                          className={`h-full rounded-full ${
                            isCompleted ? "bg-emerald-800" : isActive ? "bg-gradient-to-r from-emerald-700 to-emerald-800 " : "bg-slate-700"
                          }`}
                          initial={{ width: 0 }}
                          animate={{ width: `${progressPercent}%` }}
                          transition={{ duration: 0.8, ease: "easeOut" }}
                        />
                      </div>
                      
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-[10px] text-slate-550 font-sans">
                          Progres: <strong className="font-mono text-slate-700">{progressPercent}%</strong>
                        </span>
                        {!isLocked && !isCompleted && (
                          <span className="text-[9px] text-emerald-800 font-sans flex items-center gap-0.5">
                            Kurang {formatIDR(stage.targetAmount - stage.currentAmount)} lagi <ArrowUpRight className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] text-slate-550 italic">
                      Target belum dikonfigurasi
                    </div>
                  )}

                  {/* Inline collapse/expand breakdown (Revisi 3.4) */}
                  {isExpanded && !isSkipped && (
                    <div className="mt-3 pt-3 border-t border-slate-200/60 animate-fadeIn">
                      {(stage.id === "tempat_tinggal" || stage.id === "dana_pensiun") ? (
                        <div className="space-y-2.5">
                          <span className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider block">
                            Breakdown Sumber Kontribusi (Revisi 3.4)
                          </span>
                          
                          {/* Cash Contribution Bar */}
                          {(() => {
                            const cashVal = stage.fundingSources?.cashContribution || 0;
                            const cashPct = stage.targetAmount > 0 
                              ? Math.min(Math.round((cashVal / stage.targetAmount) * 100), 100) 
                              : 0;
                            return (
                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px] font-mono">
                                  <span className="text-slate-600">Tabungan Cash (Likuid)</span>
                                  <span className="text-emerald-800 font-bold">{formatIDR(cashVal)} ({cashPct}%)</span>
                                </div>
                                <div className="w-full h-1 bg-slate-50 rounded-full overflow-hidden">
                                  <div className="h-full bg-emerald-800 rounded-full" style={{ width: `${cashPct}%` }} />
                                </div>
                              </div>
                            );
                          })()}

                          {/* Investment Contribution Bar */}
                          {(() => {
                            const investVal = stage.fundingSources?.investmentContribution || 0;
                            const investPct = stage.targetAmount > 0 
                              ? Math.min(Math.round((investVal / stage.targetAmount) * 100), 100) 
                              : 0;
                            return (
                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px] font-mono">
                                  <span className="text-slate-600">Investasi (Portofolio)</span>
                                  <span className="text-emerald-700 font-bold">{formatIDR(investVal)} ({investPct}%)</span>
                                </div>
                                <div className="w-full h-1 bg-slate-50 rounded-full overflow-hidden">
                                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${investPct}%` }} />
                                </div>
                              </div>
                            );
                          })()}

                          <p className="text-[9px] text-slate-550 italic mt-1 leading-normal">
                            💡 Tabung langsung ke instrumen investasi untuk mempercepat penyelesaian tangga {stage.name.split(" (")[0]}.
                          </p>
                        </div>
                      ) : stage.id === "dana_darurat" ? (
                        <div className="p-2.5 rounded-xl bg-slate-50/60 border border-slate-200 text-[9px] text-slate-600 leading-normal italic">
                          🛡️ <strong>Aturan Ketat Likuiditas (3c)</strong>: Dana Darurat wajib disimpan 100% dalam cash likuid (tabungan/deposito) demi keamanan mutlak, dan tidak boleh menerima kontribusi investasi berisiko.
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-slate-50/60 border border-slate-200 text-[9px] text-slate-600 leading-normal italic">
                          👶 <strong>Dana Pendidikan Anak</strong>: Sangat disarankan disimpan dalam instrumen yang aman dan berisiko rendah agar siap ditarik saat pembayaran uang pangkal sekolah.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Hidden/expandable unlock rule on active/locked */}
                  {isActive && !isExpanded && (
                    <p className="mt-2 text-[9px] text-slate-600 bg-slate-50/40 p-2 rounded-lg border border-slate-200/40 italic">
                      Aturan buka: {stage.unlockRule}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
