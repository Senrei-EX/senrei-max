import React from "react";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "surface" | "glass" | "bordered" | "interactive";
  padding?: "none" | "sm" | "md" | "lg";
}

export const Card: React.FC<CardProps> = ({
  variant = "surface",
  padding = "md",
  children,
  className = "",
  ...props
}) => {
  const baseStyles = "rounded-2xl transition-all duration-200";

  const variants = {
    surface: "bg-[var(--bg-surface)] border border-[var(--border)] shadow-xs",
    glass: "backdrop-blur-xl bg-[var(--bg-surface)]/80 border border-[var(--border)] shadow-xs",
    bordered: "bg-[var(--card)] border border-[var(--border)]",
    interactive: "bg-[var(--bg-surface)] border border-[var(--border)] hover:border-[var(--accent)] hover:shadow-md cursor-pointer",
  };

  const paddings = {
    none: "p-0",
    sm: "p-3",
    md: "p-4",
    lg: "p-5",
  };

  return (
    <div className={`${baseStyles} ${variants[variant]} ${paddings[padding]} ${className}`} {...props}>
      {children}
    </div>
  );
};
