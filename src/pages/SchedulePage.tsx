import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Clock,
  FileSpreadsheet,
  Plus,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  DAY_LABELS,
  deleteLessonSchedule,
  listLessonSchedules,
  upsertLessonSchedule,
} from "../api/fase3Api";
import { webApi } from "../api/webApi";
import { ActionDropdown } from "../components/ActionDropdown";
import { AlertBanner } from "../components/AlertBanner";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { LoadingButton } from "../components/LoadingButton";
import { LockBanner } from "../components/LockBanner";
import { ModalDialog } from "../components/ModalDialog";
import { PageHeaderCard } from "../components/PageHeaderCard";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import type {
  AcademicYear,
  ClassGroup,
  LessonScheduleItem,
  PageId,
  PortalSchemaStatus,
  School,
  Subject,
  UserSession,
} from "../types";
import {
  buildJadwalPelajaranExcelFileName,
  buildJadwalPelajaranPdfFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { buildJadwalExcelBuffer } from "../utils/fase3Export";
import { listAcademicCalendarEvents } from "../api/learningPortalApi";
import { detectHolidayImpactOnSchedule } from "../utils/calendarImpact";
import { getRecommendedWeeklyJp } from "../utils/kurikulumJp";
import type { AcademicCalendarEvent } from "../types";
import {
  formatSchoolDaysRangeLabel,
  getActiveDaysArray,
  useSchoolDaysPerWeek,
} from "../utils/schoolWeekPreference";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function SchedulePage({
  session,
  school,
  activeYear,
  activeClass,
  onNavigate,
}: {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate: (page: PageId) => void;
}) {
  const academicYearId = activeYear?.id ?? "";
  const classGroupId = activeClass?.id ?? "";
  const isLocked = Boolean(activeYear?.is_final_locked);
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(school?.id);
  const activeDays = useMemo(() => getActiveDaysArray(schoolDaysPerWeek), [schoolDaysPerWeek]);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [items, setItems] = useState<LessonScheduleItem[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>(undefined);
  const [dayOfWeek, setDayOfWeek] = useState(1);
  const [lessonSlot, setLessonSlot] = useState(1);
  const [subjectId, setSubjectId] = useState("");
  const [startTime, setStartTime] = useState("07.30");
  const [endTime, setEndTime] = useState("08.05");
  const [jpCount, setJpCount] = useState("1");
  const [slotKind, setSlotKind] = useState<NonNullable<LessonScheduleItem["slot_kind"]>>("PELAJARAN");
  const [notes, setNotes] = useState("");

  const [confirmDelete, setConfirmDelete] = useState<LessonScheduleItem | null>(null);
  const [confirmTemplateOpen, setConfirmTemplateOpen] = useState(false);
  const [seedingTemplate, setSeedingTemplate] = useState(false);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);

  const readOnly = isLocked || !schemaStatus.ready;

  function formatSlotClock(startMin: number): string {
    const h = Math.floor(startMin / 60);
    const m = startMin % 60;
    return `${String(h).padStart(2, "0")}.${String(m).padStart(2, "0")}`;
  }

  function computeSlotTimeRange(slotStart: number, jp: number): { start: string; end: string } {
    let cursorMin = 7 * 60 + 30;
    for (let s = 1; s < slotStart; s += 1) {
      cursorMin += 35;
      if (s === 3) cursorMin += 15; // istirahat 15 menit setelah jam ke-3
    }
    const start = formatSlotClock(cursorMin);
    let endMin = cursorMin;
    for (let k = 0; k < jp; k += 1) {
      endMin += 35;
      if (slotStart + k === 3 && k < jp - 1) endMin += 15;
    }
    return { start, end: formatSlotClock(endMin) };
  }

  async function handleFillTemplateSchedule() {
    if (!academicYearId || !classGroupId || readOnly || subjects.length === 0) return;
    setConfirmTemplateOpen(false);
    setSeedingTemplate(true);
    setErr(null);
    setMsg(null);
    try {
      const occupied = new Set<string>();
      const existingJpBySubj = new Map<string, number>();
      for (const it of items) {
        const span = Math.max(1, it.jp_count || 1);
        for (let k = 0; k < span; k += 1) {
          occupied.add(`${it.day_of_week}-${it.lesson_slot + k}`);
        }
        if ((it.slot_kind ?? "PELAJARAN") === "PELAJARAN") {
          existingJpBySubj.set(
            it.subject_id,
            (existingJpBySubj.get(it.subject_id) ?? 0) + span
          );
        }
      }

      // Antrean blok 2 JP (sisa ganjil 1 JP) sesuai alokasi resmi Permendikdasmen 13/2025
      const blocks: Array<{ subjectId: string; jp: number }> = [];
      for (const s of subjects) {
        const rec = getRecommendedWeeklyJp({
          subject: s,
          gradeLabel: activeClass?.grade_label,
          gradeLevelId: activeClass?.grade_level_id,
        });
        let rem = Math.max(0, rec.jpPerWeek - (existingJpBySubj.get(s.id) ?? 0));
        while (rem >= 2) {
          blocks.push({ subjectId: s.id, jp: 2 });
          rem -= 2;
        }
        if (rem === 1) blocks.push({ subjectId: s.id, jp: 1 });
      }

      if (blocks.length === 0) {
        setMsg("Seluruh mata pelajaran aktif sudah memenuhi target JP mingguan resmi.");
        return;
      }

      // Sebarkan merata ke seluruh hari aktif (5/6 hari mengikuti Profil Guru & Kelas)
      const maxSlotsPerDay = schoolDaysPerWeek === 6 ? 6 : 7;
      let added = 0;
      let dayCursor = 0;
      for (const blk of blocks) {
        let placed = false;
        for (let attempt = 0; attempt < activeDays.length && !placed; attempt += 1) {
          const day = activeDays[(dayCursor + attempt) % activeDays.length];
          for (let slot = 1; slot <= maxSlotsPerDay - blk.jp + 1; slot += 1) {
            let fits = true;
            for (let k = 0; k < blk.jp; k += 1) {
              if (occupied.has(`${day}-${slot + k}`)) {
                fits = false;
                break;
              }
            }
            if (!fits) continue;
            const range = computeSlotTimeRange(slot, blk.jp);
            await upsertLessonSchedule({
              academic_year_id: academicYearId,
              class_group_id: classGroupId,
              subject_id: blk.subjectId,
              day_of_week: day,
              lesson_slot: slot,
              start_time: range.start,
              end_time: range.end,
              jp_count: blk.jp,
              slot_kind: "PELAJARAN",
              notes: "Template standar SD (dapat diubah sesuai jam sekolah)",
            });
            for (let k = 0; k < blk.jp; k += 1) occupied.add(`${day}-${slot + k}`);
            added += 1;
            dayCursor = (dayCursor + attempt + 1) % activeDays.length;
            placed = true;
            break;
          }
        }
      }

      if (added > 0) {
        setMsg(
          `Berhasil mengisi ${added} blok sesi jadwal otomatis (${schoolDaysPerWeek} hari sekolah, sesuai alokasi JP resmi). Silakan geser atau edit jam sesuai kebutuhan sekolah.`
        );
      } else {
        setMsg("Seluruh slot jadwal yang tersedia sudah terisi penuh.");
      }
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengisi template jadwal.");
    } finally {
      setSeedingTemplate(false);
    }
  }

  useEffect(() => {
    webApi
      .listSubjects()
      .then((list) => {
        const active = list.filter((s) => s.is_active);
        setSubjects(active);
        if (active.length > 0 && !subjectId) setSubjectId(active[0].id);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Gagal memuat mapel."));
  }, []);

  const load = useCallback(async () => {
    if (!academicYearId || !classGroupId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const res = await listLessonSchedules(academicYearId, classGroupId);
      setItems(res.items);
      setSchemaStatus(res.schemaStatus);
      void listAcademicCalendarEvents(academicYearId)
        .then((c) => setCalendarEvents(c.events))
        .catch(() => setCalendarEvents([]));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat jadwal pelajaran.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, classGroupId]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalJp = useMemo(
    () =>
      items
        .filter((x) => (x.slot_kind ?? "PELAJARAN") === "PELAJARAN")
        .reduce((s, x) => s + (x.jp_count || 1), 0),
    [items]
  );

  const slotRows = useMemo(() => {
    const uniq = Array.from(new Set(items.map((x) => x.lesson_slot))).sort((a, b) => a - b);
    return uniq.length > 0 ? uniq : [1, 2, 3, 4, 5, 6];
  }, [items]);

  const cellMap = useMemo(() => {
    const m = new Map<string, LessonScheduleItem>();
    items.forEach((it) => m.set(`${it.day_of_week}-${it.lesson_slot}`, it));
    return m;
  }, [items]);

  function openNew(day = 1, slot = 1) {
    setEditId(undefined);
    setDayOfWeek(day);
    setLessonSlot(slot);
    setSubjectId(subjects[0]?.id ?? "");
    setStartTime("07.30");
    setEndTime("08.05");
    setJpCount("1");
    setSlotKind("PELAJARAN");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(item: LessonScheduleItem) {
    setEditId(item.id);
    setDayOfWeek(item.day_of_week);
    setLessonSlot(item.lesson_slot);
    setSubjectId(item.subject_id);
    setStartTime(item.start_time ?? "");
    setEndTime(item.end_time ?? "");
    setJpCount(String(item.jp_count || 1));
    setSlotKind(item.slot_kind ?? "PELAJARAN");
    setNotes(item.notes ?? "");
    setModalOpen(true);
  }

  async function handleSave() {
    if (!academicYearId || !classGroupId || !subjectId || readOnly) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await upsertLessonSchedule({
        id: editId,
        academic_year_id: academicYearId,
        class_group_id: classGroupId,
        subject_id: subjectId,
        day_of_week: dayOfWeek,
        lesson_slot: lessonSlot,
        start_time: startTime,
        end_time: endTime,
        jp_count: Number(jpCount) || 1,
        slot_kind: slotKind,
        notes,
      });
      setModalOpen(false);
      setMsg(`Jadwal ${DAY_LABELS[dayOfWeek]} jam ke-${lessonSlot} berhasil disimpan.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan jadwal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete || readOnly) return;
    setSaving(true);
    try {
      await deleteLessonSchedule(academicYearId, confirmDelete.id, classGroupId);
      setConfirmDelete(null);
      setMsg("Sesi jadwal berhasil dihapus.");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menghapus jadwal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleExportExcel() {
    try {
      const buf = await buildJadwalExcelBuffer({
        school,
        activeYear,
        activeClass,
        items,
        schoolDaysPerWeek,
      });
      const fileName = buildJadwalPelajaranExcelFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Berhasil mengekspor Jadwal: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengekspor Excel.");
    }
  }

  function openPdf() {
    setPdfSpec({
      kind: "schedule",
      title: `Jadwal Pelajaran — Kelas ${activeClass?.name ?? "-"}`,
      fileName: buildJadwalPelajaranPdfFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      }),
      school,
      activeYear,
      activeClass,
      session,
      items,
      schoolDaysPerWeek,
    });
  }

  if (!academicYearId || !classGroupId) {
    return (
      <EmptyStateBanner
        title="Kelas Aktif Belum Diatur"
        description="Atur Tahun Ajaran dan Profil Kelas terlebih dahulu untuk menyusun Jadwal Pelajaran."
        actionLabel="Buka Profil Kelas"
        targetPage="school"
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      <PageHeaderCard
        title="Jadwal Pelajaran Mingguan"
        subtitle="Kelola jadwal tatap muka per hari dan jam ke-. Siap cetak resmi A4/F4 maupun ekspor Excel."
        icon={<Clock className="w-5 h-5" />}
        badges={
          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-300 text-[#0E3F82] text-[10px] font-bold font-mono">
            {totalJp} JP / Minggu
          </span>
        }
        actions={
          <>
            <button
              type="button"
              disabled={readOnly || seedingTemplate || subjects.length === 0}
              onClick={() => setConfirmTemplateOpen(true)}
              className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-blue-50 text-[#0E3F82] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" />
              <span>{seedingTemplate ? "Mengisi..." : "Isi Template Jadwal"}</span>
            </button>
            <button
              type="button"
              disabled={readOnly}
              onClick={() => openNew(1, 1)}
              className="h-10 sm:h-9 px-3 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Sesi</span>
            </button>
            <ActionDropdown
              label="Cetak / Excel"
              items={[
                {
                  key: "pdf_jadwal",
                  label: "Pratinjau & Cetak PDF (A4/F4)",
                  icon: <Printer className="w-4 h-4" />,
                  onClick: openPdf,
                },
                {
                  key: "xlsx_jadwal",
                  label: "Ekspor Excel Jadwal (.xlsx)",
                  icon: <FileSpreadsheet className="w-4 h-4" />,
                  onClick: handleExportExcel,
                },
              ]}
            />
          </>
        }
      />

      {isLocked && <LockBanner activeYear={activeYear} onNavigate={onNavigate} />}
      {!schemaStatus.ready && schemaStatus.warningMessage && (
        <EmptyStateBanner
          tone="info"
          title="Menunggu Migrasi Database 027"
          description={schemaStatus.warningMessage}
        />
      )}
      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
      {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

      <div className="bg-white rounded-lg border border-wan-line px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-xs text-wan-slate">
          Pola hari sekolah aktif:{" "}
          <strong className="text-wan-ink">
            {schoolDaysPerWeek} Hari ({formatSchoolDaysRangeLabel(schoolDaysPerWeek)})
          </strong>{" "}
          — mengikuti pengaturan tunggal di Profil Guru &amp; Kelas.
        </div>
        <button
          type="button"
          onClick={() => onNavigate("school")}
          className="h-8 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-semibold shrink-0 self-start sm:self-auto"
        >
          Ubah di Profil
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
          Memuat jadwal pelajaran...
        </div>
      ) : (
        <>
          {/* #4 Validasi JP Terjadwal vs Struktur Kurikulum Resmi + #11 Dampak Libur */}
          {(() => {
            const bySubject = new Map<string, number>();
            for (const it of items) {
              if ((it.slot_kind ?? "PELAJARAN") !== "PELAJARAN") continue;
              bySubject.set(it.subject_id, (bySubject.get(it.subject_id) ?? 0) + (it.jp_count || 1));
            }
            const comparison = subjects
              .filter((s) => bySubject.has(s.id))
              .map((s) => {
                const rec = getRecommendedWeeklyJp({
                  subject: s,
                  gradeLabel: activeClass?.grade_label,
                  gradeLevelId: activeClass?.grade_level_id,
                });
                const scheduled = bySubject.get(s.id) ?? 0;
                return { id: s.id, name: s.name, scheduled, recommended: rec.jpPerWeek };
              });
            const impacts = detectHolidayImpactOnSchedule({
              events: calendarEvents,
              scheduleItems: items,
              schoolDaysPerWeek,
            });
            if (comparison.length === 0 && impacts.length === 0) return null;
            return (
              <div className="space-y-2">
                {comparison.length > 0 && (
                  <div className="bg-white rounded-lg border border-wan-line p-3 space-y-2">
                    <div className="text-xs font-bold text-wan-ink">
                      Validasi Alokasi JP Mingguan (Kemendikdasmen)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {comparison.map((c) => {
                        const cls =
                          c.scheduled === c.recommended
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : c.scheduled < c.recommended
                            ? "bg-amber-50 border-amber-200 text-amber-900"
                            : "bg-rose-50 border-rose-200 text-rose-800";
                        return (
                          <span
                            key={c.id}
                            className={`px-2 py-0.5 rounded border text-[11px] font-semibold tabular-nums ${cls}`}
                          >
                            {c.name}: {c.scheduled}/{c.recommended} JP
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
                {impacts.length > 0 && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                    <strong>Dampak Libur Kalender:</strong> {impacts.length} tanggal libur semester
                    bertepatan dengan jadwal tatap muka (contoh: {impacts[0].eventTitle} pada{" "}
                    {impacts[0].eventDate}, {impacts[0].affectedJp} JP). Sesuaikan target minggu di
                    ATP/Promes bila diperlukan.
                  </div>
                )}
              </div>
            );
          })()}
          {/* Desktop Weekly Grid */}
          <div className="hidden md:block bg-white rounded-lg border border-wan-line overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[760px]">
              <thead className="bg-[#0E3F82] text-white">
                <tr>
                  <th className="px-2 py-2.5 text-center w-16">Jam</th>
                  {activeDays.map((d) => (
                    <th key={d} className="px-2.5 py-2.5 text-center">
                      {DAY_LABELS[d]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {slotRows.map((slot) => (
                  <tr key={slot}>
                    <td className="px-2 py-3 text-center font-mono font-bold bg-slate-50 border-r border-slate-200">
                      {slot}
                    </td>
                    {activeDays.map((d) => {
                      const hit = cellMap.get(`${d}-${slot}`);
                      return (
                        <td
                          key={d}
                          className="px-2 py-2 text-center border-r border-slate-100 align-top"
                        >
                          {hit ? (
                            <button
                              type="button"
                              onClick={() => !readOnly && openEdit(hit)}
                              className="w-full rounded-lg bg-blue-50 border border-blue-300 hover:border-[#0E3F82] px-2 py-1.5 text-left transition-colors"
                            >
                              <div className="font-bold text-[#0F172A] truncate">
                                {hit.subject_name || "-"}
                              </div>
                              <div className="text-[10px] font-mono text-[#0E3F82]">
                                {hit.start_time || ""}
                                {hit.end_time ? `–${hit.end_time}` : ""} · {hit.jp_count} JP
                              </div>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() => openNew(d, slot)}
                              className="w-full h-11 rounded-lg border border-dashed border-slate-200 hover:border-[#0E3F82] text-slate-300 hover:text-[#0E3F82] text-xs font-semibold transition-colors disabled:hover:border-slate-200"
                            >
                              +
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View per Hari */}
          <div className="md:hidden space-y-2.5">
            {activeDays.map((d) => {
              const dayItems = items
                .filter((x) => x.day_of_week === d)
                .sort((a, b) => a.lesson_slot - b.lesson_slot);
              return (
                <div key={d} className="bg-white rounded-lg border border-wan-line overflow-hidden">
                  <div className="px-3 py-2 bg-[#0E3F82] text-white flex items-center justify-between">
                    <span className="font-display font-bold text-sm">{DAY_LABELS[d]}</span>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => openNew(d, (dayItems[dayItems.length - 1]?.lesson_slot ?? 0) + 1)}
                      className="text-[11px] font-bold text-[#FBBF24] disabled:opacity-40"
                    >
                      + Tambah
                    </button>
                  </div>
                  <div className="p-2.5 space-y-1.5">
                    {dayItems.length === 0 ? (
                      <div className="text-[11px] text-slate-400 text-center py-2">
                        Belum ada jadwal
                      </div>
                    ) : (
                      dayItems.map((it) => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => !readOnly && openEdit(it)}
                          className="w-full flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] border border-wan-line px-3 py-2 text-left"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-wan-ink truncate">
                              Jam {it.lesson_slot} · {it.subject_name || "-"}
                            </div>
                            <div className="text-[11px] font-mono text-[#0E3F82]">
                              {it.start_time || "-"}–{it.end_time || "-"} ({it.jp_count} JP)
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Ubah Sesi Jadwal" : "Tambah Sesi Jadwal"}
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Hari</label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white"
              >
                {activeDays.map((d) => (
                  <option key={d} value={d}>
                    {DAY_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Jam Ke-</label>
              <input
                type="number"
                min={1}
                max={12}
                value={lessonSlot}
                onChange={(e) => setLessonSlot(Number(e.target.value) || 1)}
                className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-wan-ink mb-1">Jenis Sesi</label>
            <select
              value={slotKind}
              onChange={(e) => setSlotKind(e.target.value as NonNullable<LessonScheduleItem["slot_kind"]>)}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white font-semibold"
            >
              <option value="PELAJARAN">Pelajaran Intrakurikuler</option>
              <option value="UPACARA">Upacara Bendera</option>
              <option value="PEMBIASAAN">Pembiasaan / Literasi</option>
              <option value="KOKURIKULER">Kokurikuler</option>
              <option value="ISTIRAHAT">Istirahat</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-wan-ink mb-1">Mata Pelajaran</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white font-semibold"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Mulai</label>
              <input
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                placeholder="07.30"
                className="h-9 w-full rounded-lg border border-wan-line px-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Selesai</label>
              <input
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                placeholder="08.05"
                className="h-9 w-full rounded-lg border border-wan-line px-2 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Jumlah JP</label>
              <input
                type="number"
                min={1}
                max={8}
                value={jpCount}
                onChange={(e) => setJpCount(e.target.value)}
                className="h-9 w-full rounded-lg border border-wan-line px-2 font-mono"
              />
            </div>
          </div>
          <div className="pt-3 border-t border-wan-line flex items-center justify-between gap-2">
            {editId ? (
              <button
                type="button"
                onClick={() => {
                  const hit = items.find((x) => x.id === editId) ?? null;
                  setModalOpen(false);
                  if (hit) setConfirmDelete(hit);
                }}
                className="h-9 px-3 rounded-lg border border-rose-300 bg-rose-50 text-rose-800 text-xs font-bold inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-3.5 rounded-lg border border-wan-line bg-white text-xs font-semibold"
              >
                Batal
              </button>
              <LoadingButton
                loading={saving}
                onClick={handleSave}
                className="h-9 px-4 rounded-lg bg-[#0E3F82] text-white text-xs font-bold"
              >
                Simpan Jadwal
              </LoadingButton>
            </div>
          </div>
        </div>
      </ModalDialog>

      <ConfirmDialog
        open={confirmTemplateOpen}
        title="Isi Template Jadwal Pelajaran SD?"
        message={`Menambahkan blok sesi otomatis untuk mata pelajaran yang belum memenuhi alokasi JP resmi (${schoolDaysPerWeek} hari sekolah). Slot yang sudah terisi tidak ditimpa.`}
        confirmLabel="Ya, Isi Template"
        busy={seedingTemplate}
        onConfirm={handleFillTemplateSchedule}
        onCancel={() => !seedingTemplate && setConfirmTemplateOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Hapus Sesi Jadwal"
        message={`Hapus jadwal ${confirmDelete?.subject_name ?? ""} pada ${
          confirmDelete ? DAY_LABELS[confirmDelete.day_of_week] : ""
        } jam ke-${confirmDelete?.lesson_slot ?? ""}?`}
        confirmLabel="Ya, Hapus"
        tone="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      <PortalPdfPreviewModal
        open={Boolean(pdfSpec)}
        spec={pdfSpec}
        initialPaperSize="A4"
        onClose={() => setPdfSpec(null)}
      />
    </div>
  );
}
