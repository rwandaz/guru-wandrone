import type {
  AcademicCalendarEvent,
  AcademicYear,
  ClassGroup,
  MonthlyAttendanceStudentRecap,
  School,
  Subject,
  UserSession,
} from "../types";
import { buildSubjectRmeBreakdown } from "../utils/effectiveWeeks";
import {
  EVENT_TYPE_META,
  computeCalendarDaySummary,
  computeMonthlyCalendarBreakdown,
  formatIsoDate,
  formatMonthYearLabel,
  getDaysInMonth,
  getDefaultSemesterDateRange,
  resolveCalendarDateStatus,
} from "../utils/academicCalendar";
import { formatDateId, formatDateShortId } from "../utils/dateFormat";
import { resolveSchoolReportPlace, toTitleCase } from "../utils/textFormat";
import { DocumentSchoolKop } from "./A4DocumentShell";

export interface CalendarDocumentBodyProps {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  events: AcademicCalendarEvent[];
  subjects?: Subject[];
  schoolDaysPerWeek?: 5 | 6;
  printDate?: string | Date | null;
  splitRmeSheet?: boolean;
}

export interface MonthlyAttendanceDocumentBodyProps {
  school: School | null;
  activeClass: ClassGroup;
  activeYear?: AcademicYear | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  year: number;
  month: number;
  rows: MonthlyAttendanceStudentRecap[];
  calendarEvents?: AcademicCalendarEvent[];
  schoolDaysPerWeek?: 5 | 6;
  printDate?: string | Date | null;
}

function formatSemesterLabel(year?: AcademicYear | null): string {
  if (!year) return "-";
  const smtText = year.semester === 1 ? "Ganjil" : year.semester === 2 ? "Genap" : String(year.semester);
  return `${year.year_label} · Semester ${year.semester} (${smtText})`;
}

function formatClassPhaseLabel(activeClass?: ClassGroup | null): string {
  if (!activeClass) return "Seluruh Kelas (Satuan Pendidikan SD)";
  return `${activeClass.name}${activeClass.phase_code ? ` · Fase ${activeClass.phase_code}` : ""}`;
}

function resolveHomeroomTeacher(
  activeClass?: ClassGroup | null,
  session?: Pick<UserSession, "full_name" | "nip"> | null
): { name: string; nip: string } {
  const rawName = activeClass?.homeroom_teacher_name?.trim() || session?.full_name?.trim() || "";
  const rawNip = activeClass?.homeroom_teacher_nip?.trim() || session?.nip?.trim() || "";
  return {
    name: rawName ? toTitleCase(rawName) : "",
    nip: rawNip || "-",
  };
}

function OfficialSignatureBlock({
  school,
  activeClass,
  session,
  printDate,
  activeYear,
  compact = false,
}: {
  school: School | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  printDate?: string | Date | null;
  activeYear?: AcademicYear | null;
  compact?: boolean;
}) {
  const placeCity = resolveSchoolReportPlace(school, "Tempat");
  const dateLabel = formatDateId(
    printDate || activeYear?.final_report_date || new Date(),
    formatDateId(new Date())
  );
  const principalName = school?.principal_name?.trim()
    ? toTitleCase(school.principal_name.trim())
    : "....................................";
  const principalNip = school?.principal_nip?.trim() || "-";
  const homeroom = resolveHomeroomTeacher(activeClass, session);

  return (
    <div
      className={`print-avoid-break print-signature-block grid grid-cols-2 gap-6 ${
        compact ? "text-[8.5px]" : "text-[9.5px]"
      } text-slate-900`}
    >
      <div className="text-center flex flex-col justify-between">
        <div>
          <div>Mengetahui,</div>
          <div className="font-semibold">Kepala Sekolah</div>
        </div>
        <div className={compact ? "h-11" : "h-14"} />
        <div>
          <div className="font-bold underline">{principalName}</div>
          <div className="font-mono text-[8px] mt-0.5">NIP. {principalNip}</div>
        </div>
      </div>

      <div className="text-center flex flex-col justify-between">
        <div>
          <div>
            {placeCity}, {dateLabel}
          </div>
          <div className="font-semibold">
            {activeClass ? `Wali Kelas ${activeClass.name}` : "Guru / Wali Kelas"}
          </div>
        </div>
        <div className={compact ? "h-11" : "h-14"} />
        <div>
          <div className="font-bold underline">
            {homeroom.name || "...................................."}
          </div>
          <div className="font-mono text-[8px] mt-0.5">NIP. {homeroom.nip}</div>
        </div>
      </div>
    </div>
  );
}

