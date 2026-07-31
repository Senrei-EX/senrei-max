import React, { useState, useCallback, useEffect, createContext, useContext } from "react";
import { AlertTriangle, CheckCircle2, AlertCircle, X } from "lucide-react";
import { Overlay } from "./Overlay";

/* ─── Toast System ─── */

type ToastType = "success" | "error" | "info";

interface Toast {
  id: number;
  message: string;
  type: ToastType;
  leaving?: boolean;
}

interface ToastContextType {
  showToast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType>({ showToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

let nextToastId = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    setToasts((prev) => {
      // Prevent duplicate active toasts with the same message
      if (prev.some((t) => t.message === message && !t.leaving)) {
        return prev;
      }
      const id = nextToastId++;
      // Trigger exit animation, then remove after it finishes
      setTimeout(() => {
        setToasts((p) => p.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
        setTimeout(() => {
          setToasts((p) => p.filter((t) => t.id !== id));
        }, 250);
      }, 3000);
      return [...prev, { id, message, type }];
    });
  }, []);

  // Override window.alert globally to use toast
  useEffect(() => {
    const originalAlert = window.alert;
    (window as any).__originalAlert = originalAlert;
    (window as any).alert = (message: string) => {
      showToast(message, "info");
    };
    return () => {
      (window as any).alert = originalAlert;
    };
  }, [showToast]);

  return (
      <ToastContext.Provider value={{ showToast }}>
        {children}
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 items-center pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-lg text-xs font-bold border ${
                toast.leaving ? "animate-fadeOut" : "animate-slideDown"
              } ${
                toast.type === "success"
                  ? "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20"
                  : toast.type === "error"
                  ? "bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]/30"
                  : "bg-[var(--accent-light)] text-[var(--accent)] border-[var(--accent)]/20"
              }`}
            >
              {toast.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : toast.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : null}
              {toast.message}
            </div>
          ))}
        </div>
      </ToastContext.Provider>
  );
}

/* ─── Async Confirm ─── */

interface ConfirmState {
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "primary";
  resolve: (value: boolean) => void;
}

let confirmSetter: React.Dispatch<React.SetStateAction<ConfirmState | null>> | null = null;

export async function confirmAsync(
  message: string,
  confirmText?: string,
  cancelText?: string,
  variant: "danger" | "primary" = "danger"
): Promise<boolean> {
  return new Promise((resolve) => {
    if (confirmSetter) {
      confirmSetter({ message, confirmText, cancelText, variant, resolve });
    } else {
      // fallback to native confirm
      resolve(window.confirm(message));
    }
  });
}

export function ConfirmDialog() {
  const [state, setState] = useState<ConfirmState | null>(null);

  useEffect(() => {
    confirmSetter = setState;
    return () => { confirmSetter = null; };
  }, []);

  if (!state) return null;

  const handleConfirm = () => {
    state.resolve(true);
    setState(null);
  };

  const handleCancel = () => {
    state.resolve(false);
    setState(null);
  };

  const isPrimary = state.variant === "primary";
  const confirmLabel = state.confirmText || (isPrimary ? "Ya, Lanjutkan" : "Ya, Hapus");
  const cancelLabel = state.cancelText || "Batal";

  return (
    <Overlay className="z-[90]">
      <div className="w-full max-w-xs bg-[var(--card)] rounded-2xl p-5 shadow-xl animate-scaleIn text-center space-y-4">
        <div className="flex justify-center">
          <div className={`p-3 rounded-full ${isPrimary ? "bg-[var(--accent-light)]" : "bg-[var(--danger-bg)]"}`}>
            <AlertTriangle className={`h-6 w-6 ${isPrimary ? "text-[var(--accent)]" : "text-[var(--danger-text)]"}`} />
          </div>
        </div>
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Konfirmasi</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">{state.message}</p>
        </div>
        <div className="flex gap-2 pt-1">
          <button
            onClick={handleCancel}
            className="flex-1 h-10 rounded-xl bg-[var(--tab-bar)] hover:bg-[var(--border)] text-[var(--text-primary)] font-bold text-xs transition-all cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            onClick={handleConfirm}
            className={`flex-1 h-10 rounded-xl text-white font-bold text-xs transition-all cursor-pointer ${
              isPrimary
                ? "bg-[var(--accent)] hover:bg-[var(--accent-hover)]"
                : "bg-[var(--danger-text)] hover:bg-rose-600"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Overlay>
  );
}
