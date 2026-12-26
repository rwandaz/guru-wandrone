import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { getMonthShortLabel, getSemesterMonthsList } from "../api/atpApi";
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
import { getRecommendedWeeklyJp } from "../utils/kurikulumJp";
import {
  findMatchingPedomanAtps,
  loadPedomanSubject,
  mapSubjectToPedomanCode,
  resolveSdPhase,
  type PedomanSubjectData,
} from "../utils/pedomanData";
import { useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import { LoadingButton } from "./LoadingButton";

interface DraftAtpItem {
  tp: AtpTpItem;
  selected: boolean;
  atp_order: number;
  material_scope: string;
  taxonomy_level: string;
  jp_allocation: number;
  planned_month: number;
  planned_week: number;
  kktp_criteria: string;
  status: AtpStatus;
  source_type: "pedoman" | "developer" | "manual";
  matchedOrder?: number | null;
  matchedGrade?: number | null;
  matchedSemester?: number | null;
  regulationLabel?: string | null;
}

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
  onSaveBatch: (inputs: AtpUpdateInput[]) => Promise<void>;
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
  onSaveBatch,
  onClose,
}: AddAtpFromTpModalProps) {
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(activeClass?.school_id);
  const semester = activeYear?.semester === 2 ? 2 : 1;
  const semesterMonths = useMemo(() => getSemesterMonthsList(semester), [semester]);

  const recommended = useMemo(
    () =>
      getRecommendedWeeklyJp({
        subject,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
      }),
    [subject, activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const phase = useMemo(
    () => resolveSdPhase(activeClass?.grade_label, activeClass?.grade_level_id),
    [activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const gradeNum = useMemo(() => {
    const m = String(activeClass?.grade_label ?? activeClass?.name ?? "").match(/[1-6]/);
    return m ? Number(m[0]) : null;
  }, [activeClass?.grade_label, activeClass?.name]);

  const [stepPage, setStepPage] = useState<1 | 2>(1);
  const [pedoman, setPedoman] = useState<PedomanSubjectData | null>(null);
  const [pickedTpIds, setPickedTpIds] = useState<string[]>([]);
  const [focusedTpId, setFocusedTpId] = useState<string>("");
  const [weeklyJpText, setWeeklyJpText] = useState("");
  const [drafts, setDrafts] = useState<DraftAtpItem[]>([]);

  // Reset modal when opened
  useEffect(() => {
    if (!open) return;
    setStepPage(1);
    const ids = availableTps.map((t) => t.id);
    setPickedTpIds(ids);
    setFocusedTpId(ids[0] ?? "");
    setWeeklyJpText("");
    setDrafts([]);
  }, [open, availableTps]);

  // Load official subject guide JSON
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

  const focusedTp = useMemo(
    () =>
      availableTps.find((t) => t.id === focusedTpId) ??
      availableTps[0] ??
      null,
    [availableTps, focusedTpId]
  );

  const focusedMatches = useMemo(() => {
    if (!focusedTp || !pedoman) return [];
    return findMatchingPedomanAtps({
      pedoman,
      phase,
      tpDescription: focusedTp.description,
      gradeHint: gradeNum,
      minScore: 0.22,
      limit: 6,
    });
  }, [focusedTp, pedoman, phase, gradeNum]);

  if (!open) return null;

  const customWeeklyJp = weeklyJpText.trim()
    ? Number(weeklyJpText)
    : recommended.jpPerWeek;

  function togglePickTp(id: string) {
    setPickedTpIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleBuildPreview() {
    const picked = availableTps.filter((t) => pickedTpIds.includes(t.id));
    if (picked.length === 0) return;

    const plan = generateAtpPlan({
      items: allTpItems,
      subject,
      activeYear,
      activeClass,
      calendarEvents,
      schoolDaysPerWeek,
      mode: "overwrite_all",
      customWeeklyJp:
        Number.isFinite(customWeeklyJp) && customWeeklyJp > 0
          ? customWeeklyJp
          : recommended.jpPerWeek,
    });

    const byTp = new Map(plan.rows.map((r) => [r.tp.id, r.after]));
    const nextDrafts: DraftAtpItem[] = [];
    let seq = existingAtpCount;

    for (const tp of picked) {
      const sug = byTp.get(tp.id);
      const matches = pedoman
        ? findMatchingPedomanAtps({
            pedoman,
            phase,
            tpDescription: tp.description,
            gradeHint: gradeNum,
            minScore: 0.25,
            limit: 4,
          })
        : [];

      if (matches.length > 0) {
        const perMatchJp = Math.max(
          2,
          Math.round((sug?.jp_allocation || matches.length * 2) / matches.length)
        );
        matches.forEach((match, mIdx) => {
          seq += 1;
          nextDrafts.push({
            tp,
            selected: true,
            atp_order: match.sample.order || seq,
            material_scope: match.sample.shortText || match.sample.text,
            taxonomy_level: sug?.taxonomy_level || "C2 Memahami",
            jp_allocation: perMatchJp,
            planned_month: sug?.planned_month || semesterMonths[0]?.month || 7,
            planned_week: Math.min(5, (sug?.planned_week || 1) + mIdx),
            kktp_criteria: `Peserta didik mampu ${match.sample.text.toLowerCase()} dengan tepat melalui kegiatan pembelajaran terbimbing maupun mandiri.`,
            status: "PLANNED",
            source_type: "pedoman",
            matchedOrder: match.sample.order,
            matchedGrade: match.sample.gradeHint,
            matchedSemester: match.sample.semester,
            regulationLabel: match.regulationLabel,
          });
        });
      } else {
        seq += 1;
        nextDrafts.push({
          tp,
          selected: true,
          atp_order: sug?.atp_order ?? seq,
          material_scope: sug?.material_scope || tp.description,
          taxonomy_level: sug?.taxonomy_level || "C2 Memahami",
          jp_allocation: sug?.jp_allocation || 2,
          planned_month: sug?.planned_month || semesterMonths[0]?.month || 7,
          planned_week: sug?.planned_week || 1,
          kktp_criteria: sug?.kktp_criteria || "",
          status: "PLANNED",
          source_type: "developer",
          matchedOrder: null,
          matchedGrade: null,
          matchedSemester: null,
          regulationLabel: null,
        });
      }
    }

    nextDrafts.sort((a, b) => a.atp_order - b.atp_order);
    setDrafts(nextDrafts);
    setStepPage(2);
  }

  function updateDraft(idx: number, patch: Partial<DraftAtpItem>) {
    setDrafts((prev) =>
      prev.map((d, i) => (i === idx ? { ...d, ...patch } : d))
    );
  }

  const selectedDrafts = drafts.filter((d) => d.selected);

  async function handleSave() {
    if (selectedDrafts.length === 0) return;
    await onSaveBatch(
      selectedDrafts.map((d, idx) => ({
        id: d.tp.id,
        atp_code: `ATP.${d.tp.tp_code.replace(/^TP\./i, "")}.${idx + 1}`,
        source_type: d.source_type,
        atp_order: d.atp_order || existingAtpCount + idx + 1,
        material_scope: d.material_scope.trim() || null,
        taxonomy_level: d.taxonomy_level.trim() || null,
        jp_allocation: d.jp_allocation > 0 ? d.jp_allocation : null,
        planned_month: d.planned_month > 0 ? d.planned_month : null,
        planned_week: d.planned_week > 0 ? d.planned_week : null,
        kktp_criteria: d.kktp_criteria.trim() || null,
        status: d.status,
      }))
    );
  }

  return (
    <div className="bg-white rounded-xl border border-wan-line shadow-sm p-4 sm:p-5 space-y-4 text-xs">
      {/* Header Inline Full-Width (Mirrors TpGeneratorPanel) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-wan-line">
        <div className="min-w-0">
          <h3 className="font-display font-bold text-base sm:text-lg text-[#0A0E16] leading-tight">
            Susun ATP dari TP — {subject?.name ?? "Mata Pelajaran"}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelas {activeClass?.name ?? "-"} · Fase {phase} · Alur 2 tahap seperti penyusunan TP dari CP
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onClose}
          className="h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Daftar ATP</span>
        </button>
      </div>

      <div className="space-y-4">
        {/* 2-Step Indicator (Mirrors TpGeneratorPanel) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setStepPage(1)}
            className={`h-10 px-3 rounded-lg border text-left flex items-center gap-2 transition-colors ${
              stepPage === 1
                ? "bg-[#0A0E16] border-[#0A0E16] text-white"
                : "bg-white border-wan-line text-slate-600 hover:border-[#0F766E]"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                stepPage === 1 ? "bg-[#2DD4BF] text-[#0A0E16]" : "bg-slate-200 text-slate-700"
              }`}
            >
              1
            </span>
            <span className="font-bold truncate">Tahap 1: Pilih TP Asal &amp; Pengaturan</span>
          </button>

          <button
            type="button"
            disabled={drafts.length === 0}
            onClick={() => setStepPage(2)}
            className={`h-10 px-3 rounded-lg border text-left flex items-center gap-2 transition-colors disabled:opacity-50 ${
              stepPage === 2
                ? "bg-[#0A0E16] border-[#0A0E16] text-white"
                : "bg-white border-wan-line text-slate-600 hover:border-[#0F766E]"
            }`}
          >
            <span
              className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                stepPage === 2 ? "bg-[#2DD4BF] text-[#0A0E16]" : "bg-slate-200 text-slate-700"
              }`}
            >
              2
            </span>
            <span className="font-bold truncate">Tahap 2: Pratinjau TP &amp; Hasil Susunan ATP</span>
          </button>
        </div>

        {/* Empty State */}
        {availableTps.length === 0 ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-emerald-900 text-center space-y-1">
            <div className="font-bold text-sm">Semua TP Sudah Memiliki ATP</div>
            <p className="text-xs">
              Seluruh TP aktif pada mata pelajaran ini telah disusun ke tabel ATP.
            </p>
          </div>
        ) : stepPage === 1 ? (
          /* ==================== TAHAP 1: PILIH TP & PENGATURAN ==================== */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left: TP Checklist */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-wan-ink">
                  Pilih TP Induk ({pickedTpIds.length}/{availableTps.length} terpilih)
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPickedTpIds(
                      pickedTpIds.length === availableTps.length
                        ? []
                        : availableTps.map((t) => t.id)
                    )
                  }
                  className="h-8 px-2.5 rounded-lg border border-wan-line bg-white hover:border-[#0F766E] text-[11px] font-semibold"
                >
                  {pickedTpIds.length === availableTps.length ? "Kosongkan" : "Pilih Semua"}
                </button>
              </div>

              <div className="max-h-[480px] overflow-y-auto space-y-2 pr-1">
                {availableTps.map((tp) => {
                  const checked = pickedTpIds.includes(tp.id);
                  const focused = focusedTp?.id === tp.id;
                  const matchCount = pedoman
                    ? findMatchingPedomanAtps({
                        pedoman,
                        phase,
                        tpDescription: tp.description,
                        gradeHint: gradeNum,
                        minScore: 0.25,
                        limit: 4,
                      }).length
                    : 0;
                  return (
                    <div
                      key={tp.id}
                      onClick={() => setFocusedTpId(tp.id)}
                      className={`rounded-lg border p-3 cursor-pointer transition-colors flex items-start gap-2.5 ${
                        focused
                          ? "border-[#0F766E] bg-[#F0FDFA]"
                          : "border-wan-line bg-white hover:border-slate-300"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => togglePickTp(tp.id)}
                        className="mt-0.5 w-4 h-4 rounded accent-[#0F766E] shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-[#0A0E16] text-[#2DD4BF] font-mono font-bold text-[10px]">
                            {tp.tp_code}
                          </span>
                          {(tp.cp_code || tp.cp_element) && (
                            <span className="text-[10px] font-semibold text-slate-500 truncate">
                              dari CP {tp.cp_code || ""}
                              {tp.cp_element ? ` · ${tp.cp_element}` : ""}
                            </span>
                          )}
                          {matchCount > 0 ? (
                            <span className="px-1.5 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] text-[10px] font-bold">
                              {matchCount} ATP Panduan
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                              Rekomendasi Pengembang
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#0A0E16] leading-snug">{tp.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Focused TP Preview & Settings */}
            <div className="lg:col-span-5 space-y-3">
              <div className="rounded-lg border border-wan-line bg-slate-50 p-3.5 space-y-2.5">
                <div className="font-bold text-wan-ink flex items-center gap-1.5">
                  <BookOpenCheck className="w-4 h-4 text-[#0F766E]" />
                  <span>Pratinjau TP Asal &amp; Acuan Panduan</span>
                </div>

                {focusedTp ? (
                  <div className="space-y-2">
                    <div className="rounded-lg bg-white border border-wan-line p-2.5 space-y-1">
                      <div className="text-[10px] font-bold text-[#0F766E]">
                        {focusedTp.cp_code ? `CP ${focusedTp.cp_code}` : "CP Terkait"}
                        {focusedTp.cp_element ? ` · ${focusedTp.cp_element}` : ""} → TP{" "}
                        {focusedTp.tp_code}
                      </div>
                      <p className="text-xs text-[#0A0E16] leading-relaxed">
                        {focusedTp.description}
                      </p>
                    </div>

                    {focusedMatches.length > 0 ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F766E]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Ditemukan {focusedMatches.length} ATP Panduan Resmi dari TP ini:
                          </span>
                        </div>
                        <div className="max-h-48 overflow-y-auto space-y-1.5 pr-0.5">
                          {focusedMatches.map((m) => (
                            <div
                              key={`${m.sample.order}-${m.sample.gradeHint}`}
                              className="rounded-lg bg-[#CCFBF1]/50 border border-[#2DD4BF]/80 p-2 text-[11px] text-[#0A0E16] space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2 font-bold text-[#0F766E]">
                                <span>Urutan #{m.sample.order} · Kelas {m.sample.gradeHint} Smt {m.sample.semester}</span>
                                <span>{Math.round(m.score * 100)}%</span>
                              </div>
                              <div className="text-slate-700 leading-snug">{m.sample.text}</div>
                            </div>
                          ))}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 truncate">
                          Sumber PDF: {focusedMatches[0].sourceFile}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900 flex items-start gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                        <span>
                          Belum ada contoh tabel di PDF resmi untuk fase/TP ini — sistem akan membuatkan
                          rancangan bertag <strong>Rekomendasi Pengembang</strong> dari teks TP, kalender
                          efektif, dan standar JP Permendikdasmen 13/2025.
                        </span>
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="rounded-lg border border-wan-line bg-white p-3.5 space-y-2">
                <div className="font-bold text-wan-ink">Pengaturan JP per Minggu</div>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={weeklyJpText}
                  onChange={(e) => setWeeklyJpText(e.target.value)}
                  placeholder={`Rekomendasi: ${recommended.jpPerWeek} JP/minggu`}
                  className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono text-xs"
                />
                <div className="text-[11px] text-slate-500 leading-snug">
                  {recommended.note}. Kosongkan untuk memakai rekomendasi resmi.
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ==================== TAHAP 2: PRATINJAU & EDIT HASIL ATP ==================== */
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                Terpilih <strong className="text-[#0A0E16]">{selectedDrafts.length}</strong> dari{" "}
                {drafts.length} baris ATP siap disimpan ke tabel <strong>ATP</strong>.
              </div>
              <button
                type="button"
                onClick={() => {
                  const selectAll = selectedDrafts.length !== drafts.length;
                  setDrafts((prev) => prev.map((d) => ({ ...d, selected: selectAll })));
                }}
                className="h-8 px-2.5 rounded-lg border border-wan-line bg-white hover:border-[#0F766E] text-[11px] font-semibold"
              >
                {selectedDrafts.length === drafts.length ? "Kosongkan" : "Pilih Semua"}
              </button>
            </div>

            <div className="max-h-[540px] overflow-y-auto space-y-2.5 pr-1">
              {drafts.map((d, dIdx) => (
                <div
                  key={`${d.tp.id}-${dIdx}`}
                  className={`rounded-lg border p-3 space-y-2.5 ${
                    d.selected ? "border-[#0F766E] bg-white" : "border-slate-200 bg-slate-50 opacity-75"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={d.selected}
                      onChange={() => updateDraft(dIdx, { selected: !d.selected })}
                      className="mt-0.5 w-4 h-4 rounded accent-[#0F766E] shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-[#0A0E16] text-[#2DD4BF] font-mono font-bold text-[10px]">
                          #{d.atp_order} · {d.tp.tp_code}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {d.taxonomy_level}
                        </span>
                        {d.source_type === "pedoman" ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] text-[10px] font-bold">
                            Panduan Resmi{d.matchedOrder ? ` #${d.matchedOrder}` : ""}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                            Rekomendasi Pengembang
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-snug">
                        {d.tp.description}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pl-6">
                    <div className="sm:col-span-5">
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Lingkup Materi
                      </label>
                      <input
                        value={d.material_scope}
                        onChange={(e) =>
                          updateDraft(dIdx, { material_scope: e.target.value })
                        }
                        className="h-8 w-full rounded border border-wan-line px-2 text-[11px]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        JP
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={d.jp_allocation}
                        onChange={(e) =>
                          updateDraft(dIdx, {
                            jp_allocation: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="h-8 w-full rounded border border-wan-line px-2 font-mono text-[11px]"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Bulan
                      </label>
                      <select
                        value={d.planned_month}
                        onChange={(e) =>
                          updateDraft(dIdx, { planned_month: Number(e.target.value) })
                        }
                        className="h-8 w-full rounded border border-wan-line px-1.5 text-[11px]"
                      >
                        {semesterMonths.map((m) => (
                          <option key={m.month} value={m.month}>
                            {getMonthShortLabel(m.month)} ({m.month})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        Minggu
                      </label>
                      <select
                        value={d.planned_week}
                        onChange={(e) =>
                          updateDraft(dIdx, { planned_week: Number(e.target.value) })
                        }
                        className="h-8 w-full rounded border border-wan-line px-1.5 text-[11px]"
                      >
                        {[1, 2, 3, 4, 5].map((w) => (
                          <option key={w} value={w}>
                            M{w}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-12">
                      <label className="text-[10px] font-semibold text-slate-500 block mb-0.5">
                        KKTP / Kriteria Ketercapaian
                      </label>
                      <input
                        value={d.kktp_criteria}
                        onChange={(e) =>
                          updateDraft(dIdx, { kktp_criteria: e.target.value })
                        }
                        className="h-8 w-full rounded border border-wan-line px-2 text-[11px]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-2.5 border-t border-wan-line flex flex-wrap items-center justify-between gap-2">
          <div>
            {stepPage === 2 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setStepPage(1)}
                className="h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Tahap 1</span>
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

            {availableTps.length > 0 && stepPage === 1 && (
              <button
                type="button"
                disabled={pickedTpIds.length === 0}
                onClick={handleBuildPreview}
                className="h-9 px-4 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>Lanjut Pratinjau ATP</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}

            {stepPage === 2 && (
              <LoadingButton
                type="button"
                loading={busy}
                disabled={selectedDrafts.length === 0}
                onClick={() => void handleSave()}
                className="h-9 px-4 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold"
              >
                Simpan ATP
              </LoadingButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
