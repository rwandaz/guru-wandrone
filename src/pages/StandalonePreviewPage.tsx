import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DateInputId } from "../components/DateInputId";
import { getSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import { listAtpItems } from "../api/atpApi";
import { loadClassroomAdminRecord } from "../api/completeAdminApi";
import {
  listLessonSchedules,
  listStudentAnecdotes,
  listTeachingJournals,
} from "../api/fase3Api";
import {
  getMonthlyAttendanceRecap,
  listAcademicCalendarEvents,
} from "../api/learningPortalApi";
import { api, triggerExcelDownload } from "../api/webApi";
import { A4PreviewCanvas } from "../components/A4DocumentShell";
import {
  AtpDocumentBody,
  KktpDocumentBody,
  ProtaPromesDocumentBody,
  splitAtpItemsIntoPages,
} from "../components/AtpDocumentSheets";
import { extractUniqueCpSummaries } from "../utils/atpRubric";
import {
  JournalDocumentBody,
  ScheduleDocumentBody,
  StudentNotesDocumentBody,
} from "../components/Fase3DocumentSheets";
import {
  DocumentPreviewModal,
  type DocumentPreviewState,
} from "../components/DocumentPreviewModal";
import { GradebookDocumentBody } from "../components/GradebookPrintView";
import {
  CalendarDocumentBody,
  MonthlyAttendanceDocumentBody,
} from "../components/PortalDocumentSheets";
import {
  ClassAdminDocumentBody,
  CpTpDocumentBody,
  EkstrakurikulerDocumentBody,
  KehadiranNotesDocumentBody,
  KokurikulerDocumentBody,
  StudentListDocumentBody,
} from "../components/KemendikdasmenDocSheets";
import { RaporCoverBiodataPages } from "../components/RaporCoverBiodataPrint";
import {
  BukuIndukDocumentBody,
  LegerDocumentBody,
  ReportCardDocumentBody,
} from "../components/ReportDocumentViews";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpTpItem,
  AttendanceAndNoteRow,
  BukuIndukRecord,
  ClassGroup,
  ClassRecapRow,
  GradeLevel,
  GradebookData,
  LessonScheduleItem,
  MonthlyAttendanceStudentRecap,
  P5AssessmentRow,
  P5Dimension,
  P5Project,
  School,
  Student,
  StudentAnecdoteNote,
  StudentExtracurricularRow,
  StudentReportCard,
  Subject,
  TeachingJournalItem,
  TujuanPembelajaran,
  UserSession,
} from "../types";
import {
  formatMonthYearLabel,
  getDefaultMonthForAcademicYear,
  getDefaultSemesterDateRange,
  getTodayIsoLocal,
  parseIsoDateParts,
} from "../utils/academicCalendar";
import {
  buildAdministrasiKelasPdfFileName,
  buildAtpExcelFileName,
  buildAtpPdfFileName,
  buildBukuIndukPdfFileName,
  buildCatatanSiswaExcelFileName,
  buildCatatanSiswaPdfFileName,
  buildCpTpPdfFileName,
  buildDaftarNilaiPdfFileName,
  buildDaftarSiswaPdfFileName,
  buildEkstrakurikulerPdfFileName,
  buildJadwalPelajaranExcelFileName,
  buildJadwalPelajaranPdfFileName,
  buildJurnalMengajarExcelFileName,
  buildJurnalMengajarPdfFileName,
  buildKalenderPendidikanExcelFileName,
  buildKalenderPendidikanPdfFileName,
  buildKehadiranNotesPdfFileName,
  buildKktpPdfFileName,
  buildKokurikulerPdfFileName,
  buildLegerPdfFileName,
  buildProtaPromesExcelFileName,
  buildProtaPromesPdfFileName,
  buildRaporPdfFileName,
  buildRekapAbsensiBulananExcelFileName,
  buildRekapAbsensiBulananPdfFileName,
  buildSampulBiodataPdfFileName,
  buildTemplateAtpExcelFileName,
  buildTemplateKalenderExcelFileName,
} from "../utils/downloadFilename";
import {
  buildAtpExcelBuffer,
  buildAtpTemplateExcelBuffer,
  buildProtaPromesExcelBuffer,
} from "../utils/atpExport";
import {
  buildCatatanSiswaExcelBuffer,
  buildJadwalExcelBuffer,
  buildJurnalExcelBuffer,
} from "../utils/fase3Export";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { downloadStaticPublicFile, generateA4SheetsPdfBlob, getPaperDimensionsMm, type PaperSize } from "../utils/pdfExport";
import {
  buildKalenderPendidikanExcelBuffer,
  buildKalenderTemplateExcelBuffer,
  buildRekapAbsensiBulananExcelBuffer,
} from "../utils/portalExport";

export type PdfRenderJob =
  | {
      kind: "rapor_single";
      title: string;
      fileName: string;
      orientation: "portrait";
      card: StudentReportCard;
    }
  | {
      kind: "rapor_batch";
      title: string;
      fileName: string;
      orientation: "portrait";
      cards: StudentReportCard[];
    }
  | {
      kind: "cover_single";
      title: string;
      fileName: string;
      orientation: "portrait";
      school: School;
      student: Student;
      className: string;
      academicYear?: AcademicYear | null;
    }
  | {
      kind: "cover_batch";
      title: string;
      fileName: string;
      orientation: "portrait";
      school: School;
      students: Student[];
      className: string;
      academicYear?: AcademicYear | null;
    }
  | {
      kind: "leger";
      title: string;
      fileName: string;
      orientation: "landscape";
      activeClass: ClassGroup;
      activeYear?: AcademicYear | null;
      school: School | null;
      session: UserSession;
      subjects: Subject[];
      rows: ClassRecapRow[];
    }
  | {
      kind: "buku_induk";
      title: string;
      fileName: string;
      orientation: "portrait";
      record: BukuIndukRecord;
    }
  | {
      kind: "daftar_nilai";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeClass: ClassGroup;
      activeYear?: AcademicYear | null;
      subject: Subject | null;
      gradebook: GradebookData;
    }
  | {
      kind: "kalender_pendidikan";
      title: string;
      fileName: string;
      orientation: "portrait";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      events: AcademicCalendarEvent[];
      printDate: string;
    }
  | {
      kind: "rekap_absensi_bulanan";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeClass: ClassGroup;
      activeYear?: AcademicYear | null;
      session: UserSession;
      year: number;
      month: number;
      rows: MonthlyAttendanceStudentRecap[];
      calendarEvents: AcademicCalendarEvent[];
      printDate: string;
    }
  | {
      kind: "atp";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      subjectName: string;
      items: AtpTpItem[];
      printDate: string;
    }
  | {
      kind: "kktp";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      subjectName: string;
      items: AtpTpItem[];
      printDate: string;
    }
  | {
      kind: "class_admin";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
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
      printDate: string;
    }
  | {
      kind: "student_list";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      students: Student[];
      printDate: string;
    }
  | {
      kind: "prota_promes";
      mode: "prota" | "promes";
      title: string;
      fileName: string;
      orientation: "portrait" | "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      subjectName: string;
      items: AtpTpItem[];
      printDate: string;
    }
  | {
      kind: "schedule";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      items: LessonScheduleItem[];
      printDate: string;
    }
  | {
      kind: "teaching_journal";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      items: TeachingJournalItem[];
      printDate: string;
    }
  | {
      kind: "student_notes";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      items: StudentAnecdoteNote[];
      printDate: string;
    }
  | {
      kind: "cp_tp";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      subjectName: string;
      items: TujuanPembelajaran[];
      printDate: string;
    }
  | {
      kind: "kokurikuler";
      title: string;
      fileName: string;
      orientation: "portrait";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      projects: P5Project[];
      dimensions?: P5Dimension[];
      activeProject?: P5Project | null;
      studentRows?: P5AssessmentRow[];
      printDate: string;
    }
  | {
      kind: "ekstrakurikuler";
      title: string;
      fileName: string;
      orientation: "portrait";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      rows: StudentExtracurricularRow[];
      printDate: string;
    }
  | {
      kind: "kehadiran_notes";
      title: string;
      fileName: string;
      orientation: "landscape";
      school: School | null;
      activeYear?: AcademicYear | null;
      activeClass?: ClassGroup | null;
      session: UserSession;
      rows: AttendanceAndNoteRow[];
      printDate: string;
    };

