import type { ReactNode } from "react";

interface PageHeaderCardProps {
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
  tone?: "light" | "dark";
  className?: string;
}

/**
 * Kartu header standar untuk setiap halaman agar ukuran judul, subjudul, badge status,
 * radius, border, dan tata letak tombol kanan seragam di seluruh aplikasi.
 */
export function PageHeaderCard({
  title,
  subtitle,
  icon,
  badges,
  actions,
  tone = "light",
  className = "",
}: PageHeaderCardProps) {
  const isDark = tone === "dark";

  return (
    <div
      className={`rounded-2xl border shadow-[0_4px_24px_rgb(0,0,0,0.04)] px-4 py-3 sm:px-5 flex flex-wrap items-center justify-between gap-2.5 ${
        isDark
          ? "bg-gradient-to-r from-[#0F4593] via-[#0E3F82] to-[#0A2F66] border-blue-900/60 text-white"
          : "bg-white border-slate-200/80 text-wan-ink"
      } ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        {icon && (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
              isDark
                ? "bg-white/15 border border-white/20 text-[#FBBF24]"
                : "bg-gradient-to-br from-[#0F4593] to-[#0E3F82] text-white"
            }`}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`font-display font-extrabold text-sm sm:text-base leading-tight ${
                isDark ? "text-white" : "text-wan-ink"
              }`}
            >
              {title}
            </h3>
            {badges}
          </div>
          {subtitle && (
            <p className={`text-xs mt-0.5 leading-relaxed ${isDark ? "text-blue-100" : "text-wan-slate"}`}>
              {subtitle}
            </p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto justify-start sm:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
}
