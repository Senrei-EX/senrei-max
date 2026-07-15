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
  const percentage = monthlyBudget > 0 ? Math.min(Math.round((totalSpent / monthlyBudget) * 100), 100) : 0;
  const fill = monthlyBudget > 0 ? totalSpent / monthlyBudget : 0;
  const marker = cycleLength > 0 ? cycleDay / cycleLength : 0;

  // Stroke Color based on fill compared to marker
  let strokeColor = "var(--text-success)";
  if (fill > marker + 0.15) {
    strokeColor = "var(--text-danger)";
  } else if (fill > marker) {
    strokeColor = "var(--text-warning)";
  }

  // Circular calculations for diameter ~80px (radius = 33, strokeWidth = 6)
  const radius = 33;
  const strokeWidth = 6;
  const cx = 40;
  const cy = 40;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  // Tick marker coordinate at angle
  const angle = -Math.PI / 2 + 2 * Math.PI * marker;
  const r1 = radius - strokeWidth - 1; // inner edge of tick
  const r2 = radius + strokeWidth + 1; // outer edge of tick
  const x1 = cx + r1 * Math.cos(angle);
  const y1 = cy + r1 * Math.sin(angle);
  const x2 = cx + r2 * Math.cos(angle);
  const y2 = cy + r2 * Math.sin(angle);

  return (
    <div className="flex items-center gap-4">
      {/* Circle Container */}
      <div className="relative flex items-center justify-center w-20 h-20 shrink-0">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
          {/* Background Ring */}
          <circle
            className="text-slate-100"
            strokeWidth={strokeWidth}
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx={cx}
            cy={cy}
          />
          {/* Active Ring */}
          <motion.circle
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1, ease: "easeOut" }}
            strokeLinecap="round"
            stroke={strokeColor}
            fill="transparent"
            r={radius}
            cx={cx}
            cy={cy}
          />
          {/* Tick Marker */}
          {marker > 0 && marker <= 1 && (
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#64748b"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          )}
        </svg>
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="font-mono text-base font-black text-slate-800">{percentage}%</span>
        </div>
      </div>

      {/* Caption info */}
      <div className="flex flex-col">
        <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-mono">Siklus Bulanan</span>
        <span className="text-sm font-black text-slate-900 mt-0.5">
          Hari ke-<strong className="font-mono text-emerald-800 text-base font-black">{cycleDay}</strong> dari {cycleLength}
        </span>
      </div>
    </div>
  );
}
