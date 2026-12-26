import { X } from "lucide-react";

interface AlertBannerProps {
  tone: "success" | "error";
  message: string;
  onClose: () => void;
  className?: string;
}

export function AlertBanner({ tone, message, onClose, className = "" }: AlertBannerProps) {
  const style =
    tone === "success"
      ? "bg-emerald-50 border-emerald-200 text-emerald-950"
      : "bg-rose-50 border-rose-200 text-rose-900";

  return (
    <div
      className={`rounded-2xl border px-4 py-3 text-xs font-medium flex items-center justify-between gap-2.5 shadow-sm ${style} ${className}`}
    >
      <span className="leading-relaxed">{message}</span>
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
  );
}
