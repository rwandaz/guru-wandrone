import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

export type ActionButtonVariant =
  | "primary"
  | "dark"
  | "soft"
  | "secondary"
  | "secondary-white"
  | "danger";

export type ActionButtonSize = "sm" | "md";

const VARIANT_CLASSES: Record<ActionButtonVariant, string> = {
  primary:
    "bg-[#0E3F82] hover:bg-[#0A2F66] text-white border border-transparent shadow-sm",
  dark: "bg-gradient-to-r from-[#0F4593] to-[#0E3F82] hover:from-[#0E3F82] hover:to-[#0A2F66] text-white border border-transparent shadow-sm",
  soft: "border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0E3F82]",
  secondary: "border border-slate-200 bg-slate-50 hover:bg-slate-100 text-wan-ink",
  "secondary-white": "border border-slate-200 bg-white hover:bg-slate-50 text-wan-ink",
  danger: "border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700",
};

const SIZE_CLASSES: Record<ActionButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-10 sm:h-9 px-3.5 text-xs",
};

const BASE_ACTION_CLASSES =
  "inline-flex items-center justify-center gap-1.5 rounded-xl font-bold transition-colors whitespace-nowrap shrink-0 disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-300 disabled:cursor-not-allowed";

export interface LoadingButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: ReactNode;
  icon?: ReactNode;
  spinnerClassName?: string;
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
}

/**
 * Tombol aksi standar yang otomatis menonaktifkan klik ganda, mendukung varian desain seragam,
 * dan menampilkan animasi loading berputar saat proses berjalan.
 */
export function LoadingButton({
  loading = false,
  loadingText,
  icon,
  spinnerClassName = "w-3.5 h-3.5 animate-spin shrink-0",
  variant,
  size = "md",
  disabled,
  type = "button",
  className = "",
  children,
  ...rest
}: LoadingButtonProps) {
  const composedClass = variant
    ? `${BASE_ACTION_CLASSES} ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${className}`.trim()
    : `whitespace-nowrap ${className}`.trim();

  return (
    <button
      type={type}
      disabled={Boolean(disabled || loading)}
      aria-busy={loading || undefined}
      className={composedClass}
      {...rest}
    >
      {loading ? <Loader2 className={spinnerClassName} aria-hidden="true" /> : icon}
      {loading && loadingText !== undefined ? loadingText : children}
    </button>
  );
}

export const ActionButton = LoadingButton;
