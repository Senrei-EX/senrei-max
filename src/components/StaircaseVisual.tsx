import React, { useState } from "react";
import { motion } from "motion/react";
import { Stage, UserProfile } from "../types";
import { Lock, CheckCircle, Flame, ArrowUpRight, Eye, EyeOff, PiggyBank, Info } from "lucide-react";

interface StaircaseVisualProps {
  stages: Stage[];
  profile: UserProfile;
  onToggleDisplayMode: (newMode: "locked_visible" | "locked_collapsed") => void;
  onQuickDeposit?: (stageId: string) => void;
}

export default function StaircaseVisual({ stages, profile, onToggleDisplayMode, onQuickDeposit }: StaircaseVisualProps) {
  const [expandedStageId, setExpandedStageId] = useState<string | null>(null);

  // Determine display mode based on money personality and manual override
  const defaultDisplayMode = (profile.moneyPersonality === "Status" || profile.moneyPersonality === "Focus")
    ? "locked_visible"
    : "locked_collapsed";
  const displayMode = profile.staircaseDisplayModeOverride || defaultDisplayMode;

  // Group and sort stages chronologically (by order ascending)
  const chronologicalStages = [...stages].sort((a, b) => a.order - b.order);
  
  const completedStages = chronologicalStages.filter((s) => s.status === "completed");
  const activeStages = chronologicalStages.filter((s) => s.status === "active");
  const lockedStages = chronologicalStages.filter((s) => s.status === "locked");

  const activeStage = activeStages[0] || chronologicalStages[0];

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
    <div className="relative w-full py-6 px-4 bg-white rounded-2xl border border-slate-200 shadow-sm animate-fadeIn">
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

        {/* 1. COMPLETED STAGES (Rendered at the very top, collapsed/ringkas) */}
        {completedStages.map((stage) => (
          <motion.div
            key={stage.id}
            style={{ marginLeft: `${(stage.order - 1) * 8}px` }}
            className="relative z-10 p-3 bg-emerald-50/15 border border-emerald-100/70 rounded-2xl opacity-80 flex items-center gap-3 hover:bg-emerald-50/20 transition-all select-none"
            whileHover={{ x: 2 }}
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-100/70 text-emerald-800 flex items-center justify-center shrink-0">
              <CheckCircle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h4 className="font-display font-bold text-xs text-slate-700 leading-none">
                {stage.name.split(" (")[0]}
              </h4>
              <p className="text-[9px] text-emerald-700 font-semibold uppercase mt-0.5 tracking-wider">
                Lunas (Tahap {stage.order})
              </p>
            </div>
          </motion.div>
        ))}

        {/* 2. ACTIVE STAGE (Rendered right below completed, highly prominent and expanded) */}
        {activeStages.map((stage) => {
          const progressPercent = stage.targetAmount > 0 
            ? Math.min(Math.round((stage.currentAmount / stage.targetAmount) * 100), 100) 
            : 0;

          const isExpanded = expandedStageId === null || expandedStageId === stage.id;

          return (
            <motion.div
              key={stage.id}
              onClick={() => {
                setExpandedStageId(expandedStageId === stage.id ? "" : stage.id);
              }}
              style={{ marginLeft: `${(stage.order - 1) * 8}px` }}
              className="relative z-10 p-4 rounded-2xl border bg-emerald-50/50 border-emerald-700 shadow-sm cursor-pointer transition-all duration-300 hover:scale-[1.01] active:scale-95"
              whileHover={{ x: 4 }}
              id={`stair-step-${stage.id}`}
            >
              <div className="flex items-start gap-4">
                {/* Step Indicator */}
                <div className="relative flex items-center justify-center w-10 h-10 rounded-xl shrink-0 font-display font-black text-xs bg-emerald-800 text-white font-bold">
                  <span>{stage.order}</span>
                  {/* Flame/Beacon icon for Active item */}
                  <span className="absolute -top-1 -right-1 flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-800"></span>
                  </span>
                </div>

                {/* Step Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display tracking-tight font-bold text-base leading-tight text-slate-800">
                      {stage.name.split(" (")[0]}
                    </h4>
                    <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-teal-400/10 text-emerald-800 border border-teal-400/20 flex items-center gap-0.5 shrink-0 animate-pulse">
                      <Flame className="h-2.5 w-2.5 fill-teal-300" /> Aktif
                    </span>
                  </div>

                  {stage.targetAmount > 0 ? (
                    <div className="mt-2">
                      <div className="flex items-baseline justify-between gap-1 text-[11px] font-mono mb-1">
                        <span className="text-emerald-800 font-bold">{formatIDR(stage.currentAmount)}</span>
                        <span className="text-slate-500 text-[10px]">dari {formatIDR(stage.targetAmount)}</span>
                      </div>

                      {/* Progress Track */}
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200/40">
                        <motion.div
                          className="h-full rounded-full bg-emerald-800"
                          initial={{ width: 0 }}
                          animate={{ width: `${progressPercent}%` }}
                          transition={{ duration: 0.8, ease: "easeOut" }}
                        />
                      </div>
                      
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-[10px] text-slate-500 font-sans">
                          Progres: <strong className="font-mono text-slate-700">{progressPercent}%</strong>
                        </span>
                        {progressPercent < 100 && (
                          <span className="text-[9px] text-emerald-800 font-sans flex items-center gap-0.5">
                            Kurang {formatIDR(stage.targetAmount - stage.currentAmount)} lagi <ArrowUpRight className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] text-slate-500 italic">
                      Target belum dikonfigurasi
                    </div>
                  )}

                  {/* Inline collapse/expand breakdown */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-slate-200/60 animate-fadeIn">
                      {(stage.id === "tempat_tinggal" || stage.id === "dana_pensiun") ? (
                        <div className="space-y-2.5">
                          <span className="text-[9px] font-bold text-emerald-800 uppercase tracking-wider block">
                            Breakdown Sumber Kontribusi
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
                                <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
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
                                <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${investPct}%` }} />
                                </div>
                              </div>
                            );
                          })()}

                          <p className="text-[9px] text-slate-500 italic mt-1 leading-normal">
                            💡 Tabung langsung ke instrumen investasi untuk mempercepat penyelesaian tangga {stage.name.split(" (")[0]}.
                          </p>
                        </div>
                      ) : stage.id === "dana_darurat" ? (
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[9px] text-slate-600 leading-normal italic">
                          🛡️ <strong>Aturan Ketat Likuiditas (3c)</strong>: Dana Darurat wajib disimpan 100% dalam cash likuid (tabungan/deposito) demi keamanan mutlak, dan tidak boleh menerima kontribusi investasi berisiko.
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-[9px] text-slate-600 leading-normal italic">
                          👶 <strong>Dana Pendidikan Anak</strong>: Sangat disarankan disimpan dalam instrumen yang aman dan berisiko rendah agar siap ditarik saat pembayaran uang pangkal sekolah.
                        </div>
                      )}
                      
                      {/* Quick Deposit Shortcut Button */}
                      {onQuickDeposit && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onQuickDeposit(stage.id);
                          }}
                          className="mt-3 w-full h-8 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-850 text-white font-bold text-xs hover:bg-emerald-800 transition-all cursor-pointer shadow-sm active:scale-95 border-0 font-sans"
                        >
                          <PiggyBank className="h-3.5 w-3.5" />
                          Setor Tabungan Cepat
                        </button>
                      )}
                    </div>
                  )}

                  {/* Unlock rule */}
                  {!isExpanded && (
                    <p className="mt-2 text-[9px] text-slate-600 bg-slate-50/40 p-2 rounded-lg border border-slate-200/40 italic">
                      Aturan buka: {stage.unlockRule}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* 3. LOCKED STAGES (Rendered at the bottom, dimmed/redup) */}
        {/* Render individual locked stages if displayMode is locked_visible */}
        {displayMode === "locked_visible" && lockedStages.map((stage) => {
          const progressPercent = stage.targetAmount > 0 
            ? Math.min(Math.round((stage.currentAmount / stage.targetAmount) * 100), 100) 
            : 0;

          return (
            <motion.div
              key={stage.id}
              style={{ marginLeft: `${(stage.order - 1) * 8}px` }}
              className="relative z-10 p-4 rounded-2xl border bg-slate-100/35 border-slate-200/60 opacity-60 flex items-start gap-4 select-none cursor-not-allowed"
              id={`stair-step-${stage.id}`}
            >
              {/* Locked Step Indicator */}
              <div className="relative flex items-center justify-center w-10 h-10 rounded-xl shrink-0 font-display font-black text-xs bg-slate-200 text-slate-500">
                <Lock className="h-3.5 w-3.5" />
              </div>

              {/* Locked Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display tracking-tight font-medium text-sm text-slate-500 leading-tight">
                    {stage.name.split(" (")[0]}
                  </h4>
                  <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 shrink-0">
                    Terkunci
                  </span>
                </div>

                <div className="mt-2">
                  <div className="flex items-baseline justify-between gap-1 text-[11px] font-mono mb-1">
                    <span className="text-slate-500 font-medium">{formatIDR(stage.currentAmount)}</span>
                    <span className="text-slate-400 text-[10px]">dari {formatIDR(stage.targetAmount)}</span>
                  </div>
                  <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-slate-300" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}

        {/* Render a single collapsed card representing all locked stages if displayMode is locked_collapsed */}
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
                {lockedStages.map(s => s.name.split(" (")[0]).join(" • ")}
              </p>
              <p className="text-[9px] text-emerald-800/85 mt-1 font-sans font-medium">
                Selesaikan tahap {activeStage?.name.split(" (")[0]} untuk membuka tangga ini.
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
