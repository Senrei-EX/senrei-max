import React from "react";
import { motion } from "motion/react";

interface CycleProgressRingProps {
  totalSpent: number;
  monthlyBudget: number;
  cycleDay: number;
  cycleLength: number;
}

export default function CycleProgressRing({
  totalSpent,
  monthlyBudget,
  cycleDay,
  cycleLength,
}: CycleProgressRingProps) {
  const fillPercent = monthlyBudget > 0 ? Math.min(totalSpent / monthlyBudget, 1) : 0;
  const markerPos = cycleLength > 0 ? cycleDay / cycleLength : 0;
  const displayPercent = fillPercent < 0.01
    ? (fillPercent * 100).toFixed(1)   // "0.5%" untuk nilai kecil
    : String(Math.round(fillPercent * 100)); // "55%" untuk normal

  const isOverBudget = monthlyBudget > 0 && totalSpent >= monthlyBudget;
  const isAheadPace = fillPercent > markerPos;

  // Warna mengikuti PaceBar (emerald / amber / rose)
  let ringStrokeClass: string;
  if (isOverBudget) {
    ringStrokeClass = "stroke-[var(--danger-text)]";
  } else if (isAheadPace) {
    ringStrokeClass = "stroke-[var(--warning-text)]";
  } else {
    ringStrokeClass = "stroke-[var(--accent)]";
  }

  const radius = 34;
  const strokeWidth = 6;
  const circumference = 2 * Math.PI * radius;
  const fillOffset = circumference - fillPercent * circumference;

  // Posisi marker tick (radial)
  const innerR = radius - strokeWidth / 2 - 2;
  const outerR = radius + strokeWidth / 2 + 2;
  const markerAngleDeg = markerPos * 360 - 90;
  const markerAngleRad = (markerAngleDeg * Math.PI) / 180;
  const cx = 40;
  const cy = 40;
  const x1 = cx + innerR * Math.cos(markerAngleRad);
  const y1 = cy + innerR * Math.sin(markerAngleRad);
  const x2 = cx + outerR * Math.cos(markerAngleRad);
  const y2 = cy + outerR * Math.sin(markerAngleRad);

  return (
    <div className="flex flex-col items-center gap-2 bg-[var(--card)] p-4 rounded-2xl border border-[var(--border)] shadow-sm w-full">
      <div className="relative w-20 h-20">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
          {/* Background ring */}
          <circle
            className="text-[var(--text-muted)]"
            strokeWidth={strokeWidth}
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx="40"
            cy="40"
          />
          {/* Fill ring = % budget terpakai */}
          <motion.circle
            className={ringStrokeClass}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: fillOffset }}
            transition={{ duration: 1, ease: "easeOut" }}
            strokeLinecap="round"
            fill="transparent"
            r={radius}
            cx="40"
            cy="40"
          />
          {/* Marker tick = posisi ideal jika pace rata */}
          {markerPos > 0 && (
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#475569" // slate-600
              strokeWidth={2.5}
              strokeLinecap="round"
            />
          )}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="font-mono text-lg font-black text-[var(--text-primary)]">
            {displayPercent}%
          </span>
        </div>
      </div>
      {/* Caption — info pendukung */}
      <span className="text-[10px] text-[var(--text-secondary)] font-mono font-bold uppercase tracking-wider">
        Hari ke-{cycleDay} dari {cycleLength} Siklus
      </span>
    </div>
  );
}
