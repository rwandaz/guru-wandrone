import ExcelJS from "exceljs";
import type {
  AcademicYear,
  ClassGroup,
  LessonScheduleItem,
  School,
  StudentAnecdoteNote,
  TeachingJournalItem,
} from "../types";
import {
  ANECDOTE_CATEGORY_META,
  ANECDOTE_SENTIMENT_LABELS,
  DAY_LABELS,
} from "../api/fase3Api";
import { getActiveDaysArray } from "./schoolWeekPreference";
import { formatDateShortId } from "./dateFormat";

const DARK_INK = "FF0A0E16";
const LIGHT_MIST = "FFF3F5F8";
const TEAL_SOFT = "FFCCFBF1";
const BORDER = "FFD6DCE5";

function borderize(cell: ExcelJS.Cell) {
  cell.border = {
    top: { style: "thin", color: { argb: BORDER } },
    left: { style: "thin", color: { argb: BORDER } },
    bottom: { style: "thin", color: { argb: BORDER } },
    right: { style: "thin", color: { argb: BORDER } },
  };
}

function addTitleBlock(
  ws: ExcelJS.Worksheet,
  cols: number,
  title: string,
  subtitle: string
) {
  ws.mergeCells(1, 1, 1, cols);
  ws.getCell(1, 1).value = title;
  ws.getCell(1, 1).font = { name: "Arial", size: 13, bold: true, color: { argb: DARK_INK } };
  ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 24;

  ws.mergeCells(2, 1, 2, cols);
  ws.getCell(2, 1).value = subtitle;
  ws.getCell(2, 1).font = { name: "Arial", size: 10, color: { argb: "FF3A4657" } };
  ws.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 18;
}

