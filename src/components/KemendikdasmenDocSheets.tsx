import type { ReactNode } from "react";
import type {
  AcademicYear,
  AttendanceAndNoteRow,
  ClassGroup,
  P5AssessmentRow,
  P5Dimension,
  P5Project,
  School,
  Student,
  StudentExtracurricularRow,
  TujuanPembelajaran,
  UserSession,
} from "../types";
import { formatDateId, formatDateShortId } from "../utils/dateFormat";
import {
  KOKURIKULER_SAMPLE_RUBRIC,
  KOKURIKULER_SEVEN_HABITS_WEEKLY,
  KOKURIKULER_SOURCE_LABEL,
} from "../utils/kokurikulerTemplates";
import { getPaperDimensionsMm, type PaperSize } from "../utils/pdfExport";
import { resolveSchoolReportPlace, toTitleCase } from "../utils/textFormat";
import { DocumentSchoolKop } from "./A4DocumentShell";

function formatSemesterLabel(year?: AcademicYear | null): string {
  if (!year) return "-";
  const smtText =
    year.semester === 1 ? "Ganjil" : year.semester === 2 ? "Genap" : String(year.semester);
  return `${year.year_label} · Semester ${year.semester} (${smtText})`;
}

function resolveTeacherInfo(
  activeClass?: ClassGroup | null,
  session?: Pick<UserSession, "full_name" | "nip"> | null
) {
  const rawName = activeClass?.homeroom_teacher_name?.trim() || session?.full_name?.trim() || "";
  const rawNip = activeClass?.homeroom_teacher_nip?.trim() || session?.nip?.trim() || "";
  return {
    name: rawName ? toTitleCase(rawName) : "....................................",
    nip: rawNip || "-",
  };
}

function OfficialSignatures({
  school,
  activeClass,
  session,
  printDate,
  activeYear,
}: {
  school: School | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  printDate?: string | Date | null;
  activeYear?: AcademicYear | null;
}) {
  const place = resolveSchoolReportPlace(school, "Tempat");
  const dateLabel = formatDateId(
    printDate || activeYear?.final_report_date || new Date(),
    formatDateId(new Date())
  );
  const principalName = school?.principal_name?.trim()
    ? toTitleCase(school.principal_name.trim())
    : "....................................";
  const principalNip = school?.principal_nip?.trim() || "-";
  const teacher = resolveTeacherInfo(activeClass, session);

  return (
    <div className="print-avoid-break print-signature-block grid grid-cols-2 gap-8 text-[9px] text-slate-900 mt-3.5">
      <div className="text-center flex flex-col justify-between">
        <div>
          <div>Mengetahui,</div>
          <div className="font-semibold">Kepala Sekolah</div>
        </div>
        <div className="h-10" />
        <div>
          <div className="font-bold underline">{principalName}</div>
          <div className="font-mono text-[8px] mt-0.5">NIP. {principalNip}</div>
        </div>
      </div>
      <div className="text-center flex flex-col justify-between">
        <div>
          <div>
            {place}, {dateLabel}
          </div>
          <div className="font-semibold">
            {activeClass ? `Wali Kelas ${activeClass.name}` : "Guru / Wali Kelas"}
          </div>
        </div>
        <div className="h-10" />
        <div>
          <div className="font-bold underline">{teacher.name}</div>
          <div className="font-mono text-[8px] mt-0.5">NIP. {teacher.nip}</div>
        </div>
      </div>
    </div>
  );
}

