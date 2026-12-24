import JSZip from "jszip";
import { listAtpItems } from "../api/atpApi";
import { listLessonSchedules, listStudentAnecdotes, listTeachingJournals } from "../api/fase3Api";
import { listAcademicCalendarEvents } from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import type { AcademicYear, ClassGroup, School } from "../types";
import { buildAtpExcelBuffer, buildProtaPromesExcelBuffer } from "./atpExport";
import { triggerBlobDownload } from "./eraporZipExport";
import {
  buildCatatanSiswaExcelBuffer,
  buildJadwalExcelBuffer,
  buildJurnalExcelBuffer,
} from "./fase3Export";
import { buildKalenderPendidikanExcelBuffer } from "./portalExport";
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

  // 01 Kalender Pendidikan
  try {
    const cal = await listAcademicCalendarEvents(activeYear.id);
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
      if (res.items.length === 0) continue;
      const safe = sub.name.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 32);
      const atpBuf = await buildAtpExcelBuffer({
        school,
        activeYear,
        activeClass,
        subjectName: sub.name,
        items: res.items,
      });
      zip.file(`03_ATP_Rubrik/${safe}.xlsx`, atpBuf);
      fileCount += 1;

      const protaBuf = await buildProtaPromesExcelBuffer({
        school,
        activeYear,
        activeClass,
        subjectName: sub.name,
        items: res.items,
      });
      zip.file(`04_Prota_Promes/${safe}.xlsx`, protaBuf);
      fileCount += 1;
    }
  } catch {}

  // 05 Jurnal Mengajar
  try {
    const jrn = await listTeachingJournals(activeYear.id, activeClass.id);
    const buf = await buildJurnalExcelBuffer({
      school,
      activeYear,
      activeClass,
      items: jrn.items,
    });
    zip.file("05_Jurnal_Mengajar.xlsx", buf);
    fileCount += 1;
  } catch {}

  // 06 Catatan Siswa
  try {
    const notes = await listStudentAnecdotes(activeYear.id, activeClass.id);
    const buf = await buildCatatanSiswaExcelBuffer({
      school,
      activeYear,
      activeClass,
      items: notes.items,
    });
    zip.file("06_Catatan_Siswa.xlsx", buf);
    fileCount += 1;
  } catch {}

  const blob = await zip.generateAsync({ type: "blob" });
  const safeYear = activeYear.year_label.replace(/[^0-9]+/g, "-");
  const safeClass = activeClass.name.replace(/[^a-zA-Z0-9]+/g, "_");
  const fileName = `Paket_Supervisi_${safeClass}_TA_${safeYear}_Smt${activeYear.semester}.zip`;
  triggerBlobDownload(blob, fileName);
  return { fileName, fileCount };
}
