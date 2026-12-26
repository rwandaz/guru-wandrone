import { X } from "lucide-react";

interface AlertBannerProps {
  tone: "success" | "error";
  message: string;
  onClose: () => void;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function AlertBanner({
  tone,
  message,
  onClose,
  actionLabel,
  onAction,
  className = "",
}: AlertBannerProps) {
  const style =
    tone === "success"
      ? "bg-emerald-50 border-emerald-200 text-emerald-950"
      : "bg-rose-50 border-rose-200 text-rose-900";
  const actionStyle =
    tone === "success"
      ? "bg-emerald-700 hover:bg-emerald-800 text-white"
      : "bg-[#0E3F82] hover:bg-[#0A2F66] text-white";

  return (
    <div
      className={`rounded-2xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-2.5 shadow-sm ${style} ${className}`}
    >
      <span className="leading-relaxed min-w-0 flex-1">{message}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className={`h-7 px-3 rounded-xl text-[11px] font-bold transition-colors whitespace-nowrap ${actionStyle}`}
          >
            {actionLabel}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pemberitahuan"
          title="Tutup"
          className="p-0.5 rounded hover:bg-white text-current shrink-0 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
