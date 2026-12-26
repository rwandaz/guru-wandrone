import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpTpItem,
  ClassGroup,
  School,
  UserSession,
} from "../types";
import {
  computeProtaPromesSummary,
  formatAtpStatusLabel,
  getMonthFullLabel,
  getSemesterMonthsList,
} from "../api/atpApi";
import {
  buildTpRubric,
  extractUniqueCpSummaries,
  KKTP_VALUE_INTERVALS,
} from "../utils/atpRubric";
import { formatDateId } from "../utils/dateFormat";
import { buildSemesterAssessmentPlan } from "../utils/effectiveWeeks";
import { resolveSchoolReportPlace, toTitleCase } from "../utils/textFormat";
import { DocumentSchoolKop } from "./A4DocumentShell";

export interface AtpDocumentBodyProps {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  subjectName: string;
  items: AtpTpItem[];
  allItems?: AtpTpItem[];
  startOrderIndex?: number;
  isFirstPage?: boolean;
  isLastPage?: boolean;
  pageLabel?: string;
  printDate?: string | Date | null;
}

export interface AtpRubricAppendixBodyProps {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  subjectName: string;
  items: AtpTpItem[];
  showIntervals?: boolean;
  pageLabel?: string;
}

export interface KktpDocumentBodyProps {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  subjectName: string;
  items: AtpTpItem[];
  isFirstPage?: boolean;
  isLastPage?: boolean;
  pageLabel?: string;
  printDate?: string | Date | null;
}

export interface AtpPdfPageChunk {
  items: AtpTpItem[];
  startIndex: number;
  isFirstPage: boolean;
  isLastPage: boolean;
}

export function splitAtpItemsIntoPages(
  items: AtpTpItem[],
  opts?: {
    hasCpBox?: boolean;
    firstMainLimit?: number;
    nextMainLimit?: number;
    firstRubricLimit?: number;
    nextRubricLimit?: number;
  }
): {
  mainPages: AtpPdfPageChunk[];
  rubricPages: AtpPdfPageChunk[];
} {
  const firstMainLimit = opts?.firstMainLimit ?? (opts?.hasCpBox ? 6 : 8);
  const nextMainLimit = opts?.nextMainLimit ?? 10;
  const firstRubricLimit = opts?.firstRubricLimit ?? 6;
  const nextRubricLimit = opts?.nextRubricLimit ?? 8;

  const chunkList = (
    list: AtpTpItem[],
    firstLimit: number,
    nextLimit: number
  ): AtpPdfPageChunk[] => {
    if (list.length === 0) {
      return [{ items: [], startIndex: 0, isFirstPage: true, isLastPage: true }];
    }
    const raw: { items: AtpTpItem[]; startIndex: number }[] = [];
    let cursor = 0;
    while (cursor < list.length) {
      const limit = raw.length === 0 ? firstLimit : nextLimit;
      raw.push({ items: list.slice(cursor, cursor + limit), startIndex: cursor });
      cursor += limit;
    }
    return raw.map((c, idx) => ({
      items: c.items,
      startIndex: c.startIndex,
      isFirstPage: idx === 0,
      isLastPage: idx === raw.length - 1,
    }));
  };

  return {
    mainPages: chunkList(items, firstMainLimit, nextMainLimit),
    rubricPages: items.length > 0 ? chunkList(items, firstRubricLimit, nextRubricLimit) : [],
  };
}

export interface ProtaPromesDocumentBodyProps {
  mode: "prota" | "promes";
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  subjectName: string;
  items: AtpTpItem[];
  calendarEvents?: AcademicCalendarEvent[];
  printDate?: string | Date | null;
}

function formatSemesterLabel(year?: AcademicYear | null): string {
  if (!year) return "-";
  const smtText =
    year.semester === 1 ? "Ganjil" : year.semester === 2 ? "Genap" : String(year.semester);
  return `${year.year_label} · Semester ${year.semester} (${smtText})`;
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
  const rawTeacher =
    activeClass?.homeroom_teacher_name?.trim() || session?.full_name?.trim() || "";
  const teacherName = rawTeacher ? toTitleCase(rawTeacher) : "....................................";
  const teacherNip = activeClass?.homeroom_teacher_nip?.trim() || session?.nip?.trim() || "-";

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
          <div className="font-bold underline">{teacherName}</div>
          <div className="font-mono text-[8px] mt-0.5">NIP. {teacherNip}</div>
        </div>
      </div>
    </div>
  );
}

