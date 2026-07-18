import React from "react";

/**
 * Overlay — Shared modal/overlay backdrop (BUG-05 fix).
 * Konsisten di semua modal/overlay: gelap + blur, bukan hijau lama.
 * Gunakan ini untuk semua background mask modal.
 */
interface OverlayProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export function Overlay({ children, onClick, className = "", ...rest }: OverlayProps) {
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn ${className}`}
      onClick={onClick}
      {...rest}
    >
      {children}
    </div>
  );
}