export function CalendarDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  events,
  subjects = [],
  schoolDaysPerWeek = 5,
  printDate,
  splitRmeSheet = false,
}: CalendarDocumentBodyProps) {
  const yearForRange: Pick<AcademicYear, "year_label" | "semester" | "start_date" | "end_date"> =
    activeYear ?? {
      year_label: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
      semester: new Date().getMonth() + 1 >= 7 ? 1 : 2,
      start_date: null,
      end_date: null,
    };

  const range = getDefaultSemesterDateRange(yearForRange);
  const summary = computeCalendarDaySummary({
    startDate: range.startDate,
    endDate: range.endDate,
    events,
    schoolDaysPerWeek,
  });

  const sortedEvents = [...events].sort(
    (a, b) => a.event_date.localeCompare(b.event_date) || a.title.localeCompare(b.title, "id")
  );

  const subjectRme =
    !splitRmeSheet && subjects.length > 0
      ? buildSubjectRmeBreakdown({
          subjects,
          effectiveWeeks: summary.effectiveWeeks,
          activeYear,
          activeClass,
          calendarEvents: events,
          schoolId: school?.id,
        })
      : null;
  const homeroom = resolveHomeroomTeacher(activeClass, session);

  const yearSubtitle = activeYear
    ? `Tahun Ajaran ${formatSemesterLabel(activeYear)}`
    : `Periode ${formatDateId(range.startDate)} – ${formatDateId(range.endDate)}`;

  return (
    <div className="space-y-3 text-slate-900">
      <DocumentSchoolKop
        school={school}
        documentTitle="KALENDER PENDIDIKAN & PERHITUNGAN HARI EFEKTIF"
        documentSubtitle={yearSubtitle}
        compact
      />

      {/* Identitas Administrasi */}
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[9px] border border-slate-800 bg-slate-50 px-2.5 py-1.5">
        <div>
          <strong>Satuan Pendidikan:</strong> {school?.name?.trim() || "-"}
        </div>
        <div>
          <strong>Tahun Ajaran / Semester:</strong> {formatSemesterLabel(activeYear)}
        </div>
        <div>
          <strong>Kelas / Fase:</strong> {formatClassPhaseLabel(activeClass)}
        </div>
        <div>
          <strong>Periode Kalender:</strong> {formatDateId(range.startDate)} –{" "}
          {formatDateId(range.endDate)} ({schoolDaysPerWeek} Hari Sekolah)
        </div>
        <div>
          <strong>Wali Kelas / Guru:</strong> {homeroom.name || "-"}
        </div>
        <div>
          <strong>Kepala Sekolah:</strong>{" "}
          {school?.principal_name?.trim() ? toTitleCase(school.principal_name.trim()) : "-"}
        </div>
      </div>

      {/* Ringkasan KPI Kalender */}
      <div className="print-avoid-break grid grid-cols-4 gap-2 text-center">
        <div className="border border-slate-800 bg-emerald-50/70 px-2 py-1.5">
          <div className="text-[8px] font-semibold uppercase text-slate-600">Hari Efektif</div>
          <div className="text-[13px] font-bold text-slate-950">{summary.effectiveDays} Hari</div>
        </div>
        <div className="border border-slate-800 bg-teal-50/70 px-2 py-1.5">
          <div className="text-[8px] font-semibold uppercase text-slate-600">Minggu Efektif</div>
          <div className="text-[13px] font-bold text-slate-950">
            {summary.effectiveWeeks} Minggu
          </div>
        </div>
        <div className="border border-slate-800 bg-rose-50/70 px-2 py-1.5">
          <div className="text-[8px] font-semibold uppercase text-slate-600">Hari Libur Khusus</div>
          <div className="text-[13px] font-bold text-slate-950">{summary.holidayDays} Hari</div>
        </div>
        <div className="border border-slate-800 bg-slate-50 px-2 py-1.5">
          <div className="text-[8px] font-semibold uppercase text-slate-600">Total Agenda</div>
          <div className="text-[13px] font-bold text-slate-950">{sortedEvents.length} Agenda</div>
        </div>
      </div>

      {/* Rekapitulasi Per Bulan */}
      <div className="space-y-1">
        <h3 className="text-[10px] font-bold uppercase tracking-wide text-slate-900">
          I. Rekapitulasi Hari Efektif Bulanan
        </h3>
        <table className="w-full table-fixed border-collapse border border-slate-800 text-[8.5px]">
          <colgroup>
            <col style={{ width: "6%" }} />
            <col style={{ width: "30%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
          </colgroup>
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-800 px-1.5 py-1 text-center">No</th>
              <th className="border border-slate-800 px-2 py-1 text-left">Bulan</th>
              <th className="border border-slate-800 px-1.5 py-1 text-center">Hari Kalender</th>
              <th className="border border-slate-800 px-1.5 py-1 text-center">Hari Libur</th>
              <th className="border border-slate-800 px-1.5 py-1 text-center bg-emerald-50">
                Hari Efektif
              </th>
              <th className="border border-slate-800 px-1.5 py-1 text-center bg-teal-50">
                Minggu Efektif
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.monthlyBreakdown.map((m, idx) => (
              <tr key={`${m.year}-${m.month}`} className="even:bg-slate-50/70">
                <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                  {idx + 1}
                </td>
                <td className="border border-slate-800 px-2 py-1 font-semibold">{m.label}</td>
                <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                  {m.totalDays}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                  {m.holidayDays}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-center font-mono font-bold">
                  {m.effectiveDays}
                </td>
                <td className="border border-slate-800 px-1.5 py-1 text-center font-mono font-bold">
                  {m.effectiveWeeks}
                </td>
              </tr>
            ))}
            <tr className="bg-slate-100 font-bold">
              <td colSpan={2} className="border border-slate-800 px-2 py-1 text-right">
                Total Semester ({summary.monthlyBreakdown.length} Bulan)
              </td>
              <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                {summary.totalCalendarDays}
              </td>
              <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                {summary.holidayDays}
              </td>
              <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                {summary.effectiveDays}
              </td>
              <td className="border border-slate-800 px-1.5 py-1 text-center font-mono">
                {summary.effectiveWeeks}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Daftar Agenda & Hari Libur Kronologis */}
      <div className="space-y-1">
        <h3 className="text-[10px] font-bold uppercase tracking-wide text-slate-900">
          II. Rincian Agenda Sekolah, Asesmen &amp; Hari Libur
        </h3>
        <table className="w-full table-fixed border-collapse border border-slate-800 text-[8.5px]">
          <colgroup>
            <col style={{ width: "5%" }} />
            <col style={{ width: "20%" }} />
            <col style={{ width: "17%" }} />
            <col style={{ width: "29%" }} />
            <col style={{ width: "11%" }} />
            <col style={{ width: "18%" }} />
          </colgroup>
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-800 px-1 py-1 text-center">No</th>
              <th className="border border-slate-800 px-1.5 py-1 text-left">Tanggal / Rentang</th>
              <th className="border border-slate-800 px-1.5 py-1 text-left">Jenis</th>
              <th className="border border-slate-800 px-1.5 py-1 text-left">
                Nama Kegiatan / Hari Libur
              </th>
              <th className="border border-slate-800 px-1 py-1 text-center">Status</th>
              <th className="border border-slate-800 px-1.5 py-1 text-left">Catatan</th>
            </tr>
          </thead>
          <tbody>
            {sortedEvents.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="border border-slate-800 px-3 py-3 text-center italic text-slate-600"
                >
                  Belum ada agenda/hari libur khusus — perhitungan berdasarkan hari efektif standar (
                  {schoolDaysPerWeek} hari sekolah per minggu).
                </td>
              </tr>
            ) : (
              sortedEvents.map((ev, idx) => {
                const meta = EVENT_TYPE_META[ev.event_type];
                const dateDisplay =
                  ev.end_date && ev.end_date !== ev.event_date
                    ? `${formatDateShortId(ev.event_date)} – ${formatDateShortId(ev.end_date)}`
                    : formatDateShortId(ev.event_date);
                return (
                  <tr key={ev.id || `${ev.event_date}-${idx}`} className="even:bg-slate-50/70 align-top">
                    <td className="border border-slate-800 px-1 py-1 text-center font-mono">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1 font-mono whitespace-nowrap">
                      {dateDisplay}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1 leading-snug break-words">
                      <span className="font-bold">{meta?.shortCode ?? ev.event_type}</span> ·{" "}
                      {meta?.label ?? ev.event_type}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1 font-semibold leading-snug break-words [overflow-wrap:anywhere]">
                      {ev.title}
                    </td>
                    <td className="border border-slate-800 px-1 py-1 text-center font-semibold">
                      {ev.is_effective_day ? "Efektif" : "Libur"}
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1 leading-snug break-words [overflow-wrap:anywhere]">
                      {ev.notes?.trim() || "-"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* RME per Mapel (SLS/UH, STS, SAS, TKA) & Kokurikuler */}
      {subjectRme && subjectRme.rows.length > 0 && (
        <div className="print-avoid-break space-y-1 pt-1">
          <div className="text-[8.5px] font-bold uppercase tracking-wide text-slate-900">
            Rincian Minggu Efektif &amp; JP per Mata Pelajaran (Termasuk SLS/UH, STS, SAS
            {subjectRme.assessmentPlan.tkaMonth ? ", TKA" : ""})
          </div>
          <table className="w-full border-collapse border border-slate-800 text-[7.3px]">
            <thead>
              <tr className="bg-slate-200 text-slate-900">
                <th className="border border-slate-800 px-1.5 py-0.5 text-left">Mata Pelajaran</th>
                <th className="border border-slate-800 px-1 py-0.5 text-center w-16">JP/Minggu</th>
                <th className="border border-slate-800 px-1 py-0.5 text-center w-12">JP Total</th>
                <th className="border border-slate-800 px-1 py-0.5 text-center w-14">SLS/UH</th>
                <th className="border border-slate-800 px-1 py-0.5 text-center w-10">STS</th>
                <th className="border border-slate-800 px-1 py-0.5 text-center w-10">SAS</th>
                {subjectRme.assessmentPlan.tkaMonth && (
                  <th className="border border-slate-800 px-1 py-0.5 text-center w-10">TKA</th>
                )}
                <th className="border border-slate-800 px-1 py-0.5 text-center w-16">JP Materi</th>
              </tr>
            </thead>
            <tbody>
              {subjectRme.rows.map((r) => (
                <tr key={`cal-pdf-rme-${r.subjectId}`} className="even:bg-slate-50/70">
                  <td className="border border-slate-800 px-1.5 py-0.5 font-medium">{r.subjectName}</td>
                  <td className="border border-slate-800 px-1 py-0.5 text-center font-mono">{r.jpPerWeek}</td>
                  <td className="border border-slate-800 px-1 py-0.5 text-center font-mono font-semibold">{r.grossJp}</td>
                  <td className="border border-slate-800 px-1 py-0.5 text-center font-mono">
                    {r.slsJp} ({r.slsCount}×)
                  </td>
                  <td className="border border-slate-800 px-1 py-0.5 text-center font-mono">{r.stsJp}</td>
                  <td className="border border-slate-800 px-1 py-0.5 text-center font-mono">{r.sasJp}</td>
                  {subjectRme.assessmentPlan.tkaMonth && (
                    <td className="border border-slate-800 px-1 py-0.5 text-center font-mono">{r.tkaJp}</td>
                  )}
                  <td className="border border-slate-800 px-1 py-0.5 text-center font-mono font-bold">
                    {r.netMaterialJp}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="rounded border border-slate-400 bg-slate-50 px-2 py-1 text-[7.3px] text-slate-800">
            <strong>Kokurikuler (Jam Khusus):</strong> {subjectRme.kokurikuler.jpPerWeek} JP/minggu ·{" "}
            {subjectRme.kokurikuler.effectiveWeeks} minggu efektif ·{" "}
            <strong>{subjectRme.kokurikuler.jpPerSemester} JP/semester</strong> ({subjectRme.kokurikuler.jpPerYear} JP/tahun).
          </div>
        </div>
      )}

      {/* Legenda & Tanda Tangan Resmi (jika tidak dipecah ke halaman 2) */}
      {!splitRmeSheet ? (
        <div className="print-avoid-break print-signature-block grid grid-cols-12 gap-4 pt-1.5 items-start">
          <div className="col-span-6 border border-slate-400 rounded p-2 bg-slate-50 text-[8px] space-y-1 leading-snug">
            <div className="font-bold text-slate-900">Keterangan Kode Jenis Kalender:</div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
              {Object.entries(EVENT_TYPE_META).map(([code, info]) => (
                <div key={code}>
                  <strong>{info.shortCode}:</strong> {info.label}
                </div>
              ))}
            </div>
            <div className="border-t border-slate-300 pt-1 text-[7.5px] text-slate-700">
              Catatan: Hari non-efektif (Libur Nasional/Semester/Cuti) mengesampingkan hari efektif
              biasa. Akhir pekan tercatat {summary.weekendDays} hari di luar libur khusus.
            </div>
          </div>

          <div className="col-span-6">
            <OfficialSignatureBlock
              school={school}
              activeClass={activeClass}
              session={session}
              printDate={printDate}
              activeYear={activeYear}
            />
          </div>
        </div>
      ) : (
        <div className="text-right text-[7.5px] italic text-slate-500 pt-1">
          Bersambung ke halaman 2 (Rincian Minggu Efektif per Mapel, Kokurikuler &amp; Tanda Tangan)…
        </div>
      )}
    </div>
  );
}

/**
 * Halaman 2 terpisah Kalender Pendidikan:
 * Rincian Minggu Efektif & JP per Mata Pelajaran (SLS/UH, STS, SAS, TKA),
 * Kokurikuler (Jam Khusus), Legenda, & Blok Tanda Tangan Resmi.
 */
export function CalendarRmeAppendixBody({
  school,
  activeYear,
  activeClass,
  session,
  events,
  subjects = [],
  schoolDaysPerWeek = 5,
  printDate,
}: CalendarDocumentBodyProps) {
  const yearForRange: Pick<AcademicYear, "year_label" | "semester" | "start_date" | "end_date"> =
    activeYear ?? {
      year_label: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
      semester: new Date().getMonth() + 1 >= 7 ? 1 : 2,
      start_date: null,
      end_date: null,
    };
  const range = getDefaultSemesterDateRange(yearForRange);
  const summary = computeCalendarDaySummary({
    startDate: range.startDate,
    endDate: range.endDate,
    events,
    schoolDaysPerWeek,
  });
  const subjectRme = buildSubjectRmeBreakdown({
    subjects,
    effectiveWeeks: summary.effectiveWeeks,
    activeYear,
    activeClass,
    calendarEvents: events,
    schoolId: school?.id,
  });

  return (
    <div className="text-slate-900 font-sans space-y-3 text-[9px] leading-snug">
      <div className="border-b-2 border-slate-800 pb-1.5 flex items-baseline justify-between gap-2">
        <div>
          <div className="font-bold text-[11px] uppercase tracking-wide text-slate-900">
            Lampiran — Rincian Minggu Efektif (RME) per Mapel &amp; Kokurikuler
          </div>
          <div className="text-[8px] text-slate-600">
            {school?.name || "-"} · {activeClass ? `Kelas ${activeClass.name}` : "-"} · TA{" "}
            {yearForRange.year_label} Semester {yearForRange.semester} · {summary.effectiveWeeks} minggu efektif ({summary.effectiveDays} hari)
          </div>
        </div>
        <span className="text-[7.5px] font-mono text-slate-500 shrink-0">Hal. 2/2</span>
      </div>

      <table className="w-full border-collapse border border-slate-800 text-[8px]">
        <thead>
          <tr className="bg-slate-200 text-slate-900">
            <th className="border border-slate-800 px-1.5 py-1 text-left">Mata Pelajaran</th>
            <th className="border border-slate-800 px-1 py-1 text-center w-16">JP/Minggu</th>
            <th className="border border-slate-800 px-1 py-1 text-center w-14">JP Total</th>
            <th className="border border-slate-800 px-1 py-1 text-center w-18">SLS/UH</th>
            <th className="border border-slate-800 px-1 py-1 text-center w-12">STS</th>
            <th className="border border-slate-800 px-1 py-1 text-center w-12">SAS</th>
            {subjectRme.assessmentPlan.tkaMonth && (
              <th className="border border-slate-800 px-1 py-1 text-center w-12">TKA</th>
            )}
            <th className="border border-slate-800 px-1 py-1 text-center w-16">JP Materi</th>
          </tr>
        </thead>
        <tbody>
          {subjectRme.rows.map((r) => (
            <tr key={`cal-p2-rme-${r.subjectId}`} className="even:bg-slate-50/70">
              <td className="border border-slate-800 px-1.5 py-1 font-medium">{r.subjectName}</td>
              <td className="border border-slate-800 px-1 py-1 text-center font-mono">{r.jpPerWeek}</td>
              <td className="border border-slate-800 px-1 py-1 text-center font-mono font-semibold">{r.grossJp}</td>
              <td className="border border-slate-800 px-1 py-1 text-center font-mono">
                {r.slsJp} ({r.slsCount}×)
              </td>
              <td className="border border-slate-800 px-1 py-1 text-center font-mono">{r.stsJp}</td>
              <td className="border border-slate-800 px-1 py-1 text-center font-mono">{r.sasJp}</td>
              {subjectRme.assessmentPlan.tkaMonth && (
                <td className="border border-slate-800 px-1 py-1 text-center font-mono">{r.tkaJp}</td>
              )}
              <td className="border border-slate-800 px-1 py-1 text-center font-mono font-bold">
                {r.netMaterialJp}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="rounded border border-slate-400 bg-slate-50 px-2.5 py-1.5 text-[8px] text-slate-800">
        <strong>Kokurikuler (Jam Khusus):</strong> {subjectRme.kokurikuler.jpPerWeek} JP/minggu ·{" "}
        {subjectRme.kokurikuler.effectiveWeeks} minggu efektif ·{" "}
        <strong>{subjectRme.kokurikuler.jpPerSemester} JP/semester</strong> ({subjectRme.kokurikuler.jpPerYear} JP/tahun).{" "}
        {subjectRme.kokurikuler.note}
      </div>

      <div className="print-avoid-break print-signature-block grid grid-cols-12 gap-4 pt-2 items-start">
        <div className="col-span-6 border border-slate-400 rounded p-2 bg-slate-50 text-[8px] space-y-1 leading-snug">
          <div className="font-bold text-slate-900">Keterangan Kode Jenis Kalender:</div>
          <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
            {Object.entries(EVENT_TYPE_META).map(([code, info]) => (
              <div key={code}>
                <strong>{info.shortCode}:</strong> {info.label}
              </div>
            ))}
          </div>
          <div className="border-t border-slate-300 pt-1 text-[7.5px] text-slate-700">
            Akhir pekan tercatat {summary.weekendDays} hari di luar libur khusus.
          </div>
        </div>
        <div className="col-span-6">
          <OfficialSignatureBlock
            school={school}
            activeClass={activeClass}
            session={session}
            printDate={printDate}
            activeYear={activeYear}
          />
        </div>
      </div>
    </div>
  );
}

export function MonthlyAttendanceDocumentBody({
  school,
  activeClass,
  activeYear,
  session,
  year,
  month,
  rows,
  calendarEvents = [],
  schoolDaysPerWeek = 5,
  printDate,
}: MonthlyAttendanceDocumentBodyProps) {
  const daysInMonth = getDaysInMonth(year, month);
  const monthLabel = formatMonthYearLabel(year, month);
  const monthBreakdown = computeMonthlyCalendarBreakdown({
    year,
    month,
    events: calendarEvents,
    schoolDaysPerWeek,
  });
  const homeroom = resolveHomeroomTeacher(activeClass, session);

  const dayColumns = Array.from({ length: daysInMonth }, (_, idx) => {
    const day = idx + 1;
    const isoDate = formatIsoDate(year, month, day);
    const status = resolveCalendarDateStatus(isoDate, calendarEvents, schoolDaysPerWeek);
    const dow = new Date(year, month - 1, day).getDay();
    const isSunday = dow === 0;
    const isCalendarHoliday = status.isHoliday;
    const isNonEffectiveWeekend = status.isWeekend && !status.isEffective;
    return {
      day,
      isoDate,
      isSunday,
      isCalendarHoliday,
      isNonEffectiveWeekend,
    };
  });

  // Hitung proporsi lebar kolom table-fixed agar muat bersih di A4 & F4 Landscape
  const noW = 20;
  const nisW = 54;
  const nameW = 128;
  const dayW = 16;
  const statW = 21;
  const pctW = 34;
  const totalW = noW + nisW + nameW + daysInMonth * dayW + statW * 5 + pctW;
  const colPct = (w: number) => `${((w / totalW) * 100).toFixed(3)}%`;

  const totals = rows.reduce(
    (acc, r) => {
      acc.H += r.total_h;
      acc.S += r.total_s;
      acc.I += r.total_i;
      acc.A += r.total_a;
      acc.T += r.total_t;
      if (r.attendance_percent !== null) {
        acc.pctSum += r.attendance_percent;
        acc.pctCount += 1;
      }
      return acc;
    },
    { H: 0, S: 0, I: 0, A: 0, T: 0, pctSum: 0, pctCount: 0 }
  );

  const avgPercentLabel =
    totals.pctCount > 0 ? `${(totals.pctSum / totals.pctCount).toFixed(1)}%` : "-";

  return (
    <div className="space-y-2 text-slate-900">
      <DocumentSchoolKop
        school={school}
        documentTitle="REKAPITULASI ABSENSI HARIAN PESERTA DIDIK"
        documentSubtitle={`Bulan ${monthLabel} · ${formatSemesterLabel(activeYear)}`}
        compact
      />

      {/* Identitas Administrasi */}
      <div className="grid grid-cols-3 gap-x-4 gap-y-0.5 text-[8.5px] border border-slate-800 bg-slate-50 px-2.5 py-1">
        <div>
          <strong>Satuan Pendidikan:</strong> {school?.name?.trim() || "-"}
        </div>
        <div>
          <strong>Tahun Ajaran / Semester:</strong> {formatSemesterLabel(activeYear)}
        </div>
        <div>
          <strong>Kelas / Fase:</strong> {formatClassPhaseLabel(activeClass)}
        </div>
        <div>
          <strong>Bulan / Periode:</strong> {monthLabel} ({daysInMonth} hari ·{" "}
          {monthBreakdown.effectiveDays} hari efektif)
        </div>
        <div>
          <strong>Wali Kelas:</strong> {homeroom.name || "-"}
        </div>
        <div>
          <strong>Jumlah Peserta Didik:</strong> {rows.length} siswa
        </div>
      </div>

      {/* Matriks Harian 1..31 */}
      <table className="w-full table-fixed border-collapse border border-slate-800 text-[7.5px]">
        <colgroup>
          <col style={{ width: colPct(noW) }} />
          <col style={{ width: colPct(nisW) }} />
          <col style={{ width: colPct(nameW) }} />
          {dayColumns.map((dc) => (
            <col key={dc.day} style={{ width: colPct(dayW) }} />
          ))}
          <col style={{ width: colPct(statW) }} />
          <col style={{ width: colPct(statW) }} />
          <col style={{ width: colPct(statW) }} />
          <col style={{ width: colPct(statW) }} />
          <col style={{ width: colPct(statW) }} />
          <col style={{ width: colPct(pctW) }} />
        </colgroup>
        <thead>
          <tr className="bg-slate-100">
            <th rowSpan={2} className="border border-slate-800 px-0.5 py-1 text-center">
              No
            </th>
            <th rowSpan={2} className="border border-slate-800 px-1 py-1 text-center">
              NISN / NIS
            </th>
            <th rowSpan={2} className="border border-slate-800 px-1.5 py-1 text-left">
              Nama Peserta Didik
            </th>
            <th
              colSpan={daysInMonth}
              className="border border-slate-800 px-1 py-0.5 text-center font-bold"
            >
              Tanggal Bulan {monthLabel}
            </th>
            <th
              colSpan={5}
              className="border border-slate-800 px-1 py-0.5 text-center font-bold bg-[#CCFBF1]"
            >
              Jumlah
            </th>
            <th
              rowSpan={2}
              className="border border-slate-800 px-0.5 py-1 text-center leading-tight bg-emerald-50"
            >
              % Hadir
            </th>
          </tr>
          <tr className="bg-slate-100">
            {dayColumns.map((dc) => {
              const headerTone = dc.isSunday
                ? "bg-rose-100 text-rose-900"
                : dc.isCalendarHoliday
                ? "bg-amber-100 text-amber-900"
                : dc.isNonEffectiveWeekend
                ? "bg-slate-200 text-slate-700"
                : "";
              return (
                <th
                  key={dc.day}
                  className={`border border-slate-800 px-0 py-0.5 text-center font-mono ${headerTone}`}
                >
                  {dc.day}
                </th>
              );
            })}
            <th className="border border-slate-800 px-0 py-0.5 text-center bg-emerald-50">H</th>
            <th className="border border-slate-800 px-0 py-0.5 text-center bg-sky-50">S</th>
            <th className="border border-slate-800 px-0 py-0.5 text-center bg-amber-50">I</th>
            <th className="border border-slate-800 px-0 py-0.5 text-center bg-rose-50">A</th>
            <th className="border border-slate-800 px-0 py-0.5 text-center bg-indigo-50">T</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={3 + daysInMonth + 6}
                className="border border-slate-800 px-3 py-4 text-center italic text-slate-600"
              >
                Belum ada peserta didik aktif terdaftar pada kelas ini.
              </td>
            </tr>
          ) : (
            <>
              {rows.map((r, idx) => (
                <tr key={r.student_enrollment_id} className="even:bg-slate-50/60">
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono">
                    {r.attendance_number ?? idx + 1}
                  </td>
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono truncate">
                    {r.nisn || r.nis || "-"}
                  </td>
                  <td className="border border-slate-800 px-1 py-[2px] font-semibold leading-tight break-words [overflow-wrap:anywhere]">
                    {toTitleCase(r.student_name)}
                  </td>
                  {dayColumns.map((dc) => {
                    const val = r.days[dc.day];
                    const shadeClass = dc.isSunday
                      ? "bg-rose-100/75"
                      : dc.isCalendarHoliday
                      ? "bg-amber-100/75"
                      : dc.isNonEffectiveWeekend
                      ? "bg-slate-200/70"
                      : "";
                    const valTone =
                      val === "A"
                        ? "text-rose-800 font-bold"
                        : val === "S"
                        ? "text-sky-800 font-bold"
                        : val === "I"
                        ? "text-amber-800 font-bold"
                        : val === "T"
                        ? "text-indigo-800 font-bold"
                        : "text-slate-900";
                    return (
                      <td
                        key={dc.day}
                        className={`border border-slate-800 px-0 py-[2px] text-center font-mono ${shadeClass} ${valTone}`}
                      >
                        {val ?? ""}
                      </td>
                    );
                  })}
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono font-bold bg-emerald-50/60">
                    {r.total_h}
                  </td>
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono font-semibold">
                    {r.total_s}
                  </td>
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono font-semibold">
                    {r.total_i}
                  </td>
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono font-semibold text-rose-800">
                    {r.total_a}
                  </td>
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono font-semibold">
                    {r.total_t}
                  </td>
                  <td className="border border-slate-800 px-0.5 py-[2px] text-center font-mono font-bold bg-emerald-50/70">
                    {r.attendance_percent !== null ? `${r.attendance_percent.toFixed(1)}%` : "-"}
                  </td>
                </tr>
              ))}
              <tr className="bg-slate-100 font-bold print-avoid-break">
                <td colSpan={3} className="border border-slate-800 px-1.5 py-1 text-right">
                  Total / Rata-rata Kelas
                </td>
                {dayColumns.map((dc) => {
                  const shadeClass = dc.isSunday
                    ? "bg-rose-100/75"
                    : dc.isCalendarHoliday
                    ? "bg-amber-100/75"
                    : dc.isNonEffectiveWeekend
                    ? "bg-slate-200/70"
                    : "";
                  return (
                    <td
                      key={dc.day}
                      className={`border border-slate-800 px-0 py-1 text-center ${shadeClass}`}
                    />
                  );
                })}
                <td className="border border-slate-800 px-0.5 py-1 text-center font-mono bg-emerald-50">
                  {totals.H}
                </td>
                <td className="border border-slate-800 px-0.5 py-1 text-center font-mono">
                  {totals.S}
                </td>
                <td className="border border-slate-800 px-0.5 py-1 text-center font-mono">
                  {totals.I}
                </td>
                <td className="border border-slate-800 px-0.5 py-1 text-center font-mono text-rose-800">
                  {totals.A}
                </td>
                <td className="border border-slate-800 px-0.5 py-1 text-center font-mono">
                  {totals.T}
                </td>
                <td className="border border-slate-800 px-0.5 py-1 text-center font-mono bg-emerald-50">
                  {avgPercentLabel}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>

      {/* Legenda & Tanda Tangan Resmi */}
      <div className="print-avoid-break print-signature-block grid grid-cols-12 gap-4 pt-1 items-start">
        <div className="col-span-7 border border-slate-400 rounded p-2 bg-slate-50 text-[8px] space-y-1 leading-snug">
          <div className="font-bold text-slate-900">Keterangan Status &amp; Penanda Kalender:</div>
          <div>
            <strong>H</strong> = Hadir · <strong>S</strong> = Sakit · <strong>I</strong> = Izin ·{" "}
            <strong>A</strong> = Alpa / Tanpa Keterangan · <strong>T</strong> = Terlambat
          </div>
          <div>
            <strong>Penanda Warna Tanggal:</strong> Merah muda = Hari Minggu · Kuning = Libur
            Kalender Pendidikan · Abu-abu = Akhir Pekan non-efektif
          </div>
          <div>
            <strong>Rumus % Hadir:</strong> ((H + T) / Jumlah Hari Tercatat) × 100%
          </div>
        </div>

        <div className="col-span-5">
          <OfficialSignatureBlock
            school={school}
            activeClass={activeClass}
            session={session}
            printDate={printDate}
            activeYear={activeYear}
            compact
          />
        </div>
      </div>
    </div>
  );
}
