import { CalendarDays } from "lucide-react";
import { formatDateShortId } from "../utils/dateFormat";

export interface DateInputIdProps {
  value: string;
  onValueChange: (isoDate: string) => void;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  min?: string;
  max?: string;
  tone?: "light" | "dark";
  className?: string;
}

/**
 * Input tanggal seragam yang selalu menampilkan format dd/mm/yyyy di semua browser & OS
 * (tidak mengikuti locale mm/dd/yyyy bawaan Chrome/Edge), sambil tetap memakai date picker native.
 */
export function DateInputId({
  value,
  onValueChange,
  ariaLabel,
  placeholder = "dd/mm/yyyy",
  disabled = false,
  required = false,
  min,
  max,
  tone = "light",
  className = "",
}: DateInputIdProps) {
  const isDark = tone === "dark";
  const displayText = value ? formatDateShortId(value, placeholder) : placeholder;
  const hasValue = Boolean(value);

  return (
    <div
      className={`relative inline-flex items-center justify-between gap-2 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
        isDark
          ? "border-[#334155] bg-[#161F2E] text-[#E8EEF4] focus-within:border-[#2DD4BF]"
          : disabled
          ? "border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed"
          : "border-wan-line bg-white text-wan-ink focus-within:border-[#0F766E]"
      } ${className || "h-10 sm:h-9 w-full"}`}
    >
      <span
        className={`font-mono truncate ${
          hasValue
            ? ""
            : isDark
            ? "text-[#94A3B8] font-normal"
            : "text-slate-400 font-normal"
        }`}
      >
        {displayText}
      </span>
      <CalendarDays
        className={`w-3.5 h-3.5 shrink-0 ${
          isDark ? "text-[#2DD4BF]" : "text-[#0F766E]"
        }`}
        aria-hidden="true"
      />
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onValueChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
      />
    </div>
  );
}
