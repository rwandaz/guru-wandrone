import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  FileSpreadsheet,
  NotebookPen,
  Pencil,
  Printer,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { listAtpItems } from "../api/atpApi";
import {
  deleteTeachingJournal,
  listLessonSchedules,
  listTeachingJournals,
  saveTeachingJournal,
} from "../api/fase3Api";
import {
  listAcademicCalendarEvents,
  listDailyAttendanceByDate,
} from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import { formatDateShortId } from "../utils/dateFormat";
import {
  getDayOfWeekLocal,
  getTodayIsoLocal,
  MONTH_NAMES_ID,
  resolveCalendarDateStatus,
} from "../utils/academicCalendar";
import { useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import {
  groupScheduleBlocksByDay,
  type GroupedScheduleBlock,
} from "../utils/teachingJournalGenerator";
import { ActionDropdown } from "../components/ActionDropdown";
import { AlertBanner } from "../components/AlertBanner";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DateInputId } from "../components/DateInputId";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { LoadingButton } from "../components/LoadingButton";
import { LockBanner } from "../components/LockBanner";
import { PageHeaderCard } from "../components/PageHeaderCard";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import { TeachingJournalAutoModal } from "../components/TeachingJournalAutoModal";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpTpItem,
  ClassGroup,
  JournalAttendanceSnapshot,
  LessonScheduleItem,
  PageId,
  PortalSchemaStatus,
  School,
  Subject,
  TeachingJournalItem,
  UserSession,
} from "../types";
import {
  buildJurnalMengajarExcelFileName,
  buildJurnalMengajarPdfFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { buildJurnalExcelBuffer } from "../utils/fase3Export";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function TeachingJournalPage({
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

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tpOptions, setTpOptions] = useState<AtpTpItem[]>([]);
  const [schedules, setSchedules] = useState<LessonScheduleItem[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(school?.id);
  const [items, setItems] = useState<TeachingJournalItem[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [errAction, setErrAction] = useState<{ label: string; page: PageId } | null>(null);

  // Form state
  const [journalDate, setJournalDate] = useState(getTodayIsoLocal());
  const [lessonHours, setLessonHours] = useState("1–2");
  const [subjectId, setSubjectId] = useState("");
  const [tpId, setTpId] = useState("");
  const [topic, setTopic] = useState("");
  const [activities, setActivities] = useState("");
  const [reflection, setReflection] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [attSnap, setAttSnap] = useState<JournalAttendanceSnapshot | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<TeachingJournalItem | null>(null);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMonth, setFilterMonth] = useState<string>("ALL");
  const [filterSubjectId, setFilterSubjectId] = useState<string>("ALL");

  const readOnly = isLocked || !schemaStatus.ready;

  useEffect(() => {
    webApi
      .listSubjects()
      .then((list) => {
        const active = list.filter((s) => s.is_active);
        setSubjects(active);
        if (active.length > 0 && !subjectId) setSubjectId(active[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!academicYearId || !subjectId) {
      setTpOptions([]);
      return;
    }
    listAtpItems({
      academicYearId,
      subjectId,
      gradeLevelId: activeClass?.grade_level_id ?? null,
    })
      .then((res) => setTpOptions(res.atpRows ?? []))
      .catch(() => setTpOptions([]));
  }, [academicYearId, subjectId, activeClass?.grade_level_id]);

  // Auto-tarik snapshot presensi harian pada tanggal jurnal
  useEffect(() => {
    if (!academicYearId || !classGroupId || !journalDate) return;
    listDailyAttendanceByDate({
      academicYearId,
      classGroupId,
      date: journalDate,
    })
      .then((res) => {
        const snap: JournalAttendanceSnapshot = { H: 0, S: 0, I: 0, A: 0, T: 0 };
        let anySaved = false;
        res.rows.forEach((r) => {
          if (r.has_saved_record) anySaved = true;
          snap[r.status] += 1;
        });
        setAttSnap(anySaved ? snap : null);
      })
      .catch(() => setAttSnap(null));
  }, [academicYearId, classGroupId, journalDate]);

  const load = useCallback(async () => {
    if (!academicYearId || !classGroupId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const res = await listTeachingJournals(academicYearId, classGroupId);
      setItems(res.items);
      setSchemaStatus(res.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat jurnal mengajar.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, classGroupId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Muat jadwal pelajaran & kalender pendidikan sekali untuk integrasi form harian
  useEffect(() => {
    if (!academicYearId || !classGroupId) {
      setSchedules([]);
      setCalendarEvents([]);
      return;
    }
    let cancelled = false;
    Promise.all([
      listLessonSchedules(academicYearId, classGroupId).catch(() => ({ items: [] })),
      listAcademicCalendarEvents(academicYearId).catch(() => ({ events: [] })),
    ]).then(([schedRes, calRes]) => {
      if (cancelled) return;
      setSchedules(schedRes.items ?? []);
      setCalendarEvents(calRes.events ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [academicYearId, classGroupId]);

  const scheduleBlocksByDay = useMemo(
    () => groupScheduleBlocksByDay(schedules),
    [schedules]
  );

  const todayBlocks = useMemo(() => {
    const dow = getDayOfWeekLocal(journalDate);
    return scheduleBlocksByDay.get(dow) ?? [];
  }, [scheduleBlocksByDay, journalDate]);

  const dateCalendarStatus = useMemo(
    () => resolveCalendarDateStatus(journalDate, calendarEvents, schoolDaysPerWeek),
    [journalDate, calendarEvents, schoolDaysPerWeek]
  );

  const loggedSubjectIdsOnDate = useMemo(() => {
    const set = new Set<string>();
    items.forEach((j) => {
      if (j.journal_date === journalDate) set.add(j.subject_id);
    });
    return set;
  }, [items, journalDate]);

  function buildDraftTexts(params: {
    tp: AtpTpItem | null;
    subjectName?: string;
    snap?: JournalAttendanceSnapshot | null;
  }) {
    const absent = params.snap ? params.snap.S + params.snap.I + params.snap.A : 0;
    const followBase = "Pendampingan bagi murid yang masih memerlukan bimbingan.";
    const followUpText =
      absent > 0
        ? `${followBase} Materi susulan untuk ${absent} murid tidak hadir (S/I/A).`
        : followBase;

    if (!params.tp) {
      return {
        topic: params.subjectName ? `Pembelajaran ${params.subjectName}` : "",
        activities: params.subjectName
          ? `Kegiatan pembelajaran ${params.subjectName} sesuai jadwal.`
          : "",
        reflection: "Kegiatan pembelajaran berlangsung aktif dan kondusif.",
        followUp: followUpText,
      };
    }

    return {
      topic: (params.tp.material_scope || params.tp.tp_code).slice(0, 250),
      activities: `Pembelajaran ${params.tp.tp_code}: ${params.tp.description} (Memahami, Mengaplikasikan, Merefleksi).`,
      reflection: `Murid mengikuti pembelajaran ${params.tp.tp_code} dengan aktif dan mulai menguasai konsep inti.`,
      followUp: followUpText,
    };
  }

  function applyTpSelection(nextTpId: string, list: AtpTpItem[] = tpOptions) {
    setTpId(nextTpId);
    const chosen = list.find((t) => t.id === nextTpId) ?? null;
    if (!chosen) return;
    const draft = buildDraftTexts({ tp: chosen, snap: attSnap });
    setTopic(draft.topic);
    setActivities(draft.activities);
    setReflection(draft.reflection);
    setFollowUp(draft.followUp);
  }

  async function applyScheduleBlock(block: GroupedScheduleBlock) {
    setErr(null);
    setErrAction(null);
    setSubjectId(block.subject_id);
    setLessonHours(block.lessonHours);
    try {
      const atpRes = await listAtpItems({
        academicYearId,
        subjectId: block.subject_id,
        gradeLevelId: activeClass?.grade_level_id ?? null,
      });
      const realAtps = atpRes.atpRows ?? [];
      setTpOptions(realAtps);
      const nextTp =
        realAtps.find((t) => t.status === "IN_PROGRESS") ||
        realAtps.find((t) => t.status === "PLANNED") ||
        realAtps[0] ||
        null;
      setTpId(nextTp?.id ?? "");
      const draft = buildDraftTexts({
        tp: nextTp,
        subjectName: block.subject_name,
        snap: attSnap,
      });
      setTopic(draft.topic);
      setActivities(draft.activities);
      setReflection(draft.reflection);
      setFollowUp(draft.followUp);
      setMsg(
        `Terisi otomatis: ${block.subject_name} (Jam ${block.lessonHours}${
          nextTp ? ` · ${nextTp.tp_code}` : " · belum ada ATP"
        }).`
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat ATP mapel.");
    }
  }

  const availableMonths = useMemo(() => {
    const keys = new Set<string>();
    items.forEach((j) => {
      if (j.journal_date && j.journal_date.length >= 7) keys.add(j.journal_date.slice(0, 7));
    });
    return Array.from(keys).sort().reverse();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((j) => {
      if (filterMonth !== "ALL" && !j.journal_date.startsWith(filterMonth)) return false;
      if (filterSubjectId !== "ALL" && j.subject_id !== filterSubjectId) return false;
      if (!q) return true;
      const hay = `${j.topic} ${j.activities_summary ?? ""} ${j.subject_name ?? ""} ${j.tp_code ?? ""} ${j.reflection ?? ""} ${j.follow_up ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, searchQuery, filterMonth, filterSubjectId]);

  function startEditJournal(j: TeachingJournalItem) {
    setEditingId(j.id);
    setJournalDate(j.journal_date);
    setLessonHours(j.lesson_hours || "");
    setSubjectId(j.subject_id);
    setTpId(j.tp_id || "");
    setTopic(j.topic);
    setActivities(j.activities_summary || "");
    setReflection(j.reflection || "");
    setFollowUp(j.follow_up || "");
    setErr(null);
    setMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditJournal() {
    setEditingId(null);
    setTopic("");
    setActivities("");
    setReflection("");
    setFollowUp("");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!academicYearId || !classGroupId || !subjectId || readOnly) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const wasEditing = Boolean(editingId);
      await saveTeachingJournal({
        id: editingId ?? undefined,
        academic_year_id: academicYearId,
        class_group_id: classGroupId,
        subject_id: subjectId,
        tp_id: tpId || null,
        journal_date: journalDate,
        lesson_hours: lessonHours,
        topic,
        activities_summary: activities,
        reflection,
        follow_up: followUp,
        attendance_snapshot: attSnap,
      });
      setEditingId(null);
      setTopic("");
      setActivities("");
      setReflection("");
      setFollowUp("");
      setMsg(
        wasEditing
          ? "Perubahan jurnal mengajar berhasil disimpan."
          : "Jurnal mengajar berhasil disimpan. Status TP terkait ikut diperbarui bila masih Terjadwal."
      );
      await load();
      if (!wasEditing) {
        // Otomatis siapkan mapel berikutnya hari ini yang belum dicatat (alur santai 1-klik simpan)
        const nextUnlogged = todayBlocks.find(
          (b) => b.subject_id !== subjectId && !loggedSubjectIdsOnDate.has(b.subject_id)
        );
        if (nextUnlogged) {
          await applyScheduleBlock(nextUnlogged);
        }
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan jurnal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete || readOnly) return;
    try {
      await deleteTeachingJournal(academicYearId, confirmDelete.id, classGroupId);
      setConfirmDelete(null);
      setMsg("Entri jurnal berhasil dihapus.");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menghapus jurnal.");
    }
  }

  async function handleExportExcel() {
    try {
      const buf = await buildJurnalExcelBuffer({ school, activeYear, activeClass, items });
      const fileName = buildJurnalMengajarExcelFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Berhasil mengekspor Jurnal: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengekspor Excel.");
    }
  }

  function openPdf() {
    setPdfSpec({
      kind: "teaching_journal",
      title: `Jurnal Mengajar Harian — Kelas ${activeClass?.name ?? "-"}`,
      fileName: buildJurnalMengajarPdfFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      }),
      school,
      activeYear,
      activeClass,
      session,
      items,
    });
  }

  if (!academicYearId || !classGroupId) {
    return (
      <EmptyStateBanner
        title="Kelas Aktif Belum Diatur"
        description="Atur Tahun Ajaran dan Profil Kelas terlebih dahulu untuk mencatat Jurnal Mengajar."
        actionLabel="Buka Profil Kelas"
        targetPage="school"
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      <PageHeaderCard
        title="Jurnal Mengajar Harian"
        subtitle="Catat pelaksanaan pembelajaran harian. Otomatis menarik ringkasan absensi hari tersebut & menautkan progres TP di ATP."
        icon={<NotebookPen className="w-5 h-5" />}
        badges={
          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-300 text-[#0E3F82] text-[10px] font-bold font-mono">
            {items.length} Pertemuan
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={readOnly}
              onClick={() => setAutoOpen(true)}
              className="h-10 sm:h-9 px-3 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate Otomatis</span>
            </button>
            <ActionDropdown
            label="Cetak / Excel"
            items={[
              {
                key: "pdf_jurnal",
                label: "Pratinjau & Cetak PDF (A4/F4)",
                icon: <Printer className="w-4 h-4" />,
                onClick: openPdf,
              },
              {
                key: "xlsx_jurnal",
                label: "Ekspor Excel Jurnal (.xlsx)",
                icon: <FileSpreadsheet className="w-4 h-4" />,
                onClick: handleExportExcel,
              },
            ]}
          />
          </div>
        }
      />

      {isLocked && <LockBanner activeYear={activeYear} onNavigate={onNavigate} />}
      {!schemaStatus.ready && schemaStatus.warningMessage && (
        <EmptyStateBanner
          tone="info"
          title="Fitur Belum Aktif di Server"
          description={schemaStatus.warningMessage}
        />
      )}
      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
      {err && (
        <AlertBanner
          tone="error"
          message={err}
          actionLabel={errAction?.label}
          onAction={errAction ? () => onNavigate(errAction.page) : undefined}
          onClose={() => {
            setErr(null);
            setErrAction(null);
          }}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3.5">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white rounded-lg border border-wan-line p-4 space-y-3 h-fit"
        >
          <div className="flex items-center justify-between border-b border-wan-line pb-2">
            <h4 className="font-display font-bold text-sm text-wan-ink">
              {editingId ? "Edit Entri Jurnal" : "Form Jurnal Baru"}
            </h4>
            {attSnap && (
              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0E3F82] text-[10px] font-mono font-bold">
                H:{attSnap.H} S:{attSnap.S} I:{attSnap.I} A:{attSnap.A}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Tanggal</label>
              <DateInputId
                value={journalDate}
                ariaLabel="Tanggal Jurnal"
                onValueChange={setJournalDate}
                className="h-9 w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Jam Ke-</label>
              <input
                value={lessonHours}
                onChange={(e) => setLessonHours(e.target.value)}
                placeholder="1–2"
                className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono"
              />
            </div>
          </div>

          {/* Info Kalender Pendidikan & Chip Cepat Jadwal Hari Ini */}
          {!dateCalendarStatus.isEffective && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-[11px] text-amber-900 flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 shrink-0" />
              <span>
                {dateCalendarStatus.coveringEvents[0]?.title
                  ? `Tercatat libur: ${dateCalendarStatus.coveringEvents[0].title}`
                  : "Tanggal ini merupakan akhir pekan / hari non-efektif."}
              </span>
            </div>
          )}

          {dateCalendarStatus.isEffective &&
            dateCalendarStatus.coveringEvents.some((ev) => ev.event_type === "UJIAN_ASESMEN") && (
              <div className="rounded-lg border border-rose-200 bg-rose-50/80 px-2.5 py-1.5 text-[11px] text-rose-900 flex items-center justify-between gap-2">
                <span className="truncate">
                  Agenda: {dateCalendarStatus.coveringEvents.find((ev) => ev.event_type === "UJIAN_ASESMEN")?.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const ev = dateCalendarStatus.coveringEvents.find((e) => e.event_type === "UJIAN_ASESMEN");
                    if (!ev) return;
                    setTpId("");
                    setTopic(ev.title);
                    setActivities(`Pelaksanaan ${ev.title} berlangsung sesuai jadwal.`);
                    setReflection("Pelaksanaan asesmen berlangsung tertib.");
                    setFollowUp(
                      attSnap && attSnap.S + attSnap.I + attSnap.A > 0
                        ? `Asesmen susulan untuk ${attSnap.S + attSnap.I + attSnap.A} murid tidak hadir.`
                        : "Koreksi dan analisis hasil asesmen."
                    );
                  }}
                  className="shrink-0 font-bold text-rose-800 hover:underline"
                >
                  Pakai
                </button>
              </div>
            )}

          {todayBlocks.length > 0 && (
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#0E3F82]" />
                  Jadwal Hari Ini (klik untuk isi otomatis)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {todayBlocks.map((b) => {
                  const done = loggedSubjectIdsOnDate.has(b.subject_id);
                  const active = subjectId === b.subject_id && lessonHours === b.lessonHours;
                  return (
                    <button
                      key={`${b.subject_id}-${b.lessonHours}`}
                      type="button"
                      disabled={readOnly}
                      onClick={() => void applyScheduleBlock(b)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                        active
                          ? "bg-[#0E3F82] border-[#0E3F82] text-white"
                          : done
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                          : "bg-slate-50 border-wan-line text-wan-ink hover:bg-blue-50 hover:border-blue-300"
                      }`}
                    >
                      {done && <Check className="w-3 h-3 shrink-0" />}
                      <span className="font-mono text-[10px] opacity-80">{b.lessonHours}</span>
                      <span>{b.subject_name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Mata Pelajaran</label>
            <select
              value={subjectId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSubjectId(nextId);
                setTpId("");
                const matchBlock = todayBlocks.find((b) => b.subject_id === nextId);
                if (matchBlock) setLessonHours(matchBlock.lessonHours);
              }}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white font-semibold"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Tautkan Unit ATP (Opsional)</label>
            <select
              value={tpId}
              onChange={(e) => applyTpSelection(e.target.value)}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white"
            >
              <option value="">
                {tpOptions.length === 0 ? "-- Belum ada ATP untuk mapel ini --" : "-- Tidak ditautkan --"}
              </option>
              {tpOptions.map((tp) => (
                <option key={tp.atp_id ?? tp.id} value={tp.id}>
                  {tp.tp_code} — {(tp.material_scope || tp.description).slice(0, 55)}
                </option>
              ))}
            </select>
            {subjectId && tpOptions.length === 0 && (
              <div className="mt-1 text-[11px] text-amber-800 flex items-center justify-between gap-2">
                <span>Belum ada ATP tersusun untuk mapel ini.</span>
                <button
                  type="button"
                  onClick={() => onNavigate("atp")}
                  className="font-bold text-[#0E3F82] hover:underline shrink-0"
                >
                  Susun ATP
                </button>
              </div>
            )}
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Topik / Materi</label>
            <input
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Mis. Eksplorasi pecahan senilai"
              className="h-9 w-full rounded-lg border border-wan-line px-2.5"
            />
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Kegiatan Pembelajaran</label>
            <textarea
              rows={2}
              value={activities}
              onChange={(e) => setActivities(e.target.value)}
              placeholder="Ringkasan kegiatan siswa..."
              className="w-full rounded-lg border border-wan-line p-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Refleksi</label>
              <textarea
                rows={2}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                placeholder="Klik jadwal/ATP di atas untuk isi otomatis..."
                className="w-full rounded-lg border border-wan-line p-2"
              />
              <div className="flex flex-wrap gap-1 mt-1">
                {["Siswa aktif & paham", "Perlu pengulangan contoh"].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setReflection(chip)}
                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-[10px] font-medium text-slate-600 hover:text-[#0E3F82]"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Tindak Lanjut</label>
              <textarea
                rows={2}
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                placeholder="Saran tindak lanjut..."
                className="w-full rounded-lg border border-wan-line p-2"
              />
              <div className="flex flex-wrap gap-1 mt-1">
                {["Lanjut TP berikutnya", "Remedial/pendampingan"].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => setFollowUp(chip)}
                    className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-[10px] font-medium text-slate-600 hover:text-[#0E3F82]"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={cancelEditJournal}
                className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold text-wan-ink whitespace-nowrap shrink-0"
              >
                Batal
              </button>
            )}
            <LoadingButton
              type="submit"
              loading={saving}
              disabled={readOnly}
              className="w-full h-10 sm:h-9 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold disabled:opacity-40"
            >
              {editingId ? "Perbarui Jurnal" : "Simpan Jurnal"}
            </LoadingButton>
          </div>
        </form>

        <div className="lg:col-span-3 space-y-2.5">
          {items.length > 0 && (
            <div className="bg-white rounded-lg border border-wan-line p-2.5 flex flex-col sm:flex-row gap-2 text-xs">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari topik, TP, atau kegiatan..."
                  className="w-full h-9 pl-8 pr-2.5 rounded-lg border border-wan-line bg-white focus:outline-none focus:border-[#0E3F82]"
                />
              </div>
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                aria-label="Filter bulan jurnal"
                className="h-9 sm:w-36 rounded-lg border border-wan-line bg-white px-2 font-medium text-wan-ink"
              >
                <option value="ALL">Semua Bulan</option>
                {availableMonths.map((ym) => {
                  const [y, m] = ym.split("-");
                  const label = `${MONTH_NAMES_ID[Number(m) - 1] ?? m} ${y}`;
                  return (
                    <option key={ym} value={ym}>
                      {label}
                    </option>
                  );
                })}
              </select>
              <select
                value={filterSubjectId}
                onChange={(e) => setFilterSubjectId(e.target.value)}
                aria-label="Filter mapel jurnal"
                className="h-9 sm:w-40 rounded-lg border border-wan-line bg-white px-2 font-medium text-wan-ink"
              >
                <option value="ALL">Semua Mapel</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
              Memuat jurnal...
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-slate-500">
              Belum ada catatan jurnal mengajar. Gunakan form di samping untuk menambahkan.
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-slate-500">
              Tidak ada entri jurnal yang cocok dengan filter pencarian.
            </div>
          ) : (
            filteredItems.map((j) => (
              <article
                key={j.id}
                className={`bg-white rounded-lg border p-3.5 space-y-2 ${
                  editingId === j.id ? "border-[#0E3F82] ring-1 ring-[#0E3F82]/30" : "border-wan-line"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#0E3F82] text-white text-[11px] font-mono font-bold">
                      {formatDateShortId(j.journal_date)}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0E3F82] text-[11px] font-bold">
                      {j.subject_name || "-"}
                      {j.lesson_hours ? ` · Jam ${j.lesson_hours}` : ""}
                    </span>
                    {j.tp_code && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-mono font-bold">
                        {j.tp_code}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {j.attendance_snapshot && (
                      <span className="text-[11px] font-mono text-slate-500 mr-1">
                        H:{j.attendance_snapshot.H} S:{j.attendance_snapshot.S} I:
                        {j.attendance_snapshot.I} A:{j.attendance_snapshot.A}
                      </span>
                    )}
                    {!readOnly && (
                      <>
                        <button
                          type="button"
                          onClick={() => startEditJournal(j)}
                          className="p-1 rounded text-slate-400 hover:text-[#0E3F82] hover:bg-blue-50"
                          title="Edit jurnal"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(j)}
                          className="p-1 rounded text-slate-400 hover:text-rose-700 hover:bg-rose-50"
                          title="Hapus jurnal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <div className="text-xs font-bold text-wan-ink">{j.topic}</div>
                {j.activities_summary && (
                  <p className="text-xs text-wan-slate leading-relaxed">
                    <strong>Kegiatan:</strong> {j.activities_summary}
                  </p>
                )}
                {(j.reflection || j.follow_up) && (
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {j.reflection && <><strong>Refleksi:</strong> {j.reflection} </>}
                    {j.follow_up && <><strong>Tindak lanjut:</strong> {j.follow_up}</>}
                  </p>
                )}
              </article>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Hapus Entri Jurnal"
        message={`Hapus catatan jurnal "${confirmDelete?.topic ?? ""}"?`}
        confirmLabel="Ya, Hapus"
        tone="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      {activeYear && activeClass && (
        <TeachingJournalAutoModal
          open={autoOpen}
          onClose={() => setAutoOpen(false)}
          schoolId={school?.id}
          activeYear={activeYear}
          activeClass={activeClass}
          existingJournals={items}
          onSaved={async (savedCount) => {
            setMsg(`Berhasil membuat ${savedCount} entri jurnal mengajar secara otomatis.`);
            await load();
          }}
          onNavigate={onNavigate}
        />
      )}

      <PortalPdfPreviewModal
        open={Boolean(pdfSpec)}
        spec={pdfSpec}
        initialPaperSize="A4"
        onClose={() => setPdfSpec(null)}
      />
    </div>
  );
}
