import { useMemo, useState } from "react";
import { CheckCircle2, Sparkles } from "lucide-react";
import { getMonthShortLabel } from "../api/atpApi";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpTpItem,
  AtpUpdateInput,
  ClassGroup,
  Subject,
} from "../types";
import { generateAtpPlan, type AtpGenerateMode } from "../utils/atpGenerator";
import { getRecommendedWeeklyJp } from "../utils/kurikulumJp";
import { useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

export function AtpAutoGenerateModal({
  open,
  busy,
  items,
  subject,
  activeYear,
  activeClass,
  calendarEvents,
  onConfirm,
  onPullFromGuide,
  onClose,
}: {
  open: boolean;
  busy: boolean;
  items: AtpTpItem[];
  subject: Subject | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  calendarEvents: AcademicCalendarEvent[];
  onConfirm: (updates: AtpUpdateInput[]) => void;
  onPullFromGuide?: () => void;
  onClose: () => void;
}) {
  const recommended = useMemo(
    () =>
      getRecommendedWeeklyJp({
        subject,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
      }),
    [subject, activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const [mode, setMode] = useState<AtpGenerateMode>("fill_empty");
  const [weeklyJpText, setWeeklyJpText] = useState("");
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(activeClass?.school_id);

  const customWeeklyJp = weeklyJpText.trim() ? Number(weeklyJpText) : recommended.jpPerWeek;

  const plan = useMemo(
    () =>
      generateAtpPlan({
        items,
        subject,
        activeYear,
        activeClass,
        calendarEvents,
        schoolDaysPerWeek,
        mode,
        customWeeklyJp: Number.isFinite(customWeeklyJp) && customWeeklyJp > 0 ? customWeeklyJp : recommended.jpPerWeek,
      }),
    [items, subject, activeYear, activeClass, calendarEvents, schoolDaysPerWeek, mode, customWeeklyJp, recommended.jpPerWeek]
  );

  if (!open) return null;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      busy={busy}
      maxWidthClass="max-w-5xl"
      title={`Generate ATP Otomatis — ${subject?.name ?? "Mata Pelajaran"}`}
      subtitle="Pratinjau penyusunan urutan C1→C6, lingkup materi, alokasi JP, jadwal efektif, dan draf KKTP"
    >
      <div className="space-y-3.5 text-xs">
        {/* Ringkasan acuan regulasi & kalender */}
        <div className="rounded-lg border border-[#2DD4BF] bg-[#CCFBF1]/55 p-3 space-y-1.5 text-[#0A0E16]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <Sparkles className="w-4 h-4 text-[#0F766E] shrink-0" />
              <span>
                Acuan: {plan.summary.weeklyJp} JP/minggu × {plan.summary.effectiveWeeks} minggu ={" "}
                {plan.summary.totalJp} JP
              </span>
            </div>
            <span className="text-[11px] font-semibold text-[#0F766E]">
              {plan.summary.weeksSource === "calendar"
                ? "Sumber: Kalender Pendidikan Sekolah"
                : "Sumber: Asumsi Standar Kurikulum"}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] text-[#3A4657] leading-snug">
              {recommended.note} · {plan.summary.regulationLabel}
            </div>
            {onPullFromGuide && (
              <button
                type="button"
                onClick={onPullFromGuide}
                className="h-8 px-2.5 rounded-lg border border-[#0F766E] bg-white hover:bg-[#CCFBF1] text-[#0F766E] text-[11px] font-bold shrink-0"
              >
                Tambah dari Panduan
              </button>
            )}
          </div>
        </div>

        {/* Kontrol Mode & JP */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-wan-mist border border-wan-line rounded-lg p-3">
          <div className="md:col-span-2 space-y-1.5">
            <div className="font-semibold text-wan-ink">Mode Penyusunan:</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <label className="flex items-start gap-2 rounded-lg border border-wan-line bg-white px-3 py-2 cursor-pointer flex-1">
                <input
                  type="radio"
                  name="atpGenMode"
                  checked={mode === "fill_empty"}
                  onChange={() => setMode("fill_empty")}
                  className="mt-0.5"
                />
                <span>
                  <strong className="block text-wan-ink">Isi yang Kosong</strong>
                  <span className="text-[11px] text-slate-600">Aman — pertahankan edit manual guru.</span>
                </span>
              </label>
              <label className="flex items-start gap-2 rounded-lg border border-wan-line bg-white px-3 py-2 cursor-pointer flex-1">
                <input
                  type="radio"
                  name="atpGenMode"
                  checked={mode === "overwrite_all"}
                  onChange={() => setMode("overwrite_all")}
                  className="mt-0.5"
                />
                <span>
                  <strong className="block text-wan-ink">Susun Ulang Semua</strong>
                  <span className="text-[11px] text-slate-600">Urutkan ulang C1→C6 &amp; bagi JP rata.</span>
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block font-semibold text-wan-ink">JP per Minggu:</label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={20}
                value={weeklyJpText || String(recommended.jpPerWeek)}
                onChange={(e) => setWeeklyJpText(e.target.value)}
                className="h-9 w-24 rounded-lg border border-wan-line bg-white px-2.5 font-mono font-bold text-wan-ink"
              />
              {weeklyJpText.trim() && Number(weeklyJpText) !== recommended.jpPerWeek && (
                <button
                  type="button"
                  onClick={() => setWeeklyJpText("")}
                  className="h-9 px-3 rounded-lg border border-[#0F766E] bg-white hover:bg-[#CCFBF1] text-[#0F766E] text-xs font-bold whitespace-nowrap"
                >
                  Pakai Rekomendasi
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tabel Pratinjau */}
        <div className="border border-wan-line rounded-lg overflow-x-auto max-h-[340px]">
          <table className="w-full text-xs border-collapse min-w-[740px]">
            <thead className="bg-[#0A0E16] text-white sticky top-0">
              <tr>
                <th className="px-2 py-2 text-center w-12">No</th>
                <th className="px-2 py-2 text-center w-20">Kode TP</th>
                <th className="px-2.5 py-2 text-left">Lingkup Materi &amp; Draf KKTP</th>
                <th className="px-2 py-2 text-center w-24">Level</th>
                <th className="px-2 py-2 text-center w-14">JP</th>
                <th className="px-2 py-2 text-center w-24">Jadwal</th>
                <th className="px-2 py-2 text-center w-20">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {plan.rows.map((r) => (
                <tr key={r.tp.id} className={r.hasChanges ? "bg-[#CCFBF1]/25" : "bg-white"}>
                  <td className="px-2 py-2 text-center font-mono font-bold">
                    {r.after.atp_order}
                  </td>
                  <td className="px-2 py-2 text-center font-mono font-bold">{r.tp.tp_code}</td>
                  <td className="px-2.5 py-2 align-top">
                    <div className="font-semibold text-wan-ink">{r.after.material_scope}</div>
                    <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      KKTP: {r.after.kktp_criteria}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-center text-[11px]">{r.after.taxonomy_level}</td>
                  <td className="px-2 py-2 text-center font-mono font-bold tabular-nums">
                    {r.after.jp_allocation}
                  </td>
                  <td className="px-2 py-2 text-center font-mono text-[11px]">
                    {getMonthShortLabel(r.after.planned_month)} M{r.after.planned_week}
                  </td>
                  <td className="px-2 py-2 text-center">
                    {r.hasChanges ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#0F766E] text-white text-[10px] font-bold">
                        Berubah
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Tetap</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-wan-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-[11px] text-slate-600">
            <strong>{plan.summary.changedCount}</strong> dari {plan.summary.totalTp} TP akan
            diperbarui.
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="h-10 sm:h-9 px-3.5 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold"
            >
              Batal
            </button>
            <LoadingButton
              loading={busy}
              disabled={plan.updates.length === 0}
              onClick={() => onConfirm(plan.updates)}
              className="h-10 sm:h-9 px-4 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5 disabled:bg-slate-200 disabled:text-slate-500"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Terapkan ATP</span>
            </LoadingButton>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
