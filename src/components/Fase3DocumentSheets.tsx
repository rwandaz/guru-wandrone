import type {
  AcademicYear,
  ClassGroup,
  LessonScheduleItem,
  School,
  StudentAnecdoteNote,
  TeachingJournalItem,
  UserSession,
} from "../types";
import {
  ANECDOTE_CATEGORY_META,
  ANECDOTE_SENTIMENT_LABELS,
  DAY_LABELS,
} from "../api/fase3Api";
import { formatDateId, formatDateShortId } from "../utils/dateFormat";
import { getActiveDaysArray } from "../utils/schoolWeekPreference";
import { resolveSchoolReportPlace, toTitleCase } from "../utils/textFormat";
import { DocumentSchoolKop } from "./A4DocumentShell";

function formatSemesterLabel(year?: AcademicYear | null): string {
  if (!year) return "-";
  const smtText = year.semester === 1 ? "Ganjil" : year.semester === 2 ? "Genap" : String(year.semester);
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

export function ScheduleDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  items,
  schoolDaysPerWeek = 5,
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  items: LessonScheduleItem[];
  schoolDaysPerWeek?: 5 | 6;
  printDate?: string | Date | null;
}) {
  const days = getActiveDaysArray(schoolDaysPerWeek);
  const slots = Array.from(new Set(items.map((x) => x.lesson_slot))).sort((a, b) => a - b);
  const slotList = slots.length > 0 ? slots : [1, 2, 3, 4, 5, 6];
  const map = new Map<string, LessonScheduleItem>();
  items.forEach((it) => map.set(`${it.day_of_week}-${it.lesson_slot}`, it));
  const totalJp = items
    .filter((x) => (x.slot_kind ?? "PELAJARAN") === "PELAJARAN")
    .reduce((s, x) => s + (x.jp_count || 1), 0);
  const lessonSessionCount = items.filter(
    (x) => (x.slot_kind ?? "PELAJARAN") === "PELAJARAN"
  ).length;

  return (
    <div className="text-slate-900 font-sans space-y-3 text-[9px]">
      <DocumentSchoolKop
        school={school}
        documentTitle={`JADWAL PELAJARAN KELAS ${activeClass?.name ?? "-"}`}
        documentSubtitle={formatSemesterLabel(activeYear)}
      />

      <table className="w-full border-collapse border border-slate-700 text-[8.2px]">
        <thead>
          <tr className="bg-slate-200">
            <th className="border border-slate-700 px-1 py-1.5 w-12 text-center">Jam</th>
            {days.map((d) => (
              <th key={d} className="border border-slate-700 px-1.5 py-1.5 text-center">
                {DAY_LABELS[d]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slotList.map((slot) => (
            <tr key={slot} className="print-avoid-break">
              <td className="border border-slate-700 px-1 py-2 text-center font-mono font-bold bg-slate-50">
                {slot}
              </td>
              {days.map((d) => {
                const hit = map.get(`${d}-${slot}`);
                return (
                  <td key={d} className="border border-slate-700 px-1.5 py-1.5 text-center">
                    {hit ? (
                      <>
                        <div className="font-bold">{hit.subject_name || "-"}</div>
                        {(hit.start_time || hit.end_time) && (
                          <div className="text-[7.2px] text-slate-600 font-mono">
                            {hit.start_time || ""}–{hit.end_time || ""}
                          </div>
                        )}
                      </>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="text-[8px] text-slate-700">
        <strong>Total Alokasi Pelajaran:</strong> {totalJp} JP / minggu ({lessonSessionCount} sesi
        pembelajaran).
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

export function JournalDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  items,
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  items: TeachingJournalItem[];
  printDate?: string | Date | null;
}) {
  return (
    <div className="text-slate-900 font-sans space-y-3 text-[9px]">
      <DocumentSchoolKop
        school={school}
        documentTitle={`JURNAL MENGAJAR HARIAN — KELAS ${activeClass?.name ?? "-"}`}
        documentSubtitle={formatSemesterLabel(activeYear)}
      />

      <table className="w-full border-collapse border border-slate-700 text-[8px]">
        <thead>
          <tr className="bg-slate-200">
            <th className="border border-slate-700 px-1 py-1 w-7 text-center">No</th>
            <th className="border border-slate-700 px-1 py-1 w-16 text-center">Tanggal</th>
            <th className="border border-slate-700 px-1 py-1 w-10 text-center">Jam</th>
            <th className="border border-slate-700 px-1.5 py-1 w-24 text-left">Mapel / TP</th>
            <th className="border border-slate-700 px-1.5 py-1 text-left">Topik &amp; Kegiatan</th>
            <th className="border border-slate-700 px-1.5 py-1 w-36 text-left">
              Refleksi / Tindak Lanjut
            </th>
            <th className="border border-slate-700 px-1 py-1 w-20 text-center">Presensi</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={7} className="border border-slate-700 px-2 py-4 text-center text-slate-500">
                Belum ada catatan jurnal mengajar.
              </td>
            </tr>
          ) : (
            items.map((it, idx) => (
              <tr key={it.id} className="print-avoid-break">
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {idx + 1}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {formatDateShortId(it.journal_date)}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {it.lesson_hours || "-"}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 align-top">
                  <div className="font-bold">{it.subject_name || "-"}</div>
                  {it.tp_code && <div className="font-mono text-[7.2px]">{it.tp_code}</div>}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 align-top">
                  <div className="font-semibold">{it.topic}</div>
                  {it.activities_summary && (
                    <div className="text-[7.4px] text-slate-600 mt-0.5">{it.activities_summary}</div>
                  )}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 align-top text-[7.5px]">
                  {[it.reflection, it.follow_up].filter(Boolean).join(" · ") || "-"}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono text-[7.3px]">
                  {it.attendance_snapshot
                    ? `H:${it.attendance_snapshot.H} S:${it.attendance_snapshot.S} I:${it.attendance_snapshot.I} A:${it.attendance_snapshot.A}`
                    : "-"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="text-[8px] text-slate-700">
        <strong>Total Pertemuan Tercatat:</strong> {items.length} jurnal.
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

export function StudentNotesDocumentBody({
  school,
  activeYear,
  activeClass,
  session,
  items,
  printDate,
}: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  items: StudentAnecdoteNote[];
  printDate?: string | Date | null;
}) {
  return (
    <div className="text-slate-900 font-sans space-y-3 text-[9px]">
      <DocumentSchoolKop
        school={school}
        documentTitle={`CATATAN PERKEMBANGAN & ANEKDOT SISWA — KELAS ${activeClass?.name ?? "-"}`}
        documentSubtitle={formatSemesterLabel(activeYear)}
      />

      <table className="w-full border-collapse border border-slate-700 text-[8px]">
        <thead>
          <tr className="bg-slate-200">
            <th className="border border-slate-700 px-1 py-1 w-7 text-center">No</th>
            <th className="border border-slate-700 px-1 py-1 w-16 text-center">Tanggal</th>
            <th className="border border-slate-700 px-1.5 py-1 w-28 text-left">Nama Siswa</th>
            <th className="border border-slate-700 px-1 py-1 w-20 text-center">Kategori</th>
            <th className="border border-slate-700 px-1.5 py-1 text-left">
              Catatan Perkembangan / Anekdot
            </th>
            <th className="border border-slate-700 px-1.5 py-1 w-32 text-left">Tindak Lanjut</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td colSpan={6} className="border border-slate-700 px-2 py-4 text-center text-slate-500">
                Belum ada catatan perkembangan siswa.
              </td>
            </tr>
          ) : (
            items.map((it, idx) => (
              <tr key={it.id} className="print-avoid-break">
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {idx + 1}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center font-mono">
                  {formatDateShortId(it.note_date)}
                </td>
                <td className="border border-slate-700 px-1.5 py-1 font-semibold">
                  {it.student_name || "-"}
                </td>
                <td className="border border-slate-700 px-1 py-1 text-center">
                  <div>{ANECDOTE_CATEGORY_META[it.category]?.label ?? it.category}</div>
                  <div className="text-[7px] text-slate-600">
                    {ANECDOTE_SENTIMENT_LABELS[it.sentiment] ?? it.sentiment}
                  </div>
                </td>
                <td className="border border-slate-700 px-1.5 py-1">{it.content}</td>
                <td className="border border-slate-700 px-1.5 py-1 text-[7.5px]">
                  {it.follow_up || "-"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="text-[8px] text-slate-700">
        <strong>Total Catatan Tercatat:</strong> {items.length} anekdot.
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
