import JSZip from "jszip";
import { listAtpItems } from "../api/atpApi";
import { listLessonSchedules, listStudentAnecdotes, listTeachingJournals } from "../api/fase3Api";
import { getMonthlyAttendanceRecap, listAcademicCalendarEvents } from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import type { AcademicYear, ClassGroup, School } from "../types";
import { formatMonthYearLabel } from "./academicCalendar";
import { buildAtpExcelBuffer, buildProtaPromesExcelBuffer } from "./atpExport";
import { triggerBlobDownload } from "./eraporZipExport";
import {
  buildCatatanSiswaExcelBuffer,
  buildJadwalExcelBuffer,
  buildJurnalExcelBuffer,
} from "./fase3Export";
import {
  buildKalenderPendidikanExcelBuffer,
  buildRekapAbsensiBulananExcelBuffer,
} from "./portalExport";
import { getSchoolDaysPerWeek } from "./schoolWeekPreference";

/**
 * #13 Bundel ZIP arsip administrasi supervisi semester (1 klik di Pusat Download).
 */
export async function downloadSupervisionZipBundle(params: {
  school: School | null;
  activeYear: AcademicYear;
  activeClass: ClassGroup;
}): Promise<{ fileName: string; fileCount: number }> {
  const { school, activeYear, activeClass } = params;
  const zip = new JSZip();
  const schoolDaysPerWeek = getSchoolDaysPerWeek(school?.id);
  let fileCount = 0;

  let calendarEvents = [] as Awaited<ReturnType<typeof listAcademicCalendarEvents>>["events"];

  // 01 Kalender Pendidikan
  try {
    const cal = await listAcademicCalendarEvents(activeYear.id);
    calendarEvents = cal.events;
    const buf = await buildKalenderPendidikanExcelBuffer({
      school,
      activeYear,
      activeClass,
      events: cal.events,
      schoolDaysPerWeek,
    });
    zip.file("01_Kalender_Pendidikan.xlsx", buf);
    fileCount += 1;
  } catch {}

  // 02 Jadwal Pelajaran
  try {
    const sched = await listLessonSchedules(activeYear.id, activeClass.id);
    const buf = await buildJadwalExcelBuffer({
      school,
      activeYear,
      activeClass,
      items: sched.items,
      schoolDaysPerWeek,
    });
    zip.file("02_Jadwal_Pelajaran.xlsx", buf);
    fileCount += 1;
  } catch {}

  // 03 & 04 ATP + Prota/Promes per active subject
  try {
    const subjects = (await webApi.listSubjects()).filter((s) => s.is_active);
    for (const sub of subjects) {
      const res = await listAtpItems({
        academicYearId: activeYear.id,
        subjectId: sub.id,
        gradeLevelId: activeClass.grade_level_id,
      });
      const realAtps = res.atpRows ?? [];
      if (realAtps.length === 0) continue;
      const safe = sub.name.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 32);
      const atpBuf = await buildAtpExcelBuffer({
        school,
        activeYear,
        activeClass,
        subjectName: sub.name,
        items: realAtps,
      });
      zip.file(`03_ATP_Rubrik/${safe}.xlsx`, atpBuf);
      fileCount += 1;

      const protaBuf = await buildProtaPromesExcelBuffer({
        school,
        activeYear,
        activeClass,
        subjectName: sub.name,
        items: realAtps,
      });
      zip.file(`04_Prota_Promes/${safe}.xlsx`, protaBuf);
      fileCount += 1;
    }
  } catch {}

  // 05 Rekap Absensi Bulanan (bulan berjalan)
  try {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const recap = await getMonthlyAttendanceRecap({
      academicYearId: activeYear.id,
      classGroupId: activeClass.id,
      year,
      month,
    });
    const buf = await buildRekapAbsensiBulananExcelBuffer({
      school,
      activeClass,
      activeYear,
      year,
      month,
      rows: recap.rows,
      calendarEvents,
      schoolDaysPerWeek,
    });
    const monthSlug = formatMonthYearLabel(year, month).replace(/[^a-zA-Z0-9]+/g, "_");
    zip.file(`05_Rekap_Absensi_${monthSlug}.xlsx`, buf);
    fileCount += 1;
  } catch {}

  // 06 Jurnal Mengajar
  try {
    const jrn = await listTeachingJournals(activeYear.id, activeClass.id);
    const buf = await buildJurnalExcelBuffer({
      school,
      activeYear,
      activeClass,
      items: jrn.items,
    });
    zip.file("06_Jurnal_Mengajar.xlsx", buf);
    fileCount += 1;
  } catch {}

  // 07 Catatan Siswa
  try {
    const notes = await listStudentAnecdotes(activeYear.id, activeClass.id);
    const buf = await buildCatatanSiswaExcelBuffer({
      school,
      activeYear,
      activeClass,
      items: notes.items,
    });
    zip.file("07_Catatan_Siswa.xlsx", buf);
    fileCount += 1;
  } catch {}

  const blob = await zip.generateAsync({ type: "blob" });
  const safeYear = activeYear.year_label.replace(/[^0-9]+/g, "-");
  const safeClass = activeClass.name.replace(/[^a-zA-Z0-9]+/g, "_");
  const fileName = `Paket_Supervisi_${safeClass}_TA_${safeYear}_Smt${activeYear.semester}.zip`;
  triggerBlobDownload(blob, fileName);
  return { fileName, fileCount };
}
