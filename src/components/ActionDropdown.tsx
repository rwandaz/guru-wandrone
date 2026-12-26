import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Loader2 } from "lucide-react";

export type ActionDropdownEntry =
  | { type: "divider"; key?: string }
  | { type: "header"; label: string; key?: string }
  | {
      type?: "item";
      key: string;
      label: string;
      description?: string;
      icon?: ReactNode;
      disabled?: boolean;
      loading?: boolean;
      tone?: "default" | "accent" | "danger";
      onClick: () => void;
    };

export type ActionDropdownVariant = "secondary" | "secondary-white" | "soft" | "primary" | "dark";

const TRIGGER_VARIANTS: Record<ActionDropdownVariant, string> = {
  secondary: "border border-slate-200 bg-slate-50 hover:bg-slate-100 text-wan-ink",
  "secondary-white": "border border-slate-200 bg-white hover:bg-slate-50 text-wan-ink",
  soft: "border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0E3F82]",
  primary: "bg-[#0E3F82] hover:bg-[#0A2F66] text-white border border-transparent shadow-sm",
  dark: "bg-gradient-to-r from-[#0F4593] to-[#0E3F82] hover:from-[#0E3F82] hover:to-[#0A2F66] text-white border border-transparent shadow-sm",
};

interface ActionDropdownProps {
  label: string;
  icon?: ReactNode;
  items: ActionDropdownEntry[];
  busy?: boolean;
  disabled?: boolean;
  align?: "left" | "right";
  menuWidthClass?: string;
  variant?: ActionDropdownVariant;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Menu dropdown standar untuk mengelompokkan aksi sekunder (Impor, Ekspor, Cetak Massal, Template)
 * agar header halaman tetap ringkas (maksimal 2 kontrol).
 */
export function ActionDropdown({
  label,
  icon,
  items,
  busy = false,
  disabled = false,
  align = "right",
  menuWidthClass = "w-64",
  variant = "secondary",
  size = "md",
  className = "",
}: ActionDropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const sizeClass = size === "sm" ? "h-8 px-3 text-xs" : "h-10 sm:h-9 px-3.5 text-xs";

  return (
    <div ref={rootRef} className={`relative inline-block shrink-0 ${className}`}>
      <button
        type="button"
        disabled={disabled || busy}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-bold transition-colors whitespace-nowrap shrink-0 disabled:bg-slate-200 disabled:text-slate-500 disabled:border-slate-300 disabled:cursor-not-allowed ${sizeClass} ${TRIGGER_VARIANTS[variant]}`}
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" /> : icon}
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 opacity-75 transition-transform shrink-0 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute ${
            align === "left" ? "left-0" : "right-0"
          } mt-1.5 ${menuWidthClass} rounded-2xl border border-slate-200 bg-white shadow-[0_12px_32px_-8px_rgba(15,23,42,0.16),0_4px_10px_-4px_rgba(14,63,130,0.08)] p-1.5 z-30 text-xs`}
        >
          {items.map((entry, idx) => {
            if (entry.type === "divider") {
              return <div key={entry.key ?? `div-${idx}`} className="my-1 border-t border-slate-100" />;
            }
            if (entry.type === "header") {
              return (
                <div
                  key={entry.key ?? `hdr-${idx}`}
                  className="px-3 pt-1.5 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400"
                >
                  {entry.label}
                </div>
              );
            }
            const toneClass =
              entry.tone === "danger"
                ? "text-rose-700 hover:bg-rose-50 font-semibold"
                : entry.tone === "accent"
                ? "text-[#0E3F82] hover:bg-blue-50 font-bold"
                : "text-wan-ink hover:bg-blue-50/70 hover:text-[#0E3F82] font-semibold";
            return (
              <button
                key={entry.key}
                type="button"
                role="menuitem"
                disabled={entry.disabled || entry.loading}
                onClick={() => {
                  setOpen(false);
                  entry.onClick();
                }}
                className={`w-full px-3 py-2 rounded-xl text-left flex items-start gap-2.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${toneClass}`}
              >
                <span className="mt-0.5 shrink-0">
                  {entry.loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : entry.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug">{entry.label}</span>
                  {entry.description && (
                    <span className="block text-[11px] font-normal text-wan-slate mt-0.5 leading-snug">
                      {entry.description}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
