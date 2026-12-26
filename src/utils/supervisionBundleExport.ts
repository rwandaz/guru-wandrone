import JSZip from "jszip";
import { listAtpItems } from "../api/atpApi";
import { listLessonSchedules, listStudentAnecdotes, listTeachingJournals } from "../api/fase3Api";
import { getMonthlyAttendanceRecap, listAcademicCalendarEvents } from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import type { AcademicYear, ClassGroup, School } from "../types";
import { formatMonthYearLabel } from "./academicCalendar";
import { buildAtpExcelBuffer, buildProtaPromesExcelBuffer } from "./atpExport";
import { buildTpRubric } from "./atpRubric";
import { formatDateShortId } from "./dateFormat";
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

async function buildStudentListExcelBuffer(params: {
  school: School | null;
  activeYear: AcademicYear;
  activeClass: ClassGroup;
}): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const students = await webApi.listStudents(params.activeYear.id, params.activeClass.id);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Daftar_Peserta_Didik", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });
  ws.mergeCells(1, 1, 1, 9);
  ws.getCell(1, 1).value = `DAFTAR PESERTA DIDIK — KELAS ${params.activeClass.name}`;
  ws.getCell(1, 1).font = { bold: true, size: 13 };
  ws.getCell(1, 1).alignment = { horizontal: "center" };
  ws.mergeCells(2, 1, 2, 9);
  ws.getCell(2, 1).value = `${params.school?.name || "-"} · TA ${params.activeYear.year_label} Semester ${params.activeYear.semester}`;
  ws.getCell(2, 1).alignment = { horizontal: "center" };

  const header = ws.addRow(["No", "NIS", "NISN", "Nama Lengkap", "L/P", "TTL", "Agama", "Orang Tua", "No. HP / Status"]);
  header.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E3F82" } };
    c.alignment = { horizontal: "center", vertical: "middle" };
  });

  const sorted = [...students].sort(
    (a, b) =>
      (a.attendance_number ?? 999) - (b.attendance_number ?? 999) ||
      a.full_name.localeCompare(b.full_name, "id")
  );
  sorted.forEach((s, idx) => {
    const ttl = [s.birth_place || "", s.birth_date ? formatDateShortId(s.birth_date) : ""].filter(Boolean).join(", ");
    const ortu = [s.father_name ? `A: ${s.father_name}` : "", s.mother_name ? `I: ${s.mother_name}` : ""].filter(Boolean).join(" / ");
    ws.addRow([
      s.attendance_number ?? idx + 1,
      s.nis || "-",
      s.nisn || "-",
      s.full_name,
      s.gender,
      ttl || "-",
      s.religion || "-",
      ortu || "-",
      `${s.guardian_phone || "-"} (${s.status || "AKTIF"})`,
    ]);
  });

  [6, 12, 15, 30, 6, 26, 12, 28, 22].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

async function buildKktpSummaryExcelBuffer(params: {
  subjectName: string;
  items: Awaited<ReturnType<typeof listAtpItems>>["items"];
}): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("KKTP_Rubrik", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });
  const header = ws.addRow([
    "Kode TP",
    "Tujuan Pembelajaran",
    "Dimensi Profil Lulusan",
    "Baru Berkembang (0–40%)",
    "Layak (41–65%)",
    "Cakap (66–85%)",
    "Mahir (86–100%)",
  ]);
  header.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E3F82" } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  params.items.forEach((it) => {
    const r = buildTpRubric(it, params.subjectName);
    const row = ws.addRow([
      it.tp_code,
      it.description,
      r.dimensions.join(", "),
      r.levels.baruBerkembang,
      r.levels.layak,
      r.levels.cakap,
      r.levels.mahir,
    ]);
    row.eachCell((c) => {
      c.alignment = { vertical: "top", wrapText: true };
    });
  });
  [12, 34, 24, 28, 28, 28, 28].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/**
 * Bundel ZIP arsip administrasi supervisi semester (1 klik di Pusat Download).
 * Meliputi Kalender+RME Mapel/Kokurikuler, Jadwal, ATP, Prota/Promes, KKTP,
 * Absensi Bulanan, Jurnal Mengajar, Catatan Siswa, dan Daftar Peserta Didik.
 */
