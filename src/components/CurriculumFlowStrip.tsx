import { ChevronRight } from "lucide-react";
import type { PageId } from "../types";

const FLOW_STEPS: Array<{ id: PageId; label: string; shortLabel: string }> = [
  { id: "cp_tp", label: "CP & TP", shortLabel: "CP/TP" },
  { id: "atp", label: "ATP", shortLabel: "ATP" },
  { id: "prota_promes", label: "Prota & Promes", shortLabel: "Prota" },
  { id: "perangkat_ajar", label: "Perangkat Ajar", shortLabel: "Perangkat" },
  { id: "input_nilai", label: "Olah Nilai", shortLabel: "Nilai" },
];

export function CurriculumFlowStrip({
  current,
  onNavigate,
}: {
  current: PageId;
  onNavigate: (page: PageId) => void;
}) {
  return (
    <nav
      aria-label="Alur Kurikulum Terpadu"
      className="flex items-center gap-1 overflow-x-auto whitespace-nowrap pb-0.5"
    >
      {FLOW_STEPS.map((step, idx) => {
        const active = step.id === current;
        return (
          <div key={step.id} className="inline-flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!active) onNavigate(step.id);
              }}
              aria-current={active ? "step" : undefined}
              className={`h-7 px-3 rounded-full text-[11px] font-bold transition-colors border ${
                active
                  ? "bg-[#0E3F82] border-[#0E3F82] text-white shadow-sm cursor-default"
                  : "bg-white border-slate-200 text-slate-600 hover:border-[#0E3F82] hover:text-[#0E3F82]"
              }`}
            >
              <span className="hidden sm:inline">{step.label}</span>
              <span className="sm:hidden">{step.shortLabel}</span>
            </button>
            {idx < FLOW_STEPS.length - 1 && (
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            )}
          </div>
        );
      })}
    </nav>
  );
}
