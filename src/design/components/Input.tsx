import React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftPrefix?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  helperText,
  leftPrefix,
  className = "",
  id,
  ...props
}) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

  return (
    <div className="w-full space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-[var(--text-secondary)]">
          {label}
        </label>
      )}
      <div className="relative">
        {leftPrefix && (
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-[var(--text-muted)] font-bold">
            {leftPrefix}
          </span>
        )}
        <input
          id={inputId}
          className={`w-full text-xs rounded-xl border bg-[var(--bg-surface)] p-2.5 text-[var(--text-primary)] focus:outline-none focus:ring-1 transition-all ${
            leftPrefix ? "pl-8" : ""
          } ${
            error
              ? "border-[var(--danger-text-color)] focus:ring-[var(--danger-text-color)]"
              : "border-[var(--border)] focus:ring-[var(--accent)]"
          } ${className}`}
          {...props}
        />
      </div>
      {error && <p className="text-[10px] font-medium text-[var(--danger-text-color)]">{error}</p>}
      {!error && helperText && <p className="text-[10px] text-[var(--text-muted)]">{helperText}</p>}
    </div>
  );
};