export function AtpDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  subjectName,
  items,
  allItems,
  startOrderIndex = 0,
  isFirstPage = true,
  isLastPage = true,
  pageLabel,
  printDate,
}: AtpDocumentBodyProps) {
  const fullItems = allItems ?? items;
  const summary = computeProtaPromesSummary(fullItems);
  const cpSummaries = isFirstPage ? extractUniqueCpSummaries(fullItems) : [];

  return (
    <div className="text-slate-900 font-sans space-y-2.5 text-[9px] leading-snug">
      {isFirstPage ? (
        <DocumentSchoolKop
          school={school}
          documentTitle="ALUR TUJUAN PEMBELAJARAN (ATP)"
          documentSubtitle={`Mata Pelajaran: ${subjectName} · ${formatSemesterLabel(activeYear)}`}
        />
      ) : (
        <div className="border-b-2 border-slate-800 pb-1 flex items-baseline justify-between gap-2">
          <div>
            <div className="font-bold text-[10px] uppercase tracking-wide text-slate-900">
              Lanjutan Alur Tujuan Pembelajaran (ATP) — {subjectName}
            </div>
            <div className="text-[7.8px] text-slate-600">
              {school?.name || "-"} · {activeClass ? `Kelas ${activeClass.name}` : "-"} ·{" "}
              {formatSemesterLabel(activeYear)}
            </div>
          </div>
          {pageLabel && (
            <span className="text-[7.5px] font-mono text-slate-500 shrink-0">{pageLabel}</span>
          )}
        </div>
      )}

      {/* Metadata administrasi */}
      {isFirstPage && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 border border-slate-400 bg-slate-50 px-2.5 py-1.5 text-[8.5px]">
          <div>
            <span className="font-semibold">Satuan Pendidikan:</span> {school?.name || "-"}
          </div>
          <div>
            <span className="font-semibold">Kelas / Fase:</span>{" "}
            {activeClass
              ? `${activeClass.name}${activeClass.phase_code ? ` · Fase ${activeClass.phase_code}` : ""}`
              : "-"}
          </div>
          <div>
            <span className="font-semibold">Mata Pelajaran:</span> {subjectName}
          </div>
          <div>
            <span className="font-semibold">Total Alokasi Waktu:</span> {summary.totalJp} JP (
            {summary.totalTp} TP)
          </div>
        </div>
      )}

      {/* Acuan Teks Capaian Pembelajaran (CP) */}
      {isFirstPage && cpSummaries.length > 0 && (
        <div className="print-avoid-break border border-slate-500 bg-slate-50/70 px-2.5 py-1.5 space-y-1 text-[7.9px]">
          <div className="font-bold uppercase tracking-wide text-slate-800 border-b border-slate-300 pb-0.5">
            Acuan Capaian Pembelajaran (CP)
          </div>
          {cpSummaries.map((cp, idx) => (
            <div key={`${cp.cpCode}-${cp.elementName}-${idx}`} className="leading-snug">
              <span className="font-bold text-slate-900">
                {cp.elementName}
                {cp.cpCode ? ` (${cp.cpCode})` : ""}:
              </span>{" "}
              <span className="text-slate-800">{cp.description}</span>
            </div>
          ))}
        </div>
      )}

      {/* Tabel Utama ATP */}
      <table className="w-full border-collapse border border-slate-700 text-[8.2px]">
        <thead>
          <tr className="bg-slate-200 text-slate-900">
            <th className="border border-slate-700 px-1 py-1 text-center w-7">No</th>
            <th className="border border-slate-700 px-1 py-1 text-center w-14">Kode TP</th>
            <th className="border border-slate-700 px-1.5 py-1 text-left w-24">Elemen / Materi</th>
            <th className="border border-slate-700 px-1.5 py-1 text-left">
              Rumusan Tujuan Pembelajaran (TP)
            </th>
            <th className="border border-slate-700 px-1 py-1 text-center w-10">JP</th>
            <th className="border border-slate-700 px-1 py-1 text-center w-16">Jadwal</th>
            <th className="border border-slate-700 px-1.5 py-1 text-left w-32">KKTP / Indikator</th>
            <th className="border border-slate-700 px-1 py-1 text-center w-14">Status</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={8} className="border border-slate-700 px-2 py-4 text-center text-slate-500">
                Belum ada Tujuan Pembelajaran untuk mata pelajaran ini.
              </td>
            </tr>
          ) : (
            items.map((item, idx) => (
              <tr key={item.id} className="print-avoid-break">
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {item.atp_order || startOrderIndex + idx + 1}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold">
                  {item.tp_code}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 align-top">
                  <div className="font-semibold">{item.cp_element || "-"}</div>
                  {item.material_scope && (
                    <div className="text-[7.5px] text-slate-600 mt-0.5">{item.material_scope}</div>
                  )}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 align-top">
                  <div>{item.description}</div>
                  {item.taxonomy_level && (
                    <div className="text-[7.5px] text-slate-600 mt-0.5">
                      Level: {item.taxonomy_level}
                    </div>
                  )}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold">
                  {item.jp_allocation ?? "-"}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center">
                  {item.planned_month
                    ? `${getMonthFullLabel(item.planned_month)}${
                        item.planned_week ? ` M${item.planned_week}` : ""
                      }`
                    : "-"}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 align-top text-[7.8px]">
                  {item.kktp_criteria || "-"}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center">
                  {formatAtpStatusLabel(item.status)}
                </td>
              </tr>
            ))
          )}
          {isLastPage && (
            <tr className="bg-slate-100 font-bold">
              <td colSpan={4} className="border border-slate-700 px-1.5 py-1 text-right">
                TOTAL ALOKASI JP
              </td>
              <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                {summary.totalJp}
              </td>
              <td colSpan={3} className="border border-slate-700 px-1.5 py-1 text-[8px]">
                Selesai: {summary.completedJp} JP · Berjalan: {summary.inProgressJp} JP · Terjadwal:{" "}
                {summary.plannedJp} JP
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Aturan Baku: Blok tanda tangan SELALU menutup halaman ATP — tidak boleh disambung konten lain di halaman yang sama */}
      {isLastPage ? (
        <OfficialSignatures
          school={school}
          activeClass={activeClass}
          session={session}
          printDate={printDate}
          activeYear={activeYear}
        />
      ) : (
        <div className="text-[7.5px] italic text-slate-500 text-right pt-1">
          Bersambung ke halaman berikutnya… {pageLabel ? `(${pageLabel})` : ""}
        </div>
      )}
    </div>
  );
}