export async function buildJadwalExcelBuffer(params: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  items: LessonScheduleItem[];
  schoolDaysPerWeek?: 5 | 6;
}): Promise<ArrayBuffer> {
  const { school, activeYear, activeClass, items, schoolDaysPerWeek = 5 } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Manajemen Guru Kelas by WanDrone APP";
  const ws = wb.addWorksheet("Jadwal_Pelajaran", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  const days = getActiveDaysArray(schoolDaysPerWeek);
  const slots = Array.from(new Set(items.map((x) => x.lesson_slot))).sort((a, b) => a - b);
  const slotList = slots.length > 0 ? slots : [1, 2, 3, 4, 5, 6];

  addTitleBlock(
    ws,
    1 + days.length,
    `JADWAL PELAJARAN — KELAS ${activeClass?.name ?? "-"}`,
    `${school?.name ?? "Sekolah Dasar"} | TA ${activeYear?.year_label ?? "-"} Semester ${
      activeYear?.semester ?? "-"
    }`
  );

  const hr = ws.getRow(4);
  hr.values = ["Jam Ke-", ...days.map((d) => DAY_LABELS[d])];
  hr.height = 24;
  hr.eachCell((c) => {
    c.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK_INK } };
    c.alignment = { horizontal: "center", vertical: "middle" };
    borderize(c);
  });

  const cellMap = new Map<string, LessonScheduleItem>();
  items.forEach((it) => cellMap.set(`${it.day_of_week}-${it.lesson_slot}`, it));

  slotList.forEach((slot, idx) => {
    const row = ws.addRow([
      slot,
      ...days.map((d) => {
        const hit = cellMap.get(`${d}-${slot}`);
        if (!hit) return "";
        const time = hit.start_time && hit.end_time ? `\n(${hit.start_time}-${hit.end_time})` : "";
        return `${hit.subject_name ?? "-"}${time}`;
      }),
    ]);
    row.height = 30;
    row.eachCell((c, col) => {
      c.font = { name: "Arial", size: 9.5, bold: col === 1 };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      if (col > 1 && c.value) {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_SOFT } };
      } else if (idx % 2 === 1) {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_MIST } };
      }
      borderize(c);
    });
  });

  [10, 22, 22, 22, 22, 22, 22].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function buildJurnalExcelBuffer(params: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  items: TeachingJournalItem[];
}): Promise<ArrayBuffer> {
  const { school, activeYear, activeClass, items } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Guru WanDrone";
  const ws = wb.addWorksheet("Jurnal_Mengajar", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  const headers = [
    "No",
    "Tanggal",
    "Jam Ke-",
    "Mata Pelajaran",
    "TP",
    "Topik / Materi",
    "Kegiatan Pembelajaran",
    "Refleksi & Tindak Lanjut",
    "Presensi (H/S/I/A/T)",
  ];
  addTitleBlock(
    ws,
    headers.length,
    `JURNAL MENGAJAR HARIAN — KELAS ${activeClass?.name ?? "-"}`,
    `${school?.name ?? "Sekolah Dasar"} | TA ${activeYear?.year_label ?? "-"} Semester ${
      activeYear?.semester ?? "-"
    }`
  );

  const hr = ws.getRow(4);
  hr.values = headers;
  hr.height = 26;
  hr.eachCell((c) => {
    c.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK_INK } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    borderize(c);
  });

  items.forEach((it, idx) => {
    const snap = it.attendance_snapshot
      ? `H:${it.attendance_snapshot.H} S:${it.attendance_snapshot.S} I:${it.attendance_snapshot.I} A:${it.attendance_snapshot.A} T:${it.attendance_snapshot.T}`
      : "-";
    const r = ws.addRow([
      idx + 1,
      formatDateShortId(it.journal_date),
      it.lesson_hours ?? "-",
      it.subject_name ?? "-",
      it.tp_code ?? "-",
      it.topic,
      it.activities_summary ?? "",
      [it.reflection, it.follow_up].filter(Boolean).join(" | "),
      snap,
    ]);
    r.eachCell((c, col) => {
      c.font = { name: "Arial", size: 9.5 };
      c.alignment = {
        horizontal: [1, 2, 3, 5, 9].includes(col) ? "center" : "left",
        vertical: "top",
        wrapText: true,
      };
      if (idx % 2 === 1) {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_MIST } };
      }
      borderize(c);
    });
  });

  [6, 13, 10, 20, 12, 28, 34, 30, 20].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function buildCatatanSiswaExcelBuffer(params: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  items: StudentAnecdoteNote[];
}): Promise<ArrayBuffer> {
  const { school, activeYear, activeClass, items } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Guru WanDrone";
  const ws = wb.addWorksheet("Catatan_Siswa", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  const headers = [
    "No",
    "Tanggal",
    "Nama Siswa",
    "Kategori",
    "Sifat",
    "Catatan Perkembangan / Anekdot",
    "Tindak Lanjut",
  ];
  addTitleBlock(
    ws,
    headers.length,
    `CATATAN PERKEMBANGAN & ANEKDOT SISWA — KELAS ${activeClass?.name ?? "-"}`,
    `${school?.name ?? "Sekolah Dasar"} | TA ${activeYear?.year_label ?? "-"} Semester ${
      activeYear?.semester ?? "-"
    }`
  );

  const hr = ws.getRow(4);
  hr.values = headers;
  hr.height = 26;
  hr.eachCell((c) => {
    c.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK_INK } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    borderize(c);
  });

  items.forEach((it, idx) => {
    const r = ws.addRow([
      idx + 1,
      formatDateShortId(it.note_date),
      it.student_name ?? "-",
      ANECDOTE_CATEGORY_META[it.category]?.label ?? it.category,
      ANECDOTE_SENTIMENT_LABELS[it.sentiment] ?? it.sentiment,
      it.content,
      it.follow_up ?? "",
    ]);
    r.eachCell((c, col) => {
      c.font = { name: "Arial", size: 9.5 };
      c.alignment = {
        horizontal: [1, 2, 4, 5].includes(col) ? "center" : "left",
        vertical: "top",
        wrapText: true,
      };
      if (idx % 2 === 1) {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_MIST } };
      }
      borderize(c);
    });
  });

  [6, 13, 26, 16, 18, 42, 30].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
