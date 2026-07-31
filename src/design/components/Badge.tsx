import React from "react";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "kebutuhan" | "keinginan" | "tabungan" | "tetap" | "success" | "warning" | "danger" | "neutral";
  size?: "sm" | "md";
}

export const Badge: React.FC<BadgeProps> = ({
  variant = "neutral",
  size = "md",
  children,
  className = "",
  ...props
}) => {
  const baseStyles = "inline-flex items-center font-semibold rounded-lg tracking-wider uppercase border";

  const variants = {
    kebutuhan: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    keinginan: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
    tabungan: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
    tetap: "bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20",
    success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    danger: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20",
    neutral: "bg-[var(--card)] text-[var(--text-secondary)] border-[var(--border)]",
  };

  const sizes = {
    sm: "px-1.5 py-0.5 text-[9px]",
    md: "px-2 py-0.5 text-[10px]",
  };

  return (
    <span className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </span>
  );
};
