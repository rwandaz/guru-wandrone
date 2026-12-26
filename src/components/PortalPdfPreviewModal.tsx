import { useEffect, useRef, useState } from "react";
import { DateInputId } from "./DateInputId";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpTpItem,
  AttendanceAndNoteRow,
  ClassGroup,
  LessonScheduleItem,
  MonthlyAttendanceStudentRecap,
  P5AssessmentRow,
  P5Dimension,
  P5Project,
  School,
  Student,
  StudentAnecdoteNote,
  StudentExtracurricularRow,
  Subject,
  TeachingJournalItem,
  TujuanPembelajaran,
  UserSession,
} from "../types";
import { getTodayIsoLocal, parseIsoDateParts } from "../utils/academicCalendar";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { generateA4SheetsPdfBlob, getPaperDimensionsMm, type PaperSize } from "../utils/pdfExport";
import { A4PreviewCanvas } from "./A4DocumentShell";
import {
  AtpDocumentBody,
  AtpRubricAppendixBody,
  KktpDocumentBody,
  ProtaPromesDocumentBody,
  splitAtpItemsIntoPages,
} from "./AtpDocumentSheets";
import { extractUniqueCpSummaries } from "../utils/atpRubric";
import { DocumentPreviewModal, type DocumentPreviewState } from "./DocumentPreviewModal";
import {
  JournalDocumentBody,
  ScheduleDocumentBody,
  StudentNotesDocumentBody,
} from "./Fase3DocumentSheets";
import {
  ClassAdminDocumentBody,
  CpTpDocumentBody,
  EkstrakurikulerDocumentBody,
  KehadiranNotesDocumentBody,
  KokurikulerDocumentBody,
  StudentListDocumentBody,
} from "./KemendikdasmenDocSheets";
import {
  CalendarDocumentBody,
  CalendarRmeAppendixBody,
  MonthlyAttendanceDocumentBody,
} from "./PortalDocumentSheets";

export type PortalPdfDocumentSpec =
  | {
      kind: "calendar";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      events: AcademicCalendarEvent[];
      subjects?: Subject[];
      schoolDaysPerWeek?: 5 | 6;
    }
  | {
      kind: "monthly_attendance";
      title: string;
      fileName: string;
      school: School | null;
      activeClass: ClassGroup;
      activeYear?: AcademicYear | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      year: number;
      month: number;
      rows: MonthlyAttendanceStudentRecap[];
      calendarEvents?: AcademicCalendarEvent[];
      schoolDaysPerWeek?: 5 | 6;
    }
  | {
      kind: "atp";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      subjectName: string;
      items: AtpTpItem[];
    }
  | {
      kind: "kktp";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      subjectName: string;
      items: AtpTpItem[];
    }
  | {
      kind: "prota_promes";
      mode: "prota" | "promes";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      subjectName: string;
      items: AtpTpItem[];
      calendarEvents?: AcademicCalendarEvent[];
    }
  | {
      kind: "schedule";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      items: LessonScheduleItem[];
      schoolDaysPerWeek?: 5 | 6;
    }
  | {
      kind: "teaching_journal";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      items: TeachingJournalItem[];
    }
  | {
      kind: "student_notes";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      items: StudentAnecdoteNote[];
    }
  | {
      kind: "cp_tp";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      subjectName: string;
      items: TujuanPembelajaran[];
    }
  | {
      kind: "kokurikuler";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      projects: P5Project[];
      dimensions?: P5Dimension[];
      activeProject?: P5Project | null;
      studentRows?: P5AssessmentRow[];
    }
  | {
      kind: "ekstrakurikuler";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      ekskulName?: string | null;
      rows: StudentExtracurricularRow[];
    }
  | {
      kind: "kehadiran_notes";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      rows: AttendanceAndNoteRow[];
    }
  | {
      kind: "class_admin";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      tab: "struktur" | "piket" | "denah" | "inventaris";
      activeDays: number[];
      dayNames: Record<number, string>;
      struktur: {
        ketua: string;
        wakil: string;
        sekretaris: string;
        bendahara: string;
        seksiKebersihan: string;
        seksiKeamanan: string;
      };
      piket: Record<number, string[]>;
      denah: string[];
      inventaris: Array<{ id: string; name: string; qty: string; condition: string }>;
    }
  | {
      kind: "student_list";
      title: string;
      fileName: string;
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session?: Pick<UserSession, "full_name" | "nip"> | null;
      students: Student[];
    };

