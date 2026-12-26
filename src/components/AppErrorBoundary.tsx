import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Terjadi kendala saat menampilkan halaman ini.",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error("[AppErrorBoundary]", error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, message: "" });
    window.location.hash = "";
    window.location.href = window.location.pathname;
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display font-bold text-lg text-[#0F172A]">
              Tampilan Mengalami Kendala
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Aplikasi mendeteksi gangguan sementara saat memuat halaman. Data Anda tetap aman tersimpan.
            </p>
            {this.state.message && (
              <p className="text-[11px] font-mono text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 break-words">
                {this.state.message}
              </p>
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
            <button
              type="button"
              onClick={this.handleGoHome}
              className="h-10 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              Kembali ke Beranda
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="h-10 px-4 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Muat Ulang Halaman</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
