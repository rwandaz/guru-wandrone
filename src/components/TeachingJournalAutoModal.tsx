import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckSquare, Sparkles } from "lucide-react";
import { listAtpItems } from "../api/atpApi";
import { bulkSaveTeachingJournals, listLessonSchedules } from "../api/fase3Api";
import {
  listAcademicCalendarEvents,
  listDailyAttendanceRangeSummary,
} from "../api/learningPortalApi";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpTpItem,
  ClassGroup,
  JournalAttendanceSnapshot,
  LessonScheduleItem,
  PageId,
  TeachingJournalItem,
} from "../types";
import {
  addDaysIso,
  getDefaultSemesterDateRange,
  getTodayIsoLocal,
} from "../utils/academicCalendar";
import { formatDateShortId } from "../utils/dateFormat";
import { useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import {
  generateTeachingJournalDrafts,
  mapDraftsToJournalInputs,
  type TeachingJournalDraftRow,
} from "../utils/teachingJournalGenerator";
import { AlertBanner } from "./AlertBanner";
import { DateInputId } from "./DateInputId";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

interface TeachingJournalAutoModalProps {
  open: boolean;
  onClose: () => void;
  schoolId?: string | null;
  activeYear: AcademicYear;
  activeClass: ClassGroup;
  existingJournals: TeachingJournalItem[];
  onSaved: (savedCount: number) => Promise<void> | void;
  onNavigate: (page: PageId) => void;
}

type RangePreset = "today" | "week" | "month" | "semester";

function computePresetRange(
  preset: RangePreset,
  activeYear: AcademicYear
): { start: string; end: string } {
  const today = getTodayIsoLocal();
  const semRange = getDefaultSemesterDateRange(activeYear);

  if (preset === "today") {
    return { start: today, end: today };
  }
  if (preset === "week") {
    const dt = new Date(`${today}T00:00:00`);
    const dow = dt.getDay();
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    const monday = addDaysIso(today, diffToMon);
    return { start: monday, end: addDaysIso(monday, 5) };
  }
  if (preset === "month") {
    const ym = today.slice(0, 7);
    const y = Number(today.slice(0, 4));
    const m = Number(today.slice(5, 7));
    const lastDay = new Date(y, m, 0).getDate();
    return { start: `${ym}-01`, end: `${ym}-${String(lastDay).padStart(2, "0")}` };
  }
  return { start: semRange.startDate, end: semRange.endDate };
}

export function TeachingJournalAutoModal({
  open,
  onClose,
  schoolId,
  activeYear,
  activeClass,
  existingJournals,
  onSaved,
  onNavigate,
}: TeachingJournalAutoModalProps) {
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(schoolId);
  const [preset, setPreset] = useState<RangePreset>("week");
  const [startDate, setStartDate] = useState(() => computePresetRange("week", activeYear).start);
  const [endDate, setEndDate] = useState(() => computePresetRange("week", activeYear).end);

  const [skipHolidays, setSkipHolidays] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [includeAssessmentDays, setIncludeAssessmentDays] = useState(true);
  const [includeDraftReflection, setIncludeDraftReflection] = useState(true);

  const [loadingSources, setLoadingSources] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [schedules, setSchedules] = useState<LessonScheduleItem[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [atpBySubject, setAtpBySubject] = useState<Map<string, AtpTpItem[]>>(new Map());
  const [attendanceByDate, setAttendanceByDate] = useState<
    Map<string, JournalAttendanceSnapshot>
  >(new Map());
  const [rows, setRows] = useState<TeachingJournalDraftRow[]>([]);
  const [meta, setMeta] = useState<{
    skippedHolidayDays: number;
    duplicateCount: number;
    missingAtpSubjects: string[];
  }>({ skippedHolidayDays: 0, duplicateCount: 0, missingAtpSubjects: [] });

  useEffect(() => {
    if (!open) return;
    const r = computePresetRange("week", activeYear);
    setPreset("week");
    setStartDate(r.start);
    setEndDate(r.end);
    setErr(null);
    setRows([]);
  }, [open, activeYear.id]);

  // Muat Jadwal, Kalender, ATP per mapel di jadwal, dan snapshot Absensi rentang tanggal
  useEffect(() => {
    if (!open || !activeYear.id || !activeClass.id) return;
    let cancelled = false;
    setLoadingSources(true);
    setErr(null);

    (async () => {
      try {
        const [schedRes, calRes, attMap] = await Promise.all([
          listLessonSchedules(activeYear.id, activeClass.id),
          listAcademicCalendarEvents(activeYear.id),
          listDailyAttendanceRangeSummary({
            academicYearId: activeYear.id,
            classGroupId: activeClass.id,
            startDate,
            endDate,
          }),
        ]);
        if (cancelled) return;

        const schedItems = schedRes.items ?? [];
        setSchedules(schedItems);
        setCalendarEvents(calRes.events ?? []);
        setAttendanceByDate(attMap);

        const uniqueSubjIds = Array.from(new Set(schedItems.map((s) => s.subject_id)));
        const nextAtpMap = new Map<string, AtpTpItem[]>();
        await Promise.all(
          uniqueSubjIds.map(async (sid) => {
            try {
              const res = await listAtpItems({
                academicYearId: activeYear.id,
                subjectId: sid,
                gradeLevelId: activeClass.grade_level_id ?? null,
              });
              nextAtpMap.set(sid, res.atpRows ?? []);
            } catch {
              nextAtpMap.set(sid, []);
            }
          })
        );
        if (!cancelled) {
          setAtpBySubject(nextAtpMap);
        }
      } catch (e) {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : "Gagal memuat data pendukung jurnal.");
        }
      } finally {
        if (!cancelled) setLoadingSources(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, activeYear.id, activeClass.id, activeClass.grade_level_id, startDate, endDate]);

  // Susun pratinjau draf otomatis tiap kali filter/sumber berubah
  useEffect(() => {
    if (!open || loadingSources) return;
    if (schedules.length === 0 || !startDate || !endDate || startDate > endDate) {
      setRows([]);
      setMeta({ skippedHolidayDays: 0, duplicateCount: 0, missingAtpSubjects: [] });
      return;
    }
    const result = generateTeachingJournalDrafts({
      startDate,
      endDate,
      schedules,
      calendarEvents,
      schoolDaysPerWeek,
      atpBySubject,
      existingJournals,
      attendanceByDate,
      skipHolidays,
      skipDuplicates,
      includeAssessmentDays,
      includeDraftReflection,
    });
    setRows(result.drafts);
    setMeta({
      skippedHolidayDays: result.skippedHolidayDays,
      duplicateCount: result.duplicateCount,
      missingAtpSubjects: result.missingAtpSubjects,
    });
  }, [
    open,
    loadingSources,
    startDate,
    endDate,
    schedules,
    calendarEvents,
    schoolDaysPerWeek,
    atpBySubject,
    existingJournals,
    attendanceByDate,
    skipHolidays,
    skipDuplicates,
    includeAssessmentDays,
    includeDraftReflection,
  ]);

  const selectedCount = useMemo(
    () => rows.filter((r) => r.selected && r.topic.trim()).length,
    [rows]
  );

  function applyPreset(next: RangePreset) {
    setPreset(next);
    const r = computePresetRange(next, activeYear);
    setStartDate(r.start);
    setEndDate(r.end);
  }

  function toggleAll(val: boolean) {
    setRows((prev) =>
      prev.map((r) => ({ ...r, selected: val ? !(skipDuplicates && r.isDuplicate) : false }))
    );
  }

  function toggleRow(rowKey: string) {
    setRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, selected: !r.selected } : r))
    );
  }

  function updateTopic(rowKey: string, value: string) {
    setRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, topic: value } : r))
    );
  }

  async function handleSaveBulk() {
    const inputs = mapDraftsToJournalInputs(rows, activeYear.id, activeClass.id);
    if (inputs.length === 0) return;
    setSaving(true);
    setErr(null);
    try {
      const res = await bulkSaveTeachingJournals(inputs);
      await onSaved(res.savedCount);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan jurnal otomatis.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={() => !saving && onClose()}
      busy={saving}
      maxWidthClass="max-w-5xl"
      title="Generate Jurnal Mengajar Otomatis"
      subtitle={`Kelas ${activeClass.name} · ${activeYear.year_label} Semester ${activeYear.semester} · Pola ${schoolDaysPerWeek} hari`}
    >
      <div className="space-y-3 text-xs">
        {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

        {!loadingSources && schedules.length === 0 && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-rose-900">
            <span>
              Belum ada Jadwal Pelajaran pada kelas ini. Susun jadwal terlebih dahulu agar jurnal dapat dibuat otomatis.
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("schedule");
              }}
              className="px-2.5 py-1 rounded-md border border-rose-300 bg-white hover:bg-rose-100 text-[11px] font-bold text-rose-900 shrink-0"
            >
              Atur Jadwal
            </button>
          </div>
        )}

        {!loadingSources && meta.missingAtpSubjects.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-amber-950">
            <span>
              Mapel belum memiliki ATP: <strong>{meta.missingAtpSubjects.join(", ")}</strong>. Topik sementara diisi nama mapel; Anda tetap dapat mengeditnya sebelum simpan.
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate("atp");
              }}
              className="px-2.5 py-1 rounded-md border border-amber-300 bg-white hover:bg-amber-100 text-[11px] font-bold text-amber-900 shrink-0"
            >
              Buka ATP
            </button>
          </div>
        )}

        {/* Preset & Rentang Tanggal */}
        <div className="rounded-lg border border-wan-line bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "today", label: "Hari Ini" },
                { id: "week", label: "Minggu Ini" },
                { id: "month", label: "Bulan Ini" },
                { id: "semester", label: "1 Semester" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`h-8 px-3 rounded-lg border font-bold text-[11px] transition-colors ${
                  preset === p.id
                    ? "bg-[#0E3F82] border-[#0E3F82] text-white"
                    : "bg-white border-wan-line text-wan-ink hover:bg-wan-mist"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Dari Tanggal
              </label>
              <DateInputId
                value={startDate}
                ariaLabel="Tanggal mulai"
                onValueChange={(v) => setStartDate(v)}
                className="h-9 w-full"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Sampai Tanggal
              </label>
              <DateInputId
                value={endDate}
                ariaLabel="Tanggal selesai"
                onValueChange={(v) => setEndDate(v)}
                className="h-9 w-full"
              />
            </div>
            <label className="flex items-center gap-2 h-9 px-2.5 rounded-lg border border-wan-line bg-white cursor-pointer">
              <input
                type="checkbox"
                checked={skipHolidays}
                onChange={() => setSkipHolidays((v) => !v)}
              />
              <span className="font-medium text-wan-ink">Lewati hari libur</span>
            </label>
            <label className="flex items-center gap-2 h-9 px-2.5 rounded-lg border border-wan-line bg-white cursor-pointer">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={() => setSkipDuplicates((v) => !v)}
              />
              <span className="font-medium text-wan-ink">Lewati duplikat</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-700">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAssessmentDays}
                onChange={() => setIncludeAssessmentDays((v) => !v)}
              />
              <span>Sertakan hari Ujian/STS/SAS</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeDraftReflection}
                onChange={() => setIncludeDraftReflection((v) => !v)}
              />
              <span>Isi draf refleksi &amp; tindak lanjut</span>
            </label>
          </div>
        </div>

        {/* Ringkasan Pratinjau */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#0E3F82] font-bold">
              {rows.length} draf
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
              {selectedCount} siap simpan
            </span>
            {meta.skippedHolidayDays > 0 && (
              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                {meta.skippedHolidayDays} hr libur dilewati
              </span>
            )}
            {meta.duplicateCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                {meta.duplicateCount} sudah ada
              </span>
            )}
          </div>
          {rows.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleAll(true)}
                className="text-[11px] font-semibold text-[#0E3F82] hover:underline"
              >
                Pilih semua
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => toggleAll(false)}
                className="text-[11px] font-semibold text-slate-500 hover:underline"
              >
                Kosongkan
              </button>
            </div>
          )}
        </div>

        {/* Daftar Pratinjau */}
        {loadingSources ? (
          <div className="rounded-lg border border-wan-line bg-white p-8 text-center text-slate-500">
            Menyusun pratinjau dari Jadwal, Kalender, ATP &amp; Absensi…
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-lg border border-wan-line bg-white p-8 text-center text-slate-500">
            Tidak ada baris jurnal yang dapat dibuat pada rentang tanggal ini.
          </div>
        ) : (
          <div className="max-h-[46vh] overflow-y-auto rounded-lg border border-wan-line bg-white">
            {/* Desktop Table */}
            <table className="hidden md:table w-full text-[11px]">
              <thead className="bg-[#0E3F82] text-white sticky top-0 z-10">
                <tr>
                  <th className="px-2 py-2 w-9 text-center">
                    <CheckSquare className="w-3.5 h-3.5 inline" />
                  </th>
                  <th className="px-2.5 py-2 text-left w-28">Tanggal</th>
                  <th className="px-2 py-2 text-center w-14">Jam</th>
                  <th className="px-2.5 py-2 text-left w-36">Mapel</th>
                  <th className="px-2.5 py-2 text-left">Topik / Materi (bisa diedit)</th>
                  <th className="px-2 py-2 text-center w-24">Absensi</th>
                  <th className="px-2 py-2 text-center w-24">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr
                    key={r.rowKey}
                    className={
                      r.isDuplicate
                        ? "bg-amber-50/40 text-slate-500"
                        : r.isAssessmentDay
                        ? "bg-rose-50/40"
                        : "hover:bg-slate-50"
                    }
                  >
                    <td className="px-2 py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={r.selected}
                        onChange={() => toggleRow(r.rowKey)}
                      />
                    </td>
                    <td className="px-2.5 py-1.5 whitespace-nowrap">
                      <div className="font-mono font-semibold text-wan-ink">
                        {formatDateShortId(r.journal_date)}
                      </div>
                      <div className="text-[10px] text-slate-500">{r.dayLabel}</div>
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono font-semibold">
                      {r.lesson_hours}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <div className="font-semibold text-wan-ink">{r.subjectName}</div>
                      {r.tp_code && (
                        <span className="inline-block px-1.5 py-0.2 rounded bg-blue-50 text-[#0E3F82] font-mono text-[9.5px] font-bold">
                          {r.tp_code}
                        </span>
                      )}
                    </td>
                    <td className="px-2.5 py-1.5">
                      <input
                        type="text"
                        value={r.topic}
                        onChange={(e) => updateTopic(r.rowKey, e.target.value)}
                        className="w-full h-8 rounded border border-slate-200 px-2 text-[11px] bg-white focus:outline-none focus:border-[#0E3F82]"
                      />
                      {r.warning && (
                        <div className="flex items-center gap-1 text-[10px] text-amber-700 mt-0.5">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{r.warning}</span>
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono text-[10px]">
                      {r.attendance_snapshot
                        ? `H${r.attendance_snapshot.H} S${r.attendance_snapshot.S} I${r.attendance_snapshot.I} A${r.attendance_snapshot.A}`
                        : "-"}
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      {r.isDuplicate ? (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          Sudah Ada
                        </span>
                      ) : r.isAssessmentDay ? (
                        <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                          Asesmen
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Baru
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {rows.map((r) => (
                <div
                  key={`m-${r.rowKey}`}
                  className={`p-3 space-y-1.5 ${r.isDuplicate ? "bg-amber-50/40" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 font-semibold text-wan-ink">
                      <input
                        type="checkbox"
                        checked={r.selected}
                        onChange={() => toggleRow(r.rowKey)}
                      />
                      <span className="font-mono text-[11px]">
                        {formatDateShortId(r.journal_date)}
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {r.dayLabel} · Jam {r.lesson_hours}
                      </span>
                    </label>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                        r.isDuplicate
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {r.isDuplicate ? "Ada" : "Baru"}
                    </span>
                  </div>
                  <div className="text-[11px] font-bold text-[#0E3F82]">
                    {r.subjectName} {r.tp_code ? `· ${r.tp_code}` : ""}
                  </div>
                  <input
                    type="text"
                    value={r.topic}
                    onChange={(e) => updateTopic(r.rowKey, e.target.value)}
                    className="w-full h-9 rounded border border-slate-200 px-2 text-xs bg-white"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-wan-line flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-10 sm:h-9 px-4 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold text-wan-ink"
          >
            Batal
          </button>
          <LoadingButton
            loading={saving}
            disabled={saving || selectedCount === 0}
            icon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={() => void handleSaveBulk()}
            className="h-10 sm:h-9 px-4 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold disabled:opacity-40"
          >
            Simpan Jurnal Terpilih
          </LoadingButton>
        </div>
      </div>
    </ModalDialog>
  );
}