/**
 * Halaman lampiran terpisah: Rubrik KKTP 4 Tingkat, Interval Nilai & Dimensi Profil Lulusan.
 * Selalu dirender di <A4PreviewCanvas> tersendiri agar tidak pernah menyatu di bawah tanda tangan.
 */
export function AtpRubricAppendixBody({
  school,
  activeYear,
  activeClass,
  subjectName,
  items,
  showIntervals = true,
  pageLabel,
}: AtpRubricAppendixBodyProps) {
  return (
    <div className="text-slate-900 font-sans space-y-2.5 text-[8.5px] leading-snug">
      <div className="border-b-2 border-slate-800 pb-1 flex items-baseline justify-between gap-2">
        <div>
          <div className="font-bold text-[10.5px] uppercase tracking-wide text-slate-900">
            {showIntervals
              ? "Lampiran — Rubrik KKTP, Interval Nilai & Dimensi Profil Lulusan"
              : "Lanjutan Lampiran — Rubrik KKTP & Dimensi Profil Lulusan"}
          </div>
          <div className="text-[7.8px] text-slate-600">
            {school?.name || "-"} · {activeClass ? `Kelas ${activeClass.name}` : "-"} · Mapel:{" "}
            {subjectName} · {formatSemesterLabel(activeYear)} · Acuan PPA Kemendikdasmen
          </div>
        </div>
        {pageLabel && (
          <span className="text-[7.5px] font-mono text-slate-500 shrink-0">{pageLabel}</span>
        )}
      </div>

      {showIntervals && (
        <table className="w-full border-collapse border border-slate-700 text-[7.6px]">
          <thead>
            <tr className="bg-slate-200 text-slate-900">
              <th className="border border-slate-700 px-1.5 py-1 text-center w-20">Interval</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left w-28">Kategori</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left w-44">
                Status Ketuntasan
              </th>
              <th className="border border-slate-700 px-1.5 py-1 text-left">
                Tindak Lanjut Guru
              </th>
            </tr>
          </thead>
          <tbody>
            {KKTP_VALUE_INTERVALS.map((iv) => (
              <tr key={iv.range} className="print-avoid-break">
                <td className="border border-slate-700 px-1.5 py-0.5 text-center font-mono font-bold">
                  {iv.range}
                </td>
                <td className="border border-slate-700 px-1.5 py-0.5 font-semibold">
                  {iv.level}
                </td>
                <td className="border border-slate-700 px-1.5 py-0.5">{iv.status}</td>
                <td className="border border-slate-700 px-1.5 py-0.5">{iv.followUp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <table className="w-full border-collapse border border-slate-700 text-[7.4px] leading-snug">
        <thead>
          <tr className="bg-slate-200 text-slate-900">
            <th className="border border-slate-700 px-1 py-1 text-center w-12">Kode</th>
            <th className="border border-slate-700 px-1 py-1 text-left w-24">
              Dimensi Profil Lulusan
            </th>
            <th className="border border-slate-700 px-1 py-1 text-left">
              Baru Berkembang (0–40%)
            </th>
            <th className="border border-slate-700 px-1 py-1 text-left">Layak (41–65%)</th>
            <th className="border border-slate-700 px-1 py-1 text-left">Cakap (66–85%)</th>
            <th className="border border-slate-700 px-1 py-1 text-left">Mahir (86–100%)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const rubric = buildTpRubric(item, subjectName);
            return (
              <tr key={`rubric-${item.id}`} className="print-avoid-break">
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold align-top">
                  {item.tp_code}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.dimensions.join(", ")}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.baruBerkembang}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.layak}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.cakap}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.mahir}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Dokumen cetak fisik mandiri KKTP (Kriteria Ketercapaian Tujuan Pembelajaran)
 * lengkap dengan Kop Sekolah resmi, Interval Ketuntasan, Rubrik 4 Tingkat,
 * serta blok tanda tangan Kepala Sekolah & Wali Kelas.
 */
export function KktpDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  subjectName,
  items,
  isFirstPage = true,
  isLastPage = true,
  pageLabel,
  printDate,
}: KktpDocumentBodyProps) {
  const teacherName =
    activeClass?.homeroom_teacher_name?.trim() || session?.full_name?.trim() || "Wali Kelas";
  const teacherNip =
    activeClass?.homeroom_teacher_nip?.trim() || session?.nip?.trim() || "-";
  const principalName = school?.principal_name?.trim() || "Kepala Sekolah";
  const principalNip = school?.principal_nip?.trim() || "-";
  const placeCity = resolveSchoolReportPlace(school, "Kota");
  const dateLabel = formatDateId(printDate || activeYear?.final_report_date || new Date());

  return (
    <div className="text-slate-900 font-sans space-y-2.5 text-[8.5px] leading-snug">
      {isFirstPage ? (
        <DocumentSchoolKop
          school={school}
          documentTitle="Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)"
          documentSubtitle={`Mata Pelajaran: ${toTitleCase(subjectName)} · ${
            activeClass ? `Kelas ${activeClass.name}` : "-"
          } · ${formatSemesterLabel(activeYear)} · Acuan PPA Kemendikdasmen${
            pageLabel ? ` · ${pageLabel}` : ""
          }`}
        />
      ) : (
        <div className="border-b-2 border-slate-800 pb-1 flex items-baseline justify-between gap-2">
          <div>
            <div className="font-bold text-[10px] uppercase tracking-wide text-slate-900">
              Lanjutan KKTP — {toTitleCase(subjectName)}
            </div>
            <div className="text-[7.6px] text-slate-600">
              {school?.name || "-"} · {activeClass ? `Kelas ${activeClass.name}` : "-"} ·{" "}
              {formatSemesterLabel(activeYear)}
            </div>
          </div>
          {pageLabel && (
            <span className="text-[7.5px] font-mono text-slate-500 shrink-0">{pageLabel}</span>
          )}
        </div>
      )}

      {isFirstPage && (
        <table className="w-full border-collapse border border-slate-700 text-[7.6px]">
          <thead>
            <tr className="bg-slate-200 text-slate-900">
              <th className="border border-slate-700 px-1.5 py-1 text-center w-20">Interval</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left w-28">Kategori</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left w-44">
                Status Ketuntasan
              </th>
              <th className="border border-slate-700 px-1.5 py-1 text-left">
                Tindak Lanjut Guru
              </th>
            </tr>
          </thead>
          <tbody>
            {KKTP_VALUE_INTERVALS.map((iv) => (
              <tr key={`kktp-iv-${iv.range}`} className="print-avoid-break">
                <td className="border border-slate-700 px-1.5 py-0.5 text-center font-mono font-bold">
                  {iv.range}
                </td>
                <td className="border border-slate-700 px-1.5 py-0.5 font-semibold">
                  {iv.level}
                </td>
                <td className="border border-slate-700 px-1.5 py-0.5">{iv.status}</td>
                <td className="border border-slate-700 px-1.5 py-0.5">{iv.followUp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <table className="w-full border-collapse border border-slate-700 text-[7.4px] leading-snug">
        <thead>
          <tr className="bg-slate-200 text-slate-900">
            <th className="border border-slate-700 px-1 py-1 text-center w-12">Kode</th>
            <th className="border border-slate-700 px-1 py-1 text-left w-40">
              Tujuan Pembelajaran
            </th>
            <th className="border border-slate-700 px-1 py-1 text-left">
              Baru Berkembang (0–40%)
            </th>
            <th className="border border-slate-700 px-1 py-1 text-left">Layak (41–65%)</th>
            <th className="border border-slate-700 px-1 py-1 text-left">Cakap (66–85%)</th>
            <th className="border border-slate-700 px-1 py-1 text-left">Mahir (86–100%)</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const rubric = buildTpRubric(item, subjectName);
            return (
              <tr key={`kktp-doc-${item.id}`} className="print-avoid-break">
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold align-top">
                  {item.tp_code}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  <div className="font-medium text-slate-900">{item.description}</div>
                  <div className="text-[6.8px] text-slate-500 mt-0.5">
                    Dimensi: {rubric.dimensions.join(", ")}
                  </div>
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.baruBerkembang}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.layak}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.cakap}
                </td>
                <td className="border border-slate-700 px-1 py-1 align-top">
                  {rubric.levels.mahir}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {isLastPage ? (
        <div className="pt-3.5 grid grid-cols-2 gap-8 text-[8.3px] print-avoid-break print-signature-block">
          <div className="text-center">
            <div>Mengetahui,</div>
            <div>Kepala Sekolah,</div>
            <div className="h-12" />
            <div className="font-bold underline">{principalName}</div>
            <div>NIP {principalNip}</div>
          </div>
          <div className="text-center">
            <div>
              {placeCity}, {dateLabel}
            </div>
            <div>Guru Kelas / Wali Kelas,</div>
            <div className="h-12" />
            <div className="font-bold underline">{teacherName}</div>
            <div>NIP {teacherNip}</div>
          </div>
        </div>
      ) : (
        <div className="text-right text-[7.2px] italic text-slate-500 pt-1">
          Bersambung ke halaman berikutnya… {pageLabel ? `(${pageLabel})` : ""}
        </div>
      )}
    </div>
  );
}

export function ProtaPromesDocumentBody({
  mode,
  school,
  activeYear,
  activeClass,
  session,
  subjectName,
  items,
  calendarEvents = [],
  printDate,
}: ProtaPromesDocumentBodyProps) {
  const semester: 1 | 2 = activeYear?.semester === 2 ? 2 : 1;
  const months = getSemesterMonthsList(semester);
  const summary = computeProtaPromesSummary(items);
  const assessmentPlan =
    mode === "promes"
      ? buildSemesterAssessmentPlan({
          semester,
          calendarEvents,
          gradeLabel: activeClass?.grade_label,
          gradeLevelId: activeClass?.grade_level_id,
          schoolId: school?.id,
        })
      : null;
  const promesTotalJp =
    summary.totalJp + (assessmentPlan?.counts.totalAssessmentJp ?? 0);

  return (
    <div className="text-slate-900 font-sans space-y-3 text-[9px] leading-snug">
      <DocumentSchoolKop
        school={school}
        documentTitle={mode === "prota" ? "PROGRAM TAHUNAN (PROTA)" : "PROGRAM SEMESTER (PROMES)"}
        documentSubtitle={`Mata Pelajaran: ${subjectName} · ${formatSemesterLabel(activeYear)}`}
      />

      <div className="grid grid-cols-3 gap-x-4 border border-slate-400 bg-slate-50 px-2.5 py-1.5 text-[8.5px]">
        <div>
          <span className="font-semibold">Satuan Pendidikan:</span> {school?.name || "-"}
        </div>
        <div>
          <span className="font-semibold">Kelas / Fase:</span>{" "}
          {activeClass
            ? `${activeClass.name}${activeClass.phase_code ? ` · Fase ${activeClass.phase_code}` : ""}`
            : "-"}
        </div>
        <div>
          <span className="font-semibold">Total JP:</span>{" "}
          {mode === "promes" ? promesTotalJp : summary.totalJp} JP ({summary.mappedTp}/
          {summary.totalTp} TP terpetakan)
        </div>
      </div>

      {mode === "promes" ? (
        <table className="w-full border-collapse border border-slate-700 text-[8px]">
          <thead>
            <tr className="bg-slate-200">
              <th className="border border-slate-700 px-1 py-1 w-7 text-center">No</th>
              <th className="border border-slate-700 px-1 py-1 w-14 text-center">Kode TP</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left">
                Lingkup Materi / Tujuan Pembelajaran
              </th>
              <th className="border border-slate-700 px-1 py-1 w-10 text-center">JP</th>
              {months.map((m) => (
                <th key={m.month} className="border border-slate-700 px-1 py-1 w-12 text-center">
                  {m.shortLabel}
                </th>
              ))}
              <th className="border border-slate-700 px-1 py-1 w-14 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id} className="print-avoid-break">
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {item.atp_order || idx + 1}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold">
                  {item.tp_code}
                </td>
                <td className="border border-slate-700 px-1.5 py-1">
                  {item.material_scope ? (
                    <>
                      <div className="font-semibold">{item.material_scope}</div>
                      <div className="text-[7.2px] text-slate-600">{item.description}</div>
                    </>
                  ) : (
                    item.description
                  )}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold">
                  {item.jp_allocation ?? "-"}
                </td>
                {months.map((m) => {
                  const active = item.planned_month === m.month;
                  return (
                    <td
                      key={m.month}
                      className={`border border-slate-700 px-1 py-1 text-center font-mono font-bold ${
                        active ? "bg-teal-100 text-teal-900" : ""
                      }`}
                    >
                      {active
                        ? `${item.jp_allocation ?? "✓"}${item.planned_week ? ` (M${item.planned_week})` : ""}`
                        : ""}
                    </td>
                  );
                })}
                <td className="border border-slate-700 px-1 py-1 text-center">
                  {formatAtpStatusLabel(item.status)}
                </td>
              </tr>
            ))}
            {assessmentPlan?.rows.map((ar) => (
              <tr
                key={`pdf-${ar.id}`}
                className={`print-avoid-break ${
                  ar.kind === "STS" || ar.kind === "SAS" ? "bg-rose-50" : "bg-amber-50"
                }`}
              >
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">AS</td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-bold">
                  {ar.shortLabel}
                </td>
                <td className="border border-slate-700 px-1.5 py-1">
                  <div className="font-semibold">{ar.label}</div>
                  <div className="text-[7px] text-slate-600">{ar.note}</div>
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-bold">
                  {ar.jp}
                </td>
                {months.map((m) => (
                  <td
                    key={m.month}
                    className={`border border-slate-700 px-1 py-1 text-center font-mono font-bold ${
                      ar.month === m.month ? "bg-amber-100 text-slate-900" : ""
                    }`}
                  >
                    {ar.month === m.month ? `${ar.jp} (M${ar.week})` : ""}
                  </td>
                ))}
                <td className="border border-slate-700 px-1 py-1 text-center">
                  {ar.source === "calendar" ? "Kalender" : "Otomatis"}
                </td>
              </tr>
            ))}
            <tr className="bg-slate-100 font-bold">
              <td colSpan={3} className="border border-slate-700 px-1.5 py-1 text-right">
                JUMLAH JP PER BULAN (Materi + Asesmen)
              </td>
              <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                {promesTotalJp}
              </td>
              {months.map((m) => {
                const assessJp = (assessmentPlan?.rows ?? [])
                  .filter((ar) => ar.month === m.month)
                  .reduce((sum, ar) => sum + ar.jp, 0);
                const monthTotal = (summary.monthlyJp[m.month] || 0) + assessJp;
                return (
                  <td key={m.month} className="border border-slate-700 px-1 py-1 text-center font-mono">
                    {monthTotal || "-"}
                  </td>
                );
              })}
              <td className="border border-slate-700 px-1 py-1 text-center">-</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <table className="w-full border-collapse border border-slate-700 text-[8.2px]">
          <thead>
            <tr className="bg-slate-200">
              <th className="border border-slate-700 px-1 py-1 w-8 text-center">No</th>
              <th className="border border-slate-700 px-1 py-1 w-16 text-center">Semester</th>
              <th className="border border-slate-700 px-1 py-1 w-16 text-center">Kode TP</th>
              <th className="border border-slate-700 px-1.5 py-1 text-left">
                Tujuan Pembelajaran / Lingkup Materi
              </th>
              <th className="border border-slate-700 px-1 py-1 w-14 text-center">Alokasi JP</th>
              <th className="border border-slate-700 px-1.5 py-1 w-28 text-center">
                Bulan Target &amp; Status
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.id} className="print-avoid-break">
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {item.atp_order || idx + 1}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center">
                  {item.target_semester}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold">
                  {item.tp_code}
                </td>
                <td className="border border-slate-700 px-1.5 py-1">
                  {item.material_scope && (
                    <div className="font-semibold">{item.material_scope}</div>
                  )}
                  <div>{item.description}</div>
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono font-semibold">
                  {item.jp_allocation ?? "-"}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 text-center">
                  {getMonthFullLabel(item.planned_month)} · {formatAtpStatusLabel(item.status)}
                </td>
              </tr>
            ))}
            <tr className="bg-slate-100 font-bold">
              <td colSpan={4} className="border border-slate-700 px-1.5 py-1 text-right">
                TOTAL ALOKASI WAKTU
              </td>
              <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                {summary.totalJp} JP
              </td>
              <td className="border border-slate-700 px-1.5 py-1 text-center">
                {summary.totalTp} TP
              </td>
            </tr>
          </tbody>
        </table>
      )}

      <div className="text-[7.8px] text-slate-600 flex flex-wrap gap-4">
        <span>
          <strong>Keterangan:</strong> JP = Jam Pelajaran · M1–M6 = Minggu ke- dalam bulan.
        </span>
        <span>Selesai: {summary.completedJp} JP</span>
        <span>Berjalan: {summary.inProgressJp} JP</span>
        <span>Terjadwal: {summary.plannedJp} JP</span>
      </div>

      <OfficialSignatures
        school={school}
        activeClass={activeClass}
        session={session}
        printDate={printDate}
        activeYear={activeYear}
      />
    </div>
  );
}