export function renderPdfJobCanvas(
  job: PdfRenderJob,
  forceScaleOne: boolean,
  paperSize: PaperSize = "A4",
  onPaperSizeChange?: (size: PaperSize) => void
): ReactNode {
  switch (job.kind) {
    case "rapor_single":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          portraitMargin="1.5cm"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`${job.card.student.full_name} · ${job.card.class_name} (2 Hal. · Margin 1,5 cm)`}
        >
          <ReportCardDocumentBody card={job.card} />
        </A4PreviewCanvas>
      );
    case "rapor_batch":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          portraitMargin="1.5cm"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Cetak Massal ${job.cards.length} Siswa (${job.cards.length * 2} Hal. · Margin 1,5 cm)`}
        >
          {job.cards.map((c) => (
            <ReportCardDocumentBody key={c.student_enrollment_id} card={c} />
          ))}
        </A4PreviewCanvas>
      );
    case "cover_single":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          portraitMargin="2.5cm"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Sampul, Identitas Sekolah & Biodata · ${job.student.full_name} (3 Hal. · Margin 2,5 cm)`}
        >
          <RaporCoverBiodataPages
            school={job.school}
            academicYear={job.academicYear}
            className={job.className}
            student={job.student}
          />
        </A4PreviewCanvas>
      );
    case "cover_batch":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          portraitMargin="2.5cm"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Sampul & Biodata Massal · ${job.students.length} Siswa (${job.students.length * 3} Hal.)`}
        >
          {job.students.map((stu) => (
            <RaporCoverBiodataPages
              key={stu.id}
              school={job.school}
              academicYear={job.academicYear}
              className={job.className}
              student={stu}
            />
          ))}
        </A4PreviewCanvas>
      );
    case "leger":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`${job.activeClass.name} · ${job.subjects.length} Mapel · ${job.rows.length} Siswa`}
        >
          <LegerDocumentBody
            activeClass={job.activeClass}
            activeYear={job.activeYear}
            school={job.school}
            session={job.session}
            subjects={job.subjects}
            rows={job.rows}
          />
        </A4PreviewCanvas>
      );
    case "buku_induk":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          portraitMargin="1.5cm"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`${job.record.student.full_name} · ${job.record.history.length} Semester`}
        >
          <BukuIndukDocumentBody record={job.record} />
        </A4PreviewCanvas>
      );
    case "daftar_nilai":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`${job.subject?.name ?? "Mapel"} · ${job.activeClass.name} · ${job.gradebook.rows.length} Siswa`}
        >
          <GradebookDocumentBody
            school={job.school}
            activeClass={job.activeClass}
            activeYear={job.activeYear}
            subject={job.subject}
            assessments={job.gradebook.assessments}
            rows={job.gradebook.rows}
            tps={job.gradebook.tps}
            allTps={job.gradebook.tps}
            config={job.gradebook.config}
            includeFormatif={true}
          />
        </A4PreviewCanvas>
      );
    case "kalender_pendidikan":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Kalender Pendidikan · ${job.activeYear?.year_label ?? ""}`}
        >
          <CalendarDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            events={job.events}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "rekap_absensi_bulanan":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`${formatMonthYearLabel(job.year, job.month)} · ${job.activeClass.name} · ${job.rows.length} Siswa`}
        >
          <MonthlyAttendanceDocumentBody
            school={job.school}
            activeClass={job.activeClass}
            activeYear={job.activeYear}
            session={job.session}
            year={job.year}
            month={job.month}
            rows={job.rows}
            calendarEvents={job.calendarEvents}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "atp": {
      const hasCpBox = extractUniqueCpSummaries(job.items).length > 0;
      const { mainPages } = splitAtpItemsIntoPages(job.items, { hasCpBox });
      const totalPages = mainPages.length;
      const { heightMm: paperMmH } = getPaperDimensionsMm(paperSize, "landscape");
      return (
        <A4PreviewCanvas
          orientation="landscape"
          multiPage={true}
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`ATP · ${job.subjectName}${totalPages > 1 ? ` · ${totalPages} Halaman` : ""}`}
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
                    school={job.school}
                    activeYear={job.activeYear}
                    activeClass={job.activeClass}
                    session={job.session}
                    subjectName={job.subjectName}
                    items={chunk.items}
                    allItems={job.items}
                    startOrderIndex={chunk.startIndex}
                    isFirstPage={chunk.isFirstPage}
                    isLastPage={chunk.isLastPage}
                    pageLabel={`Hal. ${pageNum}/${totalPages}`}
                    printDate={job.printDate}
                  />
                </div>
              </div>
            );
          })}
        </A4PreviewCanvas>
      );
    }
    case "kktp": {
      const { rubricPages } = splitAtpItemsIntoPages(job.items, {
        firstRubricLimit: 5,
        nextRubricLimit: 7,
      });
      const totalPages = rubricPages.length;
      const { heightMm: paperMmH } = getPaperDimensionsMm(paperSize, "landscape");
      return (
        <A4PreviewCanvas
          orientation="landscape"
          portraitMargin="1cm"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`KKTP · ${job.subjectName}${totalPages > 1 ? ` · ${totalPages} Halaman` : ""}`}
        >
          {rubricPages.map((chunk, idx) => {
            const pageNum = idx + 1;
            return (
              <div key={`sp-kktp-${idx}`} className="space-y-1.5 print:space-y-0">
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
                    school={job.school}
                    activeYear={job.activeYear}
                    activeClass={job.activeClass}
                    session={job.session}
                    subjectName={job.subjectName}
                    items={chunk.items}
                    isFirstPage={chunk.isFirstPage}
                    isLastPage={chunk.isLastPage}
                    pageLabel={`Hal. ${pageNum}/${totalPages}`}
                    printDate={job.printDate}
                  />
                </div>
              </div>
            );
          })}
        </A4PreviewCanvas>
      );
    }
    case "class_admin":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Perangkat Kelas · ${job.activeClass?.name ?? ""}`}
        >
          {(["struktur", "piket", "denah", "inventaris"] as const).map((t) => (
            <ClassAdminDocumentBody
              key={`sp-ca-${t}`}
              school={job.school}
              activeYear={job.activeYear}
              activeClass={job.activeClass}
              session={job.session}
              tab={t}
              activeDays={job.activeDays}
              dayNames={job.dayNames}
              struktur={job.struktur}
              piket={job.piket}
              denah={job.denah}
              inventaris={job.inventaris}
              paperSize={paperSize}
              printDate={job.printDate}
            />
          ))}
        </A4PreviewCanvas>
      );
    case "student_list":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Daftar Siswa · ${job.activeClass?.name ?? ""}`}
        >
          <StudentListDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            students={job.students}
            paperSize={paperSize}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "prota_promes":
      return (
        <A4PreviewCanvas
          orientation={job.orientation}
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`${job.mode === "prota" ? "Prota" : "Promes"} · ${job.subjectName}`}
        >
          <ProtaPromesDocumentBody
            mode={job.mode}
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            subjectName={job.subjectName}
            items={job.items}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "schedule":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Jadwal Pelajaran · ${job.activeClass?.name ?? ""}`}
        >
          <ScheduleDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            items={job.items}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "teaching_journal":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Jurnal Mengajar · ${job.activeClass?.name ?? ""}`}
        >
          <JournalDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            items={job.items}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "student_notes":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Catatan Siswa · ${job.activeClass?.name ?? ""}`}
        >
          <StudentNotesDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            items={job.items}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "cp_tp":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Daftar TP · ${job.subjectName}`}
        >
          <CpTpDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            subjectName={job.subjectName}
            items={job.items}
            paperSize={paperSize}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "kokurikuler":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          portraitMargin="1cm"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Kokurikuler · ${job.activeClass?.name ?? ""}`}
        >
          <KokurikulerDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            projects={job.projects}
            dimensions={job.dimensions}
            activeProject={job.activeProject}
            studentRows={job.studentRows}
            paperSize={paperSize}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "ekstrakurikuler":
      return (
        <A4PreviewCanvas
          orientation="portrait"
          portraitMargin="1cm"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Ekstrakurikuler · ${job.activeClass?.name ?? ""}`}
        >
          <EkstrakurikulerDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            rows={job.rows}
            paperSize={paperSize}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
    case "kehadiran_notes":
      return (
        <A4PreviewCanvas
          orientation="landscape"
          multiPage
          forceScaleOne={forceScaleOne}
          paperSize={paperSize}
          onPaperSizeChange={onPaperSizeChange}
          label={`Kehadiran & Catatan · ${job.activeClass?.name ?? ""}`}
        >
          <KehadiranNotesDocumentBody
            school={job.school}
            activeYear={job.activeYear}
            activeClass={job.activeClass}
            session={job.session}
            rows={job.rows}
            paperSize={paperSize}
            printDate={job.printDate}
          />
        </A4PreviewCanvas>
      );
  }
}

