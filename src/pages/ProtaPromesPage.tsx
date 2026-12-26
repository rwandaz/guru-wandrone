import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  bulkUpdateAtpItems,
  clearProtaPromesSchedule,
  computeProtaPromesSummary,
  formatAtpStatusLabel,
  getMonthFullLabel,
  getSemesterMonthsList,
  listAtpItems,
  listYearAtpItemsForProta,
  updateAtpItem,
} from "../api/atpApi";
import { listAcademicCalendarEvents } from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import { ActionDropdown } from "../components/ActionDropdown";
import { AlertBanner } from "../components/AlertBanner";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CurriculumFlowStrip } from "../components/CurriculumFlowStrip";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { ActionButton } from "../components/LoadingButton";
import { LockBanner } from "../components/LockBanner";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import {
  resolveSyncedSubjectId,
  writeStoredActiveSubjectId,
} from "../hooks/useActiveSubject";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpStatus,
  AtpTpItem,
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
  Subject,
  UserSession,
} from "../types";
import { buildProtaPromesExcelBuffer } from "../utils/atpExport";
import {
  buildProtaPromesExcelFileName,
  buildProtaPromesPdfFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { buildSemesterAssessmentPlan } from "../utils/effectiveWeeks";
import { getRecommendedWeeklyJp } from "../utils/kurikulumJp";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function ProtaPromesPage({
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
  const isLocked = Boolean(activeYear?.is_final_locked);
  const activeSemester: 1 | 2 = activeYear?.semester === 2 ? 2 : 1;

  const [tab, setTab] = useState<"promes" | "prota">("promes");
  const [promesSemester, setPromesSemester] = useState<1 | 2>(activeSemester);
  const [protaSemFilter, setProtaSemFilter] = useState<"all" | 1 | 2>("all");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [yearItems, setYearItems] = useState<AtpTpItem[]>([]);
  const [yearSemesters, setYearSemesters] = useState<number[]>([]);
  const [lockedYearIds, setLockedYearIds] = useState<string[]>([]);
  const [siblingYears, setSiblingYears] = useState<AcademicYear[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [autoBusy, setAutoBusy] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);

  useEffect(() => {
    setPromesSemester(activeSemester);
  }, [activeYear?.id, activeSemester]);

  const months = useMemo(() => getSemesterMonthsList(promesSemester), [promesSemester]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const promesItems = useMemo(
    () => yearItems.filter((it) => it.target_semester === promesSemester),
    [yearItems, promesSemester]
  );

  const visibleProtaItems = useMemo(
    () =>
      protaSemFilter === "all"
        ? yearItems
        : yearItems.filter((it) => it.target_semester === protaSemFilter),
    [yearItems, protaSemFilter]
  );

  const summary = useMemo(() => computeProtaPromesSummary(promesItems), [promesItems]);
  const assessmentPlan = useMemo(
    () =>
      buildSemesterAssessmentPlan({
        semester: promesSemester,
        calendarEvents,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
        schoolId: school?.id,
      }),
    [promesSemester, calendarEvents, activeClass?.grade_label, activeClass?.grade_level_id, school?.id]
  );
  const promesTotalJpWithAssessments = summary.totalJp + assessmentPlan.counts.totalAssessmentJp;
  const hasRealCalendar = calendarEvents.length > 0;
  const promesTargetYearId = useMemo(
    () => promesItems[0]?.academic_year_id || academicYearId,
    [promesItems, academicYearId]
  );
  const promesLocked = useMemo(
    () =>
      promesItems.length > 0
        ? promesItems.every((it) => lockedYearIds.includes(it.academic_year_id))
        : isLocked,
    [promesItems, lockedYearIds, isLocked]
  );
  const readOnly = promesLocked || !schemaStatus.ready;

  useEffect(() => {
    let cancelled = false;
    webApi
      .listSubjects()
      .then((list) => {
        if (cancelled) return;
        const activeList = list.filter((s) => s.is_active);
        setSubjects(activeList);
        setSelectedSubjectId((prev) =>
          resolveSyncedSubjectId(activeList, prev, school?.id)
        );
      })
      .catch((e) => {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : "Gagal memuat mata pelajaran.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [school?.id]);

  useEffect(() => {
    let cancelled = false;
    const label = (activeYear?.year_label || "").trim().toLowerCase();
    if (!label) {
      setSiblingYears(activeYear ? [activeYear] : []);
      return;
    }
    webApi
      .listAcademicYears()
      .then((all) => {
        if (cancelled) return;
        const matched = all.filter(
          (y) => (y.year_label || "").trim().toLowerCase() === label
        );
        setSiblingYears(matched.length > 0 ? matched : activeYear ? [activeYear] : []);
      })
      .catch(() => {
        if (!cancelled) setSiblingYears(activeYear ? [activeYear] : []);
      });
    return () => {
      cancelled = true;
    };
  }, [activeYear?.id, activeYear?.year_label]);

  const promesCalendarYearId = useMemo(() => {
    const match = siblingYears.find((y) => y.semester === promesSemester);
    return match?.id || promesItems[0]?.academic_year_id || academicYearId;
  }, [siblingYears, promesSemester, promesItems, academicYearId]);

  useEffect(() => {
    if (!promesCalendarYearId) {
      setCalendarEvents([]);
      return;
    }
    let cancelled = false;
    listAcademicCalendarEvents(promesCalendarYearId)
      .then((res) => {
        if (!cancelled) setCalendarEvents(res.events);
      })
      .catch(() => {
        if (!cancelled) setCalendarEvents([]);
      });
    return () => {
      cancelled = true;
    };
  }, [promesCalendarYearId]);

  const loadData = useCallback(async () => {
    if (!academicYearId || !selectedSubjectId) {
      setYearItems([]);
      setYearSemesters([]);
      setLockedYearIds([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const [semRes, yrRes] = await Promise.all([
        listAtpItems({
          academicYearId,
          subjectId: selectedSubjectId,
          gradeLevelId: activeClass?.grade_level_id ?? null,
        }),
        listYearAtpItemsForProta({
          yearLabel: activeYear?.year_label ?? "",
          subjectId: selectedSubjectId,
          gradeLevelId: activeClass?.grade_level_id ?? null,
          fallbackAcademicYearId: academicYearId,
        }),
      ]);
      // Murni baca baris ATP nyata dari alur_tujuan_pembelajaran — tanpa fallback paksa ke TP mentah!
      setYearItems(yrRes.atpRows);
      setYearSemesters(yrRes.semestersFound);
      setLockedYearIds(yrRes.lockedYearIds);
      setSchemaStatus(semRes.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat data Prota & Promes.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, selectedSubjectId, activeClass?.grade_level_id, activeYear?.year_label]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const recommendedJp = useMemo(
    () =>
      getRecommendedWeeklyJp({
        subject: selectedSubject,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
      }),
    [selectedSubject, activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const yearTotalJp = useMemo(
    () => visibleProtaItems.reduce((s, it) => s + (it.jp_allocation ?? 0), 0),
    [visibleProtaItems]
  );
  const semesterTotalJp = useMemo(
    () => promesItems.reduce((s, it) => s + (it.jp_allocation ?? 0), 0),
    [promesItems]
  );

  async function handleSetMonthWeek(
    item: AtpTpItem,
    nextMonth: number | null,
    nextWeek: number | null
  ) {
    if (!schemaStatus.ready || lockedYearIds.includes(item.academic_year_id)) return;
    const rowKey = item.atp_id ?? item.id;
    setSavingKey(rowKey);
    setErr(null);
    try {
      await updateAtpItem(item.academic_year_id || academicYearId, {
        id: item.id,
        atp_id: item.atp_id ?? null,
        source_type: item.source_type ?? "pedoman",
        planned_month: nextMonth,
        planned_week: nextMonth ? nextWeek ?? 1 : null,
      });
      setYearItems((prev) =>
        prev.map((x) =>
          (x.atp_id ?? x.id) === rowKey
            ? { ...x, planned_month: nextMonth, planned_week: nextMonth ? nextWeek ?? 1 : null }
            : x
        )
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan jadwal Promes.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleAutoMapFromCalendar() {
    if (readOnly || promesItems.length === 0) return;
    if (!hasRealCalendar) return;
    setAutoBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const mCount = months.length; // 6 bulan per semester
      const nCount = promesItems.length;
      const bucketCounts = new Array<number>(mCount).fill(0);

      // Sebarkan merata ke seluruh 6 bulan semester tanpa menumpuk/menyisakan bulan kosong
      // (dan tidak menimpa jp_allocation maupun bentrok saat 1 TP memiliki beberapa ATP)
      const groupedByYear = new Map<
        string,
        Array<{ id: string; atp_id: string | null; planned_month: number; planned_week: number }>
      >();

      promesItems.forEach((item, idx) => {
        const monthIdx =
          nCount >= mCount
            ? Math.min(mCount - 1, Math.floor((idx * mCount) / nCount))
            : nCount === 1
            ? 0
            : Math.round((idx * (mCount - 1)) / (nCount - 1));
        const plannedMonth = months[monthIdx].month;
        bucketCounts[monthIdx] += 1;
        const plannedWeek = Math.min(4, bucketCounts[monthIdx]);

        const yId = item.academic_year_id || academicYearId;
        const list = groupedByYear.get(yId) ?? [];
        list.push({
          id: item.id,
          atp_id: item.atp_id ?? null,
          planned_month: plannedMonth,
          planned_week: plannedWeek,
        });
        groupedByYear.set(yId, list);
      });

      for (const [yId, updates] of groupedByYear.entries()) {
        await bulkUpdateAtpItems(yId, updates);
      }

      setMsg(
        `Berhasil memetakan ${nCount} unit ATP secara merata ke seluruh bulan Promes Semester ${promesSemester}.`
      );
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memetakan jadwal otomatis.");
    } finally {
      setAutoBusy(false);
    }
  }

  async function handleClearSchedule() {
    if (readOnly || !selectedSubjectId) return;
    setClearing(true);
    setErr(null);
    try {
      await clearProtaPromesSchedule({
        academicYearId: promesTargetYearId,
        subjectId: selectedSubjectId,
        gradeLevelId: activeClass?.grade_level_id ?? null,
      });
      setConfirmClearOpen(false);
      setMsg(`Jadwal Promes Semester ${promesSemester} dikosongkan.`);
      await loadData();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengosongkan jadwal.");
      setConfirmClearOpen(false);
    } finally {
      setClearing(false);
    }
  }

  async function handleProtaUpdateJp(item: AtpTpItem, rawVal: string) {
    if (lockedYearIds.includes(item.academic_year_id)) return;
    const num = rawVal.trim() ? Number(rawVal) : null;
    if (num !== null && (!Number.isFinite(num) || num < 1 || num > 200)) return;
    const rowKey = item.atp_id ?? item.id;
    setSavingKey(rowKey);
    setErr(null);
    try {
      await updateAtpItem(item.academic_year_id || academicYearId, {
        id: item.id,
        atp_id: item.atp_id ?? null,
        source_type: item.source_type ?? "pedoman",
        jp_allocation: num,
      });
      setYearItems((prev) =>
        prev.map((x) =>
          (x.atp_id ?? x.id) === rowKey ? { ...x, jp_allocation: num } : x
        )
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memperbarui JP.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleProtaCycleStatus(item: AtpTpItem) {
    if (lockedYearIds.includes(item.academic_year_id)) return;
    const order: AtpStatus[] = ["PLANNED", "IN_PROGRESS", "COMPLETED"];
    const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
    const rowKey = item.atp_id ?? item.id;
    setSavingKey(rowKey);
    setErr(null);
    try {
      await updateAtpItem(item.academic_year_id || academicYearId, {
        id: item.id,
        atp_id: item.atp_id ?? null,
        source_type: item.source_type ?? "pedoman",
        status: nextStatus,
      });
      setYearItems((prev) =>
        prev.map((x) =>
          (x.atp_id ?? x.id) === rowKey ? { ...x, status: nextStatus } : x
        )
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memperbarui status.");
    } finally {
      setSavingKey(null);
    }
  }

  async function handleExportExcel() {
    const targetItems = tab === "prota" ? visibleProtaItems : promesItems;
    if (!selectedSubject || targetItems.length === 0) return;
    try {
      const buf = await buildProtaPromesExcelBuffer({
        school,
        activeYear: activeYear ? { ...activeYear, semester: promesSemester } : null,
        activeClass,
        subjectName: selectedSubject.name,
        items: targetItems,
        calendarEvents,
      });
      const fileName = buildProtaPromesExcelFileName({
        subjectName: selectedSubject.name,
        className: activeClass?.name ?? null,
        academicYear: activeYear ? { ...activeYear, semester: promesSemester } : null,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Berhasil mengekspor Prota & Promes: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengekspor Excel.");
    }
  }

  function openPdf(mode: "prota" | "promes") {
    if (!selectedSubject) return;
    const target = mode === "prota" ? visibleProtaItems : promesItems;
    if (target.length === 0) return;
    const pdfYear =
      mode === "promes" && activeYear
        ? { ...activeYear, semester: promesSemester }
        : activeYear;
    const fileName = buildProtaPromesPdfFileName({
      mode,
      subjectName: selectedSubject.name,
      className: activeClass?.name ?? null,
      academicYear: pdfYear,
    });
    setPdfSpec({
      kind: "prota_promes",
      mode,
      title: `${mode === "prota" ? "Program Tahunan (Prota)" : `Program Semester (Promes) Semester ${promesSemester}`} — ${
        selectedSubject.name
      }`,
      fileName,
      school,
      activeYear: pdfYear,
      activeClass,
      session,
      subjectName: selectedSubject.name,
      items: target,
      calendarEvents,
    });
  }

  if (!academicYearId) {
    return (
      <EmptyStateBanner
        title="Belum Ada Tahun Ajaran Aktif"
        description="Pilih Tahun Ajaran terlebih dahulu untuk mengelola Prota & Promes."
        actionLabel="Buka Tahun Ajaran"
        targetPage="academic_years"
        onNavigate={onNavigate}
      />
    );
  }

  const activeList = tab === "prota" ? visibleProtaItems : promesItems;

  return (
    <div className="w-full space-y-3.5 pb-6">
      <CurriculumFlowStrip current="prota_promes" onNavigate={onNavigate} />

      {isLocked && (
        <LockBanner
          activeYear={activeYear}
          subjectLabel="Perubahan jadwal Prota & Promes"
          onNavigate={onNavigate}
        />
      )}
      {!schemaStatus.ready && schemaStatus.warningMessage && (
        <EmptyStateBanner
          tone="info"
          title="Menunggu Migrasi Database"
          description={schemaStatus.warningMessage}
        />
      )}
      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
      {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

      {/* Bar Kontrol Seragam: Kiri (Mapel + Filter Semester) | Kanan (Tab Promes/Prota) */}
      <div className="bg-white rounded-lg border border-wan-line p-3 space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                writeStoredActiveSubjectId(e.target.value, school?.id);
              }}
              aria-label="Pilih Mata Pelajaran"
              className="h-10 sm:h-9 w-full sm:w-60 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-semibold text-wan-ink"
            >
              {subjects.length === 0 ? (
                <option value="">-- Belum Ada Mapel --</option>
              ) : (
                subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </select>

            {tab === "promes" ? (
              <div className="flex w-full sm:w-auto max-w-full overflow-x-auto items-center rounded-xl border border-wan-line bg-slate-50 p-0.5">
                {([1, 2] as const).map((sem) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() => setPromesSemester(sem)}
                    className={`flex-1 sm:flex-none h-8 px-3 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                      promesSemester === sem
                        ? "bg-[#0E3F82] text-white"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    Semester {sem}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex w-full sm:w-auto max-w-full overflow-x-auto items-center rounded-xl border border-wan-line bg-slate-50 p-0.5">
                {(
                  [
                    { val: "all" as const, label: "Semua (Semester 1 & 2)", shortLabel: "Semua" },
                    { val: 1 as const, label: "Semester 1", shortLabel: "Semester 1" },
                    { val: 2 as const, label: "Semester 2", shortLabel: "Semester 2" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={String(opt.val)}
                    type="button"
                    onClick={() => setProtaSemFilter(opt.val)}
                    className={`flex-1 sm:flex-none h-8 px-2.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                      protaSemFilter === opt.val
                        ? "bg-[#0E3F82] text-white"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    <span className="hidden sm:inline">{opt.label}</span>
                    <span className="sm:hidden">{opt.shortLabel}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:inline-flex sm:h-9 w-full sm:w-auto max-w-full items-center gap-0.5 rounded-xl bg-slate-100 border border-wan-line p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setTab("promes")}
              className={`h-8 sm:h-full inline-flex items-center justify-center px-3 rounded-lg font-bold transition-colors whitespace-nowrap ${
                tab === "promes"
                  ? "bg-[#0E3F82] text-white shadow-sm"
                  : "text-wan-slate hover:text-wan-ink"
              }`}
            >
              <span className="sm:hidden">Promes</span>
              <span className="hidden sm:inline">1. Program Semester (Promes)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("prota")}
              className={`h-8 sm:h-full inline-flex items-center justify-center px-3 rounded-lg font-bold transition-colors whitespace-nowrap ${
                tab === "prota"
                  ? "bg-[#0E3F82] text-white shadow-sm"
                  : "text-wan-slate hover:text-wan-ink"
              }`}
            >
              <span className="sm:hidden">Prota</span>
              <span className="hidden sm:inline">2. Program Tahunan (Prota)</span>
            </button>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
          {tab === "promes" && promesItems.length > 0 && (
            <ActionButton
              variant="danger"
              disabled={readOnly}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => setConfirmClearOpen(true)}
            >
              Kosongkan Jadwal
            </ActionButton>
          )}
          <ActionDropdown
            label="Cetak / Excel"
            variant="secondary-white"
            icon={<Printer className="w-3.5 h-3.5 text-[#0E3F82]" />}
            items={[
              {
                key: "pdf_promes",
                label: "Pratinjau & Cetak Promes (A4/F4 Landscape)",
                icon: <Printer className="w-4 h-4" />,
                disabled: !selectedSubject || promesItems.length === 0,
                onClick: () => openPdf("promes"),
              },
              {
                key: "pdf_prota",
                label: "Pratinjau & Cetak Prota (A4/F4 Portrait)",
                icon: <Printer className="w-4 h-4" />,
                disabled: !selectedSubject || visibleProtaItems.length === 0,
                onClick: () => openPdf("prota"),
              },
              {
                key: "xlsx_prota_promes",
                label: "Ekspor Excel Prota & Promes (.xlsx)",
                icon: <FileSpreadsheet className="w-4 h-4" />,
                disabled: !selectedSubject || activeList.length === 0,
                onClick: handleExportExcel,
              },
            ]}
          />
          {tab === "promes" && promesItems.length > 0 && (
            <ActionButton
              variant="primary"
              loading={autoBusy}
              disabled={readOnly || !hasRealCalendar}
              icon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={handleAutoMapFromCalendar}
            >
              Petakan Otomatis
            </ActionButton>
          )}
        </div>
      </div>

      {/* Jujur melapor bila Kalender Pendidikan belum diisi (tanpa fallback paksa 18/16 minggu) */}
      {tab === "promes" && promesItems.length > 0 && !hasRealCalendar && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarDays className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>Kalender Pendidikan semester ini belum diatur.</strong> Atur agenda &amp; hari libur
              terlebih dahulu agar tombol <strong>Petakan Otomatis</strong> menghitung minggu efektif nyata
              (Anda tetap bisa klik sel bulan secara manual).
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("calendar")}
            className="h-8 px-3 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-bold shrink-0"
          >
            Buka Kalender
          </button>
        </div>
      )}

      {tab === "promes" && promesItems.length > 0 && (() => {
        const totalWithAssess = promesTotalJpWithAssessments;
        const diff = totalWithAssess - recommendedJp.jpPerSemester;
        const isOver = diff > 0;
        const badgeCls =
          diff === 0
            ? "bg-emerald-100 text-emerald-800"
            : diff < 0
            ? "bg-amber-100 text-amber-900"
            : "bg-rose-100 text-rose-800";
        const badgeText =
          diff === 0
            ? "Sesuai Target"
            : diff < 0
            ? `Kurang ${Math.abs(diff)} JP`
            : `Over-JP (+${diff} JP)`;
        return (
          <div
            className={`rounded-lg border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
              isOver
                ? "border-rose-200 bg-rose-50 text-rose-900"
                : "border-[#0E3F82]/30 bg-blue-50/40 text-slate-800"
            }`}
          >
            <div>
              <strong>Promes Semester {promesSemester}</strong> — Materi{" "}
              <strong className="font-mono text-[#0E3F82]">{semesterTotalJp} JP</strong> + Asesmen{" "}
              <strong className="font-mono text-amber-800">
                {assessmentPlan.counts.totalAssessmentJp} JP
              </strong>{" "}
              = <strong className={`font-mono ${isOver ? "text-rose-800" : "text-[#0E3F82]"}`}>{totalWithAssess} JP</strong> vs target{" "}
              <strong className="font-mono">{recommendedJp.jpPerSemester} JP</strong>
              {isOver && ` (melebihi ${diff} JP)`}.
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}`}>
                {badgeText}
              </span>
              {isOver && (
                <button
                  type="button"
                  onClick={() => onNavigate("atp")}
                  className="px-2.5 py-1 rounded-md border border-rose-300 bg-white hover:bg-rose-100 text-[11px] font-bold text-rose-900 whitespace-nowrap shrink-0"
                >
                  Sesuaikan JP di ATP
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {tab === "prota" && visibleProtaItems.length > 0 && (() => {
        const target =
          protaSemFilter === "all" ? recommendedJp.jpPerYear : recommendedJp.jpPerSemester;
        const diff = yearTotalJp - target;
        const badgeCls =
          diff === 0
            ? "bg-emerald-100 text-emerald-800"
            : diff < 0
            ? "bg-amber-100 text-amber-900"
            : "bg-rose-100 text-rose-800";
        const badgeText =
          diff === 0
            ? "Sesuai Target"
            : diff < 0
            ? `Kurang ${Math.abs(diff)} JP`
            : `Lebih ${diff} JP`;
        return (
          <div className="rounded-lg border border-[#0E3F82]/30 bg-blue-50/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-800">
              <strong>
                Prota ({activeYear?.year_label || "-"}) ·{" "}
                {protaSemFilter === "all"
                  ? yearSemesters.length >= 2
                    ? "Semester 1 & 2"
                    : `Semester ${yearSemesters[0] ?? activeSemester}`
                  : `Semester ${protaSemFilter}`}
              </strong>{" "}
              — Total: <strong className="font-mono text-[#0E3F82]">{yearTotalJp} JP</strong> vs target{" "}
              <strong className="font-mono">{target} JP</strong>.
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}`}>
              {badgeText}
            </span>
          </div>
        );
      })()}

      {loading ? (
        <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
          Memuat matriks Prota &amp; Promes...
        </div>
      ) : activeList.length === 0 ? (
        <EmptyStateBanner
          tone="info"
          title="Belum Ada ATP untuk Dipetakan"
          description={`Belum ada baris ATP tersusun untuk ${
            selectedSubject?.name ?? "mata pelajaran ini"
          }. Susun ATP terlebih dahulu di menu ATP, lalu atur jadwal bulan & minggu Promes di sini.`}
          actionLabel="Buka ATP"
          targetPage="atp"
          onNavigate={onNavigate}
        />
      ) : tab === "promes" ? (
        <>
          {/* Desktop Interactive Promes Matrix */}
          <div className="hidden md:block bg-white rounded-lg border border-wan-line overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[760px]">
              <thead className="bg-[#0E3F82] text-white">
                <tr>
                  <th className="px-2.5 py-2.5 text-center w-10">No</th>
                  <th className="px-2.5 py-2.5 text-center w-20">Kode TP</th>
                  <th className="px-3 py-2.5 text-left">Lingkup Materi / Unit ATP</th>
                  <th className="px-2 py-2.5 text-center w-12">JP</th>
                  {months.map((m) => (
                    <th key={m.month} className="px-1.5 py-2.5 text-center w-16">
                      {m.shortLabel}
                    </th>
                  ))}
                  <th className="px-2 py-2.5 text-center w-24">Minggu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {promesItems.map((item, idx) => {
                  const rowKey = item.atp_id ?? item.id;
                  const busyRow = savingKey === rowKey;
                  return (
                    <tr key={rowKey} className="hover:bg-slate-50">
                      <td className="px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                      <td className="px-2.5 py-2 text-center font-mono font-bold text-[#0F172A]">
                        {item.tp_code}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-wan-ink">
                          {item.material_scope || item.description}
                        </div>
                      </td>
                      <td className="px-2 py-2 text-center font-mono font-bold tabular-nums">
                        {item.jp_allocation ?? "-"}
                      </td>
                      {months.map((m) => {
                        const hit = item.planned_month === m.month;
                        return (
                          <td key={m.month} className="px-1 py-1.5 text-center">
                            <button
                              type="button"
                              disabled={readOnly || busyRow}
                              onClick={() =>
                                void handleSetMonthWeek(
                                  item,
                                  hit ? null : m.month,
                                  hit ? null : item.planned_week || 1
                                )
                              }
                              title={
                                hit
                                  ? "Klik untuk batal jadwalkan bulan ini"
                                  : `Jadwalkan di ${m.label}`
                              }
                              className={`w-full h-7 rounded font-mono text-[11px] font-bold transition-colors disabled:opacity-50 ${
                                hit
                                  ? item.status === "COMPLETED"
                                    ? "bg-[#0E3F82] text-white"
                                    : item.status === "IN_PROGRESS"
                                    ? "bg-amber-300 text-[#0F172A]"
                                    : "bg-[#0E3F82] text-white"
                                  : "bg-slate-50 hover:bg-blue-50 text-slate-300 hover:text-[#0E3F82] border border-transparent hover:border-blue-300"
                              }`}
                            >
                              {hit ? `${item.jp_allocation ?? "✓"}` : "+"}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-2 py-1.5 text-center">
                        <select
                          disabled={readOnly || busyRow || !item.planned_month}
                          value={item.planned_week ?? ""}
                          onChange={(e) =>
                            void handleSetMonthWeek(
                              item,
                              item.planned_month ?? null,
                              e.target.value ? Number(e.target.value) : null
                            )
                          }
                          aria-label="Pilih Minggu Ke"
                          className="h-7 w-full rounded border border-wan-line bg-white px-1 text-[11px] font-semibold disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          <option value="">-</option>
                          {[1, 2, 3, 4, 5].map((w) => (
                            <option key={w} value={w}>
                              M{w}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
                {assessmentPlan.rows.map((ar) => {
                  const rowTint =
                    ar.kind === "STS" || ar.kind === "SAS"
                      ? "bg-rose-50/60"
                      : ar.kind === "TKA"
                      ? "bg-indigo-50/60"
                      : "bg-amber-50/50";
                  const chipCls =
                    ar.kind === "STS" || ar.kind === "SAS"
                      ? "bg-rose-100 text-rose-800 border-rose-200"
                      : ar.kind === "TKA"
                      ? "bg-indigo-100 text-indigo-800 border-indigo-200"
                      : "bg-amber-100 text-amber-900 border-amber-200";
                  return (
                    <tr key={ar.id} className={rowTint}>
                      <td className="px-2 py-2 text-center font-mono text-[10px] font-bold text-slate-500">
                        AS
                      </td>
                      <td className="px-2.5 py-2">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${chipCls}`}
                        >
                          {ar.shortLabel}
                        </span>
                      </td>
                      <td className="px-2.5 py-2">
                        <div className="font-semibold text-wan-ink">{ar.label}</div>
                        <div className="text-[10.5px] text-slate-500">{ar.note}</div>
                      </td>
                      <td className="px-2 py-2 text-center font-mono font-bold text-wan-ink">
                        {ar.jp}
                      </td>
                      {months.map((m) => (
                        <td key={m.month} className="px-1 py-1 text-center">
                          {ar.month === m.month ? (
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${chipCls}`}
                            >
                              M{ar.week}
                            </span>
                          ) : (
                            <span className="text-slate-300">-</span>
                          )}
                        </td>
                      ))}
                      <td className="px-2 py-2 text-center text-[10px] font-semibold text-slate-500">
                        {ar.source === "calendar" ? "Kalender" : "Otomatis"}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-blue-50/70 font-bold text-[#0F172A]">
                  <td colSpan={3} className="px-2.5 py-2 text-right">
                    TOTAL JP PER BULAN (Materi + Asesmen)
                  </td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums">
                    {promesTotalJpWithAssessments}
                  </td>
                  {months.map((m) => {
                    const assessJp = assessmentPlan.rows
                      .filter((ar) => ar.month === m.month)
                      .reduce((sum, ar) => sum + ar.jp, 0);
                    const totalMonth = (summary.monthlyJp[m.month] || 0) + assessJp;
                    return (
                      <td key={m.month} className="px-2 py-2 text-center font-mono tabular-nums">
                        {totalMonth || "-"}
                      </td>
                    );
                  })}
                  <td className="px-2 py-2 text-center">-</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Mobile Interactive Promes Cards */}
          <div className="md:hidden space-y-2.5">
            {promesItems.map((item, idx) => {
              const rowKey = item.atp_id ?? item.id;
              const busyRow = savingKey === rowKey;
              return (
                <div
                  key={rowKey}
                  className="bg-white rounded-lg border border-wan-line p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-6 h-6 rounded bg-slate-100 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        #{idx + 1}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#0E3F82] text-white font-mono text-[11px] font-bold shrink-0">
                        {item.tp_code}
                      </span>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#0E3F82]">
                      {item.jp_allocation ?? "-"} JP
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-wan-ink">
                    {item.material_scope || item.description}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      disabled={readOnly || busyRow}
                      value={item.planned_month ?? ""}
                      onChange={(e) =>
                        void handleSetMonthWeek(
                          item,
                          e.target.value ? Number(e.target.value) : null,
                          item.planned_week || 1
                        )
                      }
                      className="h-10 rounded-lg border border-wan-line bg-white px-2 text-xs font-semibold"
                    >
                      <option value="">-- Bulan --</option>
                      {months.map((m) => (
                        <option key={m.month} value={m.month}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <select
                      disabled={readOnly || busyRow || !item.planned_month}
                      value={item.planned_week ?? ""}
                      onChange={(e) =>
                        void handleSetMonthWeek(
                          item,
                          item.planned_month ?? null,
                          e.target.value ? Number(e.target.value) : null
                        )
                      }
                      className="h-10 rounded-lg border border-wan-line bg-white px-2 text-xs font-semibold disabled:bg-slate-100"
                    >
                      <option value="">-- Minggu --</option>
                      {[1, 2, 3, 4, 5].map((w) => (
                        <option key={w} value={w}>
                          Minggu ke-{w}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
            <div className="bg-white rounded-lg border border-wan-line p-3 space-y-2">
              <div className="text-xs font-bold text-wan-ink">
                Agenda Asesmen Semester {promesSemester} (Otomatis)
              </div>
              <div className="space-y-1.5">
                {assessmentPlan.rows.map((ar) => {
                  const chipCls =
                    ar.kind === "STS" || ar.kind === "SAS"
                      ? "bg-rose-100 text-rose-800 border-rose-200"
                      : ar.kind === "TKA"
                      ? "bg-indigo-100 text-indigo-800 border-indigo-200"
                      : "bg-amber-100 text-amber-900 border-amber-200";
                  return (
                    <div
                      key={`mob-${ar.id}`}
                      className="flex items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${chipCls}`}>
                          {ar.shortLabel}
                        </span>
                        <span className="font-medium text-wan-ink truncate">{ar.monthName} (M{ar.week})</span>
                      </div>
                      <span className="font-mono font-bold text-wan-ink shrink-0">{ar.jp} JP</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Interactive Prota Table (Default Cross-Semester + Inline JP & Status) */
        <div className="bg-white rounded-lg border border-wan-line overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead className="bg-[#0E3F82] text-white">
              <tr>
                <th className="px-2.5 py-2.5 text-center w-12">No</th>
                <th className="px-2.5 py-2.5 text-center w-20">Semester</th>
                <th className="px-2.5 py-2.5 text-center w-24">Kode TP</th>
                <th className="px-3 py-2.5 text-left">Unit ATP &amp; Tujuan Pembelajaran</th>
                <th className="px-2.5 py-2.5 text-center w-24">Alokasi JP</th>
                <th className="px-3 py-2.5 text-center w-40">Jadwal &amp; Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleProtaItems.map((item, idx) => {
                const rowKey = item.atp_id ?? item.id;
                const rowLocked =
                  !schemaStatus.ready || lockedYearIds.includes(item.academic_year_id);
                return (
                  <tr key={rowKey} className="hover:bg-slate-50">
                    <td className="px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                    <td className="px-2.5 py-2 text-center">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[11px]">
                        S{item.target_semester}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-center font-mono font-bold">{item.tp_code}</td>
                    <td className="px-3 py-2">
                      {item.material_scope && (
                        <div className="font-bold text-wan-ink">{item.material_scope}</div>
                      )}
                      <div className="text-wan-slate">{item.description}</div>
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <input
                        type="number"
                        min={1}
                        max={200}
                        disabled={rowLocked || savingKey === rowKey}
                        defaultValue={item.jp_allocation ?? ""}
                        onBlur={(e) => void handleProtaUpdateJp(item, e.target.value)}
                        aria-label={`JP ${item.tp_code}`}
                        className="h-8 w-16 rounded border border-wan-line px-1.5 text-center font-mono font-bold disabled:bg-slate-100"
                      />
                    </td>
                    <td className="px-3 py-2 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="text-[11px] text-slate-600">
                          {getMonthFullLabel(item.planned_month)}
                        </span>
                        <button
                          type="button"
                          disabled={rowLocked || savingKey === rowKey}
                          onClick={() => void handleProtaCycleStatus(item)}
                          className="px-2 py-0.5 rounded-full border border-[#0E3F82]/40 bg-blue-50/60 hover:bg-blue-50 text-[#0E3F82] text-[10px] font-bold disabled:opacity-50"
                        >
                          {formatAtpStatusLabel(item.status)}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title={`Kosongkan jadwal Promes Semester ${promesSemester}?`}
        message={`${selectedSubject?.name ?? ""} · ${promesItems.length} unit ATP`}
        confirmLabel="Kosongkan"
        tone="danger"
        busy={clearing}
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => void handleClearSchedule()}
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
