import type {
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
import { resolveSchoolReportPlace, toTitleCase } from "../utils/textFormat";
import { DocumentSchoolKop } from "./A4DocumentShell";

export interface AtpDocumentBodyProps {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  subjectName: string;
  items: AtpTpItem[];
  printDate?: string | Date | null;
}

export interface ProtaPromesDocumentBodyProps {
  mode: "prota" | "promes";
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  subjectName: string;
  items: AtpTpItem[];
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
    <div className="print-avoid-break grid grid-cols-2 gap-8 text-[9px] text-slate-900 mt-5">
      <div className="text-center flex flex-col justify-between">
        <div>
          <div>Mengetahui,</div>
          <div className="font-semibold">Kepala Sekolah</div>
        </div>
        <div className="h-12" />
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
        <div className="h-12" />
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
  printDate,
}: AtpDocumentBodyProps) {
  const summary = computeProtaPromesSummary(items);
  const cpSummaries = extractUniqueCpSummaries(items);

  return (
    <div className="text-slate-900 font-sans space-y-3 text-[9px] leading-snug">
      <DocumentSchoolKop
        school={school}
        documentTitle="ALUR TUJUAN PEMBELAJARAN (ATP)"
        documentSubtitle={`Mata Pelajaran: ${subjectName} · ${formatSemesterLabel(activeYear)}`}
      />

      {/* Metadata administrasi */}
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

      {/* Acuan Teks Capaian Pembelajaran (CP) */}
      {cpSummaries.length > 0 && (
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
                  {item.atp_order || idx + 1}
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
        </tbody>
      </table>

      <OfficialSignatures
        school={school}
        activeClass={activeClass}
        session={session}
        printDate={printDate}
        activeYear={activeYear}
      />

      {/* Lampiran Resmi: Rubrik KKTP 4 Tingkat, Interval Nilai & Dimensi Profil Lulusan */}
      {items.length > 0 && (
        <div
          className="pt-4 space-y-2.5 border-t border-dashed border-slate-400"
          style={{ pageBreakBefore: "always", breakBefore: "page" }}
        >
          <div className="border-b-2 border-slate-800 pb-1">
            <div className="font-bold text-[10px] uppercase tracking-wide text-slate-900">
              Lampiran — Rubrik KKTP, Interval Nilai &amp; Dimensi Profil Lulusan
            </div>
            <div className="text-[7.8px] text-slate-600">
              Mata Pelajaran: {subjectName} · {formatSemesterLabel(activeYear)} · Acuan Panduan
              Pembelajaran &amp; Asesmen (PPA) Kemendikdasmen
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-700 text-[7.6px]">
            <thead>
              <tr className="bg-slate-200 text-slate-900">
                <th className="border border-slate-700 px-1.5 py-1 text-center w-20">Interval</th>
                <th className="border border-slate-700 px-1.5 py-1 text-left w-28">Kategori</th>
                <th className="border border-slate-700 px-1.5 py-1 text-left w-40">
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
  printDate,
}: ProtaPromesDocumentBodyProps) {
  const semester = activeYear?.semester === 2 ? 2 : 1;
  const months = getSemesterMonthsList(semester);
  const summary = computeProtaPromesSummary(items);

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
          <span className="font-semibold">Total JP:</span> {summary.totalJp} JP ({summary.mappedTp}/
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
            <tr className="bg-slate-100 font-bold">
              <td colSpan={3} className="border border-slate-700 px-1.5 py-1 text-right">
                JUMLAH JP PER BULAN
              </td>
              <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                {summary.totalJp}
              </td>
              {months.map((m) => (
                <td key={m.month} className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {summary.monthlyJp[m.month] || "-"}
                </td>
              ))}
              <td className="border border-slate-700 px-1 py-1 text-center">-</td>
            </tr>
          </tbody>
        </table>
      ) : (
        <table className="w-full border-collapse border border-slate-700 text-[8.2px]">
          <thead>
            <tr className="bg-slate-200">
              <th className="border border-slate-700 px-1 py-1 w-8 text-center">No</th>
              <th className="border border-slate-700 px-1 py-1 w-10 text-center">Smt</th>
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

      {/* Lampiran Resmi: Rubrik KKTP 4 Tingkat, Interval Nilai & Dimensi Profil Lulusan */}
      {items.length > 0 && (
        <div
          className="pt-4 space-y-2.5 border-t border-dashed border-slate-400"
          style={{ pageBreakBefore: "always", breakBefore: "page" }}
        >
          <div className="border-b-2 border-slate-800 pb-1">
            <div className="font-bold text-[10px] uppercase tracking-wide text-slate-900">
              Lampiran — Rubrik KKTP, Interval Nilai &amp; Dimensi Profil Lulusan
            </div>
            <div className="text-[7.8px] text-slate-600">
              Mata Pelajaran: {subjectName} · {formatSemesterLabel(activeYear)} · Acuan Panduan
              Pembelajaran &amp; Asesmen (PPA) Kemendikdasmen
            </div>
          </div>

          <table className="w-full border-collapse border border-slate-700 text-[7.6px]">
            <thead>
              <tr className="bg-slate-200 text-slate-900">
                <th className="border border-slate-700 px-1.5 py-1 text-center w-20">Interval</th>
                <th className="border border-slate-700 px-1.5 py-1 text-left w-28">Kategori</th>
                <th className="border border-slate-700 px-1.5 py-1 text-left w-40">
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
      )}
    </div>
  );
}
