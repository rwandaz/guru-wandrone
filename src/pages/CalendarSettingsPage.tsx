import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DateInputId } from "../components/DateInputId";
import {
  CalendarDays,
  CalendarPlus,
  Download,
  FileSpreadsheet,
  Pencil,
  Printer,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  bulkImportAcademicCalendarEvents,
  deleteAcademicCalendarEvent,
  listAcademicCalendarEvents,
  seedDefaultAcademicCalendar,
  upsertAcademicCalendarEvent,
} from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import { ActionDropdown, type ActionDropdownEntry } from "../components/ActionDropdown";
import { AlertBanner } from "../components/AlertBanner";
import { CalendarImportPreviewModal } from "../components/CalendarImportPreviewModal";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { ActionButton } from "../components/LoadingButton";
import { ActionLoadingBar } from "../components/LoadingScreen";
import { LockBanner } from "../components/LockBanner";
import { ModalDialog } from "../components/ModalDialog";
import { PageHeaderCard } from "../components/PageHeaderCard";
import { computeRmeBreakdown } from "../utils/calendarImpact";
import {
  buildSubjectRmeBreakdown,
  loadAssessmentJpOverride,
  saveAssessmentJpOverride,
  type AssessmentJpOverride,
} from "../utils/effectiveWeeks";
import { useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import type {
  AcademicCalendarEvent,
  AcademicCalendarEventInput,
  AcademicYear,
  CalendarEventType,
  CalendarImportPreviewData,
  CalendarImportPreviewRow,
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
  Subject,
  UserSession,
} from "../types";
import {
  EVENT_TYPE_META,
  computeCalendarDaySummary,
  getDefaultSemesterDateRange,
} from "../utils/academicCalendar";
import { formatDateId, formatDateShortId } from "../utils/dateFormat";
import {
  buildKalenderPendidikanExcelFileName,
  buildKalenderPendidikanPdfFileName,
  buildTemplateKalenderExcelFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import type { PaperSize } from "../utils/pdfExport";
import {
  buildKalenderPendidikanExcelBuffer,
  buildKalenderTemplateExcelBuffer,
  parseKalenderImportExcel,
} from "../utils/portalExport";

interface CalendarSettingsPageProps {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate?: (page: PageId) => void;
}

const EVENT_TYPE_OPTIONS: CalendarEventType[] = [
  "LIBUR_NASIONAL",
  "LIBUR_SEMESTER",
  "CUTI_BERSAMA",
  "UJIAN_ASESMEN",
  "PEMBAGIAN_RAPOR",
  "KEGIATAN_SEKOLAH",
  "HARI_EFEKTIF_KHUSUS",
];

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function CalendarSettingsPage({
  session,
  school,
  activeYear,
  activeClass,
  onNavigate,
}: CalendarSettingsPageProps) {
  const isLocked = Boolean(activeYear?.is_final_locked);
  const yearId = activeYear?.id ?? "";
  const activeSemester: 1 | 2 = activeYear?.semester === 2 ? 2 : 1;

  const [siblingYears, setSiblingYears] = useState<AcademicYear[]>(
    activeYear ? [activeYear] : []
  );
  const [semView, setSemView] = useState<"all" | 1 | 2>("all");
  const [eventsByYear, setEventsByYear] = useState<Record<string, AcademicCalendarEvent[]>>({});
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assessmentJp, setAssessmentJp] = useState<AssessmentJpOverride>(() =>
    loadAssessmentJpOverride(school?.id)
  );
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(school?.id);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | CalendarEventType>("ALL");
  const [activeTab, setActiveTab] = useState<"agenda" | "rme">("agenda");

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Add/Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formEventDate, setFormEventDate] = useState("");
  const [formEndDate, setFormEndDate] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [formType, setFormType] = useState<CalendarEventType>("KEGIATAN_SEKOLAH");
  const [formEffective, setFormEffective] = useState(true);
  const [formNotes, setFormNotes] = useState("");

  // Delete Confirm
  const [deleteTarget, setDeleteTarget] = useState<AcademicCalendarEvent | null>(null);

  // PDF Preview Modal
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfPaperSize, setPdfPaperSize] = useState<PaperSize>("A4");

  // Excel Import
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<CalendarImportPreviewData | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const loadSeqRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    if (!activeYear) {
      setSiblingYears([]);
      return;
    }
    const label = (activeYear.year_label || "").trim().toLowerCase();
    webApi
      .listAcademicYears()
      .then((all) => {
        if (cancelled) return;
        const matched = all
          .filter((y) => (y.year_label || "").trim().toLowerCase() === label)
          .sort((a, b) => a.semester - b.semester);
        setSiblingYears(matched.length > 0 ? matched : [activeYear]);
      })
      .catch(() => {
        if (!cancelled) setSiblingYears([activeYear]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeYear?.id, activeYear?.year_label]);

  const effectiveSiblingYears = useMemo(
    () => (siblingYears.length > 0 ? siblingYears : activeYear ? [activeYear] : []),
    [siblingYears, activeYear]
  );

  const selectedYear = useMemo<AcademicYear | null>(() => {
    if (!activeYear) return null;
    if (semView === "all") return activeYear;
    return effectiveSiblingYears.find((y) => y.semester === semView) ?? null;
  }, [activeYear, effectiveSiblingYears, semView]);

  const isMissingSelectedSemester = semView !== "all" && !selectedYear;

  const targetYearIds = useMemo(
    () =>
      semView === "all"
        ? effectiveSiblingYears.map((y) => y.id)
        : selectedYear
        ? [selectedYear.id]
        : [],
    [semView, effectiveSiblingYears, selectedYear]
  );

  const yearSemesterMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const y of effectiveSiblingYears) map[y.id] = y.semester;
    return map;
  }, [effectiveSiblingYears]);

  const isYearIdLocked = useCallback(
    (yId?: string | null) => {
      if (!yId) return isLocked;
      return Boolean(effectiveSiblingYears.find((y) => y.id === yId)?.is_final_locked);
    },
    [effectiveSiblingYears, isLocked]
  );

  const handleTabChange = (nextTab: "agenda" | "rme") => {
    setActiveTab(nextTab);
    if (nextTab === "rme" && semView === "all") {
      setSemView(activeSemester);
    }
  };

  const fetchEvents = useCallback(async () => {
    if (effectiveSiblingYears.length === 0) {
      setEventsByYear({});
      return;
    }
    const seq = ++loadSeqRef.current;
    setLoading(true);
    try {
      const results = await Promise.all(
        effectiveSiblingYears.map(async (yr) => ({
          id: yr.id,
          res: await listAcademicCalendarEvents(yr.id),
        }))
      );
      if (seq !== loadSeqRef.current) return;
      const nextMap: Record<string, AcademicCalendarEvent[]> = {};
      let nextSchema: PortalSchemaStatus = {
        ready: true,
        missingTables: [],
        warningMessage: null,
      };
      for (const item of results) {
        nextMap[item.id] = item.res.events;
        if (!item.res.schemaStatus.ready) nextSchema = item.res.schemaStatus;
      }
      setEventsByYear(nextMap);
      setSchemaStatus(nextSchema);
    } catch (e) {
      if (seq === loadSeqRef.current) {
        setErr(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (seq === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }, [effectiveSiblingYears]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const events = useMemo(() => {
    if (semView !== "all") {
      return selectedYear ? eventsByYear[selectedYear.id] ?? [] : [];
    }
    const seen = new Set<string>();
    const merged: AcademicCalendarEvent[] = [];
    for (const yr of effectiveSiblingYears) {
      for (const ev of eventsByYear[yr.id] ?? []) {
        if (seen.has(ev.id)) continue;
        seen.add(ev.id);
        merged.push(ev);
      }
    }
    return merged;
  }, [semView, selectedYear, eventsByYear, effectiveSiblingYears]);

  const docYear = selectedYear ?? activeYear;
  const docEvents = useMemo(
    () => (docYear ? eventsByYear[docYear.id] ?? [] : []),
    [docYear, eventsByYear]
  );

  useEffect(() => {
    let cancelled = false;
    webApi
      .listSubjects()
      .then((list) => {
        if (!cancelled) setSubjects(list.filter((s) => s.is_active));
      })
      .catch(() => {
        if (!cancelled) setSubjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [school?.id]);

  const semesterRange = useMemo(() => {
    if (!docYear) return null;
    return getDefaultSemesterDateRange(docYear);
  }, [docYear]);

  const calendarSummary = useMemo(() => {
    const yearsToSum =
      semView === "all"
        ? effectiveSiblingYears
        : selectedYear
        ? [selectedYear]
        : [];
    if (yearsToSum.length === 0) {
      return {
        totalCalendarDays: 0,
        weekendDays: 0,
        holidayDays: 0,
        effectiveDays: 0,
        effectiveWeeks: 0,
        monthlyBreakdown: [],
      };
    }
    if (yearsToSum.length === 1) {
      const yr = yearsToSum[0];
      const range = getDefaultSemesterDateRange(yr);
      return computeCalendarDaySummary({
        startDate: range.startDate,
        endDate: range.endDate,
        events: eventsByYear[yr.id] ?? [],
        schoolDaysPerWeek,
      });
    }
    let totalCalendarDays = 0;
    let weekendDays = 0;
    let holidayDays = 0;
    let effectiveDays = 0;
    let effectiveWeeks = 0;
    for (const yr of yearsToSum) {
      const range = getDefaultSemesterDateRange(yr);
      const s = computeCalendarDaySummary({
        startDate: range.startDate,
        endDate: range.endDate,
        events: eventsByYear[yr.id] ?? [],
        schoolDaysPerWeek,
      });
      totalCalendarDays += s.totalCalendarDays;
      weekendDays += s.weekendDays;
      holidayDays += s.holidayDays;
      effectiveDays += s.effectiveDays;
      effectiveWeeks += s.effectiveWeeks;
    }
    return {
      totalCalendarDays,
      weekendDays,
      holidayDays,
      effectiveDays,
      effectiveWeeks: Number(effectiveWeeks.toFixed(1)),
      monthlyBreakdown: [],
    };
  }, [semView, effectiveSiblingYears, selectedYear, eventsByYear, schoolDaysPerWeek]);

  const sortedFilteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...events]
      .sort(
        (a, b) =>
          a.event_date.localeCompare(b.event_date) ||
          a.title.localeCompare(b.title, "id")
      )
      .filter((ev) => {
        if (typeFilter !== "ALL" && ev.event_type !== typeFilter) return false;
        if (!q) return true;
        const typeLabel = EVENT_TYPE_META[ev.event_type]?.label ?? ev.event_type;
        const hay = `${ev.event_date} ${ev.end_date ?? ""} ${ev.title} ${typeLabel} ${ev.notes ?? ""}`.toLowerCase();
        return hay.includes(q);
      });
  }, [events, searchQuery, typeFilter]);

  const unlockedTargetYears = useMemo(
    () =>
      effectiveSiblingYears.filter(
        (y) => targetYearIds.includes(y.id) && !y.is_final_locked
      ),
    [effectiveSiblingYears, targetYearIds]
  );

  const selectedViewLocked =
    semView !== "all" && Boolean(selectedYear?.is_final_locked);
  const canMutate = schemaStatus.ready && unlockedTargetYears.length > 0;
  const [editingYearId, setEditingYearId] = useState<string | undefined>(undefined);

  function resolveTargetYearIdForDate(dateStr: string): string {
    if (semView !== "all" && selectedYear) return selectedYear.id;
    const month = Number((dateStr || "").slice(5, 7));
    if (month >= 1 && month <= 12) {
      const inferredSem = month >= 7 ? 1 : 2;
      const matched = effectiveSiblingYears.find(
        (y) => y.semester === inferredSem && !y.is_final_locked
      );
      if (matched) return matched.id;
    }
    return unlockedTargetYears[0]?.id ?? yearId;
  }

  function openCreateModal() {
    if (!canMutate) return;
    setEditingId(undefined);
    setEditingYearId(selectedYear?.id ?? unlockedTargetYears[0]?.id ?? yearId);
    setFormEventDate(semesterRange?.startDate ?? "");
    setFormEndDate("");
    setFormTitle("");
    setFormType("KEGIATAN_SEKOLAH");
    setFormEffective(true);
    setFormNotes("");
    setEditorOpen(true);
  }

  function openEditModal(ev: AcademicCalendarEvent) {
    if (!schemaStatus.ready || isYearIdLocked(ev.academic_year_id)) return;
    setEditingId(ev.id);
    setEditingYearId(ev.academic_year_id);
    setFormEventDate(ev.event_date);
    setFormEndDate(ev.end_date ?? "");
    setFormTitle(ev.title);
    setFormType(ev.event_type);
    setFormEffective(ev.is_effective_day);
    setFormNotes(ev.notes ?? "");
    setEditorOpen(true);
  }

  async function handleSaveEvent(e: FormEvent) {
    e.preventDefault();
    if (!canMutate) return;
    const targetYrId = editingId
      ? editingYearId ?? yearId
      : resolveTargetYearIdForDate(formEventDate);
    if (!targetYrId || isYearIdLocked(targetYrId)) {
      setErr("Semester tujuan sedang terkunci.");
      return;
    }
    setBusyAction(true);
    setErr(null);
    setMsg(null);
    try {
      await upsertAcademicCalendarEvent({
        id: editingId,
        academic_year_id: targetYrId,
        event_date: formEventDate,
        end_date: formEndDate.trim() || null,
        title: formTitle,
        event_type: formType,
        is_effective_day: formEffective,
        notes: formNotes.trim() || null,
      });
      setEditorOpen(false);
      setMsg(editingId ? "Agenda kalender berhasil diperbarui." : "Agenda kalender berhasil ditambahkan.");
      await fetchEvents();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || !schemaStatus.ready || isYearIdLocked(deleteTarget.academic_year_id)) return;
    setBusyAction(true);
    setErr(null);
    setMsg(null);
    try {
      await deleteAcademicCalendarEvent(deleteTarget.id, deleteTarget.academic_year_id);
      setDeleteTarget(null);
      setMsg("Agenda kalender berhasil dihapus.");
      await fetchEvents();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleSeedDefaults() {
    if (!canMutate || unlockedTargetYears.length === 0) return;
    setBusyAction(true);
    setErr(null);
    setMsg(null);
    try {
      let totalAdded = 0;
      for (const yr of unlockedTargetYears) {
        const res = await seedDefaultAcademicCalendar(yr);
        totalAdded += res.addedCount;
      }
      if (totalAdded > 0) {
        const scopeLabel =
          unlockedTargetYears.length > 1
            ? "Semester 1 & 2"
            : `Semester ${unlockedTargetYears[0].semester}`;
        setMsg(
          `Berhasil mengisi ${totalAdded} agenda standar SD (${scopeLabel}) termasuk MPLS, STS, SAS, Pembagian Rapor, Libur Semester & Hari Libur Nasional.`
        );
      } else {
        setMsg("Semua agenda standar SD untuk semester yang dipilih sudah tersedia di kalender.");
      }
      await fetchEvents();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleExportExcel() {
    if (!docYear) return;
    setBusyAction(true);
    setErr(null);
    try {
      const buffer = await buildKalenderPendidikanExcelBuffer({
        school,
        activeYear: docYear,
        activeClass,
        session,
        events: docEvents,
        subjects,
        schoolDaysPerWeek,
      });
      const fileName = buildKalenderPendidikanExcelFileName({
        className: activeClass?.name ?? null,
        academicYear: docYear,
      });
      triggerBlobDownload(new Blob([buffer], { type: XLSX_MIME }), fileName);
      setMsg(`File Excel "${fileName}" berhasil diunduh.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDownloadTemplate() {
    setBusyAction(true);
    setErr(null);
    try {
      const buffer = await buildKalenderTemplateExcelBuffer();
      const fileName = buildTemplateKalenderExcelFileName();
      triggerBlobDownload(new Blob([buffer], { type: XLSX_MIME }), fileName);
      setMsg(`Template "${fileName}" berhasil diunduh.`);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleImportFileSelected(file: File | null) {
    if (!file) return;
    setBusyAction(true);
    setErr(null);
    try {
      const parsed = await parseKalenderImportExcel(file, docEvents);
      if (parsed.rows.length === 0) {
        setErr("File Excel tidak memiliki baris agenda kalender yang dapat dibaca.");
        return;
      }
      setImportPreview(parsed);
      setImportModalOpen(true);
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleConfirmImport(selectedRows: CalendarImportPreviewRow[]) {
    if (!docYear || !canMutate || selectedRows.length === 0) return;
    const importYearId = isYearIdLocked(docYear.id)
      ? unlockedTargetYears[0]?.id ?? docYear.id
      : docYear.id;
    setBusyAction(true);
    setErr(null);
    setMsg(null);
    try {
      const inputs: AcademicCalendarEventInput[] = selectedRows.map((r) => ({
        academic_year_id: importYearId,
        event_date: r.eventDate,
        end_date: r.endDate,
        title: r.title,
        event_type: r.eventType,
        is_effective_day: r.isEffectiveDay,
        notes: r.notes || null,
      }));
      const res = await bulkImportAcademicCalendarEvents(importYearId, inputs);
      setImportModalOpen(false);
      setImportPreview(null);
      setMsg(
        `Impor kalender selesai: ${res.inserted} agenda baru ditambahkan, ${res.updated} diperbarui, ${res.skipped} dilewati.`
      );
      await fetchEvents();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setBusyAction(false);
    }
  }

  const pdfSpec: PortalPdfDocumentSpec | null = useMemo(() => {
    if (!docYear) return null;
    return {
      kind: "calendar",
      title: "Kalender Pendidikan & Perhitungan Hari Efektif",
      fileName: buildKalenderPendidikanPdfFileName({
        className: activeClass?.name ?? null,
        academicYear: docYear,
      }),
      school,
      activeYear: docYear,
      activeClass,
      session,
      events: docEvents,
      subjects,
      schoolDaysPerWeek,
    };
  }, [docYear, activeClass, school, session, docEvents, subjects, schoolDaysPerWeek]);

  const dropdownItems: ActionDropdownEntry[] = [
    { type: "header", label: "Cetak & Dokumen Resmi" },
    {
      key: "print_pdf",
      label: "Pratinjau & Cetak PDF (A4/F4)",
      description: "Format resmi Kemendikdasmen ukuran A4 atau F4/Folio",
      icon: <Printer className="w-3.5 h-3.5 text-[#0E3F82]" />,
      onClick: () => {
        setPdfPaperSize("A4");
        setPdfModalOpen(true);
      },
    },
    { type: "divider" },
    { type: "header", label: "Ekspor & Impor Excel" },
    {
      key: "export_xlsx",
      label: "Ekspor Kalender ke Excel (.xlsx)",
      description: "Agenda semester + rekap bulanan + tanda tangan",
      icon: <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />,
      onClick: handleExportExcel,
    },
    {
      key: "download_tpl",
      label: "Unduh Template Impor Excel",
      description: "Format siap isi untuk impor agenda massal",
      icon: <Download className="w-3.5 h-3.5 text-sky-700" />,
      onClick: handleDownloadTemplate,
    },
    {
      key: "import_xlsx",
      label: "Impor Agenda dari Excel (.xlsx)",
      description: "Dengan pratinjau duplikat & validasi sebelum simpan",
      icon: <Upload className="w-3.5 h-3.5 text-amber-700" />,
      disabled: !canMutate,
      onClick: () => fileInputRef.current?.click(),
    },
  ];

  const rmeSummary = useMemo(() => {
    if (!docYear || isMissingSelectedSemester) return null;
    return computeRmeBreakdown({ activeYear: docYear, events: docEvents, schoolDaysPerWeek });
  }, [docYear, docEvents, schoolDaysPerWeek, isMissingSelectedSemester]);

  useEffect(() => {
    setAssessmentJp(loadAssessmentJpOverride(school?.id));
  }, [school?.id]);

  const handleUpdateAssessmentJp = (key: keyof AssessmentJpOverride, raw: string) => {
    const val = Math.max(0, Math.min(20, Math.round(Number(raw) || 0)));
    setAssessmentJp((prev) => {
      const next = { ...prev, [key]: val };
      saveAssessmentJpOverride(school?.id, next);
      return next;
    });
  };

  const subjectRme = useMemo(() => {
    if (!rmeSummary || !docYear) return null;
    return buildSubjectRmeBreakdown({
      subjects,
      effectiveWeeks: rmeSummary.effectiveWeeks,
      activeYear: docYear,
      activeClass,
      calendarEvents: docEvents,
      jpOverride: assessmentJp,
    });
  }, [rmeSummary, subjects, docYear, activeClass, docEvents, assessmentJp]);

  if (!activeYear) {
    return (
      <EmptyStateBanner
        title="Tahun Ajaran Aktif Belum Dipilih"
        description="Pilih atau buat Tahun Ajaran terlebih dahulu di menu Tahun Ajaran sebelum menyusun Kalender Pendidikan."
      />
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={(e) => handleImportFileSelected(e.target.files?.[0] ?? null)}
      />

      <PageHeaderCard
        title="Kalender Pendidikan & Hari Efektif"
        subtitle={
          semView === "all"
            ? `TA ${activeYear.year_label} · Semua Semester (${effectiveSiblingYears.length >= 2 ? "Semester 1 & 2" : `Semester ${activeYear.semester}`})`
            : docYear && semesterRange && !isMissingSelectedSemester
            ? `Semester ${docYear.semester} (${docYear.year_label}) · ${formatDateId(
                semesterRange.startDate
              )} – ${formatDateId(semesterRange.endDate)}`
            : `TA ${activeYear.year_label} · Semester ${semView}`
        }
        icon={<CalendarDays className="w-4 h-4" />}
        badges={
          <span className="rounded-md bg-blue-50 border border-[#0E3F82]/30 px-2 py-0.5 text-[11px] font-bold text-[#0E3F82]">
            {schoolDaysPerWeek} Hari/Minggu
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <ActionDropdown
              label="Cetak & Excel"
              icon={<Printer className="w-3.5 h-3.5" />}
              variant="secondary-white"
              items={dropdownItems}
              busy={busyAction}
              className="h-10 sm:h-9"
            />
          </div>
        }
      />

      {selectedViewLocked && selectedYear && (
        <LockBanner
          activeYear={selectedYear}
          subjectLabel="Pengaturan Kalender Pendidikan dan hari efektif"
          onNavigate={onNavigate}
        />
      )}
      {semView === "all" && isLocked && (
        <LockBanner
          activeYear={activeYear}
          subjectLabel="Pengaturan Kalender Pendidikan dan hari efektif"
          onNavigate={onNavigate}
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

      <ActionLoadingBar
        active={loading || busyAction}
        label={loading ? "Memuat kalender pendidikan..." : "Memproses data kalender..."}
      />

      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
      {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

      {/* KPI Summary Cards (3 kartu simetris — tanpa pengulangan badge 5/6 hari & total agenda) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-[#0E3F82] rounded-lg border border-blue-900/40 p-3.5 text-white">
          <div className="text-[11px] font-semibold text-blue-200">Hari Efektif</div>
          <div className="font-display font-bold text-2xl text-[#FBBF24] tabular-nums mt-0.5">
            {calendarSummary.effectiveDays}
          </div>
          <div className="text-[11px] text-blue-200 mt-0.5">
            dari {calendarSummary.totalCalendarDays} hari kalender
          </div>
        </div>
        <div className="bg-white rounded-lg border border-wan-line p-3.5">
          <div className="text-[11px] font-semibold text-wan-slate">Minggu Efektif</div>
          <div className="font-display font-bold text-2xl text-wan-ink tabular-nums mt-0.5">
            {calendarSummary.effectiveWeeks}
          </div>
          <div className="text-[11px] text-wan-slate mt-0.5">
            Dasar ATP, Prota &amp; Promes
          </div>
        </div>
        <div className="bg-white rounded-lg border border-wan-line p-3.5">
          <div className="text-[11px] font-semibold text-wan-slate">Hari Libur</div>
          <div className="font-display font-bold text-2xl text-rose-700 tabular-nums mt-0.5">
            {calendarSummary.holidayDays}
          </div>
          <div className="text-[11px] text-wan-slate mt-0.5">
            + {calendarSummary.weekendDays} akhir pekan
          </div>
        </div>
      </div>

      {/* Tab Switcher + Filter Semester: Agenda & Libur (Semua | Semester 1 | Semester 2) | RME & Jam Efektif (Semester 1 | Semester 2) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white rounded-lg border border-wan-line p-2.5">
        <div className="flex w-full sm:w-auto max-w-full overflow-x-auto items-center rounded-xl border border-wan-line bg-slate-50 p-0.5">
          {(activeTab === "rme"
            ? ([
                { val: 1 as const, label: "Semester 1", shortLabel: "Semester 1" },
                { val: 2 as const, label: "Semester 2", shortLabel: "Semester 2" },
              ] as const)
            : ([
                { val: "all" as const, label: "Semua (Semester 1 & 2)", shortLabel: "Semua" },
                { val: 1 as const, label: "Semester 1", shortLabel: "Semester 1" },
                { val: 2 as const, label: "Semester 2", shortLabel: "Semester 2" },
              ] as const)
          ).map((opt) => (
            <button
              key={String(opt.val)}
              type="button"
              onClick={() => setSemView(opt.val)}
              className={`flex-1 sm:flex-none h-8 px-2.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                semView === opt.val
                  ? "bg-[#0E3F82] text-white"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              <span className="hidden sm:inline">{opt.label}</span>
              <span className="sm:hidden">{opt.shortLabel}</span>
            </button>
          ))}
        </div>

        <div className="inline-flex w-full sm:w-auto rounded-xl bg-slate-100 border border-wan-line p-0.5 text-xs">
          <button
            type="button"
            onClick={() => handleTabChange("agenda")}
            className={`flex-1 sm:flex-none h-9 px-3.5 rounded-lg font-bold transition-colors whitespace-nowrap ${
              activeTab === "agenda"
                ? "bg-[#0E3F82] text-white shadow-sm"
                : "text-wan-slate hover:text-wan-ink"
            }`}
          >
            Agenda &amp; Libur ({events.length})
          </button>
          <button
            type="button"
            onClick={() => handleTabChange("rme")}
            className={`flex-1 sm:flex-none h-9 px-3.5 rounded-lg font-bold transition-colors whitespace-nowrap ${
              activeTab === "rme"
                ? "bg-[#0E3F82] text-white shadow-sm"
                : "text-wan-slate hover:text-wan-ink"
            }`}
          >
            RME &amp; Jam Efektif
          </button>
        </div>
      </div>

      {isMissingSelectedSemester && (
        <EmptyStateBanner
          tone="warning"
          title={`Paket Semester ${semView} Belum Dibuat`}
          description={`TA ${activeYear.year_label} belum memiliki data Semester ${semView}. Lengkapi paket tahun ajaran di menu Tahun Ajaran terlebih dahulu.`}
          actionLabel="Buka Tahun Ajaran"
          targetPage="academic_years"
          onNavigate={onNavigate}
        />
      )}

      {/* Tab 2: RME Semester, RME Mapel & Kokurikuler */}
      {activeTab === "rme" && !isMissingSelectedSemester && (
        <div className="space-y-3.5">
      {rmeSummary && (
        <div className="bg-white rounded-lg border border-wan-line p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-sm text-wan-ink">
                Rincian Minggu Efektif (RME)
              </h4>
              <p className="text-[11px] text-wan-slate">
                Rekap minggu kalender, tidak efektif, dan minggu efektif sebagai dasar ATP, Prota &amp; Promes.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-[#0E3F82] text-white text-[11px] font-bold font-mono">
              {rmeSummary.effectiveWeeks} Minggu Efektif ({rmeSummary.totalEffectiveDays} Hari)
            </span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-wan-line">
            <table className="w-full text-[11.5px] min-w-[540px]">
              <thead className="bg-[#0E3F82] text-white">
                <tr>
                  <th className="px-2.5 py-2 text-left">Bulan</th>
                  <th className="px-2 py-2 text-center">Jumlah Minggu</th>
                  <th className="px-2 py-2 text-center">Tidak Efektif</th>
                  <th className="px-2 py-2 text-center">Efektif</th>
                  <th className="px-2 py-2 text-center">Hari Efektif</th>
                  <th className="px-2.5 py-2 text-left">Keterangan Libur/Agenda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rmeSummary.months.map((m) => (
                  <tr key={`rme-${m.year}-${m.month}`} className="hover:bg-slate-50">
                    <td className="px-2.5 py-1.5 font-semibold text-wan-ink">{m.label}</td>
                    <td className="px-2 py-1.5 text-center font-mono tabular-nums">{m.totalWeeks}</td>
                    <td className="px-2 py-1.5 text-center font-mono tabular-nums text-rose-700">
                      {m.nonEffectiveWeeks}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono tabular-nums font-bold text-[#0E3F82]">
                      {m.effectiveWeeks}
                    </td>
                    <td className="px-2 py-1.5 text-center font-mono tabular-nums">{m.effectiveDays}</td>
                    <td className="px-2.5 py-1.5 text-slate-500 text-[11px]">
                      {m.notes.length > 0 ? m.notes.join(", ") : "-"}
                    </td>
                  </tr>
                ))}
                <tr className="bg-blue-50/60 font-bold text-[#0F172A]">
                  <td className="px-2.5 py-2">TOTAL SEMESTER</td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums">{rmeSummary.totalWeeks}</td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums text-rose-800">
                    {rmeSummary.nonEffectiveWeeks}
                  </td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums text-[#0E3F82]">
                    {rmeSummary.effectiveWeeks}
                  </td>
                  <td className="px-2 py-2 text-center font-mono tabular-nums">
                    {rmeSummary.totalEffectiveDays}
                  </td>
                  <td className="px-2.5 py-2 text-[11px] font-medium">
                    -
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Rincian Jam & Asesmen per Mapel (SLS/UH, STS, SAS, TKA) + Kokurikuler */}
          {subjectRme && subjectRme.rows.length > 0 && (
            <div className="pt-3 border-t border-wan-line space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h5 className="font-display font-bold text-xs text-wan-ink">
                    Rincian JP Efektif per Mata Pelajaran &amp; Asesmen
                  </h5>
                  <p className="text-[11px] text-wan-slate">
                    SLS (Ulangan Harian) 1× sebulan (2 JP), dilewati pada bulan STS/SAS.
                    {subjectRme.assessmentPlan.tkaMonth ? " TKA dihitung pada semester ini." : ""}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 border border-wan-line text-[10.5px] font-semibold text-slate-700">
                  {subjectRme.assessmentPlan.counts.slsCount}× SLS · STS · SAS
                  {subjectRme.assessmentPlan.tkaMonth ? " · TKA" : ""}
                </span>
              </div>

              {/* Pengaturan Opsional Override JP Asesmen */}
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px]">
                <span className="font-semibold text-slate-700 mr-1">Alokasi JP Asesmen:</span>
                {(["SLS", "STS", "SAS", "TKA"] as const).map((k) => (
                  <label key={k} className="inline-flex items-center gap-1">
                    <span className="text-slate-600 font-semibold">{k}</span>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      value={assessmentJp[k]}
                      onChange={(e) => handleUpdateAssessmentJp(k, e.target.value)}
                      className="w-12 h-7 rounded border border-wan-line bg-white px-1.5 text-center font-mono font-bold text-wan-ink"
                    />
                  </label>
                ))}
                <span className="text-[10.5px] text-slate-500 ml-auto">
                  JP per pelaksanaan (tersimpan otomatis)
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-wan-line">
                <table className="w-full text-[11px] min-w-[660px]">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left">Mata Pelajaran</th>
                      <th className="px-2 py-1.5 text-center">JP/Minggu</th>
                      <th className="px-2 py-1.5 text-center">JP Total</th>
                      <th className="px-2 py-1.5 text-center">SLS/UH</th>
                      <th className="px-2 py-1.5 text-center">STS</th>
                      <th className="px-2 py-1.5 text-center">SAS</th>
                      {subjectRme.assessmentPlan.tkaMonth && (
                        <th className="px-2 py-1.5 text-center">TKA</th>
                      )}
                      <th className="px-2 py-1.5 text-center text-[#0E3F82]">JP Materi Bersih</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {subjectRme.rows.map((r) => (
                      <tr key={`rme-subj-${r.subjectId}`} className="hover:bg-slate-50">
                        <td className="px-2.5 py-1.5 font-medium text-wan-ink">{r.subjectName}</td>
                        <td className="px-2 py-1.5 text-center font-mono tabular-nums">{r.jpPerWeek}</td>
                        <td className="px-2 py-1.5 text-center font-mono tabular-nums font-semibold">{r.grossJp}</td>
                        <td className="px-2 py-1.5 text-center font-mono tabular-nums text-amber-700">
                          {r.slsJp} <span className="text-[10px] text-slate-400">({r.slsCount}×)</span>
                        </td>
                        <td className="px-2 py-1.5 text-center font-mono tabular-nums text-rose-700">{r.stsJp}</td>
                        <td className="px-2 py-1.5 text-center font-mono tabular-nums text-rose-700">{r.sasJp}</td>
                        {subjectRme.assessmentPlan.tkaMonth && (
                          <td className="px-2 py-1.5 text-center font-mono tabular-nums text-indigo-700">{r.tkaJp}</td>
                        )}
                        <td className="px-2 py-1.5 text-center font-mono tabular-nums font-bold text-[#0E3F82]">
                          {r.netMaterialJp}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div>
                  <span className="font-bold text-emerald-950">Kokurikuler (Jam Khusus): </span>
                  <span className="text-emerald-900">{subjectRme.kokurikuler.note}</span>
                </div>
                <div className="font-mono font-bold text-emerald-900 tabular-nums">
                  {subjectRme.kokurikuler.jpPerWeek} JP/minggu · {subjectRme.kokurikuler.effectiveWeeks} minggu efektif ·{" "}
                  {subjectRme.kokurikuler.jpPerSemester} JP/semester ({subjectRme.kokurikuler.jpPerYear} JP/tahun)
                </div>
              </div>
            </div>
          )}
        </div>
      )}
        </div>
      )}

      {/* Tab 1: Bar Filter + Aksi + Daftar Agenda Langsung Berdampingan */}
      {activeTab === "agenda" && !isMissingSelectedSemester && (
        <div className="space-y-3">
      <div className="bg-white rounded-lg border border-wan-line p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama kegiatan, tanggal, atau catatan..."
              className="w-full h-10 sm:h-9 pl-8 pr-3 rounded-lg border border-wan-line bg-white text-xs focus:outline-none focus:border-[#0E3F82]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "ALL" | CalendarEventType)}
            aria-label="Filter jenis agenda"
            className="h-10 sm:h-9 w-full sm:w-48 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-medium text-wan-ink focus:outline-none focus:border-[#0E3F82]"
          >
            <option value="ALL">Semua Jenis</option>
            {EVENT_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {EVENT_TYPE_META[t].label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ActionButton
            variant="soft"
            icon={<Sparkles className="w-3.5 h-3.5" />}
            disabled={!canMutate || loading}
            loading={busyAction}
            onClick={handleSeedDefaults}
            className="h-10 sm:h-9 flex-1 sm:flex-none"
          >
            Isi Kalender Standar SD
          </ActionButton>
          <ActionButton
            variant="primary"
            icon={<CalendarPlus className="w-3.5 h-3.5" />}
            disabled={!canMutate}
            onClick={openCreateModal}
            className="h-10 sm:h-9 flex-1 sm:flex-none"
          >
            Tambah Agenda
          </ActionButton>
        </div>
      </div>

      {/* Daftar Agenda: Empty / Mobile Cards / Desktop Table */}
      {sortedFilteredEvents.length === 0 ? (
        <EmptyStateBanner
          tone="info"
          title={
            events.length === 0
              ? "Belum Ada Agenda Kalender Pendidikan"
              : "Tidak Ada Agenda yang Cocok"
          }
          description={
            events.length === 0
              ? "Klik 'Isi Kalender Standar SD' di atas untuk mengisi otomatis libur nasional, Awal Ramadhan, Idul Fitri, MPLS, STS, SAS, dan rapor, atau tambah manual."
              : "Ubah kata kunci pencarian atau pilih filter jenis agenda lainnya."
          }
        />
      ) : (
        <>
          {/* Mobile Vertical Cards */}
          <div className="md:hidden space-y-2.5">
            {sortedFilteredEvents.map((ev) => {
              const meta = EVENT_TYPE_META[ev.event_type];
              const dateRangeText =
                ev.end_date && ev.end_date !== ev.event_date
                  ? `${formatDateShortId(ev.event_date)} – ${formatDateShortId(ev.end_date)}`
                  : formatDateId(ev.event_date);

              return (
                <div
                  key={`m-${ev.id}`}
                  className="bg-white rounded-lg border border-wan-line p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-mono font-bold text-[#0E3F82]">
                        {dateRangeText}
                      </div>
                      <h5 className="font-display font-bold text-sm text-wan-ink mt-0.5 leading-snug">
                        {ev.title}
                      </h5>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    {semView === "all" && yearSemesterMap[ev.academic_year_id] && (
                      <span className="px-2 py-0.5 rounded font-bold bg-blue-50 text-[#0E3F82] border border-blue-200">
                        Semester {yearSemesterMap[ev.academic_year_id]}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        ev.is_effective_day
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : "bg-rose-50 text-rose-800 border border-rose-200"
                      }`}
                    >
                      {ev.is_effective_day ? "Hari Efektif" : "Non-Efektif / Libur"}
                    </span>
                  </div>

                  {ev.notes && (
                    <p className="text-xs text-wan-slate leading-relaxed">{ev.notes}</p>
                  )}

                  {schemaStatus.ready && !isYearIdLocked(ev.academic_year_id) && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(ev)}
                        className="h-9 px-3 rounded-lg border border-wan-line bg-wan-mist hover:bg-slate-200 text-xs font-semibold text-wan-ink inline-flex items-center gap-1.5"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(ev)}
                        className="h-9 px-3 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-lg border border-wan-line overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#0E3F82] text-white">
                <tr>
                  <th className="px-3 py-2.5 text-left w-12">No</th>
                  <th className="px-3 py-2.5 text-left w-44">Tanggal</th>
                  <th className="px-3 py-2.5 text-left min-w-[220px]">Nama Kegiatan / Hari Libur</th>
                  <th className="px-3 py-2.5 text-left w-40">Jenis</th>
                  <th className="px-3 py-2.5 text-center w-36">Status Hari</th>
                  <th className="px-3 py-2.5 text-left min-w-[200px]">Catatan</th>
                  <th className="px-3 py-2.5 text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wan-line">
                {sortedFilteredEvents.map((ev, idx) => {
                  const meta = EVENT_TYPE_META[ev.event_type];
                  const dateLabel =
                    ev.end_date && ev.end_date !== ev.event_date
                      ? `${formatDateShortId(ev.event_date)} – ${formatDateShortId(ev.end_date)}`
                      : formatDateId(ev.event_date);

                  return (
                    <tr key={ev.id} className="hover:bg-wan-mist/70">
                      <td className="px-3 py-2.5 font-mono text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-mono font-semibold text-wan-ink whitespace-nowrap">
                        {dateLabel}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-wan-ink">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{ev.title}</span>
                          {semView === "all" && yearSemesterMap[ev.academic_year_id] && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-[#0E3F82] border border-blue-200 whitespace-nowrap">
                              Semester {yearSemesterMap[ev.academic_year_id]}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-bold whitespace-nowrap ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold whitespace-nowrap ${
                            ev.is_effective_day
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : "bg-rose-50 text-rose-800 border border-rose-200"
                          }`}
                        >
                          {ev.is_effective_day ? "Hari Efektif" : "Libur / Non-Efektif"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-wan-slate">{ev.notes || "-"}</td>
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={!schemaStatus.ready || isYearIdLocked(ev.academic_year_id)}
                            onClick={() => openEditModal(ev)}
                            title="Edit agenda"
                            className="p-1.5 rounded-md border border-wan-line bg-white hover:bg-wan-mist text-wan-ink disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={!schemaStatus.ready || isYearIdLocked(ev.academic_year_id)}
                            onClick={() => setDeleteTarget(ev)}
                            title="Hapus agenda"
                            className="p-1.5 rounded-md border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
        </div>
      )}

      {/* Modal Tambah / Edit Agenda */}
      <ModalDialog
        open={editorOpen}
        onClose={() => !busyAction && setEditorOpen(false)}
        busy={busyAction}
        maxWidthClass="max-w-lg"
        title={editingId ? "Edit Agenda Kalender" : "Tambah Agenda Kalender"}
        subtitle={`TA ${activeYear.year_label} · Semester ${
          yearSemesterMap[editingYearId ?? resolveTargetYearIdForDate(formEventDate)] ??
          docYear?.semester ??
          activeYear.semester
        }`}
      >
        <form onSubmit={handleSaveEvent} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">
                Tanggal Mulai <span className="text-rose-600">*</span>
              </label>
              <DateInputId
                required
                value={formEventDate}
                ariaLabel="Tanggal Mulai"
                onValueChange={setFormEventDate}
                className="w-full h-10 sm:h-9"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">
                Tanggal Selesai <span className="text-slate-400 font-normal">(Opsional)</span>
              </label>
              <DateInputId
                value={formEndDate}
                min={formEventDate || undefined}
                ariaLabel="Tanggal Selesai"
                onValueChange={setFormEndDate}
                className="w-full h-10 sm:h-9"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-wan-ink mb-1">
              Nama Kegiatan / Hari Libur <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="Contoh: Sumatif Tengah Semester (STS) Ganjil"
              className="w-full h-10 sm:h-9 rounded-lg border border-wan-line px-3 focus:outline-none focus:border-[#0E3F82]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Jenis Agenda</label>
              <select
                value={formType}
                onChange={(e) => {
                  const nextType = e.target.value as CalendarEventType;
                  setFormType(nextType);
                  setFormEffective(EVENT_TYPE_META[nextType].defaultEffective);
                }}
                className="w-full h-10 sm:h-9 rounded-lg border border-wan-line px-2.5 bg-white focus:outline-none focus:border-[#0E3F82]"
              >
                {EVENT_TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {EVENT_TYPE_META[t].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Status Hari Sekolah</label>
              <select
                value={formEffective ? "EFFECTIVE" : "HOLIDAY"}
                onChange={(e) => setFormEffective(e.target.value === "EFFECTIVE")}
                className="w-full h-10 sm:h-9 rounded-lg border border-wan-line px-2.5 bg-white focus:outline-none focus:border-[#0E3F82]"
              >
                <option value="EFFECTIVE">Hari Efektif (Masuk)</option>
                <option value="HOLIDAY">Non-Efektif / Libur</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-wan-ink mb-1">
              Catatan <span className="text-slate-400 font-normal">(Opsional)</span>
            </label>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Keterangan tambahan kegiatan atau dasar SK..."
              className="w-full rounded-lg border border-wan-line p-2.5 focus:outline-none focus:border-[#0E3F82]"
            />
          </div>

          <div className="pt-2 border-t border-slate-200 flex flex-col-reverse sm:flex-row justify-end gap-2">
            <button
              type="button"
              disabled={busyAction}
              onClick={() => setEditorOpen(false)}
              className="h-10 sm:h-9 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-4 font-semibold text-slate-700"
            >
              Batal
            </button>
            <ActionButton
              type="submit"
              variant="primary"
              loading={busyAction}
              loadingText="Menyimpan..."
              className="h-10 sm:h-9"
            >
              {editingId ? "Simpan Perubahan" : "Simpan Agenda"}
            </ActionButton>
          </div>
        </form>
      </ModalDialog>

      {/* Confirm Hapus Agenda */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Agenda Kalender"
        message={`Hapus agenda "${deleteTarget?.title ?? ""}" pada tanggal ${
          deleteTarget ? formatDateId(deleteTarget.event_date) : "-"
        }?`}
        details={[
          "Perhitungan hari efektif dan minggu efektif semester akan otomatis diperbarui.",
        ]}
        confirmLabel="Ya, Hapus"
        tone="danger"
        busy={busyAction}
        onConfirm={handleConfirmDelete}
        onCancel={() => !busyAction && setDeleteTarget(null)}
      />

      {/* Pratinjau PDF Resmi Kemendikdasmen */}
      <PortalPdfPreviewModal
        open={pdfModalOpen}
        spec={pdfSpec}
        initialPaperSize={pdfPaperSize}
        onClose={() => setPdfModalOpen(false)}
      />

      {/* Pratinjau Impor Excel */}
      <CalendarImportPreviewModal
        open={importModalOpen}
        preview={importPreview}
        isLocked={selectedViewLocked || unlockedTargetYears.length === 0}
        busy={busyAction}
        onClose={() => {
          if (!busyAction) {
            setImportModalOpen(false);
            setImportPreview(null);
          }
        }}
        onConfirm={handleConfirmImport}
      />
    </div>
  );
}
