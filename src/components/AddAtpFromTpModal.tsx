import { useEffect, useMemo, useState } from "react";
import { BookOpenCheck, CheckCircle2, Sparkles } from "lucide-react";
import { getSemesterMonthsList } from "../api/atpApi";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpStatus,
  AtpTpItem,
  AtpUpdateInput,
  ClassGroup,
  Subject,
} from "../types";
import { generateAtpPlan } from "../utils/atpGenerator";
import {
  findBestPedomanTpMatch,
  loadPedomanSubject,
  mapSubjectToPedomanCode,
  resolveSdPhase,
  type PedomanSubjectData,
} from "../utils/pedomanData";
import { useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

interface AddAtpFromTpModalProps {
  open: boolean;
  busy: boolean;
  availableTps: AtpTpItem[];
  allTpItems: AtpTpItem[];
  existingAtpCount: number;
  subject: Subject | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  calendarEvents: AcademicCalendarEvent[];
  onSave: (input: AtpUpdateInput) => Promise<void>;
  onBulkGenerate?: () => void;
  onClose: () => void;
}

export function AddAtpFromTpModal({
  open,
  busy,
  availableTps,
  allTpItems,
  existingAtpCount,
  subject,
  activeYear,
  activeClass,
  calendarEvents,
  onSave,
  onBulkGenerate,
  onClose,
}: AddAtpFromTpModalProps) {
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(activeClass?.school_id);
  const semester = activeYear?.semester === 2 ? 2 : 1;
  const semesterMonths = useMemo(() => getSemesterMonthsList(semester), [semester]);

  const [selectedTpId, setSelectedTpId] = useState("");
  const [pedoman, setPedoman] = useState<PedomanSubjectData | null>(null);
  const [scope, setScope] = useState("");
  const [tax, setTax] = useState("");
  const [jp, setJp] = useState("");
  const [month, setMonth] = useState("");
  const [week, setWeek] = useState("");
  const [kktp, setKktp] = useState("");
  const [status, setStatus] = useState<AtpStatus>("PLANNED");

  const phase = useMemo(
    () => resolveSdPhase(activeClass?.grade_label, activeClass?.grade_level_id),
    [activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const gradeNum = useMemo(() => {
    const m = String(activeClass?.grade_label ?? activeClass?.name ?? "").match(/[1-6]/);
    return m ? Number(m[0]) : null;
  }, [activeClass?.grade_label, activeClass?.name]);

  const selectedTp = useMemo(
    () => availableTps.find((t) => t.id === selectedTpId) ?? availableTps[0] ?? null,
    [availableTps, selectedTpId]
  );

  // Load official subject guide once per subject
  useEffect(() => {
    if (!open || !subject) return;
    let active = true;
    const code = mapSubjectToPedomanCode(subject);
    void loadPedomanSubject(code).then((data) => {
      if (active) setPedoman(data);
    });
    return () => {
      active = false;
    };
  }, [open, subject?.id]);

  // Default to first TP without ATP row when modal opens
  useEffect(() => {
    if (!open) return;
    if (availableTps.length > 0) {
      setSelectedTpId((prev) =>
        availableTps.some((t) => t.id === prev) ? prev : availableTps[0].id
      );
    } else {
      setSelectedTpId("");
    }
  }, [open, availableTps]);

  const pedomanMatch = useMemo(() => {
    if (!selectedTp || !pedoman) return null;
    return findBestPedomanTpMatch({
      pedoman,
      phase,
      tpDescription: selectedTp.description,
      gradeHint: gradeNum,
    });
  }, [selectedTp, pedoman, phase, gradeNum]);

  // Compute smart ATP recommendation from official guide & calendar
  const suggestedRow = useMemo(() => {
    if (!selectedTp) return null;
    const plan = generateAtpPlan({
      items: allTpItems,
      subject,
      activeYear,
      activeClass,
      calendarEvents,
      schoolDaysPerWeek,
      mode: "overwrite_all",
    });
    return plan.rows.find((r) => r.tp.id === selectedTp.id)?.after ?? null;
  }, [selectedTp, allTpItems, subject, activeYear, activeClass, calendarEvents, schoolDaysPerWeek]);

  // Auto-populate form fields when selected TP or suggestion changes
  useEffect(() => {
    if (!open || !selectedTp || !suggestedRow) return;
    setScope(suggestedRow.material_scope || "");
    setTax(suggestedRow.taxonomy_level || "C2 Memahami");
    setJp(String(suggestedRow.jp_allocation || 2));
    setMonth(String(suggestedRow.planned_month || ""));
    setWeek(String(suggestedRow.planned_week || ""));
    setKktp(suggestedRow.kktp_criteria || "");
    setStatus("PLANNED");
  }, [open, selectedTp?.id, suggestedRow]);

  if (!open) return null;

  async function handleSubmit() {
    if (!selectedTp) return;
    await onSave({
      id: selectedTp.id,
      atp_order: pedomanMatch?.sample.order || existingAtpCount + 1,
      material_scope: scope.trim() || null,
      taxonomy_level: tax.trim() || null,
      jp_allocation: jp.trim() ? Number(jp) : null,
      planned_month: month ? Number(month) : null,
      planned_week: week ? Number(week) : null,
      kktp_criteria: kktp.trim() || null,
      status,
    });
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      busy={busy}
      maxWidthClass="max-w-2xl"
      title={`Susun ATP dari TP — ${subject?.name ?? "Mata Pelajaran"}`}
      subtitle="Pilih TP induk terlebih dahulu, lalu tinjau rancangan ATP sesuai pedoman mata pelajaran"
    >
      <div className="space-y-3.5 text-xs">
        {availableTps.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            Seluruh TP aktif pada mata pelajaran ini sudah memiliki jadwal ATP.
          </div>
        ) : (
          <>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">
                1. Pilih TP Induk ({availableTps.length} belum memiliki ATP)
              </label>
              <select
                value={selectedTp?.id ?? ""}
                onChange={(e) => setSelectedTpId(e.target.value)}
                className="w-full h-10 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-semibold focus:outline-none focus:border-[#0F766E]"
              >
                {availableTps.map((tp) => (
                  <option key={tp.id} value={tp.id}>
                    {tp.tp_code} — {tp.description.slice(0, 95)}
                    {tp.description.length > 95 ? "..." : ""}
                  </option>
                ))}
              </select>
            </div>

            {selectedTp && (
              <div className="rounded-lg border border-[#2DD4BF]/70 bg-[#F0FDFA] p-3 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <BookOpenCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                  <span className="font-bold text-[#0A0E16]">
                    {selectedTp.cp_code ? `CP ${selectedTp.cp_code}` : "CP Terkait"}
                    {selectedTp.cp_element ? ` · ${selectedTp.cp_element}` : ""}
                  </span>
                  <span className="text-slate-400">→</span>
                  <span className="font-bold text-[#0F766E]">TP {selectedTp.tp_code}</span>
                </div>
                <p className="text-xs text-[#0A0E16] leading-relaxed">{selectedTp.description}</p>

                {pedomanMatch ? (
                  <div className="pt-1.5 border-t border-[#2DD4BF]/40 flex flex-wrap items-center gap-1.5 text-[11px] text-[#0F766E]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-semibold">
                      Cocok dengan Panduan Resmi · Urutan #{pedomanMatch.sample.order} · Kelas{" "}
                      {pedomanMatch.sample.gradeHint} Smt {pedomanMatch.sample.semester}
                    </span>
                    <span className="text-slate-500">({pedomanMatch.regulationLabel})</span>
                  </div>
                ) : (
                  <div className="pt-1.5 border-t border-[#2DD4BF]/40 flex items-center gap-1.5 text-[11px] text-slate-600">
                    <Sparkles className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                    <span>
                      Rancangan ATP diisi otomatis dari TP, kalender efektif, dan standar JP
                      Permendikdasmen 13/2025.
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <div className="font-semibold text-wan-ink">
                2. Tinjau &amp; Sesuaikan Rincian ATP
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">Lingkup Materi</label>
                <input
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className="h-9 w-full rounded-lg border border-wan-line px-2.5"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Alokasi JP</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={jp}
                    onChange={(e) => setJp(e.target.value)}
                    className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Bulan Target</label>
                  <select
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="h-9 w-full rounded-lg border border-wan-line px-2"
                  >
                    <option value="">-- Pilih --</option>
                    {semesterMonths.map((m) => (
                      <option key={m.month} value={String(m.month)}>
                        {m.label} ({m.month})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Minggu Ke-</label>
                  <select
                    value={week}
                    onChange={(e) => setWeek(e.target.value)}
                    className="h-9 w-full rounded-lg border border-wan-line px-2"
                  >
                    <option value="">-- Pilih --</option>
                    {[1, 2, 3, 4, 5].map((w) => (
                      <option key={w} value={String(w)}>
                        Minggu ke-{w}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Level Kognitif</label>
                  <input
                    value={tax}
                    onChange={(e) => setTax(e.target.value)}
                    className="h-9 w-full rounded-lg border border-wan-line px-2.5"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AtpStatus)}
                    className="h-9 w-full rounded-lg border border-wan-line px-2"
                  >
                    <option value="PLANNED">Terjadwal</option>
                    <option value="IN_PROGRESS">Berjalan</option>
                    <option value="COMPLETED">Selesai</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-600 mb-1">
                  KKTP / Kriteria Ketercapaian
                </label>
                <textarea
                  rows={2}
                  value={kktp}
                  onChange={(e) => setKktp(e.target.value)}
                  className="w-full rounded-lg border border-wan-line p-2.5"
                />
              </div>
            </div>
          </>
        )}

        <div className="pt-2.5 border-t border-wan-line flex flex-wrap items-center justify-between gap-2">
          <div>
            {onBulkGenerate && allTpItems.length > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={onBulkGenerate}
                className="h-9 px-3 rounded-lg border border-[#0F766E] bg-white hover:bg-[#CCFBF1] text-[#0F766E] text-xs font-semibold"
              >
                Susun Semua Sekaligus
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold"
            >
              Batal
            </button>
            {availableTps.length > 0 && (
              <LoadingButton
                type="button"
                loading={busy}
                onClick={() => void handleSubmit()}
                className="h-9 px-4 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold"
              >
                Simpan ATP
              </LoadingButton>
            )}
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
