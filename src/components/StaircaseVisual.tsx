import React, { useState } from "react";
import { motion } from "motion/react";
import { Stage, UserProfile } from "../types";
import { Lock, CheckCircle, Flame, ArrowUpRight, Eye, EyeOff, PiggyBank, Info } from "lucide-react";
import { formatIDR } from "../lib/formatters";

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


  return (
    <div className="relative w-full py-6 px-4 bg-[var(--card)] rounded-2xl border border-[var(--border)] shadow-sm animate-fadeIn">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-display text-xl font-bold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
            Tangga Prioritas
            <span className="text-xs bg-[var(--accent-light)] text-[var(--accent)] px-2 py-0.5 rounded-full border border-[var(--accent)]/20 font-sans font-normal">
              Urut
            </span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Tekan kartu tangga untuk info & detail breakdown kontribusi
          </p>
        </div>
        
        {/* Manual display mode override button */}
        <button
          onClick={() => {
            const nextMode = displayMode === "locked_visible" ? "locked_collapsed" : "locked_visible";
            onToggleDisplayMode(nextMode);
          }}
          className="flex items-center gap-1.5 text-[10px] bg-[var(--card)] hover:bg-[var(--accent)] text-[var(--text-secondary)] font-mono font-bold px-2.5 py-1.5 rounded-xl border border-[var(--border)] active:scale-95 transition-all cursor-pointer"
          title="Ubah mode tampilan tangga"
        >
          {displayMode === "locked_collapsed" ? (
            <>
              <Eye className="h-3 w-3 text-[var(--accent)]" />
              <span>Semua</span>
            </>
          ) : (
            <>
              <EyeOff className="h-3 w-3 text-[var(--text-secondary)]" />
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
            className="relative z-10 p-3 bg-[var(--accent-light)]/15 border border-[var(--accent)]/20/70 rounded-2xl opacity-80 flex items-center gap-3 hover:bg-[var(--accent-light)]/20 transition-all select-none"
            whileHover={{ x: 2 }}
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-light)]/70 text-[var(--accent)] flex items-center justify-center shrink-0">
              <CheckCircle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h4 className="font-display font-bold text-xs text-[var(--text-primary)] leading-none">
                {stage.name.split(" (")[0]}
              </h4>
              <p className="text-[9px] text-[var(--accent)] font-semibold uppercase mt-0.5 tracking-wider">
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
              className="relative z-10 p-4 rounded-2xl border bg-[var(--accent-light)]/50 border-emerald-700 shadow-sm cursor-pointer transition-all duration-300 hover:scale-[1.01] active:scale-95"
              whileHover={{ x: 4 }}
              id={`stair-step-${stage.id}`}
            >
              <div className="flex items-start gap-4">
                {/* Step Indicator */}
                <div className="relative flex items-center justify-center w-10 h-10 rounded-xl shrink-0 font-display font-black text-xs bg-[var(--accent)] text-white font-bold">
                  <span>{stage.order}</span>
                  {/* Flame/Beacon icon for Active item */}
                  <span className="absolute -top-1 -right-1 flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--text-muted)] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--accent)]"></span>
                  </span>
                </div>

                {/* Step Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-display tracking-tight font-bold text-base leading-tight text-[var(--text-primary)]">
                      {stage.name.split(" (")[0]}
                    </h4>
                    <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-[var(--text-muted)]/10 text-[var(--accent)] border border-teal-400/20 flex items-center gap-0.5 shrink-0 animate-pulse">
                      <Flame className="h-2.5 w-2.5 fill-teal-300" /> Aktif
                    </span>
                  </div>

                  {stage.targetAmount > 0 ? (
                    <div className="mt-2">
                      <div className="flex items-baseline justify-between gap-1 text-[11px] font-mono mb-1">
                        <span className="text-[var(--accent)] font-bold">{formatIDR(stage.currentAmount)}</span>
                        <span className="text-[var(--text-secondary)] text-[10px]">dari {formatIDR(stage.targetAmount)}</span>
                      </div>

                      {/* Progress Track */}
                      <div className="w-full h-1.5 bg-[var(--tab-bar)] rounded-full overflow-hidden border border-[var(--border)]/40">
                        <motion.div
                          className="h-full rounded-full bg-[var(--accent)]"
                          initial={{ width: 0 }}
                          animate={{ width: `${progressPercent}%` }}
                          transition={{ duration: 0.8, ease: "easeOut" }}
                        />
                      </div>
                      
                      <div className="flex justify-between items-center mt-1">
                        <span className="text-[10px] text-[var(--text-secondary)] font-sans">
                          Progres: <strong className="font-mono text-[var(--text-primary)]">{progressPercent}%</strong>
                        </span>
                        {progressPercent < 100 && (
                          <span className="text-[9px] text-[var(--accent)] font-sans flex items-center gap-0.5">
                            Kurang {formatIDR(stage.targetAmount - stage.currentAmount)} lagi <ArrowUpRight className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>

                      {/* Milestone badges — Tier 3 #9 */}
                      {stage.targetAmount > 0 && (
                        <div className="flex items-center gap-1 mt-1.5">
                          {[25, 50, 75, 100].map(m => {
                            const reached = progressPercent >= m;
                            return (
                              <span
                                key={m}
                                className={`text-[7px] font-bold px-1.5 py-0.5 rounded-full transition-all ${
                                  reached
                                    ? "bg-[var(--accent)] text-white shadow-sm"
                                    : "bg-[var(--tab-bar)] text-[var(--text-muted)]"
                                } ${m === 100 && reached ? "animate-pulse" : ""}`}
                              >
                                {m}%
                              </span>
                            );
                          })}
                          <span className="text-[7px] text-[var(--text-muted)] ml-1 font-sans">
                            {progressPercent >= 100 ? "Selesai!" : progressPercent >= 75 ? "Hampir Selesai!" : progressPercent >= 50 ? "Setengah Jalan!" : progressPercent >= 25 ? "Sudah Mulai!" : "Ayo Mulai!"}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mt-1 text-[10px] text-[var(--text-secondary)] italic">
                      Target belum dikonfigurasi
                    </div>
                  )}

                  {/* Inline collapse/expand breakdown */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-[var(--border)]/60 animate-fadeIn">
                      {(stage.id === "tempat_tinggal" || stage.id === "dana_pensiun") ? (
                        <div className="space-y-2.5">
                          <span className="text-[9px] font-bold text-[var(--accent)] uppercase tracking-wider block">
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
                                  <span className="text-[var(--text-secondary)]">Tabungan Cash (Likuid)</span>
                                  <span className="text-[var(--accent)] font-bold">{formatIDR(cashVal)} ({cashPct}%)</span>
                                </div>
                                <div className="w-full h-1 bg-[var(--tab-bar)] rounded-full overflow-hidden">
                                  <div className="h-full bg-[var(--accent)] rounded-full" style={{ width: `${cashPct}%` }} />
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
                                  <span className="text-[var(--text-secondary)]">Investasi (Portofolio)</span>
                                  <span className="text-[var(--accent)] font-bold">{formatIDR(investVal)} ({investPct}%)</span>
                                </div>
                                <div className="w-full h-1 bg-[var(--tab-bar)] rounded-full overflow-hidden">
                                  <div className="h-full bg-[var(--accent)] rounded-full" style={{ width: `${investPct}%` }} />
                                </div>
                              </div>
                            );
                          })()}

                          <p className="text-[9px] text-[var(--text-secondary)] italic mt-1 leading-normal">
                            💡 Tabung langsung ke instrumen investasi untuk mempercepat penyelesaian tangga {stage.name.split(" (")[0]}.
                          </p>
                        </div>
                      ) : stage.id === "dana_darurat" ? (
                        <div className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border-light)] text-[9px] text-[var(--text-secondary)] leading-normal italic">
                          🛡️ <strong>Aturan Ketat Likuiditas (3c)</strong>: Dana Darurat wajib disimpan 100% dalam cash likuid (tabungan/deposito) demi keamanan mutlak, dan tidak boleh menerima kontribusi investasi berisiko.
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-xl bg-[var(--card)] border border-[var(--border-light)] text-[9px] text-[var(--text-secondary)] leading-normal italic">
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
                          className="mt-3 w-full h-8 flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] text-white font-bold text-xs hover:bg-[var(--accent)] transition-all cursor-pointer shadow-sm active:scale-95 border-0 font-sans"
                        >
                          <PiggyBank className="h-3.5 w-3.5" />
                          Setor Tabungan Cepat
                        </button>
                      )}
                    </div>
                  )}

                  {/* Unlock rule */}
                  {!isExpanded && (
                    <p className="mt-2 text-[9px] text-[var(--text-secondary)] bg-[var(--card)]/40 p-2 rounded-lg border border-[var(--border)]/40 italic">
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
              className="relative z-10 p-4 rounded-2xl border bg-[var(--tab-bar)]/35 border-[var(--border)]/60 opacity-60 flex items-start gap-4 select-none cursor-not-allowed"
              id={`stair-step-${stage.id}`}
            >
              {/* Locked Step Indicator */}
              <div className="relative flex items-center justify-center w-10 h-10 rounded-xl shrink-0 font-display font-black text-xs bg-[var(--border)] text-[var(--text-secondary)]">
                <Lock className="h-3.5 w-3.5" />
              </div>

              {/* Locked Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display tracking-tight font-medium text-sm text-[var(--text-secondary)] leading-tight">
                    {stage.name.split(" (")[0]}
                  </h4>
                  <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-[var(--tab-bar)] text-[var(--text-secondary)] border border-[var(--border)] shrink-0">
                    Terkunci
                  </span>
                </div>

                <div className="mt-2">
                  <div className="flex items-baseline justify-between gap-1 text-[11px] font-mono mb-1">
                    <span className="text-[var(--text-secondary)] font-medium">{formatIDR(stage.currentAmount)}</span>
                    <span className="text-[var(--text-muted)] text-[10px]">dari {formatIDR(stage.targetAmount)}</span>
                  </div>
                  <div className="w-full h-1 bg-[var(--tab-bar)] rounded-full overflow-hidden">
                    <div className="h-full bg-[var(--border)]" style={{ width: `${progressPercent}%` }} />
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
            className="relative z-10 p-4 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card)]/20 text-[var(--text-secondary)] flex items-center gap-3 select-none"
            id="collapsed-locked-stages"
            whileHover={{ x: 2 }}
          >
            <div className="w-10 h-10 rounded-xl bg-[var(--card)] border border-[var(--border)]/80 flex items-center justify-center shrink-0">
              <Lock className="h-4 w-4 text-[var(--text-secondary)]" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-bold text-[var(--text-secondary)] font-display flex items-center gap-1">
                Tahap Terkunci ({lockedStages.length})
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] mt-0.5 truncate leading-tight">
                {lockedStages.map(s => s.name.split(" (")[0]).join(" • ")}
              </p>
              <p className="text-[9px] text-[var(--accent)]/85 mt-1 font-sans font-medium">
                Selesaikan tahap {activeStage?.name.split(" (")[0]} untuk membuka tangga ini.
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
