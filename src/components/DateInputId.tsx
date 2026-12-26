import { useRef } from "react";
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
 * (tidak mengikuti locale mm/dd/yyyy bawaan Chrome/Edge), sambil tetap membuka date picker native
 * saat area kotak mana pun diklik.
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isDark = tone === "dark";
  const displayText = value ? formatDateShortId(value, placeholder) : placeholder;
  const hasValue = Boolean(value);

  function openPicker() {
    if (disabled) return;
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    try {
      if (typeof el.showPicker === "function") {
        el.showPicker();
      }
    } catch {
      // Fallback untuk browser yang menolak showPicker()
      el.click();
    }
  }

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel || "Pilih tanggal"}
      aria-disabled={disabled || undefined}
      onClick={openPicker}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openPicker();
        }
      }}
      className={`relative inline-flex items-center justify-between gap-2 rounded-lg border px-2.5 text-xs font-semibold transition-colors select-none ${
        disabled ? "cursor-not-allowed" : "cursor-pointer"
      } ${
        isDark
          ? "border-[#334155] bg-[#161F2E] text-[#E8EEF4] focus:border-[#2DD4BF] focus-within:border-[#2DD4BF]"
          : disabled
          ? "border-slate-200 bg-slate-100 text-slate-500"
          : "border-wan-line bg-white text-wan-ink hover:border-[#0F766E]/60 focus:border-[#0F766E] focus-within:border-[#0F766E]"
      } ${className || "h-10 sm:h-9 w-full"}`}
    >
      <span
        className={`font-mono truncate pointer-events-none ${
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
        className={`w-3.5 h-3.5 shrink-0 pointer-events-none ${
          isDark ? "text-[#2DD4BF]" : "text-[#0F766E]"
        }`}
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="date"
        value={value}
        min={min}
        max={max}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-label={ariaLabel}
        onChange={(e) => onValueChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
      />
    </div>
  );
}