function resolveInitialPrintDate(year?: AcademicYear | null): string {
  const raw = year?.final_report_date;
  if (raw && parseIsoDateParts(raw)) {
    return raw.slice(0, 10);
  }
  return getTodayIsoLocal();
}

export function PortalPdfPreviewModal({
  open,
  spec,
  initialPaperSize = "A4",
  onClose,
}: {
  open: boolean;
  spec: PortalPdfDocumentSpec | null;
  initialPaperSize?: PaperSize;
  onClose: () => void;
}) {
  const [paperSize, setPaperSize] = useState<PaperSize>(initialPaperSize);
  const [printDate, setPrintDate] = useState<string>(() =>
    resolveInitialPrintDate(spec?.activeYear)
  );
  const [includeRubric, setIncludeRubric] = useState(false);
  const [previewState, setPreviewState] = useState<DocumentPreviewState | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState("Menyiapkan pratinjau dokumen...");
  const [busyDownload, setBusyDownload] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pdfRenderRef = useRef<HTMLDivElement | null>(null);
  const genSeqRef = useRef(0);

  useEffect(() => {
    setPaperSize(initialPaperSize);
  }, [initialPaperSize]);

  useEffect(() => {
    if (!open || !spec) return;
    setPrintDate(resolveInitialPrintDate(spec.activeYear));
    setIncludeRubric(false);
  }, [open, spec?.kind, spec?.activeYear?.id, spec?.activeYear?.final_report_date]);

  const orientation: "portrait" | "landscape" =
    spec?.kind === "monthly_attendance" ||
    spec?.kind === "atp" ||
    spec?.kind === "kktp" ||
    spec?.kind === "schedule" ||
    spec?.kind === "teaching_journal" ||
    spec?.kind === "student_notes" ||
    spec?.kind === "cp_tp" ||
    spec?.kind === "kehadiran_notes" ||
    spec?.kind === "class_admin" ||
    spec?.kind === "student_list" ||
    (spec?.kind === "prota_promes" && spec.mode === "promes")
      ? "landscape"
      : "portrait";

  function renderSheets(
    currentSpec: PortalPdfDocumentSpec,
    currentPrintDate: string,
    forceScaleOne: boolean
  ) {
    if (currentSpec.kind === "calendar" && currentSpec.subjects && currentSpec.subjects.length > 0) {
      const { heightMm: paperMmH } = getPaperDimensionsMm(paperSize, orientation);
      return (
        <A4PreviewCanvas
          orientation={orientation}
          portraitMargin="1cm"
          multiPage={true}
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={forceScaleOne ? undefined : setPaperSize}
          label={`${currentSpec.title} · 2 Halaman`}
        >
          <div className="space-y-1.5 print:space-y-0">
            <div className="no-print flex items-center justify-between px-1 text-[11px] font-bold text-slate-700">
              <span>Halaman 1 dari 2 — Agenda &amp; Hari Libur</span>
              <span className="text-[10px] font-medium text-slate-500">
                {paperSize} Portrait · Margin 1 cm
              </span>
            </div>
            <div
              data-a4-sheet="true"
              className="print-a4-paper a4-doc-font bg-white shadow-md ring-1 ring-slate-300"
              style={{ minHeight: `${paperMmH}mm` }}
            >
              <CalendarDocumentBody
                school={currentSpec.school}
                activeYear={currentSpec.activeYear}
                activeClass={currentSpec.activeClass}
                session={currentSpec.session}
                events={currentSpec.events}
                subjects={currentSpec.subjects}
                schoolDaysPerWeek={currentSpec.schoolDaysPerWeek}
                printDate={currentPrintDate}
                splitRmeSheet={true}
              />
            </div>
          </div>
          <div className="space-y-1.5 print:space-y-0">
            <div className="no-print flex items-center justify-between px-1 text-[11px] font-bold text-slate-700">
              <span>Halaman 2 dari 2 — RME Mapel &amp; Kokurikuler</span>
              <span className="text-[10px] font-medium text-slate-500">
                {paperSize} Portrait · Margin 1 cm
              </span>
            </div>
            <div
              data-a4-sheet="true"
              className="print-a4-paper a4-doc-font bg-white shadow-md ring-1 ring-slate-300"
              style={{ minHeight: `${paperMmH}mm` }}
            >
              <CalendarRmeAppendixBody
                school={currentSpec.school}
                activeYear={currentSpec.activeYear}
                activeClass={currentSpec.activeClass}
                session={currentSpec.session}
                events={currentSpec.events}
                subjects={currentSpec.subjects}
                schoolDaysPerWeek={currentSpec.schoolDaysPerWeek}
                printDate={currentPrintDate}
              />
            </div>
          </div>
        </A4PreviewCanvas>
      );
    }

    if (currentSpec.kind === "kktp") {
      const { rubricPages } = splitAtpItemsIntoPages(currentSpec.items, {
        firstRubricLimit: 5,
        nextRubricLimit: 7,
      });
      const totalPages = rubricPages.length;
      const { heightMm: paperMmH } = getPaperDimensionsMm(paperSize, orientation);

      return (
        <A4PreviewCanvas
          orientation={orientation}
          portraitMargin="1cm"
          multiPage={true}
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={forceScaleOne ? undefined : setPaperSize}
          label={`${currentSpec.title}${totalPages > 1 ? ` · ${totalPages} Halaman` : ""}`}
        >
          {rubricPages.map((chunk, idx) => {
            const pageNum = idx + 1;
            return (
              <div key={`kktp-page-${idx}`} className="space-y-1.5 print:space-y-0">
                {totalPages > 1 && (
                  <div className="no-print flex items-center justify-between px-1 text-[11px] font-bold text-slate-700">
                    <span>
                      Halaman {pageNum} dari {totalPages}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">
                      {paperSize} Landscape · Margin 1 cm
                    </span>
                  </div>
                )}
                <div
                  data-a4-sheet="true"
                  className="print-a4-paper a4-doc-font bg-white shadow-md ring-1 ring-slate-300 a4-paper-landscape"
                  style={{ minHeight: `${paperMmH}mm` }}
                >
                  <KktpDocumentBody
                    school={currentSpec.school}
                    activeYear={currentSpec.activeYear}
                    activeClass={currentSpec.activeClass}
                    session={currentSpec.session}
                    subjectName={currentSpec.subjectName}
                    items={chunk.items}
                    isFirstPage={chunk.isFirstPage}
                    isLastPage={chunk.isLastPage}
                    pageLabel={`Hal. ${pageNum}/${totalPages}`}
                    printDate={currentPrintDate}
                  />
                </div>
              </div>
            );
          })}
        </A4PreviewCanvas>
      );
    }

    if (currentSpec.kind === "atp") {
      const hasCpBox = extractUniqueCpSummaries(currentSpec.items).length > 0;
      const { mainPages, rubricPages } = splitAtpItemsIntoPages(currentSpec.items, { hasCpBox });
      const activeRubricPages = includeRubric ? rubricPages : [];
      const totalPages = mainPages.length + activeRubricPages.length;
      const { heightMm: paperMmH } = getPaperDimensionsMm(paperSize, orientation);

      return (
        <A4PreviewCanvas
          orientation={orientation}
          portraitMargin="1cm"
          multiPage={true}
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={forceScaleOne ? undefined : setPaperSize}
          label={`${currentSpec.title}${totalPages > 1 ? ` · ${totalPages} Halaman` : ""}`}
        >
          {mainPages.map((chunk, idx) => {
            const pageNum = idx + 1;
            return (
              <div key={`atp-main-${idx}`} className="space-y-1.5 print:space-y-0">
                {totalPages > 1 && (
                  <div className="no-print flex items-center justify-between px-1 text-[11px] font-bold text-slate-700">
                    <span>
                      Halaman {pageNum} dari {totalPages}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">
                      {paperSize} Landscape · Margin 1 cm
                    </span>
                  </div>
                )}
                <div
                  data-a4-sheet="true"
                  className="print-a4-paper a4-doc-font bg-white shadow-md ring-1 ring-slate-300 a4-paper-landscape"
                  style={{ minHeight: `${paperMmH}mm` }}
                >
                  <AtpDocumentBody
                    school={currentSpec.school}
                    activeYear={currentSpec.activeYear}
                    activeClass={currentSpec.activeClass}
                    session={currentSpec.session}
                    subjectName={currentSpec.subjectName}
                    items={chunk.items}
                    allItems={currentSpec.items}
                    startOrderIndex={chunk.startIndex}
                    isFirstPage={chunk.isFirstPage}
                    isLastPage={chunk.isLastPage}
                    pageLabel={`Hal. ${pageNum}/${totalPages}`}
                    printDate={currentPrintDate}
                  />
                </div>
              </div>
            );
          })}
          {activeRubricPages.map((chunk, idx) => {
            const pageNum = mainPages.length + idx + 1;
            return (
              <div key={`atp-rubric-${idx}`} className="space-y-1.5 print:space-y-0">
                <div className="no-print flex items-center justify-between px-1 text-[11px] font-bold text-slate-700">
                  <span>
                    Halaman {pageNum} dari {totalPages} — Lampiran Rubrik KKTP
                  </span>
                  <span className="text-[10px] font-medium text-slate-500">
                    {paperSize} Landscape · Margin 1 cm
                  </span>
                </div>
                <div
                  data-a4-sheet="true"
                  className="print-a4-paper a4-doc-font bg-white shadow-md ring-1 ring-slate-300 a4-paper-landscape"
                  style={{ minHeight: `${paperMmH}mm` }}
                >
                  <AtpRubricAppendixBody
                    school={currentSpec.school}
                    activeYear={currentSpec.activeYear}
                    activeClass={currentSpec.activeClass}
                    subjectName={currentSpec.subjectName}
                    items={chunk.items}
                    showIntervals={chunk.isFirstPage}
                    pageLabel={`Hal. ${pageNum}/${totalPages}`}
                  />
                </div>
              </div>
            );
          })}
        </A4PreviewCanvas>
      );
    }

    if (
      currentSpec.kind === "cp_tp" ||
      currentSpec.kind === "kokurikuler" ||
      currentSpec.kind === "ekstrakurikuler" ||
      currentSpec.kind === "kehadiran_notes" ||
      currentSpec.kind === "class_admin" ||
      currentSpec.kind === "student_list"
    ) {
      return (
        <A4PreviewCanvas
          orientation={orientation}
          portraitMargin="1cm"
          multiPage={true}
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={forceScaleOne ? undefined : setPaperSize}
          label={currentSpec.title}
        >
          {currentSpec.kind === "cp_tp" && (
            <CpTpDocumentBody
              school={currentSpec.school}
              activeYear={currentSpec.activeYear}
              activeClass={currentSpec.activeClass}
              session={currentSpec.session}
              subjectName={currentSpec.subjectName}
              items={currentSpec.items}
              paperSize={paperSize}
              printDate={currentPrintDate}
            />
          )}
          {currentSpec.kind === "kokurikuler" && (
            <KokurikulerDocumentBody
              school={currentSpec.school}
              activeYear={currentSpec.activeYear}
              activeClass={currentSpec.activeClass}
              session={currentSpec.session}
              projects={currentSpec.projects}
              dimensions={currentSpec.dimensions}
              activeProject={currentSpec.activeProject}
              studentRows={currentSpec.studentRows}
              includeAppendix={includeRubric}
              paperSize={paperSize}
              printDate={currentPrintDate}
            />
          )}
          {currentSpec.kind === "ekstrakurikuler" && (
            <EkstrakurikulerDocumentBody
              school={currentSpec.school}
              activeYear={currentSpec.activeYear}
              activeClass={currentSpec.activeClass}
              session={currentSpec.session}
              ekskulName={currentSpec.ekskulName}
              rows={currentSpec.rows}
              paperSize={paperSize}
              printDate={currentPrintDate}
            />
          )}
          {currentSpec.kind === "kehadiran_notes" && (
            <KehadiranNotesDocumentBody
              school={currentSpec.school}
              activeYear={currentSpec.activeYear}
              activeClass={currentSpec.activeClass}
              session={currentSpec.session}
              rows={currentSpec.rows}
              paperSize={paperSize}
              printDate={currentPrintDate}
            />
          )}
          {currentSpec.kind === "class_admin" && (
            <ClassAdminDocumentBody
              school={currentSpec.school}
              activeYear={currentSpec.activeYear}
              activeClass={currentSpec.activeClass}
              session={currentSpec.session}
              tab={currentSpec.tab}
              activeDays={currentSpec.activeDays}
              dayNames={currentSpec.dayNames}
              struktur={currentSpec.struktur}
              piket={currentSpec.piket}
              denah={currentSpec.denah}
              inventaris={currentSpec.inventaris}
              paperSize={paperSize}
              printDate={currentPrintDate}
            />
          )}
          {currentSpec.kind === "student_list" && (
            <StudentListDocumentBody
              school={currentSpec.school}
              activeYear={currentSpec.activeYear}
              activeClass={currentSpec.activeClass}
              session={currentSpec.session}
              students={currentSpec.students}
              paperSize={paperSize}
              printDate={currentPrintDate}
            />
          )}
        </A4PreviewCanvas>
      );
    }

    return (
      <A4PreviewCanvas
        orientation={orientation}
        portraitMargin="1cm"
        forceScaleOne={forceScaleOne}
        paperSize={paperSize}
        onPaperSizeChange={forceScaleOne ? undefined : setPaperSize}
        label={currentSpec.title}
      >
        {renderBody(currentSpec, currentPrintDate)}
      </A4PreviewCanvas>
    );
  }

  function renderBody(currentSpec: PortalPdfDocumentSpec, currentPrintDate: string) {
    if (currentSpec.kind === "calendar") {
      return (
        <CalendarDocumentBody
          school={currentSpec.school}
          activeYear={currentSpec.activeYear}
          activeClass={currentSpec.activeClass}
          session={currentSpec.session}
          events={currentSpec.events}
          subjects={currentSpec.subjects}
          schoolDaysPerWeek={currentSpec.schoolDaysPerWeek}
          printDate={currentPrintDate}
        />
      );
    }
    if (currentSpec.kind === "atp") {
      return (
        <AtpDocumentBody
          school={currentSpec.school}
          activeYear={currentSpec.activeYear}
          activeClass={currentSpec.activeClass}
          session={currentSpec.session}
          subjectName={currentSpec.subjectName}
          items={currentSpec.items}
          printDate={currentPrintDate}
        />
      );
    }
    if (currentSpec.kind === "prota_promes") {
      return (
        <ProtaPromesDocumentBody
          mode={currentSpec.mode}
          school={currentSpec.school}
          activeYear={currentSpec.activeYear}
          activeClass={currentSpec.activeClass}
          session={currentSpec.session}
          subjectName={currentSpec.subjectName}
          items={currentSpec.items}
          calendarEvents={currentSpec.calendarEvents}
          printDate={currentPrintDate}
        />
      );
    }
    if (currentSpec.kind === "schedule") {
      return (
        <ScheduleDocumentBody
          school={currentSpec.school}
          activeYear={currentSpec.activeYear}
          activeClass={currentSpec.activeClass}
          session={currentSpec.session}
          items={currentSpec.items}
          schoolDaysPerWeek={currentSpec.schoolDaysPerWeek}
          printDate={currentPrintDate}
        />
      );
    }
    if (currentSpec.kind === "teaching_journal") {
      return (
        <JournalDocumentBody
          school={currentSpec.school}
          activeYear={currentSpec.activeYear}
          activeClass={currentSpec.activeClass}
          session={currentSpec.session}
          items={currentSpec.items}
          printDate={currentPrintDate}
        />
      );
    }
    if (currentSpec.kind === "student_notes") {
      return (
        <StudentNotesDocumentBody
          school={currentSpec.school}
          activeYear={currentSpec.activeYear}
          activeClass={currentSpec.activeClass}
          session={currentSpec.session}
          items={currentSpec.items}
          printDate={currentPrintDate}
        />
      );
    }
    if (currentSpec.kind === "monthly_attendance") {
      return (
        <MonthlyAttendanceDocumentBody
          school={currentSpec.school}
          activeClass={currentSpec.activeClass}
          activeYear={currentSpec.activeYear}
          session={currentSpec.session}
          year={currentSpec.year}
          month={currentSpec.month}
          rows={currentSpec.rows}
          calendarEvents={currentSpec.calendarEvents}
          schoolDaysPerWeek={currentSpec.schoolDaysPerWeek}
          printDate={currentPrintDate}
        />
      );
    }
    return null;
  }

  useEffect(() => {
    if (!open || !spec) {
      setPreviewState(null);
      setLoadingPreview(false);
      setErr(null);
      return;
    }

    const seq = ++genSeqRef.current;
    let cancelled = false;
    setLoadingPreview(true);
    setErr(null);
    setLoadingLabel(`Menyiapkan pratinjau PDF "${spec.fileName}"...`);

    // Beri 1 frame agar offscreen data-pdf-root terpasang sebelum generateA4SheetsPdfBlob memindai
    const rafId = window.requestAnimationFrame(() => {
      if (cancelled || seq !== genSeqRef.current) return;
      const container = pdfRenderRef.current;
      if (!container) {
        setLoadingPreview(false);
        setErr("Kontainer render PDF belum siap.");
        return;
      }

      generateA4SheetsPdfBlob(container, {
        fileName: spec.fileName,
        orientation,
        paperSize,
        onProgress: (cur, total) => {
          if (!cancelled && seq === genSeqRef.current) {
            setLoadingLabel(`Menyiapkan pratinjau PDF "${spec.fileName}" (${cur}/${total})...`);
          }
        },
      })
        .then(({ fileName, blob, pageCount }) => {
          if (cancelled || seq !== genSeqRef.current) return;
          const fallbackA4Content = renderSheets(spec, printDate, false);

          setPreviewState({
            kind: "generated_pdf",
            title: spec.title,
            fileName,
            blob,
            pageCount,
            fallbackA4Content,
            onDownloadPdf: async () => {
              setBusyDownload(true);
              try {
                triggerBlobDownload(blob, fileName);
              } finally {
                setBusyDownload(false);
              }
            },
          });
        })
        .catch((e) => {
          if (!cancelled && seq === genSeqRef.current) {
            setErr(e instanceof Error ? e.message : String(e));
          }
        })
        .finally(() => {
          if (!cancelled && seq === genSeqRef.current) {
            setLoadingPreview(false);
          }
        });
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [open, spec, orientation, paperSize, printDate, includeRubric]);

  if (!open || !spec) return null;

  const contextControl = (
    <div className="flex flex-wrap items-center gap-2">
      {(spec.kind === "atp" && spec.items.length > 0) || spec.kind === "kokurikuler" ? (
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 h-8 text-[11px] font-semibold text-white cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeRubric}
            onChange={(e) => setIncludeRubric(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[#FBBF24]"
          />
          <span>
            {spec.kind === "kokurikuler"
              ? "Sertakan Lampiran Rubrik & 7 Kebiasaan"
              : "Sertakan Lampiran Rubrik"}
          </span>
        </label>
      ) : null}
      <div className="inline-flex items-center gap-1.5">
        <span className="hidden sm:inline text-[11px] font-semibold text-[#CBD5E1]">
          Tanggal Cetak:
        </span>
        <DateInputId
          value={printDate}
          tone="dark"
          ariaLabel="Tanggal Cetak Dokumen"
          onValueChange={(val) => {
            if (val) setPrintDate(val);
          }}
          className="h-8 w-[124px]"
        />
      </div>
    </div>
  );

  return (
    <>
      {err ? (
        <div className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-white border border-rose-300 shadow-xl p-5 space-y-3">
            <h3 className="font-display font-bold text-base text-rose-900">
              Gagal Menyiapkan Pratinjau PDF
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">{err}</p>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white px-4 text-xs font-bold"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : (
        <DocumentPreviewModal
          preview={previewState}
          busyDownload={busyDownload}
          loadingPreview={loadingPreview}
          loadingLabel={loadingLabel}
          contextControl={contextControl}
          paperSize={paperSize}
          onPaperSizeChange={setPaperSize}
          onClose={onClose}
        />
      )}

      {/* Render offscreen ukuran 1:1 agar html-to-image / jsPDF menghasilkan PDF persis seperti cetak */}
      <div
        ref={pdfRenderRef}
        data-pdf-root="true"
        aria-hidden="true"
        className="no-print fixed -left-[16000px] top-0 w-[1350px] pointer-events-none select-none bg-white z-[-1]"
      >
        {renderSheets(spec, printDate, true)}
      </div>
    </>
  );
}
