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
        <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center p-6 text-slate-800 font-sans">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4 text-center">
            <div className="h-12 w-12 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">Aplikasi Mengalami Crash</h2>
              <p className="text-xs text-slate-500 mt-1">Terjadi kesalahan saat memuat komponen utama.</p>
            </div>
            
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-150 text-left">
              <span className="text-[9px] font-mono font-bold text-slate-400 block uppercase">Error Message</span>
              <p className="text-xs font-mono text-rose-600 font-semibold break-all mt-0.5">
                {this.state.error?.name}: {this.state.error?.message}
              </p>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                onClick={() => window.location.reload()}
                className="flex-1 h-10 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 font-bold text-xs transition-all cursor-pointer"
              >
                Muat Ulang Halaman
              </button>
              <button
                onClick={this.handleReset}
                className="flex-1 h-10 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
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