const STUDENT_SCOPED_DOCS = new Set([
  "pdf_rapor_single",
  "pdf_cover_single",
  "pdf_buku_induk",
]);

const SUBJECT_SCOPED_DOCS = new Set([
  "pdf_daftar_nilai_mapel",
  "xlsx_buku_nilai",
  "xlsx_template_nilai",
  "pdf_cp_tp",
  "xlsx_tp_dapodik",
  "pdf_atp",
  "pdf_kktp",
  "xlsx_atp",
  "xlsx_template_atp",
  "pdf_promes",
  "pdf_prota",
  "xlsx_prota_promes",
  "pdf_jadwal_pelajaran",
  "xlsx_jadwal_pelajaran",
  "pdf_jurnal_mengajar",
  "xlsx_jurnal_mengajar",
  "pdf_catatan_siswa",
  "xlsx_catatan_siswa",
]);

const YEAR_SCOPED_DOCS = new Set([
  "pdf_rapor_single",
  "pdf_rapor_batch",
  "pdf_cover_single",
  "pdf_cover_batch",
  "pdf_leger",
  "xlsx_leger",
  "pdf_class_admin",
  "pdf_daftar_siswa",
  "xlsx_data_siswa",
  "pdf_kehadiran_notes",
  "xlsx_kehadiran",
  "pdf_ekstrakurikuler",
  "xlsx_ekskul",
  "pdf_kokurikuler",
  "xlsx_kokurikuler",
  "pdf_daftar_nilai_mapel",
  "xlsx_buku_nilai",
  "xlsx_template_nilai",
  "pdf_cp_tp",
  "xlsx_tp_dapodik",
  "pdf_kalender_pendidikan",
  "xlsx_kalender_pendidikan",
  "pdf_rekap_absensi_bulanan",
  "xlsx_rekap_absensi_bulanan",
  "pdf_atp",
  "pdf_kktp",
  "xlsx_atp",
  "pdf_promes",
  "pdf_prota",
  "xlsx_prota_promes",
  "pdf_jadwal_pelajaran",
  "xlsx_jadwal_pelajaran",
  "pdf_jurnal_mengajar",
  "xlsx_jurnal_mengajar",
  "pdf_catatan_siswa",
  "xlsx_catatan_siswa",
]);

const MONTH_SCOPED_DOCS = new Set([
  "pdf_rekap_absensi_bulanan",
  "xlsx_rekap_absensi_bulanan",
  "pdf_atp",
  "pdf_kktp",
  "xlsx_atp",
  "pdf_promes",
  "pdf_prota",
  "xlsx_prota_promes",
  "pdf_jadwal_pelajaran",
  "xlsx_jadwal_pelajaran",
  "pdf_jurnal_mengajar",
  "xlsx_jurnal_mengajar",
  "pdf_catatan_siswa",
  "xlsx_catatan_siswa",
]);

const PORTAL_PRINT_DATE_DOCS = new Set([
  "pdf_kalender_pendidikan",
  "pdf_rekap_absensi_bulanan",
  "pdf_cp_tp",
  "pdf_kokurikuler",
  "pdf_ekstrakurikuler",
  "pdf_kehadiran_notes",
  "pdf_atp",
  "pdf_kktp",
  "pdf_class_admin",
  "pdf_daftar_siswa",
  "pdf_promes",
  "pdf_prota",
  "pdf_jadwal_pelajaran",
  "pdf_jurnal_mengajar",
  "pdf_catatan_siswa",
]);

