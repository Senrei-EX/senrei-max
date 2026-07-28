import React from "react";
import { formatIDR } from "../lib/formatters";

interface InstallmentPreviewProps {
  amount: number;
  tenor: number;
  interestRate?: number;
}

export const InstallmentPreview: React.FC<InstallmentPreviewProps> = ({
  amount,
  tenor,
  interestRate,
}) => {
  if (!amount || amount <= 0 || !tenor || tenor <= 0) return null;

  const monthly = Math.round(amount / tenor);
  const total = monthly * tenor;
  const interest = interestRate ? Math.round((amount * interestRate) / 100) : 0;
  const totalWithInterest = total + interest;

  return (
    <div className="p-3.5 bg-[var(--accent-light)]/60 rounded-xl border border-[var(--accent)]/30 space-y-2 text-xs">
      <div className="flex justify-between items-center text-[var(--text-secondary)]">
        <span>Cicilan per bulan:</span>
        <span className="font-mono font-bold text-[var(--accent)] text-sm">
          {formatIDR(monthly)} / bln
        </span>
      </div>
      <div className="flex justify-between items-center text-[var(--text-secondary)] pt-1 border-t border-[var(--border)]/50">
        <span>Total komitmen ({tenor} bulan):</span>
        <span className="font-mono font-semibold text-[var(--text-primary)]">
          {formatIDR(total)}
        </span>
      </div>

      {interest > 0 && (
        <div className="pt-1.5 border-t border-[var(--border)]/50 space-y-1 text-[var(--warning)]">
          <div className="flex justify-between items-center">
            <span>Est. Bunga ({interestRate}%):</span>
            <span className="font-mono">{formatIDR(interest)}</span>
          </div>
          <div className="flex justify-between items-center font-bold">
            <span>Total + Bunga:</span>
            <span className="font-mono">{formatIDR(totalWithInterest)}</span>
          </div>
        </div>
      )}

      <p className="text-[10px] text-[var(--text-muted)] pt-1 italic">
        *Komitmen ini akan memotong batas anggaran harian Anda secara bertahap selama {tenor} bulan.
      </p>
    </div>
  );
};