function SheetPage({
  paperSize,
  orientation,
  pageIdx,
  totalPages,
  children,
}: {
  paperSize: PaperSize;
  orientation: "portrait" | "landscape";
  pageIdx: number;
  totalPages: number;
  children: ReactNode;
}) {
  const { widthMm } = getPaperDimensionsMm(paperSize, orientation);
  return (
    <div className="space-y-1.5 print:space-y-0">
      {totalPages > 1 && (
        <div className="no-print flex items-center justify-between px-1 text-[11px] font-bold text-slate-700">
          <span>
            Halaman {pageIdx + 1} dari {totalPages}
          </span>
        </div>
      )}
      <div
        className="print-a4-paper bg-white border border-slate-300 shadow-sm mx-auto"
        data-a4-sheet="true"
        style={{
          width: `${widthMm}mm`,
          padding: orientation === "landscape" ? "11mm 13mm" : "13mm 14mm",
          boxSizing: "border-box",
        }}
      >
        <div className="space-y-3 text-slate-900 text-[9px] leading-snug">{children}</div>
      </div>
    </div>
  );
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  if (arr.length === 0) return [[]];
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 1. DAFTAR CAPAIAN & TUJUAN PEMBELAJARAN (CP & TP)                  */
/* ------------------------------------------------------------------ */
export function CpTpDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  subjectName,
  items,
  paperSize = "A4",
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  subjectName: string;
  items: TujuanPembelajaran[];
  paperSize?: PaperSize;
  printDate?: string | Date | null;
}) {
  const teacher = resolveTeacherInfo(activeClass, session);
  const chunks = chunkArray(items, 15);
  const readyCount = items.filter((t) => t.description.length <= 100).length;
  const overCount = items.length - readyCount;

  return (
    <>
      {chunks.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === chunks.length - 1;
        const startNo = pageIdx * 15;
        return (
          <SheetPage
            key={`cptp-p-${pageIdx}`}
            paperSize={paperSize}
            orientation="landscape"
            pageIdx={pageIdx}
            totalPages={chunks.length}
          >
            {isFirst && (
              <>
                <DocumentSchoolKop
                  school={school}
                  documentTitle={`DAFTAR TUJUAN PEMBELAJARAN (TP) — ${subjectName.toUpperCase()}`}
                  documentSubtitle="Kurikulum Nasional (Acuan E-Raport Dapodik ≤ 100 Karakter)"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-[8.5px]">
                  <div>
                    <span className="text-slate-500">Mata Pelajaran:</span>{" "}
                    <strong className="text-slate-900">{subjectName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Kelas / Fase:</span>{" "}
                    <strong className="text-slate-900">
                      {activeClass?.name || "-"}
                      {activeClass?.phase_code ? ` · Fase ${activeClass.phase_code}` : ""}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tahun Ajaran:</span>{" "}
                    <strong className="text-slate-900">{formatSemesterLabel(activeYear)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Guru / Wali Kelas:</span>{" "}
                    <strong className="text-slate-900">{teacher.name}</strong>
                  </div>
                </div>
              </>
            )}

            <table className="w-full border-collapse border border-slate-800 text-[8.5px]">
              <thead className="bg-slate-200 text-slate-900">
                <tr>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-8">No</th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-16">Semester</th>
                  <th className="border border-slate-800 px-2 py-1.5 text-center w-20">Kode TP</th>
                  <th className="border border-slate-800 px-2 py-1.5 text-left w-52">
                    Dasar CP &amp; Elemen
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 text-left">
                    Rumusan Tujuan Pembelajaran (TP)
                  </th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-20">
                    Karakter
                  </th>
                </tr>
              </thead>
              <tbody>
                {chunk.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-slate-800 px-3 py-5 text-center text-slate-500"
                    >
                      Belum ada Tujuan Pembelajaran untuk {subjectName}.
                    </td>
                  </tr>
                ) : (
                  chunk.map((tp, i) => {
                    const len = tp.description.length;
                    return (
                      <tr key={tp.id}>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {startNo + i + 1}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          Semester {tp.target_semester}
                        </td>
                        <td className="border border-slate-800 px-2 py-1 text-center font-mono font-bold">
                          {tp.tp_code}
                        </td>
                        <td className="border border-slate-800 px-2 py-1 align-top text-[8px]">
                          {tp.cp_code ? (
                            <>
                              <div className="font-bold">
                                {tp.cp_code}
                                {tp.cp_element ? ` (${tp.cp_element})` : ""}
                              </div>
                              {tp.cp_description && (
                                <div className="text-slate-600 line-clamp-2 mt-0.5">
                                  {tp.cp_description}
                                </div>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-500">Mandiri</span>
                          )}
                        </td>
                        <td className="border border-slate-800 px-2 py-1 align-top">
                          {tp.description}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {len}/100 {len <= 100 ? "✓" : "!"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {isLast && items.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={4} className="border border-slate-800 px-2 py-1.5 text-right">
                      REKAPITULASI TP ({subjectName.toUpperCase()})
                    </td>
                    <td colSpan={2} className="border border-slate-800 px-2 py-1.5">
                      Total: {items.length} TP · Siap Dapodik (≤100 kar): {readyCount} · Melebihi:{" "}
                      {overCount}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>

            {isLast && (
              <OfficialSignatures
                school={school}
                activeClass={activeClass}
                session={session}
                printDate={printDate}
                activeYear={activeYear}
              />
            )}
          </SheetPage>
        );
      })}
    </>
  );
}
/* ------------------------------------------------------------------ */
/* 2. ADMINISTRASI & REKAP CAPAIAN KOKURIKULER SD                     */
/* ------------------------------------------------------------------ */
export function KokurikulerDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  projects,
  dimensions = [],
  activeProject,
  studentRows = [],
  includeAppendix = false,
  paperSize = "A4",
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  projects: P5Project[];
  dimensions?: P5Dimension[];
  activeProject?: P5Project | null;
  studentRows?: P5AssessmentRow[];
  includeAppendix?: boolean;
  paperSize?: PaperSize;
  printDate?: string | Date | null;
}) {
  const dimNameMap = new Map(dimensions.map((d) => [d.id, d.dimension_name]));
  const teacher = resolveTeacherInfo(activeClass, session);

  // Kelompokkan nilai per siswa pada kegiatan aktif
  const groupedStudents = (() => {
    const map = new Map<
      string,
      {
        name: string;
        nis: string;
        entries: Array<{ dim: string; level: string; note: string }>;
      }
    >();
    for (const r of studentRows) {
      const cur = map.get(r.student_enrollment_id) ?? {
        name: r.student_name,
        nis: r.nis || "-",
        entries: [],
      };
      cur.entries.push({
        dim: r.dimension_name || dimNameMap.get(r.p5_dimension_id) || "-",
        level: r.achievement_level,
        note: r.process_note?.trim() || "",
      });
      map.set(r.student_enrollment_id, cur);
    }
    return Array.from(map.values());
  })();

  const studentChunks = chunkArray(groupedStudents, 16);
  const totalPages = studentChunks.length + (includeAppendix ? 1 : 0);

  return (
    <>
      {studentChunks.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLastMain = pageIdx === studentChunks.length - 1;
        const startNo = pageIdx * 16;

        return (
          <SheetPage
            key={`koku-p-${pageIdx}`}
            paperSize={paperSize}
            orientation="portrait"
            pageIdx={pageIdx}
            totalPages={totalPages}
          >
            {isFirst && (
              <>
                <DocumentSchoolKop
                  school={school}
                  documentTitle="ADMINISTRASI & REKAP PENILAIAN KOKURIKULER SD"
                  documentSubtitle={KOKURIKULER_SOURCE_LABEL}
                />
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-[8.5px]">
                  <div>
                    <span className="text-slate-500">Kelas / Fase:</span>{" "}
                    <strong>
                      {activeClass?.name || "-"}
                      {activeClass?.phase_code ? ` · Fase ${activeClass.phase_code}` : ""}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tahun Ajaran:</span>{" "}
                    <strong>{formatSemesterLabel(activeYear)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Wali Kelas:</span>{" "}
                    <strong>{teacher.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Kegiatan Aktif:</span>{" "}
                    <strong>{activeProject?.project_title || "-"}</strong>
                  </div>
                </div>

                <div>
                  <div className="font-bold text-[8.5px] uppercase text-slate-800 mb-1">
                    A. Pemetaan Program Kokurikuler Semester Ini
                  </div>
                  <table className="w-full border-collapse border border-slate-800 text-[8.5px]">
                    <thead className="bg-slate-200 text-slate-900">
                      <tr>
                        <th className="border border-slate-800 px-1.5 py-1 text-center w-8">No</th>
                        <th className="border border-slate-800 px-2 py-1 text-left w-36">
                          Tema / Bentuk
                        </th>
                        <th className="border border-slate-800 px-2 py-1 text-left w-44">
                          Nama Kegiatan
                        </th>
                        <th className="border border-slate-800 px-2 py-1 text-left">
                          Dimensi Profil Lulusan
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {projects.length === 0 ? (
                        <tr>
                          <td
                            colSpan={4}
                            className="border border-slate-800 px-2 py-3 text-center text-slate-500"
                          >
                            Belum ada kegiatan kokurikuler terdaftar.
                          </td>
                        </tr>
                      ) : (
                        projects.map((p, idx) => {
                          const dimLabels = Array.from(
                            new Set(
                              (p.target_dimension_ids || [])
                                .map((id) => dimNameMap.get(id) || id)
                                .filter(Boolean)
                            )
                          );
                          return (
                            <tr key={p.id}>
                              <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                                {idx + 1}
                              </td>
                              <td className="border border-slate-800 px-2 py-1">
                                {p.theme_name}
                                {p.activity_form ? ` (${p.activity_form})` : ""}
                              </td>
                              <td className="border border-slate-800 px-2 py-1 font-bold">
                                {p.project_title}
                              </td>
                              <td className="border border-slate-800 px-2 py-1">
                                {dimLabels.join(", ") || "-"}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div>
              <div className="font-bold text-[8.5px] uppercase text-slate-800 mb-1">
                {isFirst
                  ? `B. Rekap Capaian Murid (${activeProject?.project_title || "Kegiatan Aktif"})`
                  : `B. Rekap Capaian Murid (Lanjutan)`}
              </div>
              <table className="w-full border-collapse border border-slate-800 text-[8px]">
                <thead className="bg-slate-200 text-slate-900">
                  <tr>
                    <th className="border border-slate-800 px-1.5 py-1 text-center w-8">No</th>
                    <th className="border border-slate-800 px-1.5 py-1 text-center w-20">NIS</th>
                    <th className="border border-slate-800 px-2 py-1 text-left w-36">
                      Nama Peserta Didik
                    </th>
                    <th className="border border-slate-800 px-2 py-1 text-left">
                      Capaian Dimensi &amp; Catatan Guru
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {chunk.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="border border-slate-800 px-2 py-4 text-center text-slate-500"
                      >
                        Belum ada data capaian siswa yang disimpan.
                      </td>
                    </tr>
                  ) : (
                    chunk.map((stu, idx) => (
                      <tr key={`${stu.name}-${idx}`}>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {startNo + idx + 1}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {stu.nis}
                        </td>
                        <td className="border border-slate-800 px-2 py-1 font-semibold">
                          {toTitleCase(stu.name)}
                        </td>
                        <td className="border border-slate-800 px-2 py-1 space-y-0.5">
                          {stu.entries.map((en, j) => (
                            <div key={j}>
                              <strong>{en.dim}:</strong> {en.level}
                              {en.note ? ` — ${en.note}` : ""}
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {isLastMain && (
              <>
                <div className="text-[8px] text-slate-600">
                  Skala Capaian: <strong>Berkembang (1)</strong> · <strong>Cakap (2)</strong> ·{" "}
                  <strong>Mahir (3)</strong>.
                </div>
                <OfficialSignatures
                  school={school}
                  activeClass={activeClass}
                  session={session}
                  printDate={printDate}
                  activeYear={activeYear}
                />
              </>
            )}
          </SheetPage>
        );
      })}

      {includeAppendix && (
        <SheetPage
          paperSize={paperSize}
          orientation="portrait"
          pageIdx={studentChunks.length}
          totalPages={totalPages}
        >
          <DocumentSchoolKop
            school={school}
            documentTitle="LAMPIRAN RUBRIK & 7 KEBIASAAN ANAK INDONESIA HEBAT"
            documentSubtitle={KOKURIKULER_SOURCE_LABEL}
          />
          <div>
            <div className="font-bold text-[8.5px] uppercase text-slate-800 mb-1">
              A. Contoh Rubrik Observasi Kokurikuler
            </div>
            <table className="w-full border-collapse border border-slate-800 text-[8px]">
              <thead className="bg-slate-200 text-slate-900">
                <tr>
                  <th className="border border-slate-800 px-2 py-1 text-left w-28">Kriteria</th>
                  <th className="border border-slate-800 px-2 py-1 text-left">Mulai Berkembang</th>
                  <th className="border border-slate-800 px-2 py-1 text-left">
                    Berkembang Sesuai Harapan
                  </th>
                  <th className="border border-slate-800 px-2 py-1 text-left">Sangat Berkembang</th>
                </tr>
              </thead>
              <tbody>
                {KOKURIKULER_SAMPLE_RUBRIC.map((r) => (
                  <tr key={r.criterion}>
                    <td className="border border-slate-800 px-2 py-1 font-bold">{r.criterion}</td>
                    <td className="border border-slate-800 px-2 py-1">{r.mulaiBerkembang}</td>
                    <td className="border border-slate-800 px-2 py-1">
                      {r.berkembangSesuaiHarapan}
                    </td>
                    <td className="border border-slate-800 px-2 py-1">{r.sangatBerkembang}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <div className="font-bold text-[8.5px] uppercase text-slate-800 mb-1">
              B. Jadwal Mingguan Gerakan 7 Kebiasaan Anak Indonesia Hebat
            </div>
            <table className="w-full border-collapse border border-slate-800 text-[8px]">
              <thead className="bg-slate-200 text-slate-900">
                <tr>
                  <th className="border border-slate-800 px-2 py-1 text-left w-28">Hari</th>
                  <th className="border border-slate-800 px-2 py-1 text-left">Contoh Kegiatan</th>
                </tr>
              </thead>
              <tbody>
                {KOKURIKULER_SEVEN_HABITS_WEEKLY.map((h) => (
                  <tr key={h.day}>
                    <td className="border border-slate-800 px-2 py-1 font-bold">{h.day}</td>
                    <td className="border border-slate-800 px-2 py-1">{h.activity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SheetPage>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 3. DAFTAR NILAI & PREDIKAT EKSTRAKURIKULER SISWA                   */
/* ------------------------------------------------------------------ */
export function EkstrakurikulerDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  ekskulName,
  rows,
  paperSize = "A4",
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  ekskulName?: string | null;
  rows: StudentExtracurricularRow[];
  paperSize?: PaperSize;
  printDate?: string | Date | null;
}) {
  const teacher = resolveTeacherInfo(activeClass, session);
  const chunks = chunkArray(rows, 22);
  const countPred = (target: string) =>
    rows.filter((r) => r.predicate.toLowerCase() === target.toLowerCase()).length;

  return (
    <>
      {chunks.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === chunks.length - 1;
        const startNo = pageIdx * 22;

        return (
          <SheetPage
            key={`eks-p-${pageIdx}`}
            paperSize={paperSize}
            orientation="portrait"
            pageIdx={pageIdx}
            totalPages={chunks.length}
          >
            {isFirst && (
              <>
                <DocumentSchoolKop
                  school={school}
                  documentTitle={
                    ekskulName
                      ? `DAFTAR NILAI EKSTRAKURIKULER — ${ekskulName.toUpperCase()}`
                      : "REKAPITULASI NILAI EKSTRAKURIKULER KELAS"
                  }
                  documentSubtitle="Lampiran Penilaian Pengembangan Diri & Minat Bakat Peserta Didik"
                />
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-[8.5px]">
                  <div>
                    <span className="text-slate-500">Kelas / Fase:</span>{" "}
                    <strong>
                      {activeClass?.name || "-"}
                      {activeClass?.phase_code ? ` · Fase ${activeClass.phase_code}` : ""}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tahun Ajaran:</span>{" "}
                    <strong>{formatSemesterLabel(activeYear)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Wali Kelas:</span>{" "}
                    <strong>{teacher.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Jumlah Entri:</span>{" "}
                    <strong>{rows.length} Peserta</strong>
                  </div>
                </div>
              </>
            )}

            <table className="w-full border-collapse border border-slate-800 text-[8.5px]">
              <thead className="bg-slate-200 text-slate-900">
                <tr>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-8">No</th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-20">NIS</th>
                  <th className="border border-slate-800 px-2 py-1.5 text-left w-40">
                    Nama Peserta Didik
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 text-left w-28">
                    Ekstrakurikuler
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 text-center w-20">
                    Predikat
                  </th>
                  <th className="border border-slate-800 px-2 py-1.5 text-left">
                    Keterangan / Deskripsi
                  </th>
                </tr>
              </thead>
              <tbody>
                {chunk.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="border border-slate-800 px-3 py-5 text-center text-slate-500"
                    >
                      Belum ada nilai ekstrakurikuler yang tersimpan untuk kelas ini.
                    </td>
                  </tr>
                ) : (
                  chunk.map((r, i) => (
                    <tr key={`${r.student_enrollment_id}-${r.extracurricular_id}-${i}`}>
                      <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                        {startNo + i + 1}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                        {r.nis || "-"}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 font-semibold">
                        {toTitleCase(r.student_name)}
                      </td>
                      <td className="border border-slate-800 px-2 py-1">
                        {r.extracurricular_name}
                      </td>
                      <td className="border border-slate-800 px-2 py-1 text-center font-bold">
                        {r.predicate || "-"}
                      </td>
                      <td className="border border-slate-800 px-2 py-1">
                        {r.description || "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {isLast && rows.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 font-bold text-[8px]">
                    <td colSpan={4} className="border border-slate-800 px-2 py-1.5 text-right">
                      REKAP PREDIKAT KELAS
                    </td>
                    <td colSpan={2} className="border border-slate-800 px-2 py-1.5">
                      Sangat Baik: {countPred("Sangat Baik")} · Baik: {countPred("Baik")} · Cukup:{" "}
                      {countPred("Cukup")} · Kurang: {countPred("Kurang")}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>

            {isLast && (
              <OfficialSignatures
                school={school}
                activeClass={activeClass}
                session={session}
                printDate={printDate}
                activeYear={activeYear}
              />
            )}
          </SheetPage>
        );
      })}
    </>
  );
}
/* ------------------------------------------------------------------ */
/* 4. REKAP KEHADIRAN, CATATAN WALI KELAS & KEPUTUSAN AKHIR           */
/* ------------------------------------------------------------------ */
export function KehadiranNotesDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  rows,
  paperSize = "A4",
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  rows: AttendanceAndNoteRow[];
  paperSize?: PaperSize;
  printDate?: string | Date | null;
}) {
  const teacher = resolveTeacherInfo(activeClass, session);
  const isSemester2 = activeYear?.semester === 2;
  const chunks = chunkArray(rows, 18);

  const totalS = rows.reduce((s, r) => s + (r.sick_days || 0), 0);
  const totalI = rows.reduce((s, r) => s + (r.permission_days || 0), 0);
  const totalA = rows.reduce((s, r) => s + (r.absent_days || 0), 0);

  return (
    <>
      {chunks.map((chunk, pageIdx) => {
        const isFirst = pageIdx === 0;
        const isLast = pageIdx === chunks.length - 1;
        const startNo = pageIdx * 18;

        return (
          <SheetPage
            key={`kehadiran-p-${pageIdx}`}
            paperSize={paperSize}
            orientation="landscape"
            pageIdx={pageIdx}
            totalPages={chunks.length}
          >
            {isFirst && (
              <>
                <DocumentSchoolKop
                  school={school}
                  documentTitle="REKAPITULASI KEHADIRAN & CATATAN WALI KELAS"
                  documentSubtitle={
                    isSemester2
                      ? "Laporan Semester Genap Beserta Keputusan Kenaikan Kelas / Kelulusan"
                      : "Laporan Ketidakhadiran & Catatan Perkembangan Siswa Semester Ganjil"
                  }
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded border border-slate-300 bg-slate-50 px-3 py-1.5 text-[8.5px]">
                  <div>
                    <span className="text-slate-500">Kelas / Fase:</span>{" "}
                    <strong>
                      {activeClass?.name || "-"}
                      {activeClass?.phase_code ? ` · Fase ${activeClass.phase_code}` : ""}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tahun Ajaran:</span>{" "}
                    <strong>{formatSemesterLabel(activeYear)}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Wali Kelas:</span>{" "}
                    <strong>{teacher.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Jumlah Siswa:</span>{" "}
                    <strong>{rows.length} Siswa</strong>
                  </div>
                </div>
              </>
            )}

            <table className="w-full border-collapse border border-slate-800 text-[8.5px]">
              <thead className="bg-slate-200 text-slate-900">
                <tr>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-8">No</th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-20">NIS</th>
                  <th className="border border-slate-800 px-2 py-1.5 text-left w-44">
                    Nama Peserta Didik
                  </th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-10">S</th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-10">I</th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-10">A</th>
                  <th className="border border-slate-800 px-1.5 py-1.5 text-center w-14">Jumlah</th>
                  <th className="border border-slate-800 px-2 py-1.5 text-left">
                    Catatan Wali Kelas
                  </th>
                  {isSemester2 && (
                    <th className="border border-slate-800 px-2 py-1.5 text-center w-36">
                      Keputusan Akhir
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {chunk.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isSemester2 ? 9 : 8}
                      className="border border-slate-800 px-3 py-5 text-center text-slate-500"
                    >
                      Belum ada data kehadiran &amp; catatan siswa di kelas aktif.
                    </td>
                  </tr>
                ) : (
                  chunk.map((r, i) => {
                    const sumRow = (r.sick_days || 0) + (r.permission_days || 0) + (r.absent_days || 0);
                    return (
                      <tr key={r.student_enrollment_id}>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {r.attendance_number ?? startNo + i + 1}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {r.nis || "-"}
                        </td>
                        <td className="border border-slate-800 px-2 py-1 font-semibold">
                          {toTitleCase(r.student_name)}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {r.sick_days || 0}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {r.permission_days || 0}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                          {r.absent_days || 0}
                        </td>
                        <td className="border border-slate-800 px-1.5 py-1 text-center font-mono font-bold">
                          {sumRow}
                        </td>
                        <td className="border border-slate-800 px-2 py-1">
                          {r.teacher_note?.trim() || "-"}
                        </td>
                        {isSemester2 && (
                          <td className="border border-slate-800 px-2 py-1 text-center font-semibold">
                            {r.promotion_status || "-"}
                            {r.next_grade_label ? ` (${r.next_grade_label})` : ""}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
              {isLast && rows.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-100 font-bold">
                    <td colSpan={3} className="border border-slate-800 px-2 py-1.5 text-right">
                      TOTAL KETIDAKHADIRAN KELAS
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-center font-mono">
                      {totalS}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-center font-mono">
                      {totalI}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-center font-mono">
                      {totalA}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-center font-mono">
                      {totalS + totalI + totalA}
                    </td>
                    <td
                      colSpan={isSemester2 ? 2 : 1}
                      className="border border-slate-800 px-2 py-1.5 text-[8px] font-normal text-slate-600"
                    >
                      Keterangan: S = Sakit · I = Izin · A = Tanpa Keterangan
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>

            {isLast && (
              <OfficialSignatures
                school={school}
                activeClass={activeClass}
                session={session}
                printDate={printDate}
                activeYear={activeYear}
              />
            )}
          </SheetPage>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* 5. ADMINISTRASI WALI KELAS (STRUKTUR, PIKET, DENAH, INVENTARIS)    */
/* ------------------------------------------------------------------ */
export function ClassAdminDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  tab,
  activeDays,
  dayNames,
  struktur,
  piket,
  denah,
  inventaris,
  paperSize = "A4",
  printDate,
}: {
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
  paperSize?: PaperSize;
  printDate?: string | Date | null;
}) {
  const teacher = resolveTeacherInfo(activeClass, session);
  const titleMap = {
    struktur: `STRUKTUR ORGANISASI KELAS ${activeClass?.name || ""}`,
    piket: `JADWAL PIKET KELAS ${activeClass?.name || ""}`,
    denah: `DENAH TEMPAT DUDUK KELAS ${activeClass?.name || ""}`,
    inventaris: `DAFTAR INVENTARIS KELAS ${activeClass?.name || ""}`,
  };

  return (
    <SheetPage
      paperSize={paperSize}
      orientation="landscape"
      pageIdx={0}
      totalPages={1}
    >
      <DocumentSchoolKop
        school={school}
        documentTitle={titleMap[tab]}
        documentSubtitle={formatSemesterLabel(activeYear)}
      />

      {tab === "struktur" && (
        <table className="w-full border-collapse border border-slate-800 text-[9px]">
          <thead className="bg-slate-200">
            <tr>
              <th className="border border-slate-800 px-3 py-1.5 text-left w-56">Jabatan</th>
              <th className="border border-slate-800 px-3 py-1.5 text-left">Nama</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Wali Kelas", teacher.name],
              ["Ketua Kelas", struktur.ketua || "-"],
              ["Wakil Ketua", struktur.wakil || "-"],
              ["Sekretaris", struktur.sekretaris || "-"],
              ["Bendahara", struktur.bendahara || "-"],
              ["Seksi Kebersihan", struktur.seksiKebersihan || "-"],
              ["Seksi Keamanan", struktur.seksiKeamanan || "-"],
            ].map(([role, name]) => (
              <tr key={role}>
                <td className="border border-slate-800 px-3 py-1.5 font-semibold">{role}</td>
                <td className="border border-slate-800 px-3 py-1.5">{name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {tab === "piket" && (
        <table className="w-full border-collapse border border-slate-800 text-[8.5px]">
          <thead className="bg-slate-200">
            <tr>
              {activeDays.map((d) => (
                <th key={d} className="border border-slate-800 px-2 py-1.5 text-center">
                  {dayNames[d]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {activeDays.map((d) => (
                <td key={d} className="border border-slate-800 px-2 py-2 align-top">
                  {(piket[d] ?? []).length === 0 ? (
                    <span className="text-slate-400">-</span>
                  ) : (
                    (piket[d] ?? []).map((n, i) => (
                      <div key={i} className="leading-snug">
                        {i + 1}. {n}
                      </div>
                    ))
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      )}

      {tab === "denah" && (
        <div className="space-y-2">
          <div className="border border-slate-800 bg-slate-100 py-1.5 text-center font-bold text-[9px]">
            PAPAN TULIS &amp; MEJA GURU (DEPAN)
          </div>
          <div className="grid grid-cols-4 gap-2">
            {(denah.length > 0 ? denah : []).map((n, i) => (
              <div
                key={`${n}-${i}`}
                className="border border-slate-800 px-2 py-2 text-center"
              >
                <div className="text-[7.5px] text-slate-500">Bangku {i + 1}</div>
                <div className="font-semibold text-[8.5px] truncate">{n}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "inventaris" && (
        <table className="w-full border-collapse border border-slate-800 text-[8.5px]">
          <thead className="bg-slate-200">
            <tr>
              <th className="border border-slate-800 px-2 py-1.5 text-center w-10">No</th>
              <th className="border border-slate-800 px-2 py-1.5 text-left">Nama Barang</th>
              <th className="border border-slate-800 px-2 py-1.5 text-center w-24">Jumlah</th>
              <th className="border border-slate-800 px-2 py-1.5 text-center w-32">Kondisi</th>
            </tr>
          </thead>
          <tbody>
            {inventaris.length === 0 ? (
              <tr>
                <td colSpan={4} className="border border-slate-800 px-3 py-4 text-center text-slate-500">
                  Belum ada inventaris kelas yang dicatat.
                </td>
              </tr>
            ) : (
              inventaris.map((inv, i) => (
                <tr key={inv.id}>
                  <td className="border border-slate-800 px-2 py-1 text-center font-mono">{i + 1}</td>
                  <td className="border border-slate-800 px-2 py-1 font-semibold">{inv.name}</td>
                  <td className="border border-slate-800 px-2 py-1 text-center">{inv.qty}</td>
                  <td className="border border-slate-800 px-2 py-1 text-center">{inv.condition}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}

      <OfficialSignatures
        school={school}
        activeClass={activeClass}
        session={session}
        printDate={printDate}
        activeYear={activeYear}
      />
    </SheetPage>
  );
}

/**
 * Dokumen cetak fisik resmi Daftar Peserta Didik Kelas (A4/F4 Landscape).
 * Multi-halaman bersih dengan Kop Sekolah, rekap L/P/Total, dan TTD Kepsek & Wali Kelas.
 */
export function StudentListDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  students,
  paperSize = "A4",
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  students: Student[];
  paperSize?: PaperSize;
  printDate?: string | Date | null;
}) {
  const sorted = [...students].sort(
    (a, b) =>
      (a.attendance_number ?? 999) - (b.attendance_number ?? 999) ||
      a.full_name.localeCompare(b.full_name, "id")
  );
  const maleCount = sorted.filter((s) => s.gender === "L").length;
  const femaleCount = sorted.filter((s) => s.gender === "P").length;
  const activeCount = sorted.filter((s) => !s.status || s.status === "AKTIF").length;

  const firstPageLimit = paperSize === "F4" ? 20 : 16;
  const nextPageLimit = paperSize === "F4" ? 26 : 22;
  const pages: Student[][] = [];
  if (sorted.length === 0) {
    pages.push([]);
  } else {
    let cursor = 0;
    while (cursor < sorted.length) {
      const limit = pages.length === 0 ? firstPageLimit : nextPageLimit;
      pages.push(sorted.slice(cursor, cursor + limit));
      cursor += limit;
    }
  }
  const totalPages = pages.length;

  let runningNo = 0;
  return (
    <>
      {pages.map((chunk, pIdx) => {
        const isFirst = pIdx === 0;
        const isLast = pIdx === totalPages - 1;
        return (
          <SheetPage
            key={`student-list-p-${pIdx}`}
            orientation="landscape"
            paperSize={paperSize}
            pageIdx={pIdx}
            totalPages={totalPages}
          >
            {isFirst ? (
              <>
                <DocumentSchoolKop
                  school={school}
                  documentTitle="DAFTAR PESERTA DIDIK"
                  documentSubtitle={`Kelas ${activeClass?.name || "-"} · ${formatSemesterLabel(activeYear)}`}
                />
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded border border-slate-400 bg-slate-50 px-2.5 py-1 text-[8px]">
                  <div>
                    <span className="font-semibold">Total:</span> {sorted.length} siswa ·{" "}
                    <span className="font-semibold">L:</span> {maleCount} ·{" "}
                    <span className="font-semibold">P:</span> {femaleCount} ·{" "}
                    <span className="font-semibold">Aktif:</span> {activeCount}
                  </div>
                  <div>
                    <span className="font-semibold">Wali Kelas:</span>{" "}
                    {resolveTeacherInfo(activeClass, session).name}
                  </div>
                </div>
              </>
            ) : (
              <div className="mb-2 flex items-baseline justify-between border-b-2 border-slate-800 pb-1">
                <div className="text-[9.5px] font-bold uppercase tracking-wide text-slate-900">
                  Lanjutan Daftar Peserta Didik — Kelas {activeClass?.name || "-"}
                </div>
                <span className="font-mono text-[7.5px] text-slate-500">
                  Hal. {pIdx + 1}/{totalPages}
                </span>
              </div>
            )}

            <table className="w-full border-collapse border border-slate-700 text-[7.6px] leading-snug">
              <thead>
                <tr className="bg-slate-200 text-slate-900">
                  <th className="w-8 border border-slate-700 px-1 py-1 text-center">No</th>
                  <th className="w-24 border border-slate-700 px-1 py-1 text-center">NIS / NISN</th>
                  <th className="border border-slate-700 px-1.5 py-1 text-left">Nama Lengkap</th>
                  <th className="w-9 border border-slate-700 px-1 py-1 text-center">L/P</th>
                  <th className="w-36 border border-slate-700 px-1.5 py-1 text-left">
                    Tempat, Tanggal Lahir
                  </th>
                  <th className="w-16 border border-slate-700 px-1 py-1 text-center">Agama</th>
                  <th className="w-36 border border-slate-700 px-1.5 py-1 text-left">
                    Nama Orang Tua
                  </th>
                  <th className="w-24 border border-slate-700 px-1 py-1 text-center">
                    No. HP / Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {chunk.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="border border-slate-700 px-2 py-4 text-center text-slate-500"
                    >
                      Belum ada data peserta didik pada kelas ini.
                    </td>
                  </tr>
                ) : (
                  chunk.map((s) => {
                    runningNo += 1;
                    const birthDateText = s.birth_date ? formatDateShortId(s.birth_date) : "";
                    const ttl = [s.birth_place?.trim(), birthDateText].filter(Boolean).join(", ");
                    const parents = [
                      s.father_name?.trim() ? `A: ${s.father_name.trim()}` : "",
                      s.mother_name?.trim() ? `I: ${s.mother_name.trim()}` : "",
                    ]
                      .filter(Boolean)
                      .join(" / ");
                    return (
                      <tr key={s.id} className="print-avoid-break">
                        <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                          {s.attendance_number ?? runningNo}
                        </td>
                        <td className="border border-slate-700 px-1 py-1 text-center font-mono text-[7px]">
                          <div>{s.nis || "-"}</div>
                          <div className="text-slate-600">{s.nisn || "-"}</div>
                        </td>
                        <td className="border border-slate-700 px-1.5 py-1 font-medium text-slate-900">
                          {s.full_name}
                        </td>
                        <td className="border border-slate-700 px-1 py-1 text-center font-bold">
                          {s.gender || "-"}
                        </td>
                        <td className="border border-slate-700 px-1.5 py-1">{ttl || "-"}</td>
                        <td className="border border-slate-700 px-1 py-1 text-center">
                          {s.religion || "-"}
                        </td>
                        <td className="border border-slate-700 px-1.5 py-1 text-[7.1px]">
                          {parents || "-"}
                        </td>
                        <td className="border border-slate-700 px-1 py-1 text-center text-[7px]">
                          <div>{s.guardian_phone || "-"}</div>
                          <div className="font-semibold text-slate-600">{s.status || "AKTIF"}</div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {isLast && (
              <OfficialSignatures
                school={school}
                activeClass={activeClass}
                session={session}
                printDate={printDate}
                activeYear={activeYear}
              />
            )}
          </SheetPage>
        );
      })}
    </>
  );
}
