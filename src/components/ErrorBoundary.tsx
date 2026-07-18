import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  private handleReset = () => {
    if (confirm("Reset seluruh data aplikasi dan mulai ulang?")) {
      localStorage.clear();
      indexedDB.deleteDatabase("SenreiFinanceDB");
      window.location.reload();
    }
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center p-6 text-[var(--text-primary)] font-sans">
          <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm space-y-4 text-center">
            <div className="h-12 w-12 bg-[var(--danger-bg)] text-[var(--danger-text)] rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Aplikasi Mengalami Crash</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">Terjadi kesalahan saat memuat komponen utama.</p>
            </div>
            
            <div className="p-3 bg-[var(--card)] rounded-xl border border-[var(--border)] text-left">
              <span className="text-[9px] font-mono font-bold text-[var(--text-muted)] block uppercase">Error Message</span>
              <p className="text-xs font-mono text-[var(--danger-text)] font-semibold break-all mt-0.5">
                {this.state.error?.name}: {this.state.error?.message}
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => window.location.reload()}
                className="flex-1 h-10 rounded-xl bg-[var(--tab-bar)] text-[var(--text-primary)] hover:bg-[var(--border)] font-bold text-xs transition-all cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
              <button
                onClick={this.handleReset}
                className="flex-1 h-10 rounded-xl bg-[var(--danger-text)] text-white font-bold text-xs hover:bg-[var(--danger-text)] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Aplikasi
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (this as any).props.children;
  }
}
