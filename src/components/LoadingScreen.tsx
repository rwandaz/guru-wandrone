import { Loader2 } from "lucide-react";

interface LoadingScreenProps {
  title?: string;
  subtitle?: string;
}

/**
 * Full-screen solid WanDrone loading splash (tanpa transparansi & tanpa bingkai logo).
 * Selaras dengan boot splash di index.html agar transisi dari muat awal ke aplikasi mulus.
 */
export function LoadingScreen({
  title = "Manajemen Guru Kelas",
  subtitle = "Menyiapkan ruang kerja dan sesi akun Anda...",
}: LoadingScreenProps) {
  return (
    <div
      className="min-h-screen w-full bg-gradient-to-br from-[#0F4593] via-[#0E3F82] to-[#0A2F66] text-white flex flex-col items-center justify-center p-6"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-sm flex flex-col items-center text-center gap-5">
        <div className="w-20 h-20 rounded-2xl bg-white/95 shadow-xl flex items-center justify-center">
          <img
            src="/favicon.png"
            alt="Logo Manajemen Guru Kelas by WanDrone APP"
            className="w-14 h-14 object-contain shrink-0"
          />
        </div>

        <div className="space-y-1">
          <h1 className="font-display font-extrabold text-2xl tracking-tight text-white">
            {title}
          </h1>
          <p className="text-[11px] font-extrabold tracking-[0.12em] uppercase text-[#FBBF24]">
            By WanDrone APP
          </p>
        </div>

        <div className="w-56 h-1.5 rounded-full bg-white/20 overflow-hidden">
          <div className="wan-loading-bar-fill h-full w-2/5 rounded-full bg-gradient-to-r from-[#FBBF24] to-white" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-4 py-2 text-xs text-blue-100">
          <Loader2 className="w-3.5 h-3.5 text-[#FBBF24] animate-spin shrink-0" />
          <span>{subtitle}</span>
        </div>
      </div>
    </div>
  );
}

/**
 * Kartu loading inline solid untuk halaman di dalam workspace.
 */
export function PageLoadingCard({
  title = "Memuat data halaman...",
  subtitle = "Mohon tunggu sebentar, sedang mengambil data terbaru.",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div
      className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 flex flex-col items-center justify-center text-center gap-3"
      role="status"
      aria-live="polite"
    >
      <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0F4593] to-[#0E3F82] flex items-center justify-center shadow-sm">
        <Loader2 className="w-5 h-5 text-white animate-spin" />
      </div>
      <div className="space-y-1">
        <div className="font-display font-bold text-sm text-wan-ink">{title}</div>
        <div className="text-xs text-wan-slate">{subtitle}</div>
      </div>
      <div className="w-44 h-1.5 rounded-full bg-slate-200 overflow-hidden mt-1">
        <div className="wan-loading-bar-fill h-full w-2/5 rounded-full bg-[#0E3F82]" />
      </div>
    </div>
  );
}

/**
 * Loading bar interaktif seragam untuk setiap tindakan async (simpan, muat, impor, ekspor, sync).
 */
export function ActionLoadingBar({
  active = true,
  label = "Sedang memproses...",
  tone = "teal",
  percent,
  compact = false,
}: {
  active?: boolean;
  label?: string;
  tone?: "teal" | "dark" | "amber";
  percent?: number;
  compact?: boolean;
}) {
  if (!active) return null;

  const isDeterminate =
    typeof percent === "number" && Number.isFinite(percent) && percent >= 0 && percent <= 100;

  const boxClass =
    tone === "dark"
      ? "bg-[#0E3F82] border-[#0A2F66] text-white"
      : tone === "amber"
      ? "bg-amber-50 border-amber-200 text-amber-950"
      : "bg-blue-50 border-blue-200 text-[#0E3F82]";

  const trackClass =
    tone === "dark"
      ? "bg-white/20"
      : tone === "amber"
      ? "bg-amber-200"
      : "bg-blue-200";

  const fillClass =
    tone === "dark"
      ? "bg-[#FBBF24]"
      : tone === "amber"
      ? "bg-amber-600"
      : "bg-[#0E3F82]";

  const iconClass =
    tone === "dark"
      ? "text-[#FBBF24]"
      : tone === "amber"
      ? "text-amber-700"
      : "text-[#0E3F82]";

  return (
    <div
      className={`rounded-xl border ${boxClass} ${
        compact ? "px-3 py-2 space-y-1.5" : "px-3.5 py-2.5 space-y-2"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span className="inline-flex items-center gap-2 min-w-0">
          <Loader2 className={`w-3.5 h-3.5 animate-spin shrink-0 ${iconClass}`} />
          <span className="truncate">{label}</span>
        </span>
        {isDeterminate && (
          <span className="font-mono text-[11px] font-bold shrink-0">
            {Math.round(percent)}%
          </span>
        )}
      </div>
      <div className={`w-full h-1.5 rounded-full overflow-hidden ${trackClass}`}>
        {isDeterminate ? (
          <div
            className={`h-full rounded-full transition-all duration-200 ${fillClass}`}
            style={{ width: `${Math.max(4, Math.round(percent))}%` }}
          />
        ) : (
          <div className={`wan-loading-bar-fill h-full w-2/5 rounded-full ${fillClass}`} />
        )}
      </div>
    </div>
  );
}
