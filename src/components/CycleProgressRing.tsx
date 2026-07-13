import React from "react";
import { motion } from "motion/react";

interface CycleProgressRingProps {
  day: number;
  totalDays: number;
}

export default function CycleProgressRing({ day, totalDays }: CycleProgressRingProps) {
  const percentage = Math.min(Math.round((day / totalDays) * 100), 100);
  
  // Circular calculations
  const radius = 27;
  const strokeWidth = 5;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex items-center gap-3 bg-slate-950/40 p-3 rounded-2xl border border-slate-800/60 backdrop-blur-md">
      <div className="relative flex items-center justify-center w-16 h-16 shrink-0">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 64 64">
          {/* Background Ring */}
          <circle
            className="text-slate-800"
            strokeWidth={strokeWidth}
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx="32"
            cy="32"
          />
          {/* Active Ring */}
          <motion.circle
            className="text-teal-400"
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1, ease: "easeOut" }}
            strokeLinecap="round"
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx="32"
            cy="32"
          />
        </svg>
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="font-mono text-sm font-bold text-slate-100">{percentage}%</span>
        </div>
      </div>

      <div className="flex flex-col">
        <span className="text-[10px] uppercase tracking-wider text-slate-400 font-medium">Siklus Bulanan</span>
        <span className="text-sm font-semibold text-slate-100 mt-0.5">
          Hari ke-<strong className="font-mono text-teal-400 text-base font-bold">{day}</strong> dari {totalDays}
        </span>
        <span className="text-[10px] text-slate-500 font-sans italic">
          Kecepatan pengeluaran harus proporsional
        </span>
      </div>
    </div>
  );
}