export async function downloadSupervisionZipBundle(params: {
  school: School | null;
  activeYear: AcademicYear;
  activeClass: ClassGroup;
}): Promise<{ fileName: string; fileCount: number; warnings: string[] }> {
  const { school, activeYear, activeClass } = params;
  const zip = new JSZip();
  const schoolDaysPerWeek = getSchoolDaysPerWeek(school?.id);
  const warnings: string[] = [];
  let fileCount = 0;

  let calendarEvents = [] as Awaited<ReturnType<typeof listAcademicCalendarEvents>>["events"];
  let subjects = [] as Awaited<ReturnType<typeof webApi.listSubjects>>;

  try {
    subjects = (await webApi.listSubjects()).filter((s) => s.is_active);
  } catch (e) {
    warnings.push(`Daftar mapel gagal dimuat: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 01 Kalender Pendidikan + RME Mapel & Kokurikuler
  try {
    const cal = await listAcademicCalendarEvents(activeYear.id);
    calendarEvents = cal.events;
    const buf = await buildKalenderPendidikanExcelBuffer({
      school,
      activeYear,
      activeClass,
      events: cal.events,
      subjects,
      schoolDaysPerWeek,
    });
    zip.file("01_Kalender_Pendidikan_dan_RME.xlsx", buf);
    fileCount += 1;
  } catch (e) {
    warnings.push(`Kalender Pendidikan gagal disertakan: ${e instanceof Error ? e.message : String(e)}`);
  }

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
  } catch (e) {
    warnings.push(`Jadwal Pelajaran gagal disertakan: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 03 ATP, 04 Prota/Promes, & 05 KKTP Rubrik per mapel aktif
  for (const sub of subjects) {
    try {
      const res = await listAtpItems({
        academicYearId: activeYear.id,
        subjectId: sub.id,
        gradeLevelId: activeClass.grade_level_id,
      });
      const safe = sub.name.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 32);
      const realAtps = res.atpRows ?? [];
      if (realAtps.length > 0) {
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
          calendarEvents,
        });
        zip.file(`04_Prota_Promes/${safe}.xlsx`, protaBuf);
        fileCount += 1;
      }

      const tpList = res.items ?? [];
      if (tpList.length > 0) {
        const kktpBuf = await buildKktpSummaryExcelBuffer({
          subjectName: sub.name,
          items: tpList,
        });
        zip.file(`05_KKTP_Rubrik/${safe}.xlsx`, kktpBuf);
        fileCount += 1;
      }
    } catch (e) {
      warnings.push(`Data mapel ${sub.name} gagal disertakan: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 06 Rekap Absensi Bulanan (bulan berjalan)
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
    zip.file(`06_Rekap_Absensi_${monthSlug}.xlsx`, buf);
    fileCount += 1;
  } catch (e) {
    warnings.push(`Rekap Absensi gagal disertakan: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 07 Jurnal Mengajar
  try {
    const jrn = await listTeachingJournals(activeYear.id, activeClass.id);
    const buf = await buildJurnalExcelBuffer({
      school,
      activeYear,
      activeClass,
      items: jrn.items,
    });
    zip.file("07_Jurnal_Mengajar.xlsx", buf);
    fileCount += 1;
  } catch (e) {
    warnings.push(`Jurnal Mengajar gagal disertakan: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 08 Catatan Siswa
  try {
    const notes = await listStudentAnecdotes(activeYear.id, activeClass.id);
    const buf = await buildCatatanSiswaExcelBuffer({
      school,
      activeYear,
      activeClass,
      items: notes.items,
    });
    zip.file("08_Catatan_Siswa.xlsx", buf);
    fileCount += 1;
  } catch (e) {
    warnings.push(`Catatan Siswa gagal disertakan: ${e instanceof Error ? e.message : String(e)}`);
  }

  // 09 Daftar Peserta Didik
  try {
    const stuBuf = await buildStudentListExcelBuffer({ school, activeYear, activeClass });
    zip.file("09_Daftar_Peserta_Didik.xlsx", stuBuf);
    fileCount += 1;
  } catch (e) {
    warnings.push(`Daftar Peserta Didik gagal disertakan: ${e instanceof Error ? e.message : String(e)}`);
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const safeYear = activeYear.year_label.replace(/[^0-9]+/g, "-");
  const safeClass = activeClass.name.replace(/[^a-zA-Z0-9]+/g, "_");
  const fileName = `Paket_Supervisi_${safeClass}_TA_${safeYear}_Smt${activeYear.semester}.zip`;
  triggerBlobDownload(blob, fileName);
  return { fileName, fileCount, warnings };
}
