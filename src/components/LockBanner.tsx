import { Lock } from "lucide-react";
import type { AcademicYear, PageId } from "../types";

interface LockBannerProps {
  activeYear?: AcademicYear | null;
  subjectLabel?: string;
  onNavigate?: (page: PageId) => void;
  className?: string;
}

/**
 * Banner peringatan standar ketika semester aktif berstatus terkunci (final locked).
 */
export function LockBanner({
  activeYear,
  subjectLabel = "Perubahan data pada menu ini",
  onNavigate,
  className = "",
}: LockBannerProps) {
  return (
    <div
      className={`rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-800 flex flex-wrap items-center justify-between gap-2 font-medium shadow-sm ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <Lock className="w-4 h-4 text-rose-600 shrink-0" />
        <span>
          <strong>Semester Terkunci:</strong> {subjectLabel} dikunci pada{" "}
          {activeYear?.year_label ?? "-"} Semester {activeYear?.semester ?? "-"}. Buka kunci di menu
          Tahun Ajaran bila perlu mengedit.
        </span>
      </div>
      {onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate("academic_years")}
          className="h-7 px-3 rounded-xl bg-white hover:bg-rose-100 border border-rose-300 text-[11px] font-bold text-rose-800 transition-colors whitespace-nowrap shrink-0"
        >
          Buka Tahun Ajaran
        </button>
      )}
    </div>
  );
}