export function StandalonePreviewPage({
  session,
  initialDocId,
  initialYearId,
  initialClassId,
  initialStudentId,
  initialSubjectId,
  initialPaperSize = "A4",
}: {
  session: UserSession;
  initialDocId: string;
  initialYearId?: string;
  initialClassId?: string;
  initialStudentId?: string;
  initialSubjectId?: string;
  initialPaperSize?: PaperSize;
}) {
  const [docId] = useState(initialDocId);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [yearId, setYearId] = useState(initialYearId || "");
  const [activeClass, setActiveClass] = useState<ClassGroup | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [gradeLevels, setGradeLevels] = useState<GradeLevel[]>([]);
  const [schoolProfile, setSchoolProfile] = useState<School | null>(null);

  const [studentId, setStudentId] = useState(initialStudentId || "");
  const [subjectId, setSubjectId] = useState(initialSubjectId || "");
  const [paperSize, setPaperSize] = useState<PaperSize>(initialPaperSize);
  const [attPeriod, setAttPeriod] = useState<{ year: number; month: number }>(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const m = Number(sp.get("month"));
      const y = Number(sp.get("year"));
      if (Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(y) && y >= 2000 && y <= 2100) {
        return { year: y, month: m };
      }
    }
    return getDefaultMonthForAcademicYear(null);
  });
  const [printDate, setPrintDate] = useState<string>(() => getTodayIsoLocal());
  const printDateTouchedRef = useRef(false);

  const [contextReady, setContextReady] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [loadingLabel, setLoadingLabel] = useState("Memuat data dokumen...");
  const [downloading, setDownloading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<DocumentPreviewState | null>(null);

  const [pdfJob, setPdfJob] = useState<PdfRenderJob | null>(null);
  const pdfRenderRef = useRef<HTMLDivElement | null>(null);
  const activePdfPromiseRef = useRef<{
    resolve: (res: { fileName: string; blob: Blob; pageCount: number }) => void;
    reject: (err: Error) => void;
  } | null>(null);
  const ctxSeqRef = useRef(0);
  const buildSeqRef = useRef(0);

  // Muat konteks tahun ajaran, kelas, siswa, mapel, sekolah
  useEffect(() => {
    const seq = ++ctxSeqRef.current;
    setContextReady(false);
    setErr(null);

    api
      .listAcademicYears()
      .then(async (years) => {
        if (seq !== ctxSeqRef.current) return;
        setAcademicYears(years);
        const chosenYearId =
          yearId && years.some((y) => y.id === yearId)
            ? yearId
            : years.find((y) => y.is_active)?.id ?? years[0]?.id ?? "";
        if (chosenYearId !== yearId) {
          setYearId(chosenYearId);
        }

        const [classes, ensuredClass, schoolStudents, subs, grades, school] = await Promise.all([
          chosenYearId ? api.listClassGroups(chosenYearId) : Promise.resolve([]),
          chosenYearId ? api.ensureActiveClass(chosenYearId).catch(() => null) : Promise.resolve(null),
          api.listAllSchoolStudents().catch(() => []),
          api.listSubjects(),
          api.listGradeLevels(),
          api.getSchoolProfile().catch(() => null),
        ]);
        if (seq !== ctxSeqRef.current) return;

        const chosenClass =
          (initialClassId ? classes.find((c) => c.id === initialClassId) : undefined) ??
          ensuredClass ??
          classes[0] ??
          null;

        const classStudents =
          chosenYearId && chosenClass?.id
            ? await api.listStudents(chosenYearId, chosenClass.id)
            : [];
        if (seq !== ctxSeqRef.current) return;

        setActiveClass(chosenClass);
        setStudents(classStudents);
        setAllStudents(schoolStudents);
        setSubjects(subs);
        setGradeLevels(grades);
        setSchoolProfile(school);

        const pool = classStudents.length > 0 ? classStudents : schoolStudents;
        setStudentId((prev) => (pool.some((s) => s.id === prev) ? prev : pool[0]?.id ?? ""));
        setSubjectId((prev) => (subs.some((s) => s.id === prev) ? prev : subs[0]?.id ?? ""));

        const chosenYearObj = years.find((y) => y.id === chosenYearId) ?? null;
        const fallbackPeriod = getDefaultMonthForAcademicYear(chosenYearObj);
        const semMonths = chosenYearObj ? getDefaultSemesterDateRange(chosenYearObj).months : [];
        setAttPeriod((prev) => {
          if (
            semMonths.length === 0 ||
            semMonths.some((m) => m.year === prev.year && m.month === prev.month)
          ) {
            return prev;
          }
          return fallbackPeriod;
        });
        if (!printDateTouchedRef.current) {
          const repDate = chosenYearObj?.final_report_date;
          setPrintDate(
            repDate && parseIsoDateParts(repDate) ? repDate.slice(0, 10) : getTodayIsoLocal()
          );
        }

        setContextReady(true);
      })
      .catch((e) => {
        if (seq === ctxSeqRef.current) {
          setErr(e instanceof Error ? e.message : String(e));
          setLoadingPreview(false);
        }
      });
  }, [yearId]);

  // Sinkronkan URL tab pratinjau agar tetap akurat saat di-refresh
  useEffect(() => {
    if (!contextReady) return;
    const params = new URLSearchParams({
      preview_doc: docId,
      yearId: yearId || "",
      classId: activeClass?.id || "",
      studentId: studentId || "",
      subjectId: subjectId || "",
      paperSize,
    });
    if (MONTH_SCOPED_DOCS.has(docId)) {
      params.set("month", String(attPeriod.month));
      params.set("year", String(attPeriod.year));
    }
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [contextReady, docId, yearId, activeClass?.id, studentId, subjectId, paperSize, attPeriod.year, attPeriod.month]);

  useEffect(() => {
    if (!pdfJob || !pdfRenderRef.current) return;
    let cancelled = false;
    const container = pdfRenderRef.current;
    const currentJob = pdfJob;

    generateA4SheetsPdfBlob(container, {
      fileName: currentJob.fileName,
      orientation: currentJob.orientation,
      paperSize,
      onProgress: (cur, total) => {
        if (!cancelled) {
          setLoadingLabel(
            `Menyiapkan pratinjau PDF "${currentJob.fileName}" (halaman ${cur}/${total})...`
          );
        }
      },
    })
      .then((res) => {
        if (!cancelled) activePdfPromiseRef.current?.resolve(res);
      })
      .catch((e) => {
        if (!cancelled) {
          activePdfPromiseRef.current?.reject(
            e instanceof Error ? e : new Error(String(e))
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          activePdfPromiseRef.current = null;
          setPdfJob(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pdfJob]);

  function buildPdfBlobForJob(
    job: PdfRenderJob
  ): Promise<{ fileName: string; blob: Blob; pageCount: number }> {
    return new Promise((resolve, reject) => {
      activePdfPromiseRef.current = { resolve, reject };
      setPdfJob(job);
    });
  }

  // Bangun pratinjau setiap kali konteks atau pilihan dropdown berubah
  useEffect(() => {
    if (!contextReady) return;
    const seq = ++buildSeqRef.current;
    const activeYear = academicYears.find((y) => y.id === yearId) ?? null;
    const studentPool = students.length > 0 ? students : allStudents;
    const selectedStudent = studentPool.find((s) => s.id === studentId) ?? studentPool[0] ?? null;
    const selectedSubject = subjects.find((s) => s.id === subjectId) ?? subjects[0] ?? null;

    async function loadDocumentPreview() {
      setLoadingPreview(true);
      setErr(null);
      setLoadingLabel("Menyiapkan pratinjau berkas...");

      const makePdfPreview = async (job: PdfRenderJob): Promise<DocumentPreviewState> => {
        const { fileName, blob, pageCount } = await buildPdfBlobForJob(job);
        return {
          kind: "generated_pdf",
          title: job.title,
          fileName,
          blob,
          pageCount,
          fallbackA4Content: renderPdfJobCanvas(job, false, paperSize, setPaperSize),
          onDownloadPdf: async () => {
            setDownloading(true);
            try {
              triggerBlobDownload(blob, fileName);
            } finally {
              setDownloading(false);
            }
          },
        };
      };

      const makeExcelPreview = (
        title: string,
        fileName: string,
        buffer: ArrayBuffer
      ): DocumentPreviewState => ({
        kind: "excel",
        title,
        fileName,
        buffer,
        onDownloadExcel: async () => {
          setDownloading(true);
          try {
            triggerExcelDownload(buffer, fileName);
          } finally {
            setDownloading(false);
          }
        },
      });

      let nextPreview: DocumentPreviewState;

      switch (docId) {
        case "pdf_rapor_single": {
          if (!selectedStudent?.enrollment_id) {
            throw new Error("Pilih siswa pada kelas aktif terlebih dahulu.");
          }
          const card = await api.getStudentReportCard(
            selectedStudent.enrollment_id,
            "AKHIR_SEMESTER"
          );
          nextPreview = await makePdfPreview({
            kind: "rapor_single",
            title: `Rapor Semester — ${card.student.full_name}`,
            fileName: buildRaporPdfFileName({
              studentName: card.student.full_name,
              className: card.class_name,
              academicYear: card.academic_year,
            }),
            orientation: "portrait",
            card,
          });
          break;
        }
        case "pdf_rapor_batch": {
          const enrolled = students.filter((s) => Boolean(s.enrollment_id));
          if (!activeClass || enrolled.length === 0) {
            throw new Error("Belum ada siswa terdaftar pada kelas aktif.");
          }
          const cards: StudentReportCard[] = [];
          for (let i = 0; i < enrolled.length; i++) {
            if (seq !== buildSeqRef.current) return;
            setLoadingLabel(`Memuat data rapor siswa ${i + 1}/${enrolled.length}...`);
            cards.push(
              await api.getStudentReportCard(enrolled[i].enrollment_id!, "AKHIR_SEMESTER")
            );
          }
          nextPreview = await makePdfPreview({
            kind: "rapor_batch",
            title: `Rapor Semester Massal (${cards.length} Siswa · ${activeClass.name})`,
            fileName: buildRaporPdfFileName({
              className: activeClass.name,
              academicYear: activeYear ?? cards[0]?.academic_year,
              isBatch: true,
            }),
            orientation: "portrait",
            cards,
          });
          break;
        }
        case "pdf_cover_single": {
          if (!activeClass || !selectedStudent || !schoolProfile) {
            throw new Error("Profil sekolah, kelas aktif, dan siswa diperlukan.");
          }
          nextPreview = await makePdfPreview({
            kind: "cover_single",
            title: `Sampul & Biodata — ${selectedStudent.full_name}`,
            fileName: buildSampulBiodataPdfFileName({
              studentName: selectedStudent.full_name,
              className: activeClass.name,
            }),
            orientation: "portrait",
            school: schoolProfile,
            student: selectedStudent,
            className: activeClass.name,
            academicYear: activeYear,
          });
          break;
        }
        case "pdf_cover_batch": {
          if (!activeClass || !schoolProfile || students.length === 0) {
            throw new Error("Profil sekolah dan daftar siswa kelas aktif belum tersedia.");
          }
          nextPreview = await makePdfPreview({
            kind: "cover_batch",
            title: `Sampul & Biodata Massal (${students.length} Siswa · ${activeClass.name})`,
            fileName: buildSampulBiodataPdfFileName({
              className: activeClass.name,
              isBatch: true,
            }),
            orientation: "portrait",
            school: schoolProfile,
            students,
            className: activeClass.name,
            academicYear: activeYear,
          });
          break;
        }
        case "pdf_buku_induk": {
          if (!selectedStudent) throw new Error("Belum ada siswa terdaftar di sekolah.");
          const record = await api.getBukuInduk(selectedStudent.id);
          nextPreview = await makePdfPreview({
            kind: "buku_induk",
            title: `Buku Induk — ${record.student.full_name}`,
            fileName: buildBukuIndukPdfFileName({
              studentName: record.student.full_name,
              nisn: record.student.nisn || record.student.nis,
            }),
            orientation: "portrait",
            record,
          });
          break;
        }
        case "pdf_leger": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const rows = await api.getClassRecap(yearId, activeClass.id, "AKHIR_SEMESTER");
          if (rows.length === 0) throw new Error("Belum ada siswa pada kelas ini.");
          nextPreview = await makePdfPreview({
            kind: "leger",
            title: `Leger Nilai Kelas ${activeClass.name}`,
            fileName: buildLegerPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            activeClass,
            activeYear,
            school: schoolProfile,
            session,
            subjects,
            rows,
          });
          break;
        }
        case "pdf_daftar_nilai_mapel": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran belum dipilih.");
          }
          const gradebook = await api.getGradebookData(
            yearId,
            activeClass.id,
            selectedSubject.id,
            activeClass.grade_level_id
          );
          if (gradebook.rows.length === 0) {
            throw new Error("Belum ada peserta didik pada kelas ini untuk daftar nilai.");
          }
          nextPreview = await makePdfPreview({
            kind: "daftar_nilai",
            title: `Daftar Nilai Sumatif — ${selectedSubject.name}`,
            fileName: buildDaftarNilaiPdfFileName({
              subjectName: selectedSubject.name,
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeClass,
            activeYear,
            subject: selectedSubject,
            gradebook,
          });
          break;
        }
        case "xlsx_leger": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const { fileName, buffer } = await api.buildClassRecapExcelBuffer(
            yearId,
            activeClass.id,
            activeClass.name
          );
          nextPreview = makeExcelPreview("Leger / Rekap Nilai Kelas", fileName, buffer);
          break;
        }
        case "xlsx_data_siswa": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const { fileName, buffer } = await api.buildStudentsDataExcelBuffer(
            yearId,
            activeClass.id,
            activeClass.name
          );
          nextPreview = makeExcelPreview("Data Lengkap Peserta Didik", fileName, buffer);
          break;
        }
        case "xlsx_template_siswa": {
          const { fileName, buffer } = await api.buildStudentsTemplateExcelBuffer();
          nextPreview = makeExcelPreview("Template Kosong Impor Data Siswa SD", fileName, buffer);
          break;
        }
        case "xlsx_kehadiran": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const { fileName, buffer } = await api.buildAttendanceExcelBuffer(yearId, activeClass.id);
          nextPreview = makeExcelPreview("Rekap Kehadiran & Catatan Wali Kelas", fileName, buffer);
          break;
        }
        case "xlsx_ekskul": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const { fileName, buffer } = await api.buildExtracurricularExcelBuffer(
            yearId,
            activeClass.id
          );
          nextPreview = makeExcelPreview("Rekap Nilai Ekstrakurikuler Kelas", fileName, buffer);
          break;
        }
        case "xlsx_kokurikuler": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const { fileName, buffer } = await api.buildKokurikulerExcelBuffer(
            yearId,
            activeClass.id,
            activeClass.grade_level_id
          );
          nextPreview = makeExcelPreview("Rekap Kokurikuler SD (8 Dimensi)", fileName, buffer);
          break;
        }
        case "xlsx_buku_nilai": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran belum dipilih.");
          }
          const { fileName, buffer } = await api.buildGradebookExcelBuffer(
            yearId,
            activeClass.id,
            selectedSubject.id,
            activeClass.grade_level_id,
            true
          );
          nextPreview = makeExcelPreview(
            `Buku Nilai Sumatif — ${selectedSubject.name}`,
            fileName,
            buffer
          );
          break;
        }
        case "xlsx_template_nilai": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran belum dipilih.");
          }
          const { fileName, buffer } = await api.buildGradesExcelBuffer(
            yearId,
            activeClass.id,
            selectedSubject.id,
            "AKHIR_SEMESTER"
          );
          nextPreview = makeExcelPreview(
            `Template Input Nilai — ${selectedSubject.name}`,
            fileName,
            buffer
          );
          break;
        }
        case "pdf_cp_tp": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran belum dipilih.");
          }
          const tps = await api.listTujuanPembelajaran(
            yearId,
            selectedSubject.id,
            activeClass.grade_level_id
          );
          nextPreview = await makePdfPreview({
            kind: "cp_tp",
            title: `Daftar Tujuan Pembelajaran — ${selectedSubject.name}`,
            fileName: buildCpTpPdfFileName({
              subjectName: selectedSubject.name,
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            subjectName: selectedSubject.name,
            items: tps,
            printDate,
          });
          break;
        }
        case "pdf_kokurikuler": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum dipilih.");
          const [dimensions, projects] = await Promise.all([
            api.listP5Dimensions(),
            api.listP5Projects(yearId, activeClass.grade_level_id),
          ]);
          const activeProject = projects[0] ?? null;
          const studentRows = activeProject
            ? await api.listP5Assessments(activeClass.id, activeProject.id)
            : [];
          nextPreview = await makePdfPreview({
            kind: "kokurikuler",
            title: `Administrasi & Rekap Kokurikuler — ${activeClass.name}`,
            fileName: buildKokurikulerPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "portrait",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            projects,
            dimensions,
            activeProject,
            studentRows,
            printDate,
          });
          break;
        }
        case "pdf_class_admin": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum dipilih.");
          const schoolIdForCa = schoolProfile?.id || activeClass.school_id;
          const emptyStruktur = {
            ketua: "",
            wakil: "",
            sekretaris: "",
            bendahara: "",
            seksiKebersihan: "",
            seksiKeamanan: "",
          };
          const [stRes, pkRes, dnRes, ivRes] = await Promise.all([
            loadClassroomAdminRecord({
              schoolId: schoolIdForCa,
              academicYearId: yearId,
              classGroupId: activeClass.id,
              recordType: "STRUKTUR",
              fallback: emptyStruktur,
            }),
            loadClassroomAdminRecord({
              schoolId: schoolIdForCa,
              academicYearId: yearId,
              classGroupId: activeClass.id,
              recordType: "PIKET",
              fallback: {} as Record<number, string[]>,
            }),
            loadClassroomAdminRecord({
              schoolId: schoolIdForCa,
              academicYearId: yearId,
              classGroupId: activeClass.id,
              recordType: "DENAH",
              fallback: [] as string[],
            }),
            loadClassroomAdminRecord({
              schoolId: schoolIdForCa,
              academicYearId: yearId,
              classGroupId: activeClass.id,
              recordType: "INVENTARIS",
              fallback: [] as Array<{ id: string; name: string; qty: string; condition: string }>,
            }),
          ]);
          const dayNames: Record<number, string> = {
            1: "Senin",
            2: "Selasa",
            3: "Rabu",
            4: "Kamis",
            5: "Jumat",
            6: "Sabtu",
          };
          const daysPerWeek = getSchoolDaysPerWeek(schoolProfile?.id) === 6 ? 6 : 5;
          const activeDays = Array.from({ length: daysPerWeek }, (_, i) => i + 1);
          nextPreview = await makePdfPreview({
            kind: "class_admin",
            title: `Administrasi Perangkat Kelas — ${activeClass.name}`,
            fileName: buildAdministrasiKelasPdfFileName({
              tab: "struktur",
              className: activeClass.name,
              academicYear: activeYear,
            }).replace("Struktur_Organisasi", "Perangkat_Kelas"),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            activeDays,
            dayNames,
            struktur: stRes.data ?? emptyStruktur,
            piket: pkRes.data ?? {},
            denah: dnRes.data ?? [],
            inventaris: ivRes.data ?? [],
            printDate,
          });
          break;
        }
        case "pdf_daftar_siswa": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum dipilih.");
          const list = await api.listStudents(yearId, activeClass.id);
          nextPreview = await makePdfPreview({
            kind: "student_list",
            title: `Daftar Peserta Didik — ${activeClass.name}`,
            fileName: buildDaftarSiswaPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            students: list,
            printDate,
          });
          break;
        }
        case "pdf_kktp": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran wajib dipilih.");
          }
          const kktpRes = await listAtpItems({
            academicYearId: yearId,
            subjectId: selectedSubject.id,
            gradeLevelId: activeClass.grade_level_id,
          });
          const tpItems = kktpRes.items ?? [];
          if (tpItems.length === 0) {
            throw new Error(
              `Belum ada TP aktif untuk ${selectedSubject.name}. Tambahkan TP terlebih dahulu di menu CP & TP.`
            );
          }
          nextPreview = await makePdfPreview({
            kind: "kktp",
            title: `KKTP — ${selectedSubject.name}`,
            fileName: buildKktpPdfFileName({
              subjectName: selectedSubject.name,
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            subjectName: selectedSubject.name,
            items: tpItems,
            printDate,
          });
          break;
        }
        case "pdf_ekstrakurikuler": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum dipilih.");
          const rows = await api.listStudentExtracurriculars(activeClass.id);
          nextPreview = await makePdfPreview({
            kind: "ekstrakurikuler",
            title: `Daftar Nilai Ekstrakurikuler — ${activeClass.name}`,
            fileName: buildEkstrakurikulerPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "portrait",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            rows,
            printDate,
          });
          break;
        }
        case "pdf_kehadiran_notes": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum dipilih.");
          const rows = await api.listAttendanceAndNotes(activeClass.id, "AKHIR_SEMESTER");
          nextPreview = await makePdfPreview({
            kind: "kehadiran_notes",
            title: `Rekap Kehadiran & Catatan — ${activeClass.name}`,
            fileName: buildKehadiranNotesPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            rows,
            printDate,
          });
          break;
        }
        case "xlsx_tp_dapodik": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran belum dipilih.");
          }
          const grade = gradeLevels.find((g) => g.id === activeClass.grade_level_id);
          if (!grade) throw new Error("Tingkat kelas tidak ditemukan.");
          const tps = await api.listTujuanPembelajaran(
            yearId,
            selectedSubject.id,
            activeClass.grade_level_id
          );
          if (tps.length === 0) {
            throw new Error(
              `Belum ada Tujuan Pembelajaran untuk ${selectedSubject.name} kelas ${activeClass.name}.`
            );
          }
          const res = await api.buildEraporTpExcelBuffer({
            subject: selectedSubject,
            tps,
            activeGrade: grade,
            className: activeClass.name,
          });
          nextPreview = makeExcelPreview(
            `Format TP Dapodik — ${selectedSubject.name}`,
            res.fileName,
            res.buffer
          );
          break;
        }
        case "pdf_kalender_pendidikan": {
          if (!yearId) throw new Error("Tahun ajaran belum dipilih.");
          const { events } = await listAcademicCalendarEvents(yearId);
          nextPreview = await makePdfPreview({
            kind: "kalender_pendidikan",
            title: `Kalender Pendidikan & Hari Efektif (${activeYear?.year_label ?? ""})`,
            fileName: buildKalenderPendidikanPdfFileName({
              className: activeClass?.name ?? null,
              academicYear: activeYear,
            }),
            orientation: "portrait",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            events,
            printDate,
          });
          break;
        }
        case "xlsx_kalender_pendidikan": {
          if (!yearId) throw new Error("Tahun ajaran belum dipilih.");
          const { events } = await listAcademicCalendarEvents(yearId);
          const buffer = await buildKalenderPendidikanExcelBuffer({
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            events,
            printDate,
          });
          nextPreview = makeExcelPreview(
            "Kalender Pendidikan & Hari Efektif",
            buildKalenderPendidikanExcelFileName({
              className: activeClass?.name ?? null,
              academicYear: activeYear,
            }),
            buffer
          );
          break;
        }
        case "xlsx_template_kalender": {
          const buffer = await buildKalenderTemplateExcelBuffer();
          nextPreview = makeExcelPreview(
            "Template Impor Kalender Pendidikan",
            buildTemplateKalenderExcelFileName(),
            buffer
          );
          break;
        }
        case "pdf_rekap_absensi_bulanan": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const [recapRes, calRes] = await Promise.all([
            getMonthlyAttendanceRecap({
              academicYearId: yearId,
              classGroupId: activeClass.id,
              year: attPeriod.year,
              month: attPeriod.month,
            }),
            listAcademicCalendarEvents(yearId),
          ]);
          const monthLabel = formatMonthYearLabel(attPeriod.year, attPeriod.month);
          nextPreview = await makePdfPreview({
            kind: "rekap_absensi_bulanan",
            title: `Rekap Absensi Bulanan — ${monthLabel} (${activeClass.name})`,
            fileName: buildRekapAbsensiBulananPdfFileName({
              className: activeClass.name,
              monthLabel,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeClass,
            activeYear,
            session,
            year: attPeriod.year,
            month: attPeriod.month,
            rows: recapRes.rows,
            calendarEvents: calRes.events,
            printDate,
          });
          break;
        }
        case "xlsx_rekap_absensi_bulanan": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const [recapRes, calRes] = await Promise.all([
            getMonthlyAttendanceRecap({
              academicYearId: yearId,
              classGroupId: activeClass.id,
              year: attPeriod.year,
              month: attPeriod.month,
            }),
            listAcademicCalendarEvents(yearId),
          ]);
          const monthLabel = formatMonthYearLabel(attPeriod.year, attPeriod.month);
          const buffer = await buildRekapAbsensiBulananExcelBuffer({
            school: schoolProfile,
            activeClass,
            activeYear,
            session,
            year: attPeriod.year,
            month: attPeriod.month,
            rows: recapRes.rows,
            calendarEvents: calRes.events,
            printDate,
          });
          nextPreview = makeExcelPreview(
            `Rekap Absensi Bulanan — ${monthLabel}`,
            buildRekapAbsensiBulananExcelFileName({
              className: activeClass.name,
              monthLabel,
              academicYear: activeYear,
            }),
            buffer
          );
          break;
        }
        case "pdf_atp": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran wajib dipilih.");
          }
          const atpRes = await listAtpItems({
            academicYearId: yearId,
            subjectId: selectedSubject.id,
            gradeLevelId: activeClass.grade_level_id,
          });
          const realAtps = atpRes.atpRows ?? [];
          if (realAtps.length === 0) {
            throw new Error(
              `Belum ada ATP tersusun untuk ${selectedSubject.name}. Susun ATP terlebih dahulu di menu ATP.`
            );
          }
          nextPreview = await makePdfPreview({
            kind: "atp",
            title: `Alur Tujuan Pembelajaran (ATP) — ${selectedSubject.name}`,
            fileName: buildAtpPdfFileName({
              subjectName: selectedSubject.name,
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            subjectName: selectedSubject.name,
            items: realAtps,
            printDate,
          });
          break;
        }
        case "xlsx_atp": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran wajib dipilih.");
          }
          const atpRes = await listAtpItems({
            academicYearId: yearId,
            subjectId: selectedSubject.id,
            gradeLevelId: activeClass.grade_level_id,
          });
          const realAtps = atpRes.atpRows ?? [];
          if (realAtps.length === 0) {
            throw new Error(
              `Belum ada ATP tersusun untuk ${selectedSubject.name}. Susun ATP terlebih dahulu di menu ATP.`
            );
          }
          const buffer = await buildAtpExcelBuffer({
            school: schoolProfile,
            activeYear,
            activeClass,
            subjectName: selectedSubject.name,
            items: realAtps,
          });
          nextPreview = makeExcelPreview(
            `Alur Tujuan Pembelajaran (ATP) — ${selectedSubject.name}`,
            buildAtpExcelFileName({
              subjectName: selectedSubject.name,
              className: activeClass.name,
              academicYear: activeYear,
            }),
            buffer
          );
          break;
        }
        case "xlsx_template_atp": {
          if (!selectedSubject) {
            throw new Error("Pilih mata pelajaran terlebih dahulu.");
          }
          const atpRes =
            activeClass && yearId
              ? await listAtpItems({
                  academicYearId: yearId,
                  subjectId: selectedSubject.id,
                  gradeLevelId: activeClass.grade_level_id,
                })
              : { items: [] as AtpTpItem[] };
          const buffer = await buildAtpTemplateExcelBuffer({
            subjectName: selectedSubject.name,
            items: atpRes.items,
          });
          nextPreview = makeExcelPreview(
            `Template Impor ATP — ${selectedSubject.name}`,
            buildTemplateAtpExcelFileName({ subjectName: selectedSubject.name }),
            buffer
          );
          break;
        }
        case "pdf_promes":
        case "pdf_prota": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran wajib dipilih.");
          }
          const mode = initialDocId === "pdf_prota" ? "prota" : "promes";
          const atpRes = await listAtpItems({
            academicYearId: yearId,
            subjectId: selectedSubject.id,
            gradeLevelId: activeClass.grade_level_id,
          });
          const realAtps = atpRes.atpRows ?? [];
          if (realAtps.length === 0) {
            throw new Error(
              `Belum ada ATP tersusun untuk ${selectedSubject.name}. Susun ATP terlebih dahulu sebelum mencetak Prota/Promes.`
            );
          }
          nextPreview = await makePdfPreview({
            kind: "prota_promes",
            mode,
            title: `${mode === "prota" ? "Program Tahunan (Prota)" : "Program Semester (Promes)"} — ${selectedSubject.name}`,
            fileName: buildProtaPromesPdfFileName({
              mode,
              subjectName: selectedSubject.name,
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: mode === "prota" ? "portrait" : "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            subjectName: selectedSubject.name,
            items: realAtps,
            printDate,
          });
          break;
        }
        case "xlsx_prota_promes": {
          if (!activeClass || !yearId || !selectedSubject) {
            throw new Error("Kelas aktif dan mata pelajaran wajib dipilih.");
          }
          const atpRes = await listAtpItems({
            academicYearId: yearId,
            subjectId: selectedSubject.id,
            gradeLevelId: activeClass.grade_level_id,
          });
          const realAtps = atpRes.atpRows ?? [];
          if (realAtps.length === 0) {
            throw new Error(
              `Belum ada ATP tersusun untuk ${selectedSubject.name}. Susun ATP terlebih dahulu sebelum mengekspor Prota/Promes.`
            );
          }
          const buffer = await buildProtaPromesExcelBuffer({
            school: schoolProfile,
            activeYear,
            activeClass,
            subjectName: selectedSubject.name,
            items: realAtps,
          });
          nextPreview = makeExcelPreview(
            `Prota & Promes — ${selectedSubject.name}`,
            buildProtaPromesExcelFileName({
              subjectName: selectedSubject.name,
              className: activeClass.name,
              academicYear: activeYear,
            }),
            buffer
          );
          break;
        }
        case "pdf_jadwal_pelajaran": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const res = await listLessonSchedules(yearId, activeClass.id);
          nextPreview = await makePdfPreview({
            kind: "schedule",
            title: `Jadwal Pelajaran — Kelas ${activeClass.name}`,
            fileName: buildJadwalPelajaranPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            items: res.items,
            printDate,
          });
          break;
        }
        case "xlsx_jadwal_pelajaran": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const res = await listLessonSchedules(yearId, activeClass.id);
          const buffer = await buildJadwalExcelBuffer({
            school: schoolProfile,
            activeYear,
            activeClass,
            items: res.items,
          });
          nextPreview = makeExcelPreview(
            `Jadwal Pelajaran — Kelas ${activeClass.name}`,
            buildJadwalPelajaranExcelFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            buffer
          );
          break;
        }
        case "pdf_jurnal_mengajar": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const res = await listTeachingJournals(yearId, activeClass.id);
          nextPreview = await makePdfPreview({
            kind: "teaching_journal",
            title: `Jurnal Mengajar Harian — Kelas ${activeClass.name}`,
            fileName: buildJurnalMengajarPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            items: res.items,
            printDate,
          });
          break;
        }
        case "xlsx_jurnal_mengajar": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const res = await listTeachingJournals(yearId, activeClass.id);
          const buffer = await buildJurnalExcelBuffer({
            school: schoolProfile,
            activeYear,
            activeClass,
            items: res.items,
          });
          nextPreview = makeExcelPreview(
            `Jurnal Mengajar Harian — Kelas ${activeClass.name}`,
            buildJurnalMengajarExcelFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            buffer
          );
          break;
        }
        case "pdf_catatan_siswa": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const res = await listStudentAnecdotes(yearId, activeClass.id);
          nextPreview = await makePdfPreview({
            kind: "student_notes",
            title: `Catatan Perkembangan & Anekdot Siswa — Kelas ${activeClass.name}`,
            fileName: buildCatatanSiswaPdfFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            orientation: "landscape",
            school: schoolProfile,
            activeYear,
            activeClass,
            session,
            items: res.items,
            printDate,
          });
          break;
        }
        case "xlsx_catatan_siswa": {
          if (!activeClass || !yearId) throw new Error("Kelas aktif belum diatur.");
          const res = await listStudentAnecdotes(yearId, activeClass.id);
          const buffer = await buildCatatanSiswaExcelBuffer({
            school: schoolProfile,
            activeYear,
            activeClass,
            items: res.items,
          });
          nextPreview = makeExcelPreview(
            `Catatan Perkembangan & Anekdot Siswa — Kelas ${activeClass.name}`,
            buildCatatanSiswaExcelFileName({
              className: activeClass.name,
              academicYear: activeYear,
            }),
            buffer
          );
          break;
        }
        case "pedoman_cp_020_2026": {
          const url = `${import.meta.env.BASE_URL}dokumen/CP_Nomor_020_Tahun_2026.pdf`;
          nextPreview = {
            kind: "static_pdf",
            title: "Keputusan BSKAP CP Nomor 020 Tahun 2026",
            fileName: "CP_Nomor_020_Tahun_2026.pdf",
            publicUrl: url,
            onDownloadPdf: async () => {
              setDownloading(true);
              try {
                await downloadStaticPublicFile(url, "CP_Nomor_020_Tahun_2026.pdf");
              } finally {
                setDownloading(false);
              }
            },
          };
          break;
        }
        case "pedoman_cp_046_2025": {
          const url = `${import.meta.env.BASE_URL}dokumen/CP_Nomor_046_Tahun_2025.pdf`;
          nextPreview = {
            kind: "static_pdf",
            title: "Keputusan BSKAP CP Nomor 046 Tahun 2025",
            fileName: "CP_Nomor_046_Tahun_2025.pdf",
            publicUrl: url,
            onDownloadPdf: async () => {
              setDownloading(true);
              try {
                await downloadStaticPublicFile(url, "CP_Nomor_046_Tahun_2025.pdf");
              } finally {
                setDownloading(false);
              }
            },
          };
          break;
        }
        default:
          throw new Error(`Dokumen pratinjau "${docId}" tidak dikenal.`);
      }

      if (seq !== buildSeqRef.current) return;
      setPreviewState(nextPreview);
      document.title = `${nextPreview.fileName} — E-RAPORT`;
    }

    loadDocumentPreview()
      .catch((e) => {
        if (seq === buildSeqRef.current) {
          setErr(e instanceof Error ? e.message : String(e));
        }
      })
      .finally(() => {
        if (seq === buildSeqRef.current) {
          setLoadingPreview(false);
        }
      });
  }, [
    contextReady,
    docId,
    yearId,
    activeClass,
    studentId,
    subjectId,
    academicYears,
    students,
    allStudents,
    subjects,
    gradeLevels,
    schoolProfile,
    session,
    paperSize,
    attPeriod.year,
    attPeriod.month,
    printDate,
  ]);

  const activeYearObj = useMemo(
    () => academicYears.find((y) => y.id === yearId) ?? null,
    [academicYears, yearId]
  );
  const semesterMonths = useMemo(() => {
    if (!activeYearObj) {
      const def = getDefaultMonthForAcademicYear(null);
      return [{ year: def.year, month: def.month, label: formatMonthYearLabel(def.year, def.month) }];
    }
    return getDefaultSemesterDateRange(activeYearObj).months;
  }, [activeYearObj]);

  const studentPool = students.length > 0 ? students : allStudents;
  const showStudentDropdown = STUDENT_SCOPED_DOCS.has(docId) && studentPool.length > 0;
  const showSubjectDropdown = SUBJECT_SCOPED_DOCS.has(docId) && subjects.length > 0;
  const showYearDropdown = YEAR_SCOPED_DOCS.has(docId) && academicYears.length > 1;
  const showMonthDropdown = MONTH_SCOPED_DOCS.has(docId) && semesterMonths.length > 0;
  const showPrintDateInput = PORTAL_PRINT_DATE_DOCS.has(docId);

  function handleCloseTab() {
    window.close();
    window.setTimeout(() => {
      window.location.href = window.location.pathname;
    }, 150);
  }

  const contextControl =
    showStudentDropdown ||
    showSubjectDropdown ||
    showYearDropdown ||
    showMonthDropdown ||
    showPrintDateInput ? (
      <div className="flex flex-wrap items-center gap-1.5">
        {showStudentDropdown && (
          <select
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            aria-label="Pilih Siswa"
            className="h-8 max-w-[230px] rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#FBBF24] [&>option]:text-slate-900"
          >
            {studentPool.map((s) => (
              <option key={s.id} value={s.id}>
                {s.attendance_number ? `${s.attendance_number}. ` : ""}
                {s.full_name} ({s.nisn || s.nis || "Tanpa NIS"})
              </option>
            ))}
          </select>
        )}
        {showSubjectDropdown && (
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            aria-label="Pilih Mata Pelajaran"
            className="h-8 max-w-[220px] rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#FBBF24] [&>option]:text-slate-900"
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name} ({sub.code})
              </option>
            ))}
          </select>
        )}
        {showMonthDropdown && (
          <select
            value={`${attPeriod.year}-${attPeriod.month}`}
            onChange={(e) => {
              const [yStr, mStr] = e.target.value.split("-");
              const y = Number(yStr);
              const m = Number(mStr);
              if (Number.isInteger(y) && Number.isInteger(m)) {
                setAttPeriod({ year: y, month: m });
              }
            }}
            aria-label="Pilih Bulan Rekap Absensi"
            className="h-8 max-w-[180px] rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#FBBF24] [&>option]:text-slate-900"
          >
            {semesterMonths.map((m) => (
              <option key={`${m.year}-${m.month}`} value={`${m.year}-${m.month}`}>
                {m.label}
              </option>
            ))}
          </select>
        )}
        {showYearDropdown && (
          <select
            value={yearId}
            onChange={(e) => setYearId(e.target.value)}
            aria-label="Pilih Tahun Ajaran"
            className="h-8 max-w-[190px] rounded-lg border border-white/20 bg-white/10 px-2.5 text-xs font-semibold text-white focus:outline-none focus:border-[#FBBF24] [&>option]:text-slate-900"
          >
            {academicYears.map((y) => (
              <option key={y.id} value={y.id}>
                {y.year_label} · Semester {y.semester}
              </option>
            ))}
          </select>
        )}
        {showPrintDateInput && (
          <div className="inline-flex items-center gap-1.5">
            <span className="hidden sm:inline text-[11px] font-semibold text-[#CBD5E1]">
              Tgl Cetak:
            </span>
            <DateInputId
              value={printDate}
              tone="dark"
              ariaLabel="Tanggal Cetak Dokumen"
              onValueChange={(val) => {
                if (val) {
                  printDateTouchedRef.current = true;
                  setPrintDate(val);
                }
              }}
              className="h-8 w-[124px]"
            />
          </div>
        )}
      </div>
    ) : undefined;

  return (
    <div className="w-screen h-screen bg-slate-100 print-root-unlock print:w-full print:h-auto print:bg-white">
      {err ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-100">
          <div className="max-w-lg w-full rounded-xl bg-white border border-rose-300 shadow-sm p-5 space-y-3">
            <h2 className="font-display font-bold text-base text-rose-900">
              Gagal Memuat Pratinjau Dokumen
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed">{err}</p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCloseTab}
                className="h-9 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white px-4 text-xs font-bold"
              >
                Tutup Tab
              </button>
            </div>
          </div>
        </div>
      ) : (
        <DocumentPreviewModal
          preview={previewState}
          busyDownload={downloading}
          loadingPreview={loadingPreview}
          loadingLabel={loadingLabel}
          contextControl={contextControl}
          paperSize={paperSize}
          onPaperSizeChange={setPaperSize}
          closeLabel="Tutup"
          onClose={handleCloseTab}
        />
      )}

      {pdfJob && (
        <div
          ref={pdfRenderRef}
          data-pdf-root="true"
          aria-hidden="true"
          className="no-print fixed -left-[16000px] top-0 w-[1350px] pointer-events-none select-none bg-white z-[-1]"
        >
          {renderPdfJobCanvas(pdfJob, true, paperSize)}
        </div>
      )}
    </div>
  );
}
