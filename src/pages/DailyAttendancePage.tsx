import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCheck,
  CheckSquare,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  Save,
} from "lucide-react";
import {
  applyAttendanceSyncToErapor,
  computeAttendanceSyncDiff,
  getMonthlyAttendanceRecap,
  listAcademicCalendarEvents,
  listDailyAttendanceByDate,
  saveDailyAttendanceBatch,
} from "../api/learningPortalApi";
import { AlertBanner } from "../components/AlertBanner";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { ActionButton } from "../components/LoadingButton";
import { ActionLoadingBar } from "../components/LoadingScreen";
import { LockBanner } from "../components/LockBanner";
import { PageHeaderCard } from "../components/PageHeaderCard";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AttendanceSyncDiffRow,
  ClassGroup,
  DailyAttendanceStatus,
  DailyAttendanceStudentRow,
  MonthlyAttendanceStudentRecap,
  PortalSchemaStatus,
  School,
  UserSession,
} from "../types";
import {
  formatMonthYearLabel,
  getDaysInMonth,
  getDefaultMonthForAcademicYear,
  getDefaultSemesterDateRange,
  getTodayIsoLocal,
  resolveCalendarDateStatus,
} from "../utils/academicCalendar";
import { formatDateId } from "../utils/dateFormat";
import {
  buildRekapAbsensiBulananExcelFileName,
  buildRekapAbsensiBulananPdfFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import type { PaperSize } from "../utils/pdfExport";
import { buildRekapAbsensiBulananExcelBuffer } from "../utils/portalExport";
import { useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import { buildAttendanceWaMessage } from "../utils/whatsappTemplates";

interface DailyAttendancePageProps {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onDirtyChange?: (dirty: boolean) => void;
}

type AttendanceTab = "input" | "recap" | "sync";

const STATUS_OPTIONS: Array<{
  code: DailyAttendanceStatus;
  label: string;
  activeClass: string;
  badgeClass: string;
}> = [
  {
    code: "H",
    label: "Hadir",
    activeClass: "bg-[#0F766E] text-white border-[#0F766E]",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  {
    code: "S",
    label: "Sakit",
    activeClass: "bg-amber-600 text-white border-amber-600",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    code: "I",
    label: "Izin",
    activeClass: "bg-blue-600 text-white border-blue-600",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
  },
  {
    code: "A",
    label: "Alpa",
    activeClass: "bg-rose-600 text-white border-rose-600",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
  {
    code: "T",
    label: "Terlambat",
    activeClass: "bg-violet-600 text-white border-violet-600",
    badgeClass: "bg-violet-50 text-violet-800 border-violet-200",
  },
];

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function DailyAttendancePage({
  session,
  school,
  activeYear,
  activeClass,
  onDirtyChange,
}: DailyAttendancePageProps) {
  const isLocked = Boolean(activeYear?.is_final_locked);
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(school?.id);
  const yearId = activeYear?.id ?? "";
  const classId = activeClass?.id ?? "";

  const [activeTab, setActiveTab] = useState<AttendanceTab>("input");
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Tab 1: Input Harian
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIsoLocal());
  const [pendingDate, setPendingDate] = useState<string | null>(null);
  const [dailyRows, setDailyRows] = useState<DailyAttendanceStudentRow[]>([]);
  const [loadingDaily, setLoadingDaily] = useState(false);
  const [savingDaily, setSavingDaily] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const dailySeqRef = useRef(0);

  // Tab 2: Rekap Bulanan
  const defaultYM = useMemo(
    () => getDefaultMonthForAcademicYear(activeYear),
    [activeYear]
  );
  const [recapYear, setRecapYear] = useState<number>(defaultYM.year);
  const [recapMonth, setRecapMonth] = useState<number>(defaultYM.month);
  const [recapRows, setRecapRows] = useState<MonthlyAttendanceStudentRecap[]>([]);
  const [effectiveDaysInMonth, setEffectiveDaysInMonth] = useState(0);
  const [loadingRecap, setLoadingRecap] = useState(false);
  const [busyExport, setBusyExport] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfPaperSize, setPdfPaperSize] = useState<PaperSize>("A4");
  const recapSeqRef = useRef(0);

  // Tab 3: Sinkron ke E-Rapor
  const [syncDateFrom, setSyncDateFrom] = useState("");
  const [syncDateTo, setSyncDateTo] = useState("");
  const [syncDiffs, setSyncDiffs] = useState<AttendanceSyncDiffRow[]>([]);
  const [totalDailyEntries, setTotalDailyEntries] = useState(0);
  const [selectedSyncIds, setSelectedSyncIds] = useState<Set<string>>(new Set());
  const [loadingSync, setLoadingSync] = useState(false);
  const [applyingSync, setApplyingSync] = useState(false);
  const [confirmSyncOpen, setConfirmSyncOpen] = useState(false);
  const syncSeqRef = useRef(0);

  useEffect(() => {
    setRecapYear(defaultYM.year);
    setRecapMonth(defaultYM.month);
  }, [defaultYM.year, defaultYM.month]);

  useEffect(() => {
    onDirtyChange?.(isDirty);
    return () => onDirtyChange?.(false);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  // Load calendar events for date status badges & monthly holiday shading
  useEffect(() => {
    if (!yearId) {
      setCalendarEvents([]);
      return;
    }
    let cancelled = false;
    listAcademicCalendarEvents(yearId)
      .then((res) => {
        if (!cancelled) {
          setCalendarEvents(res.events);
          if (!res.schemaStatus.ready) {
            setSchemaStatus(res.schemaStatus);
          }
        }
      })
      .catch(() => {
        if (!cancelled) setCalendarEvents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [yearId]);

  const loadDailyAttendance = useCallback(async () => {
    if (!yearId || !classId || !selectedDate) {
      setDailyRows([]);
      setIsDirty(false);
      return;
    }
    const seq = ++dailySeqRef.current;
    setLoadingDaily(true);
    setErr(null);
    try {
      const res = await listDailyAttendanceByDate({
        academicYearId: yearId,
        classGroupId: classId,
        date: selectedDate,
      });
      if (seq !== dailySeqRef.current) return;
      setDailyRows(res.rows);
      setSchemaStatus(res.schemaStatus);
      setIsDirty(false);
    } catch (e) {
      if (seq === dailySeqRef.current) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (seq === dailySeqRef.current) {
        setLoadingDaily(false);
      }
    }
  }, [yearId, classId, selectedDate]);

  useEffect(() => {
    loadDailyAttendance();
  }, [loadDailyAttendance]);

  const loadMonthlyRecap = useCallback(async () => {
    if (!yearId || !classId) {
      setRecapRows([]);
      return;
    }
    const seq = ++recapSeqRef.current;
    setLoadingRecap(true);
    setErr(null);
    try {
      const res = await getMonthlyAttendanceRecap({
        academicYearId: yearId,
        classGroupId: classId,
        year: recapYear,
        month: recapMonth,
      });
      if (seq !== recapSeqRef.current) return;
      setRecapRows(res.rows);
      setEffectiveDaysInMonth(res.effectiveDaysInMonth);
      setSchemaStatus(res.schemaStatus);
    } catch (e) {
      if (seq === recapSeqRef.current) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (seq === recapSeqRef.current) {
        setLoadingRecap(false);
      }
    }
  }, [yearId, classId, recapYear, recapMonth]);

  useEffect(() => {
    if (activeTab === "recap") {
      loadMonthlyRecap();
    }
  }, [activeTab, loadMonthlyRecap]);

  const loadSyncDiff = useCallback(async () => {
    if (!yearId || !classId) {
      setSyncDiffs([]);
      setTotalDailyEntries(0);
      setSelectedSyncIds(new Set());
      return;
    }
    const seq = ++syncSeqRef.current;
    setLoadingSync(true);
    setErr(null);
    try {
      const res = await computeAttendanceSyncDiff({
        academicYearId: yearId,
        classGroupId: classId,
        dateFrom: syncDateFrom || undefined,
        dateTo: syncDateTo || undefined,
      });
      if (seq !== syncSeqRef.current) return;
      setSyncDiffs(res.diffs);
      setTotalDailyEntries(res.totalDailyEntries);
      setSchemaStatus(res.schemaStatus);
      // Opt-in rule: rows with recorded_days_count === 0 are NEVER checked by default
      const defaults = new Set<string>();
      for (const d of res.diffs) {
        if (d.recorded_days_count > 0 && d.has_diff) {
          defaults.add(d.student_enrollment_id);
        }
      }
      setSelectedSyncIds(defaults);
    } catch (e) {
      if (seq === syncSeqRef.current) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (seq === syncSeqRef.current) {
        setLoadingSync(false);
      }
    }
  }, [yearId, classId, syncDateFrom, syncDateTo]);

  useEffect(() => {
    if (activeTab === "sync") {
      loadSyncDiff();
    }
  }, [activeTab, loadSyncDiff]);

  const dateStatus = useMemo(
    () => resolveCalendarDateStatus(selectedDate, calendarEvents, schoolDaysPerWeek),
    [selectedDate, calendarEvents, schoolDaysPerWeek]
  );

  const dailySummary = useMemo(() => {
    const c = { H: 0, S: 0, I: 0, A: 0, T: 0 };
    for (const r of dailyRows) {
      c[r.status] += 1;
    }
    return c;
  }, [dailyRows]);

  const canMutateDaily = !isLocked && schemaStatus.ready && dailyRows.length > 0;

  function handleDateChangeRequest(nextDate: string) {
    if (!nextDate || nextDate === selectedDate) return;
    if (isDirty) {
      setPendingDate(nextDate);
      return;
    }
    setSelectedDate(nextDate);
  }

  function updateStudentStatus(enrollmentId: string, status: DailyAttendanceStatus) {
    if (!canMutateDaily) return;
    setIsDirty(true);
    setDailyRows((prev) =>
      prev.map((r) =>
        r.student_enrollment_id === enrollmentId ? { ...r, status } : r
      )
    );
  }

  function updateStudentNote(enrollmentId: string, note: string) {
    if (!canMutateDaily) return;
    setIsDirty(true);
    setDailyRows((prev) =>
      prev.map((r) =>
        r.student_enrollment_id === enrollmentId ? { ...r, note } : r
      )
    );
  }

  function handleMarkAllPresent() {
    if (!canMutateDaily) return;
    setIsDirty(true);
    setDailyRows((prev) => prev.map((r) => ({ ...r, status: "H" })));
  }

  async function handleSaveDaily() {
    if (!activeYear || !activeClass || !canMutateDaily) return;
    setSavingDaily(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await saveDailyAttendanceBatch({
        academicYearId: activeYear.id,
        classGroupId: activeClass.id,
        date: selectedDate,
        entries: dailyRows.map((r) => ({
          student_enrollment_id: r.student_enrollment_id,
          status: r.status,
          note: r.note,
        })),
      });
      setIsDirty(false);
      setMsg(
        `Absensi harian tanggal ${formatDateId(selectedDate)} (${res.savedCount} siswa) berhasil disimpan.`
      );
      await loadDailyAttendance();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSavingDaily(false);
    }
  }

  const semesterMonths = useMemo(() => {
    if (!activeYear) return [];
    const list = getDefaultSemesterDateRange(activeYear).months;
    const exists = list.some((m) => m.year === recapYear && m.month === recapMonth);
    if (!exists) {
      return [
        ...list,
        {
          year: recapYear,
          month: recapMonth,
          label: formatMonthYearLabel(recapYear, recapMonth),
        },
      ].sort((a, b) => a.year - b.year || a.month - b.month);
    }
    return list;
  }, [activeYear, recapYear, recapMonth]);

  const daysInRecapMonth = useMemo(
    () => getDaysInMonth(recapYear, recapMonth),
    [recapYear, recapMonth]
  );

  const monthLabel = useMemo(
    () => formatMonthYearLabel(recapYear, recapMonth),
    [recapYear, recapMonth]
  );

  async function handleExportMonthlyExcel() {
    if (!activeClass) return;
    setBusyExport(true);
    setErr(null);
    try {
      const buffer = await buildRekapAbsensiBulananExcelBuffer({
        school,
        activeClass,
        activeYear,
        session,
        year: recapYear,
        month: recapMonth,
        rows: recapRows,
        calendarEvents,
        schoolDaysPerWeek,
      });
      const fileName = buildRekapAbsensiBulananExcelFileName({
        className: activeClass.name,
        monthLabel,
        academicYear: activeYear,
      });
      triggerBlobDownload(new Blob([buffer], { type: XLSX_MIME }), fileName);
      setMsg(`Rekap absensi Excel "${fileName}" berhasil diunduh.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyExport(false);
    }
  }

  const monthlyPdfSpec: PortalPdfDocumentSpec | null = useMemo(() => {
    if (!activeClass) return null;
    return {
      kind: "monthly_attendance",
      title: `Rekapitulasi Absensi Harian — ${monthLabel}`,
      fileName: buildRekapAbsensiBulananPdfFileName({
        className: activeClass.name,
        monthLabel,
        academicYear: activeYear,
      }),
      school,
      activeClass,
      activeYear,
      session,
      year: recapYear,
      month: recapMonth,
      rows: recapRows,
      calendarEvents,
      schoolDaysPerWeek,
    };
  }, [activeClass, activeYear, school, session, recapYear, recapMonth, monthLabel, recapRows, calendarEvents, schoolDaysPerWeek]);

  const canApplySync =
    !isLocked &&
    schemaStatus.ready &&
    totalDailyEntries > 0 &&
    selectedSyncIds.size > 0;

  async function handleApplySync() {
    if (!activeYear || !activeClass || !canApplySync) return;
    setApplyingSync(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await applyAttendanceSyncToErapor({
        academicYearId: activeYear.id,
        classGroupId: activeClass.id,
        diffs: syncDiffs,
        selectedEnrollmentIds: Array.from(selectedSyncIds),
      });
      setConfirmSyncOpen(false);
      setMsg(
        `Berhasil menyinkronkan ${res.updatedCount} data ketidakhadiran (S/I/A) ke menu Kehadiran & Catatan E-Rapor.`
      );
      await loadSyncDiff();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setApplyingSync(false);
    }
  }

  if (!activeYear) {
    return (
      <EmptyStateBanner
        title="Tahun Ajaran Aktif Belum Dipilih"
        description="Pilih Tahun Ajaran terlebih dahulu di header atas atau menu Tahun Ajaran sebelum mencatat absensi harian."
      />
    );
  }

  if (!activeClass) {
    return (
      <EmptyStateBanner
        title="Kelas Aktif Belum Diatur"
        description="Atur kelas Anda di menu Profil Guru & Kelas terlebih dahulu sebelum mengisi absensi harian."
      />
    );
  }

  const savedTodayCount = dailyRows.filter((r) => r.has_saved_record).length;

  return (
    <div className="w-full space-y-3.5 pb-20 sm:pb-6">
      <PageHeaderCard
        title="Absensi Harian & Rekap Bulanan"
        subtitle={`${activeClass.name}${
          activeClass.phase_code ? ` · Fase ${activeClass.phase_code}` : ""
        } · TA ${activeYear.year_label} Semester ${activeYear.semester}`}
        icon={<CheckSquare className="w-4 h-4" />}
        badges={
          dailyRows.length > 0 ? (
            <span className="rounded-md bg-[#CCFBF1] border border-[#0F766E]/30 px-2 py-0.5 text-[11px] font-bold text-[#0F766E]">
              {dailyRows.length} Siswa
            </span>
          ) : undefined
        }
        actions={
          activeTab === "input" ? (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <ActionButton
                variant="soft"
                icon={<CheckCheck className="w-3.5 h-3.5" />}
                disabled={!canMutateDaily || loadingDaily}
                onClick={handleMarkAllPresent}
                className="h-10 sm:h-9 flex-1 sm:flex-none"
              >
                Tandai Semua Hadir
              </ActionButton>
              <ActionButton
                variant="primary"
                icon={<Save className="w-3.5 h-3.5" />}
                disabled={!canMutateDaily || loadingDaily}
                loading={savingDaily}
                loadingText="Menyimpan..."
                onClick={handleSaveDaily}
                className="h-10 sm:h-9 flex-1 sm:flex-none"
              >
                Simpan Absensi
              </ActionButton>
            </div>
          ) : activeTab === "recap" ? (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <ActionButton
                variant="secondary-white"
                icon={<Printer className="w-3.5 h-3.5 text-[#0F766E]" />}
                disabled={loadingRecap || recapRows.length === 0}
                onClick={() => {
                  setPdfPaperSize("A4");
                  setPdfModalOpen(true);
                }}
                className="h-10 sm:h-9 flex-1 sm:flex-none"
              >
                Pratinjau & Cetak (A4/F4)
              </ActionButton>
              <ActionButton
                variant="primary"
                icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
                disabled={loadingRecap || recapRows.length === 0}
                loading={busyExport}
                loadingText="Menyiapkan..."
                onClick={handleExportMonthlyExcel}
                className="h-10 sm:h-9 flex-1 sm:flex-none"
              >
                Export Excel
              </ActionButton>
            </div>
          ) : (
            <ActionButton
              variant="secondary-white"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              loading={loadingSync}
              onClick={loadSyncDiff}
              className="h-10 sm:h-9 w-full sm:w-auto"
            >
              Muat Ulang Selisih
            </ActionButton>
          )
        }
      />

      {isLocked && (
        <LockBanner
          activeYear={activeYear}
          subjectLabel="Absensi harian dan sinkronisasi ke E-Rapor"
        />
      )}

      {!schemaStatus.ready && schemaStatus.warningMessage && (
        <AlertBanner
          tone="error"
          message={schemaStatus.warningMessage}
          onClose={() =>
            setSchemaStatus((prev) => ({ ...prev, warningMessage: null }))
          }
        />
      )}

      {/* 3 Tab Navigation */}
      <div className="grid grid-cols-3 sm:flex gap-1.5 whitespace-nowrap pb-0.5">
        {(
          [
            { id: "input", label: "1. Input Harian", shortLabel: "Input" },
            { id: "recap", label: "2. Rekap Bulanan", shortLabel: "Rekap" },
            { id: "sync", label: "3. Sinkron ke E-Rapor", shortLabel: "Sync Rapor" },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-10 sm:h-9 px-2 sm:px-3.5 rounded-lg text-[11.5px] sm:text-xs font-bold border transition-colors shrink-0 text-center ${
                active
                  ? "bg-[#0A0E16] border-[#0A0E16] text-[#2DD4BF] shadow-sm"
                  : "bg-white border-wan-line text-wan-slate hover:text-wan-ink hover:bg-slate-50"
              }`}
            >
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      <ActionLoadingBar
        active={loadingDaily || savingDaily || loadingRecap || loadingSync || applyingSync}
        label={
          savingDaily
            ? "Menyimpan absensi harian..."
            : applyingSync
            ? "Menyinkronkan absensi ke E-Rapor..."
            : "Memuat data absensi..."
        }
      />

      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
      {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

      {/* ================= TAB 1: INPUT HARIAN ================= */}
      {activeTab === "input" && (
        <div className="space-y-3">
          {/* Date Picker + Calendar Status + Summary Counts */}
          <div className="bg-white rounded-lg border border-wan-line p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-wan-ink">
                <CalendarCheck2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span>Tanggal:</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChangeRequest(e.target.value)}
                  className="h-10 sm:h-9 rounded-lg border border-wan-line px-2.5 font-mono text-xs bg-white focus:outline-none focus:border-[#0F766E]"
                />
              </label>

              {dateStatus.isHoliday ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-800">
                  Hari Libur:{" "}
                  {dateStatus.coveringEvents.find((e) => !e.is_effective_day)?.title ||
                    "Libur Kalender"}
                </span>
              ) : dateStatus.isWeekend ? (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                  Akhir Pekan (Sabtu/Minggu)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                  Hari Efektif Sekolah
                </span>
              )}

              {dailyRows.length > 0 && (
                <span className="text-[11px] text-wan-slate font-medium">
                  Tersimpan: <strong>{savedTodayCount}/{dailyRows.length}</strong> siswa
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono font-bold">
              {STATUS_OPTIONS.map((opt) => (
                <span
                  key={opt.code}
                  className={`px-2 py-1 rounded border text-[11px] tabular-nums ${opt.badgeClass}`}
                >
                  {opt.code}: {dailySummary[opt.code]}
                </span>
              ))}
            </div>
          </div>

          {isDirty && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950 font-medium flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Ada perubahan absensi harian yang belum disimpan. Klik{" "}
                <strong>Simpan Absensi</strong> sebelum berpindah tanggal atau halaman.
              </span>
            </div>
          )}

          {dailyRows.length === 0 && !loadingDaily ? (
            <EmptyStateBanner
              title="Belum Ada Siswa Terdaftar di Kelas Aktif"
              description="Tambahkan peserta didik terlebih dahulu di menu Data Siswa sebelum mengisi absensi harian."
            />
          ) : (
            <>
              {/* Mobile Vertical Cards (md:hidden) */}
              <div className="md:hidden space-y-2.5">
                {dailyRows.map((row, idx) => (
                  <div
                    key={`m-att-${row.student_enrollment_id}`}
                    className="bg-white rounded-lg border border-wan-line p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-wan-ink leading-snug">
                          {row.attendance_number ?? idx + 1}. {row.student_name}
                        </div>
                        {(row.nisn || row.nis) && (
                          <div className="text-[11px] font-mono text-slate-500">
                            {row.nisn ? `NISN ${row.nisn}` : `NIS ${row.nis}`}
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                          row.has_saved_record
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {row.has_saved_record ? "Tersimpan" : "Default H"}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {STATUS_OPTIONS.map((opt) => {
                        const active = row.status === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            disabled={!canMutateDaily}
                            onClick={() =>
                              updateStudentStatus(row.student_enrollment_id, opt.code)
                            }
                            aria-label={`${row.student_name}: ${opt.label}`}
                            className={`h-10 rounded-lg border text-xs font-bold transition-colors disabled:opacity-50 ${
                              active
                                ? opt.activeClass
                                : "bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {opt.code}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        disabled={!canMutateDaily}
                        value={row.note}
                        onChange={(e) =>
                          updateStudentNote(row.student_enrollment_id, e.target.value)
                        }
                        placeholder="Catatan singkat (opsional)..."
                        className="flex-1 min-w-0 h-9 rounded-lg border border-wan-line px-2.5 text-xs focus:outline-none focus:border-[#0F766E] disabled:bg-slate-100"
                      />
                      {row.status && row.status !== "H" && (
                        <button
                          type="button"
                          onClick={async () => {
                            const text = buildAttendanceWaMessage({
                              schoolName: school?.name,
                              className: activeClass?.name,
                              date: selectedDate,
                              studentName: row.student_name,
                              status: row.status!,
                              note: row.note,
                              teacherName: activeClass?.homeroom_teacher_name || session.full_name,
                            });
                            try {
                              await navigator.clipboard.writeText(text);
                              setMsg(`Pesan WA untuk orang tua ${row.student_name} disalin.`);
                            } catch {
                              setErr("Gagal menyalin pesan WA.");
                            }
                          }}
                          className="h-9 px-2.5 rounded-lg border border-[#0F766E] bg-[#CCFBF1] text-[#0A0E16] text-[11px] font-bold shrink-0"
                        >
                          Salin WA
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (hidden md:block) */}
              <div className="hidden md:block bg-white rounded-lg border border-wan-line overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#0A0E16] text-white">
                    <tr>
                      <th className="px-3 py-2.5 text-left w-12">No</th>
                      <th className="px-3 py-2.5 text-left min-w-[210px]">Nama Siswa</th>
                      <th className="px-3 py-2.5 text-center w-64">
                        Status Kehadiran (H / S / I / A / T)
                      </th>
                      <th className="px-3 py-2.5 text-left min-w-[220px]">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-wan-line">
                    {dailyRows.map((row, idx) => (
                      <tr key={row.student_enrollment_id} className="hover:bg-wan-mist/70">
                        <td className="px-3 py-2.5 font-mono text-slate-500">
                          {row.attendance_number ?? idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-wan-ink">
                            {row.student_name}
                          </div>
                          {(row.nisn || row.nis) && (
                            <div className="text-[11px] font-mono text-slate-500">
                              {row.nisn ? `NISN ${row.nisn}` : `NIS ${row.nis}`}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-center gap-1.5">
                            {STATUS_OPTIONS.map((opt) => {
                              const active = row.status === opt.code;
                              return (
                                <button
                                  key={opt.code}
                                  type="button"
                                  disabled={!canMutateDaily}
                                  title={opt.label}
                                  onClick={() =>
                                    updateStudentStatus(
                                      row.student_enrollment_id,
                                      opt.code
                                    )
                                  }
                                  className={`w-9 h-8 rounded-md border text-xs font-bold transition-colors disabled:opacity-50 ${
                                    active
                                      ? opt.activeClass
                                      : "bg-slate-50 border-slate-300 text-slate-700 hover:bg-slate-100"
                                  }`}
                                >
                                  {opt.code}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            disabled={!canMutateDaily}
                            value={row.note}
                            onChange={(e) =>
                              updateStudentNote(
                                row.student_enrollment_id,
                                e.target.value
                              )
                            }
                            placeholder="Catatan singkat (opsional)..."
                            className="w-full h-8 rounded-md border border-wan-line px-2.5 text-xs focus:outline-none focus:border-[#0F766E] disabled:bg-slate-100"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Sticky Mobile Action Bar */}
              <div className="sticky bottom-0 md:hidden z-20 -mx-4 px-4 py-2.5 bg-[#0A0E16]/95 backdrop-blur border-t border-[#232B38] flex items-center gap-2 shadow-lg">
                <button
                  type="button"
                  disabled={!canMutateDaily || loadingDaily}
                  onClick={handleMarkAllPresent}
                  className="h-10 flex-1 rounded-lg border border-[#0F766E] bg-[#161F2E] text-[#2DD4BF] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>Semua Hadir</span>
                </button>
                <button
                  type="button"
                  disabled={!canMutateDaily || loadingDaily || savingDaily}
                  onClick={handleSaveDaily}
                  className="h-10 flex-1 rounded-lg bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingDaily ? "Menyimpan..." : "Simpan Absensi"}</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ================= TAB 2: REKAP BULANAN ================= */}
      {activeTab === "recap" && (
        <div className="space-y-3">
          <div className="bg-white rounded-lg border border-wan-line p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-wan-ink">
                <span>Bulan:</span>
                <select
                  value={`${recapYear}-${String(recapMonth).padStart(2, "0")}`}
                  onChange={(e) => {
                    const [y, m] = e.target.value.split("-").map(Number);
                    if (y && m) {
                      setRecapYear(y);
                      setRecapMonth(m);
                    }
                  }}
                  className="h-10 sm:h-9 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-semibold focus:outline-none focus:border-[#0F766E]"
                >
                  {semesterMonths.map((m) => (
                    <option
                      key={`${m.year}-${m.month}`}
                      value={`${m.year}-${String(m.month).padStart(2, "0")}`}
                    >
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <span className="rounded-md bg-[#CCFBF1] border border-[#0F766E]/30 px-2.5 py-1 text-[11px] font-bold text-[#0F766E]">
                Hari Efektif Bulan Ini: {effectiveDaysInMonth} Hari
              </span>
            </div>

            <div className="text-[11px] text-wan-slate">
              <strong>Legenda:</strong> H = Hadir · S = Sakit · I = Izin · A = Alpa · T = Terlambat
            </div>
          </div>

          {recapRows.length === 0 && !loadingRecap ? (
            <EmptyStateBanner
              title="Belum Ada Siswa di Kelas Aktif"
              description="Tambahkan peserta didik terlebih dahulu di menu Data Siswa untuk melihat rekap bulanan."
            />
          ) : (
            <div className="bg-white rounded-lg border border-wan-line overflow-hidden">
              <div className="px-3.5 py-2 border-b border-wan-line bg-slate-50 text-[11px] text-wan-slate flex items-center justify-between gap-2">
                <span>
                  Geser tabel ke kanan untuk melihat tanggal 1–{daysInRecapMonth} dan total H/S/I/A/T.
                </span>
                <span className="font-mono font-semibold text-wan-ink">
                  {monthLabel}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border-collapse">
                  <thead className="bg-[#0A0E16] text-white">
                    <tr>
                      <th className="px-2 py-2 text-center border-r border-[#232B38] w-9">
                        No
                      </th>
                      <th className="sticky left-0 z-10 bg-[#0A0E16] px-3 py-2 text-left border-r border-[#232B38] min-w-[165px]">
                        Nama Siswa
                      </th>
                      {Array.from({ length: daysInRecapMonth }, (_, idx) => {
                        const day = idx + 1;
                        const iso = `${recapYear}-${String(recapMonth).padStart(
                          2,
                          "0"
                        )}-${String(day).padStart(2, "0")}`;
                        const st = resolveCalendarDateStatus(iso, calendarEvents, schoolDaysPerWeek);
                        return (
                          <th
                            key={day}
                            className={`px-1 py-2 text-center min-w-[26px] font-mono border-r border-[#232B38] ${
                              st.isHoliday
                                ? "bg-rose-900/70 text-rose-100"
                                : st.isWeekend
                                ? "bg-[#1E293B] text-slate-300"
                                : ""
                            }`}
                          >
                            {day}
                          </th>
                        );
                      })}
                      <th className="px-2 py-2 text-center bg-[#0F766E] min-w-[32px]">H</th>
                      <th className="px-2 py-2 text-center bg-amber-700 min-w-[32px]">S</th>
                      <th className="px-2 py-2 text-center bg-blue-700 min-w-[32px]">I</th>
                      <th className="px-2 py-2 text-center bg-rose-700 min-w-[32px]">A</th>
                      <th className="px-2 py-2 text-center bg-violet-700 min-w-[32px]">T</th>
                      <th className="px-2.5 py-2 text-center min-w-[54px]">% Hadir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-wan-line">
                    {recapRows.map((row, idx) => (
                      <tr key={row.student_enrollment_id} className="hover:bg-slate-50">
                        <td className="px-2 py-2 text-center font-mono text-slate-500 border-r border-slate-200">
                          {row.attendance_number ?? idx + 1}
                        </td>
                        <td className="sticky left-0 z-10 bg-white px-3 py-2 font-semibold text-wan-ink border-r border-slate-200 whitespace-nowrap">
                          {row.student_name}
                        </td>
                        {Array.from({ length: daysInRecapMonth }, (_, dIdx) => {
                          const day = dIdx + 1;
                          const val = row.days[day];
                          const iso = `${recapYear}-${String(recapMonth).padStart(
                            2,
                            "0"
                          )}-${String(day).padStart(2, "0")}`;
                          const st = resolveCalendarDateStatus(iso, calendarEvents, schoolDaysPerWeek);

                          const cellBg =
                            val === "S"
                              ? "bg-amber-50 text-amber-800 font-bold"
                              : val === "I"
                              ? "bg-blue-50 text-blue-800 font-bold"
                              : val === "A"
                              ? "bg-rose-50 text-rose-800 font-bold"
                              : val === "T"
                              ? "bg-violet-50 text-violet-800 font-bold"
                              : val === "H"
                              ? "text-emerald-700 font-semibold"
                              : st.isHoliday
                              ? "bg-rose-50/70 text-slate-400"
                              : st.isWeekend
                              ? "bg-slate-100 text-slate-400"
                              : "text-slate-300";

                          return (
                            <td
                              key={day}
                              className={`px-1 py-2 text-center font-mono border-r border-slate-100 ${cellBg}`}
                            >
                              {val ?? "·"}
                            </td>
                          );
                        })}
                        <td className="px-2 py-2 text-center font-mono font-bold text-emerald-800 bg-emerald-50/40">
                          {row.total_h}
                        </td>
                        <td className="px-2 py-2 text-center font-mono font-bold text-amber-800 bg-amber-50/40">
                          {row.total_s}
                        </td>
                        <td className="px-2 py-2 text-center font-mono font-bold text-blue-800 bg-blue-50/40">
                          {row.total_i}
                        </td>
                        <td className="px-2 py-2 text-center font-mono font-bold text-rose-800 bg-rose-50/40">
                          {row.total_a}
                        </td>
                        <td className="px-2 py-2 text-center font-mono font-bold text-violet-800 bg-violet-50/40">
                          {row.total_t}
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono font-bold text-wan-ink">
                          {row.attendance_percent !== null
                            ? `${row.attendance_percent}%`
                            : "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: SINKRON KE E-RAPOR ================= */}
      {activeTab === "sync" && (
        <div className="space-y-3">
          <div className="bg-white rounded-lg border border-wan-line p-3.5 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1 max-w-lg">
                <div>
                  <label className="block text-[11px] font-semibold text-wan-slate mb-1">
                    Dari Tanggal (Opsional)
                  </label>
                  <input
                    type="date"
                    value={syncDateFrom}
                    onChange={(e) => setSyncDateFrom(e.target.value)}
                    className="w-full h-10 sm:h-9 rounded-lg border border-wan-line px-2.5 font-mono text-xs focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-wan-slate mb-1">
                    Sampai Tanggal (Opsional)
                  </label>
                  <input
                    type="date"
                    value={syncDateTo}
                    onChange={(e) => setSyncDateTo(e.target.value)}
                    className="w-full h-10 sm:h-9 rounded-lg border border-wan-line px-2.5 font-mono text-xs focus:outline-none focus:border-[#0F766E]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(syncDateFrom || syncDateTo) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSyncDateFrom("");
                      setSyncDateTo("");
                    }}
                    className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-wan-mist hover:bg-slate-200 text-xs font-semibold text-wan-ink"
                  >
                    Reset Rentang
                  </button>
                )}
                <ActionButton
                  variant="primary"
                  icon={<RefreshCw className="w-3.5 h-3.5" />}
                  disabled={!canApplySync}
                  loading={applyingSync}
                  onClick={() => setConfirmSyncOpen(true)}
                  className="h-10 sm:h-9 w-full sm:w-auto"
                >
                  Terapkan ke Kehadiran E-Rapor ({selectedSyncIds.size})
                </ActionButton>
              </div>
            </div>

            <div className="rounded-lg bg-[#CCFBF1]/60 border border-[#2DD4BF] px-3 py-2 text-[11px] text-[#0A0E16]">
              <strong>Aturan Sinkronisasi Aman:</strong> Status <strong>H (Hadir)</strong> &{" "}
              <strong>T (Terlambat)</strong> dihitung hadir dan tidak menambah S/I/A. Siswa yang{" "}
              <strong>belum memiliki catatan absensi harian</strong> tidak dicentang secara default
              agar data manual di E-Rapor tidak tertimpa angka nol.
            </div>
          </div>

          {!schemaStatus.ready ? (
            <AlertBanner
              tone="error"
              message="Tabel Absensi Harian (migrasi 026) belum diterapkan di database, sehingga sinkronisasi ke Kehadiran E-Rapor belum dapat dijalankan."
              onClose={() => {}}
            />
          ) : totalDailyEntries === 0 && !loadingSync ? (
            <EmptyStateBanner
              tone="info"
              title="Belum Ada Catatan Absensi Harian"
              description="Isi absensi harian pada tab '1. Input Harian' terlebih dahulu sebelum menyinkronkan jumlah Sakit, Izin, dan Alpa ke menu Kehadiran & Catatan E-Rapor."
              actionLabel="Buka Input Harian"
              onAction={() => setActiveTab("input")}
            />
          ) : (
            <div className="bg-white rounded-lg border border-wan-line overflow-x-auto">
              <div className="px-3.5 py-2.5 border-b border-wan-line bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-wan-ink">
                  Total entri harian terdeteksi: <strong>{totalDailyEntries}</strong> · Dipilih:{" "}
                  <strong className="text-[#0F766E]">{selectedSyncIds.size}</strong> siswa
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      setSelectedSyncIds(
                        new Set(
                          syncDiffs
                            .filter((d) => d.recorded_days_count > 0)
                            .map((d) => d.student_enrollment_id)
                        )
                      )
                    }
                    className="text-xs font-bold text-[#0F766E] hover:underline disabled:opacity-40"
                  >
                    Pilih Semua yang Ada Data
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => setSelectedSyncIds(new Set())}
                    className="text-xs font-semibold text-slate-600 hover:underline disabled:opacity-40"
                  >
                    Kosongkan Pilihan
                  </button>
                </div>
              </div>

              <table className="w-full text-xs">
                <thead className="bg-[#0A0E16] text-white">
                  <tr>
                    <th className="px-3 py-2.5 text-center w-12">Pilih</th>
                    <th className="px-3 py-2.5 text-left min-w-[180px]">Siswa</th>
                    <th className="px-3 py-2.5 text-center">Tercatat</th>
                    <th className="px-3 py-2.5 text-center">Saat Ini di E-Rapor (S/I/A)</th>
                    <th className="px-3 py-2.5 text-center">Hasil Absensi Harian (S/I/A)</th>
                    <th className="px-3 py-2.5 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-wan-line">
                  {syncDiffs.map((d, idx) => {
                    const checked = selectedSyncIds.has(d.student_enrollment_id);
                    const noData = d.recorded_days_count === 0;
                    return (
                      <tr
                        key={d.student_enrollment_id}
                        className={
                          noData
                            ? "bg-slate-50/70 text-slate-500"
                            : d.has_diff
                            ? "bg-amber-50/40"
                            : ""
                        }
                      >
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            disabled={isLocked}
                            checked={checked}
                            onChange={(e) => {
                              setSelectedSyncIds((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(d.student_enrollment_id);
                                else next.delete(d.student_enrollment_id);
                                return next;
                              });
                            }}
                            aria-label={`Pilih ${d.student_name}`}
                            className="w-4 h-4 accent-[#0F766E] rounded cursor-pointer"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-semibold text-wan-ink">
                          {d.attendance_number ?? idx + 1}. {d.student_name}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          {noData ? (
                            <span className="inline-block rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              Belum ada absen harian
                            </span>
                          ) : (
                            <span>{d.recorded_days_count} hr</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          {d.current_s} / {d.current_i} / {d.current_a}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-[#0F766E]">
                          {d.daily_s} / {d.daily_i} / {d.daily_a}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {noData ? (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-semibold">
                              Lewati (Kosong)
                            </span>
                          ) : d.has_diff ? (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
                              Berubah
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                              Sama
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Konfirmasi pindah tanggal saat ada perubahan belum disimpan */}
      <ConfirmDialog
        open={Boolean(pendingDate)}
        title="Perubahan Absensi Belum Disimpan"
        message={`Anda memiliki perubahan absensi tanggal ${formatDateId(
          selectedDate
        )} yang belum disimpan. Pindah ke tanggal ${
          pendingDate ? formatDateId(pendingDate) : "-"
        } dan abaikan perubahan tersebut?`}
        confirmLabel="Pindah Tanpa Simpan"
        cancelLabel="Tetap di Tanggal Ini"
        tone="warning"
        onConfirm={() => {
          if (pendingDate) {
            setIsDirty(false);
            setSelectedDate(pendingDate);
            setPendingDate(null);
          }
        }}
        onCancel={() => setPendingDate(null)}
      />

      {/* Konfirmasi terapkan ke Kehadiran E-Rapor */}
      <ConfirmDialog
        open={confirmSyncOpen}
        title="Sinkronkan Absensi Harian ke E-Rapor"
        message={`Terapkan hasil rekap Sakit, Izin, dan Alpa untuk ${selectedSyncIds.size} siswa terpilih ke menu Kehadiran & Catatan E-Rapor?`}
        details={[
          "Hanya kolom Sakit, Izin, dan Alpa pada siswa yang dicentang yang akan diperbarui.",
          "Catatan wali kelas dan status kenaikan kelas tetap dipertahankan.",
        ]}
        confirmLabel="Ya, Terapkan"
        tone="primary"
        busy={applyingSync}
        onConfirm={handleApplySync}
        onCancel={() => !applyingSync && setConfirmSyncOpen(false)}
      />

      {/* Modal Pratinjau Cetak & PDF Rekap Bulanan */}
      <PortalPdfPreviewModal
        open={pdfModalOpen}
        spec={monthlyPdfSpec}
        initialPaperSize={pdfPaperSize}
        onClose={() => setPdfModalOpen(false)}
      />
    </div>
  );
}
