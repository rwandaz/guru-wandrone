import type {
  AcademicCalendarEvent,
  AcademicYear,
  CalendarEventType,
  CalendarImportPreviewData,
  CalendarImportPreviewRow,
  ClassGroup,
  MonthlyAttendanceStudentRecap,
  School,
  Subject,
  UserSession,
} from "../types";
import { buildSubjectRmeBreakdown } from "./effectiveWeeks";
import {
  EVENT_TYPE_META,
  computeCalendarDaySummary,
  formatIsoDate,
  formatMonthYearLabel,
  getDaysInMonth,
  getDefaultSemesterDateRange,
  parseIsoDateParts,
  resolveCalendarDateStatus,
} from "./academicCalendar";
import { formatDateId } from "./dateFormat";
import { sanitizeExcelText } from "./eraporSdBridge";
import { resolveSchoolReportPlace, toTitleCase } from "./textFormat";

export {
  CalendarDocumentBody,
  MonthlyAttendanceDocumentBody,
  type CalendarDocumentBodyProps,
  type MonthlyAttendanceDocumentBodyProps,
} from "../components/PortalDocumentSheets";

const EXCEL_THIN_BORDER = {
  top: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
  left: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
  bottom: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
  right: { style: "thin" as const, color: { argb: "FFCBD5E1" } },
};

function estimateWrappedRowHeight(texts: Array<{ text: string; width: number }>): number {
  let maxLines = 1;
  for (const item of texts) {
    const clean = (item.text ?? "").trim();
    if (!clean) continue;
    const charsPerLine = Math.max(12, Math.floor(item.width * 0.92));
    const lines = clean
      .split(/\r?\n/)
      .reduce((sum, seg) => sum + Math.max(1, Math.ceil(seg.length / charsPerLine)), 0);
    if (lines > maxLines) maxLines = lines;
  }
  return Math.max(20, maxLines * 14 + 6);
}

function formatSemesterText(year?: AcademicYear | null): string {
  if (!year) return "-";
  const smtText = year.semester === 1 ? "Ganjil" : year.semester === 2 ? "Genap" : String(year.semester);
  return `${year.year_label} · Semester ${year.semester} (${smtText})`;
}

export async function buildKalenderPendidikanExcelBuffer(params: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  events: AcademicCalendarEvent[];
  subjects?: Subject[];
  schoolDaysPerWeek?: 5 | 6;
  printDate?: string | Date | null;
}): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Guru WanDrone · Portal Pembelajaran Terpadu SD";

  const schoolDaysPerWeek = params.schoolDaysPerWeek ?? 5;
  const yearForRange: Pick<AcademicYear, "year_label" | "semester" | "start_date" | "end_date"> =
    params.activeYear ?? {
      year_label: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`,
      semester: new Date().getMonth() + 1 >= 7 ? 1 : 2,
      start_date: null,
      end_date: null,
    };
  const range = getDefaultSemesterDateRange(yearForRange);
  const summary = computeCalendarDaySummary({
    startDate: range.startDate,
    endDate: range.endDate,
    events: params.events,
    schoolDaysPerWeek,
  });
  const sortedEvents = [...params.events].sort(
    (a, b) => a.event_date.localeCompare(b.event_date) || a.title.localeCompare(b.title, "id")
  );

  // Sheet 1: Agenda Kalender
  const ws = wb.addWorksheet("Agenda Kalender", {
    views: [{ state: "frozen", ySplit: 6 }],
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, paperSize: 9 },
  });

  ws.mergeCells("A1:G1");
  ws.getCell("A1").value = sanitizeExcelText(
    `KALENDER PENDIDIKAN & HARI EFEKTIF — ${params.school?.name?.trim() || "SATUAN PENDIDIKAN"}`
  );
  ws.getCell("A1").font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
  ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A0E16" } };
  ws.getCell("A1").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells("A2:D2");
  ws.getCell("A2").value = sanitizeExcelText(
    `Tahun Ajaran / Semester: ${formatSemesterText(params.activeYear)}`
  );
  ws.mergeCells("E2:G2");
  ws.getCell("E2").value = sanitizeExcelText(
    `Periode: ${formatDateId(range.startDate)} – ${formatDateId(range.endDate)} (${schoolDaysPerWeek} Hari/Minggu)`
  );

  ws.mergeCells("A3:D3");
  ws.getCell("A3").value = sanitizeExcelText(
    `Kelas / Fase: ${
      params.activeClass
        ? `${params.activeClass.name}${params.activeClass.phase_code ? ` (Fase ${params.activeClass.phase_code})` : ""}`
        : "Seluruh Kelas SD"
    }`
  );
  ws.mergeCells("E3:G3");
  ws.getCell("E3").value = sanitizeExcelText(
    `Ringkasan: ${summary.effectiveDays} Hari Efektif · ${summary.effectiveWeeks} Minggu Efektif · ${summary.holidayDays} Libur Khusus`
  );

  for (const rowNum of [2, 3]) {
    ws.getRow(rowNum).height = 19;
    for (let c = 1; c <= 7; c++) {
      const cell = ws.getRow(rowNum).getCell(c);
      cell.font = { size: 9.5, bold: c === 1 || c === 5, color: { argb: "FF0F172A" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
      cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    }
  }

  ws.getRow(4).height = 6;
  ws.getRow(5).height = 6;

  const header = ws.addRow([
    "NO",
    "TANGGAL MULAI",
    "TANGGAL SELESAI",
    "NAMA KEGIATAN / HARI LIBUR",
    "JENIS",
    "STATUS HARI",
    "CATATAN",
  ]);
  header.height = 26;
  header.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = EXCEL_THIN_BORDER;
  });

  if (sortedEvents.length === 0) {
    const emptyRow = ws.addRow([
      "-",
      "-",
      "-",
      "Belum ada agenda atau hari libur khusus tercatat untuk semester ini.",
      "-",
      "-",
      "Perhitungan hari efektif menggunakan jadwal standar.",
    ]);
    emptyRow.height = 24;
    emptyRow.eachCell((cell) => {
      cell.border = EXCEL_THIN_BORDER;
      cell.font = { italic: true, size: 9.5, color: { argb: "FF475569" } };
      cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    });
  } else {
    sortedEvents.forEach((ev, idx) => {
      const meta = EVENT_TYPE_META[ev.event_type];
      const row = ws.addRow([
        idx + 1,
        sanitizeExcelText(ev.event_date),
        sanitizeExcelText(ev.end_date || "-"),
        sanitizeExcelText(ev.title),
        sanitizeExcelText(meta?.label ?? ev.event_type),
        ev.is_effective_day ? "Hari Efektif" : "Non-Efektif / Libur",
        sanitizeExcelText(ev.notes?.trim() || "-"),
      ]);
      row.height = estimateWrappedRowHeight([
        { text: ev.title, width: 34 },
        { text: ev.notes ?? "", width: 34 },
      ]);
      const zebra = idx % 2 === 1;
      row.eachCell((cell, colIdx) => {
        cell.border = EXCEL_THIN_BORDER;
        cell.font = { size: 9.5, color: { argb: "FF0F172A" } };
        if (zebra) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
        } else if (!ev.is_effective_day && colIdx === 6) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF1F2" } };
        }
        cell.alignment = {
          vertical: "middle",
          horizontal:
            colIdx === 1 || colIdx === 2 || colIdx === 3 || colIdx === 6 ? "center" : "left",
          wrapText: colIdx === 4 || colIdx === 5 || colIdx === 7,
        };
      });
    });
  }

  // Blok tanda tangan footer
  ws.addRow([]);
  const placeCity = resolveSchoolReportPlace(params.school, "Tempat");
  const dateLabel = formatDateId(
    params.printDate || params.activeYear?.final_report_date || new Date(),
    formatDateId(new Date())
  );
  const principalName = params.school?.principal_name?.trim()
    ? toTitleCase(params.school.principal_name.trim())
    : "....................................";
  const principalNip = params.school?.principal_nip?.trim() || "-";
  const homeroomRaw =
    params.activeClass?.homeroom_teacher_name?.trim() || params.session?.full_name?.trim() || "";
  const homeroomName = homeroomRaw
    ? toTitleCase(homeroomRaw)
    : "....................................";
  const homeroomNip =
    params.activeClass?.homeroom_teacher_nip?.trim() || params.session?.nip?.trim() || "-";

  const rSigHead = ws.addRow([
    "",
    "Mengetahui,",
    "",
    "",
    `${placeCity}, ${dateLabel}`,
    "",
    "",
  ]);
  const rSigRole = ws.addRow([
    "",
    "Kepala Sekolah",
    "",
    "",
    params.activeClass ? `Wali Kelas ${params.activeClass.name}` : "Guru / Wali Kelas",
    "",
    "",
  ]);
  ws.addRow([]);
  ws.addRow([]);
  const rSigName = ws.addRow(["", principalName, "", "", homeroomName, "", ""]);
  const rSigNip = ws.addRow([
    "",
    `NIP. ${principalNip}`,
    "",
    "",
    `NIP. ${homeroomNip}`,
    "",
    "",
  ]);
  for (const r of [rSigHead, rSigRole, rSigName, rSigNip]) {
    r.eachCell((cell) => {
      cell.font = {
        size: 9.5,
        bold: r === rSigName || r === rSigRole,
        underline: r === rSigName,
      };
    });
  }

  ws.getColumn(1).width = 6;
  ws.getColumn(2).width = 16;
  ws.getColumn(3).width = 16;
  ws.getColumn(4).width = 36;
  ws.getColumn(5).width = 22;
  ws.getColumn(6).width = 20;
  ws.getColumn(7).width = 34;

  // Sheet 2: Rekap Bulanan
  const ws2 = wb.addWorksheet("Rekap Bulanan", {
    views: [{ state: "frozen", ySplit: 3 }],
    pageSetup: { orientation: "portrait", fitToPage: true, fitToWidth: 1, paperSize: 9 },
  });
  ws2.mergeCells("A1:F1");
  ws2.getCell("A1").value = sanitizeExcelText(
    `REKAPITULASI HARI EFEKTIF BULANAN — ${formatSemesterText(params.activeYear)}`
  );
  ws2.getCell("A1").font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  ws2.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A0E16" } };
  ws2.getCell("A1").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws2.getRow(1).height = 24;
  ws2.getRow(2).height = 8;

  const h2 = ws2.addRow([
    "NO",
    "BULAN",
    "HARI KALENDER",
    "HARI LIBUR KHUSUS",
    "HARI EFEKTIF",
    "MINGGU EFEKTIF",
  ]);
  h2.height = 24;
  h2.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = EXCEL_THIN_BORDER;
  });

  summary.monthlyBreakdown.forEach((m, idx) => {
    const row = ws2.addRow([
      idx + 1,
      m.label,
      m.totalDays,
      m.holidayDays,
      m.effectiveDays,
      m.effectiveWeeks,
    ]);
    row.height = 21;
    row.eachCell((cell, colIdx) => {
      cell.border = EXCEL_THIN_BORDER;
      cell.alignment = {
        vertical: "middle",
        horizontal: colIdx === 2 ? "left" : "center",
      };
    });
  });

  const totRow = ws2.addRow([
    "",
    `Total Semester (${summary.monthlyBreakdown.length} Bulan)`,
    summary.totalCalendarDays,
    summary.holidayDays,
    summary.effectiveDays,
    summary.effectiveWeeks,
  ]);
  totRow.height = 22;
  totRow.eachCell((cell, colIdx) => {
    cell.border = EXCEL_THIN_BORDER;
    cell.font = { bold: true, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFCCFBF1" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: colIdx === 2 ? "right" : "center",
    };
  });

  ws2.getColumn(1).width = 6;
  ws2.getColumn(2).width = 24;
  ws2.getColumn(3).width = 16;
  ws2.getColumn(4).width = 18;
  ws2.getColumn(5).width = 16;
  ws2.getColumn(6).width = 18;

  // Sheet 3: RME per Mapel (SLS/UH, STS, SAS, TKA) & Kokurikuler
  if (params.subjects && params.subjects.length > 0) {
    const subjectRme = buildSubjectRmeBreakdown({
      subjects: params.subjects,
      effectiveWeeks: summary.effectiveWeeks,
      activeYear: params.activeYear,
      activeClass: params.activeClass,
      calendarEvents: params.events,
      schoolId: params.school?.id,
    });
    const ws3 = wb.addWorksheet("RME_Mapel_Kokurikuler", {
      pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
    });
    const hasTka = Boolean(subjectRme.assessmentPlan.tkaMonth);
    const headers = [
      "Mata Pelajaran",
      "JP/Minggu",
      "JP Total",
      "SLS/UH (2 JP/bulan)",
      "STS",
      "SAS",
      ...(hasTka ? ["TKA"] : []),
      "JP Materi Bersih",
    ];
    ws3.mergeCells(1, 1, 1, headers.length);
    ws3.getCell(1, 1).value = "RINCIAN MINGGU EFEKTIF & JP PER MATA PELAJARAN";
    ws3.getCell(1, 1).font = { bold: true, size: 12, color: { argb: "FF0E3F82" } };
    ws3.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };

    const hRow = ws3.getRow(3);
    hRow.values = headers;
    hRow.height = 24;
    hRow.eachCell((cell) => {
      cell.font = { bold: true, size: 9.5, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0E3F82" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = EXCEL_THIN_BORDER;
    });

    subjectRme.rows.forEach((r) => {
      const vals = [
        r.subjectName,
        r.jpPerWeek,
        r.grossJp,
        `${r.slsJp} (${r.slsCount}x)`,
        r.stsJp,
        r.sasJp,
        ...(hasTka ? [r.tkaJp] : []),
        r.netMaterialJp,
      ];
      const row = ws3.addRow(vals);
      row.eachCell((cell, colIdx) => {
        cell.border = EXCEL_THIN_BORDER;
        cell.alignment = { horizontal: colIdx === 1 ? "left" : "center", vertical: "middle" };
        if (colIdx === headers.length) cell.font = { bold: true, color: { argb: "FF0E3F82" } };
      });
    });

    ws3.addRow([]);
    const kokuRow = ws3.addRow([
      "Kokurikuler (Jam Khusus)",
      subjectRme.kokurikuler.jpPerWeek,
      `${subjectRme.kokurikuler.jpPerSemester} JP/semester`,
      `${subjectRme.kokurikuler.effectiveWeeks} minggu efektif`,
      `${subjectRme.kokurikuler.jpPerYear} JP/tahun`,
      subjectRme.kokurikuler.note,
    ]);
    kokuRow.getCell(1).font = { bold: true };
    ws3.getColumn(1).width = 30;
    ws3.getColumn(2).width = 12;
    ws3.getColumn(3).width = 14;
    ws3.getColumn(4).width = 18;
    ws3.getColumn(5).width = 12;
    ws3.getColumn(6).width = 24;
    if (hasTka) {
      ws3.getColumn(7).width = 10;
      ws3.getColumn(8).width = 16;
    } else {
      ws3.getColumn(7).width = 16;
    }
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function buildKalenderTemplateExcelBuffer(): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Guru WanDrone · Portal Pembelajaran Terpadu SD";

  const ws = wb.addWorksheet("Template Kalender", {
    views: [{ state: "frozen", ySplit: 3 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, paperSize: 9 },
  });

  ws.mergeCells("A1:F1");
  ws.getCell("A1").value =
    "TEMPLATE IMPOR KALENDER PENDIDIKAN (ISI MULAI BARIS 4 · LIHAT SHEET 'Panduan Pengisian' UNTUK KODE JENIS)";
  ws.getCell("A1").font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A0E16" } };
  ws.getCell("A1").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 24;

  ws.mergeCells("A2:F2");
  ws.getCell("A2").value =
    "Kode Jenis Valid: LIBUR_NASIONAL | LIBUR_SEMESTER | CUTI_BERSAMA | UJIAN_ASESMEN | PEMBAGIAN_RAPOR | KEGIATAN_SEKOLAH | HARI_EFEKTIF_KHUSUS · Format Tanggal: YYYY-MM-DD (mis. 2026-08-17)";
  ws.getCell("A2").font = { italic: true, size: 9, color: { argb: "FF0F766E" } };
  ws.getCell("A2").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } };
  ws.getCell("A2").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;

  const header = ws.addRow([
    "Tanggal Mulai (YYYY-MM-DD)",
    "Tanggal Selesai (Opsional)",
    "Nama Kegiatan / Hari Libur",
    "Jenis",
    "Hari Efektif (YA/TIDAK)",
    "Keterangan",
  ]);
  header.height = 26;
  header.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = EXCEL_THIN_BORDER;
  });

  const currentYear = new Date().getFullYear();
  const sampleRows = [
    [
      `${currentYear}-08-17`,
      "",
      "Hari Kemerdekaan RI (17 Agustus)",
      "LIBUR_NASIONAL",
      "TIDAK",
      "Contoh baris libur nasional (boleh diubah atau dihapus).",
    ],
    [
      `${currentYear}-09-21`,
      `${currentYear}-09-25`,
      "Sumatif Tengah Semester (STS)",
      "UJIAN_ASESMEN",
      "YA",
      "Contoh baris rentang tanggal kegiatan asesmen.",
    ],
  ];

  for (const s of sampleRows) {
    const row = ws.addRow(s);
    row.height = 22;
    row.eachCell((cell, colIdx) => {
      cell.border = EXCEL_THIN_BORDER;
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      cell.alignment = {
        vertical: "middle",
        horizontal: colIdx <= 2 || colIdx === 5 ? "center" : "left",
      };
      if (colIdx <= 2) cell.numFmt = "@";
    });
  }

  // Tambahkan 30 baris kosong berformat teks pada kolom tanggal
  for (let i = 0; i < 30; i++) {
    const blank = ws.addRow(["", "", "", "", "", ""]);
    blank.height = 20;
    blank.eachCell((cell, colIdx) => {
      cell.border = EXCEL_THIN_BORDER;
      if (colIdx <= 2) cell.numFmt = "@";
    });
  }

  ws.getColumn(1).width = 24;
  ws.getColumn(2).width = 24;
  ws.getColumn(3).width = 38;
  ws.getColumn(4).width = 24;
  ws.getColumn(5).width = 22;
  ws.getColumn(6).width = 40;

  // Sheet 2: Panduan Pengisian
  const guide = wb.addWorksheet("Panduan Pengisian");
  guide.mergeCells("A1:D1");
  guide.getCell("A1").value = "PANDUAN KODE JENIS KALENDER PENDIDIKAN";
  guide.getCell("A1").font = { bold: true, size: 11, color: { argb: "FFFFFFFF" } };
  guide.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A0E16" } };
  guide.getRow(1).height = 24;

  const gh = guide.addRow(["Kode Jenis", "Label Tampilan", "Default Hari Efektif", "Contoh Penggunaan"]);
  gh.height = 22;
  gh.eachCell((cell) => {
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
    cell.border = EXCEL_THIN_BORDER;
  });

  const guideEntries: Array<[CalendarEventType, string]> = [
    ["LIBUR_NASIONAL", "HUT Kemerdekaan RI, Hari Raya Nasional"],
    ["LIBUR_SEMESTER", "Libur Jeda / Akhir Semester 1 & 2"],
    ["CUTI_BERSAMA", "Cuti Bersama Resmi Pemerintah"],
    ["UJIAN_ASESMEN", "STS, SAS, Sumatif Akhir Tahun, ANBK"],
    ["PEMBAGIAN_RAPOR", "Penyerahan Rapor Semester kepada Wali Murid"],
    ["KEGIATAN_SEKOLAH", "MPLS, Pesantren Kilat, Class Meeting, Hardiknas"],
    ["HARI_EFEKTIF_KHUSUS", "Sabtu/Hari Khusus yang ditetapkan masuk efektif"],
  ];

  for (const [code, example] of guideEntries) {
    const meta = EVENT_TYPE_META[code];
    const gr = guide.addRow([
      code,
      meta.label,
      meta.defaultEffective ? "YA (Efektif)" : "TIDAK (Libur)",
      example,
    ]);
    gr.height = 20;
    gr.eachCell((cell) => {
      cell.border = EXCEL_THIN_BORDER;
    });
  }

  guide.getColumn(1).width = 24;
  guide.getColumn(2).width = 24;
  guide.getColumn(3).width = 20;
  guide.getColumn(4).width = 48;

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

function extractExcelCellScalar(rawVal: unknown): string | number | boolean | Date | null {
  if (rawVal === null || rawVal === undefined) return null;
  if (
    typeof rawVal === "string" ||
    typeof rawVal === "number" ||
    typeof rawVal === "boolean" ||
    rawVal instanceof Date
  ) {
    return rawVal;
  }
  if (typeof rawVal === "object") {
    const obj = rawVal as Record<string, unknown>;
    if ("result" in obj && obj.result !== undefined && obj.result !== null) {
      return extractExcelCellScalar(obj.result);
    }
    if (Array.isArray(obj.richText)) {
      return obj.richText
        .map((seg) => String((seg as { text?: unknown }).text ?? ""))
        .join("");
    }
    if ("text" in obj && obj.text !== undefined && obj.text !== null) {
      return extractExcelCellScalar(obj.text);
    }
  }
  return String(rawVal);
}

function parseCalendarDateCell(rawVal: unknown): string | null {
  const scalar = extractExcelCellScalar(rawVal);
  if (scalar === null || scalar === "") return null;

  if (scalar instanceof Date) {
    if (Number.isNaN(scalar.getTime())) return null;
    // Gunakan getter UTC agar tanggal Excel tidak tergeser oleh timezone lokal browser
    const iso = formatIsoDate(
      scalar.getUTCFullYear(),
      scalar.getUTCMonth() + 1,
      scalar.getUTCDate()
    );
    return parseIsoDateParts(iso) ? iso : null;
  }

  if (typeof scalar === "number" && Number.isFinite(scalar) && scalar > 20000 && scalar < 90000) {
    const utcMs = Math.round((scalar - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    const iso = formatIsoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    return parseIsoDateParts(iso) ? iso : null;
  }

  const text = String(scalar).trim();
  if (!text || text === "-") return null;

  const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/);
  if (isoMatch) {
    const candidate = formatIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    return parseIsoDateParts(candidate) ? candidate : null;
  }

  const dmyMatch = text.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/);
  if (dmyMatch) {
    const candidate = formatIsoDate(Number(dmyMatch[3]), Number(dmyMatch[2]), Number(dmyMatch[1]));
    return parseIsoDateParts(candidate) ? candidate : null;
  }

  return null;
}

function extractCalendarCellText(rawVal: unknown): string {
  const scalar = extractExcelCellScalar(rawVal);
  if (scalar === null) return "";
  if (scalar instanceof Date) {
    return parseCalendarDateCell(scalar) ?? "";
  }
  return String(scalar).trim();
}

function normalizeCalendarEventType(raw: string): CalendarEventType | null {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, "_");
  if (!clean) return "KEGIATAN_SEKOLAH";

  if (clean in EVENT_TYPE_META) {
    return clean as CalendarEventType;
  }

  const lower = raw.trim().toLowerCase();
  if (clean === "LN" || lower.includes("libur nasional")) return "LIBUR_NASIONAL";
  if (clean === "LS" || lower.includes("libur semester") || lower.includes("libur akhir")) {
    return "LIBUR_SEMESTER";
  }
  if (clean === "CB" || lower.includes("cuti bersama")) return "CUTI_BERSAMA";
  if (
    clean === "UA" ||
    lower.includes("ujian") ||
    lower.includes("asesmen") ||
    lower.includes("sts") ||
    lower.includes("sas")
  ) {
    return "UJIAN_ASESMEN";
  }
  if (clean === "PR" || lower.includes("rapor")) return "PEMBAGIAN_RAPOR";
  if (clean === "HEK" || lower.includes("efektif khusus")) return "HARI_EFEKTIF_KHUSUS";
  if (clean === "KS" || lower.includes("kegiatan")) return "KEGIATAN_SEKOLAH";

  return null;
}

function parseEffectiveFlag(raw: string, eventType: CalendarEventType): boolean | null {
  const norm = raw.trim().toUpperCase();
  if (!norm) return EVENT_TYPE_META[eventType].defaultEffective;
  if (["YA", "Y", "YES", "TRUE", "1", "EFEKTIF", "HARI EFEKTIF"].includes(norm)) return true;
  if (
    [
      "TIDAK",
      "TDK",
      "T",
      "N",
      "NO",
      "FALSE",
      "0",
      "LIBUR",
      "NON-EFEKTIF",
      "NON EFEKTIF",
      "NON-EFEKTIF / LIBUR",
      "NON EFEKTIF / LIBUR",
    ].includes(norm)
  ) {
    return false;
  }
  return null;
}

export async function parseKalenderImportExcel(
  file: File,
  existingEvents: AcademicCalendarEvent[]
): Promise<CalendarImportPreviewData> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());

  const ws =
    wb.getWorksheet("Template Kalender") ??
    wb.getWorksheet("Agenda Kalender") ??
    wb.worksheets[0];
  if (!ws) {
    throw new Error("File Excel tidak memiliki lembar kerja (worksheet).");
  }

  let headerRowNum = 0;
  let colMap = {
    startDate: 1,
    endDate: 2,
    title: 3,
    eventType: 4,
    effective: 5,
    notes: 6,
  };

  for (let r = 1; r <= Math.min(12, ws.rowCount || 12); r++) {
    const row = ws.getRow(r);
    const maxCols = Math.max(8, ws.columnCount || 8);
    const distinctCells: Array<{ colIdx: number; text: string }> = [];
    for (let c = 1; c <= maxCols; c++) {
      const cell = row.getCell(c);
      if (cell.isMerged && cell.master && cell.master.address !== cell.address) {
        continue;
      }
      const text = extractCalendarCellText(cell.value).toLowerCase();
      if (text) {
        distinctCells.push({ colIdx: c, text });
      }
    }

    if (distinctCells.length < 3) continue;

    let matchedStart: number | null = null;
    let matchedEnd: number | null = null;
    let matchedTitle: number | null = null;
    let matchedType: number | null = null;
    let matchedEffective: number | null = null;
    let matchedNotes: number | null = null;

    for (const { colIdx, text } of distinctCells) {
      if (text.length > 60) continue;
      if (
        !matchedEnd &&
        (text.includes("tanggal selesai") || text.includes("tgl selesai") || text === "selesai")
      ) {
        matchedEnd = colIdx;
      } else if (
        !matchedStart &&
        (text.includes("tanggal mulai") || text.includes("tgl mulai") || text === "tanggal")
      ) {
        matchedStart = colIdx;
      } else if (
        !matchedTitle &&
        (text.includes("nama kegiatan") ||
          text.includes("kegiatan") ||
          text === "judul" ||
          text === "agenda")
      ) {
        matchedTitle = colIdx;
      } else if (!matchedType && (text === "jenis" || text.includes("jenis"))) {
        matchedType = colIdx;
      } else if (
        !matchedEffective &&
        (text.includes("hari efektif") || text.includes("status hari") || text === "efektif")
      ) {
        matchedEffective = colIdx;
      } else if (
        !matchedNotes &&
        (text.includes("keterangan") || text.includes("catatan"))
      ) {
        matchedNotes = colIdx;
      }
    }

    const matchedCount = [matchedStart, matchedTitle, matchedType].filter(Boolean).length;
    if (matchedCount >= 2 && matchedStart && matchedTitle) {
      headerRowNum = r;
      colMap = {
        startDate: matchedStart,
        endDate: matchedEnd ?? colMap.endDate,
        title: matchedTitle,
        eventType: matchedType ?? colMap.eventType,
        effective: matchedEffective ?? colMap.effective,
        notes: matchedNotes ?? colMap.notes,
      };
      break;
    }
  }

  const startDataRow = headerRowNum > 0 ? headerRowNum + 1 : 2;
  const existingKeys = new Set(
    existingEvents.map(
      (ev) => `${ev.event_date}::${ev.title.trim().toLowerCase()}`
    )
  );
  const seenFileKeys = new Set<string>();
  const rows: CalendarImportPreviewRow[] = [];

  for (let r = startDataRow; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const rawStart = row.getCell(colMap.startDate).value;
    const rawEnd = row.getCell(colMap.endDate).value;
    const rawTitle = extractCalendarCellText(row.getCell(colMap.title).value);
    const rawType = extractCalendarCellText(row.getCell(colMap.eventType).value);
    const rawEffective = extractCalendarCellText(row.getCell(colMap.effective).value);
    const rawNotes = extractCalendarCellText(row.getCell(colMap.notes).value);

    const startText = extractCalendarCellText(rawStart);
    const endText = extractCalendarCellText(rawEnd);

    if (!startText && !endText && !rawTitle && !rawType && !rawEffective && !rawNotes) {
      continue;
    }

    const parsedStart = parseCalendarDateCell(rawStart);
    if (!parsedStart) {
      const rowTextsLower: string[] = [];
      const maxCheckCols = Math.max(7, ws.columnCount || 7);
      for (let c = 1; c <= maxCheckCols; c++) {
        const txt = extractCalendarCellText(row.getCell(c).value).toLowerCase();
        if (txt) rowTextsLower.push(txt);
      }
      if (rowTextsLower.some((t) => t === "mengetahui," || t === "mengetahui")) {
        break;
      }
      if (
        (!startText || startText === "-") &&
        rawTitle.toLowerCase().startsWith("belum ada agenda")
      ) {
        continue;
      }
      if (
        !rawTitle &&
        (/^(kepala sekolah|nip\.|\.{4,})/i.test(startText) ||
          /^(wali kelas|guru \/ wali kelas|nip\.|\.{4,})/i.test(rawType))
      ) {
        continue;
      }
    }

    const hasRawEnd = Boolean(endText && endText !== "-");
    const parsedEnd = hasRawEnd ? parseCalendarDateCell(rawEnd) : null;
    const normalizedType = normalizeCalendarEventType(rawType);
    const parsedEffective = normalizedType
      ? parseEffectiveFlag(rawEffective, normalizedType)
      : null;

    const errors: string[] = [];
    if (!parsedStart) {
      errors.push("Tanggal mulai wajib valid (YYYY-MM-DD atau DD/MM/YYYY)");
    }
    if (hasRawEnd && !parsedEnd) {
      errors.push("Tanggal selesai tidak valid");
    }
    if (parsedStart && parsedEnd && parsedEnd < parsedStart) {
      errors.push("Tanggal selesai lebih awal dari tanggal mulai");
    }
    if (!rawTitle) {
      errors.push("Nama kegiatan / hari libur wajib diisi");
    } else if (rawTitle.length > 160) {
      errors.push("Nama kegiatan maksimal 160 karakter.");
    }
    if (!normalizedType) {
      errors.push(`Jenis "${rawType}" tidak dikenal`);
    }
    if (normalizedType && parsedEffective === null) {
      errors.push(`Nilai Hari Efektif "${rawEffective}" harus YA atau TIDAK`);
    }

    const finalType: CalendarEventType = normalizedType ?? "KEGIATAN_SEKOLAH";
    const finalEffective = parsedEffective ?? EVENT_TYPE_META[finalType].defaultEffective;
    const eventDate = parsedStart ?? startText;
    const key = parsedStart && rawTitle ? `${parsedStart}::${rawTitle.toLowerCase()}` : "";

    let status: CalendarImportPreviewRow["status"] = "new";
    if (errors.length > 0) {
      status = "error";
    } else if (key && (existingKeys.has(key) || seenFileKeys.has(key))) {
      status = "duplicate";
    } else if (key) {
      seenFileKeys.add(key);
    }

    rows.push({
      rowKey: `cal-imp-${r}`,
      rowNumber: r,
      eventDate,
      endDate: parsedEnd,
      title: rawTitle || "-",
      eventType: finalType,
      isEffectiveDay: finalEffective,
      notes: rawNotes,
      status,
      errorReason: errors.length > 0 ? errors.join("; ") : undefined,
    });
  }

  return {
    fileName: file.name,
    rows,
  };
}

function colIndexToLetter(colIdx1Based: number): string {
  let n = colIdx1Based;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export async function buildRekapAbsensiBulananExcelBuffer(params: {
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
}): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Guru WanDrone · Portal Pembelajaran Terpadu SD";

  const schoolDaysPerWeek = params.schoolDaysPerWeek ?? 5;
  const daysInMonth = getDaysInMonth(params.year, params.month);
  const monthLabel = formatMonthYearLabel(params.year, params.month);
  const totalCols = 3 + daysInMonth + 6;
  const lastColLetter = colIndexToLetter(totalCols);

  const ws = wb.addWorksheet("Rekap Absensi Bulanan", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 6 }],
    pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, paperSize: 9 },
  });

  ws.mergeCells(`A1:${lastColLetter}1`);
  ws.getCell("A1").value = sanitizeExcelText(
    `REKAPITULASI ABSENSI HARIAN PESERTA DIDIK — ${params.school?.name?.trim() || "SATUAN PENDIDIKAN"}`
  );
  ws.getCell("A1").font = { bold: true, size: 12, color: { argb: "FFFFFFFF" } };
  ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A0E16" } };
  ws.getCell("A1").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 26;

  ws.mergeCells(`A2:${lastColLetter}2`);
  ws.getCell("A2").value = sanitizeExcelText(
    `Bulan: ${monthLabel} · Kelas: ${params.activeClass.name}${
      params.activeClass.phase_code ? ` (Fase ${params.activeClass.phase_code})` : ""
    } · Tahun Ajaran: ${formatSemesterText(params.activeYear)}`
  );
  ws.getCell("A2").font = { bold: true, size: 9.5, color: { argb: "FF0F172A" } };
  ws.getCell("A2").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  ws.getCell("A2").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;

  ws.mergeCells(`A3:${lastColLetter}3`);
  const homeroomRaw =
    params.activeClass.homeroom_teacher_name?.trim() || params.session?.full_name?.trim() || "-";
  ws.getCell("A3").value = sanitizeExcelText(
    `Wali Kelas: ${toTitleCase(homeroomRaw)} · Jumlah Peserta Didik: ${params.rows.length} siswa`
  );
  ws.getCell("A3").font = { size: 9.5, color: { argb: "FF334155" } };
  ws.getCell("A3").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
  ws.getCell("A3").alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(3).height = 19;

  ws.getRow(4).height = 6;

  const dayMeta = Array.from({ length: daysInMonth }, (_, idx) => {
    const day = idx + 1;
    const isoDate = formatIsoDate(params.year, params.month, day);
    const status = resolveCalendarDateStatus(
      isoDate,
      params.calendarEvents ?? [],
      schoolDaysPerWeek
    );
    const dow = new Date(params.year, params.month - 1, day).getDay();
    return {
      day,
      isSunday: dow === 0,
      isCalendarHoliday: status.isHoliday,
      isNonEffectiveWeekend: status.isWeekend && !status.isEffective,
    };
  });

  // Baris 5 & 6: Header dua tingkat
  const row5Values: Array<string | number> = ["NO", "NISN / NIS", "NAMA PESERTA DIDIK"];
  for (let d = 1; d <= daysInMonth; d++) {
    row5Values.push(d === 1 ? `Tanggal Bulan ${monthLabel}` : "");
  }
  row5Values.push("JUMLAH", "", "", "", "", "% HADIR");
  const r5 = ws.addRow(row5Values);
  r5.height = 20;

  const row6Values: Array<string | number> = ["", "", ""];
  for (const dm of dayMeta) row6Values.push(dm.day);
  row6Values.push("H", "S", "I", "A", "T", "");
  const r6 = ws.addRow(row6Values);
  r6.height = 20;

  ws.mergeCells("A5:A6");
  ws.mergeCells("B5:B6");
  ws.mergeCells("C5:C6");
  ws.mergeCells(`D5:${colIndexToLetter(3 + daysInMonth)}5`);
  ws.mergeCells(
    `${colIndexToLetter(4 + daysInMonth)}5:${colIndexToLetter(8 + daysInMonth)}5`
  );
  ws.mergeCells(`${lastColLetter}5:${lastColLetter}6`);

  for (const hr of [r5, r6]) {
    hr.eachCell((cell, colIdx) => {
      cell.border = EXCEL_THIN_BORDER;
      cell.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };

      if (hr === r6 && colIdx >= 4 && colIdx <= 3 + daysInMonth) {
        const dm = dayMeta[colIdx - 4];
        if (dm?.isSunday) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFBE123C" } };
        } else if (dm?.isCalendarHoliday) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD97706" } };
        } else if (dm?.isNonEffectiveWeekend) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF475569" } };
        }
      }
    });
  }

  let sumH = 0;
  let sumS = 0;
  let sumI = 0;
  let sumA = 0;
  let sumT = 0;
  let pctSum = 0;
  let pctCount = 0;

  if (params.rows.length === 0) {
    const emptyRowValues: Array<string | number> = new Array(totalCols).fill("");
    emptyRowValues[0] = "Belum ada peserta didik aktif terdaftar pada kelas ini.";
    const er = ws.addRow(emptyRowValues);
    ws.mergeCells(`A${er.number}:${lastColLetter}${er.number}`);
    er.height = 24;
    er.getCell(1).alignment = { vertical: "middle", horizontal: "center" };
    er.getCell(1).font = { italic: true, size: 9.5, color: { argb: "FF475569" } };
    er.eachCell((cell) => {
      cell.border = EXCEL_THIN_BORDER;
    });
  } else {
    params.rows.forEach((stu, idx) => {
      sumH += stu.total_h;
      sumS += stu.total_s;
      sumI += stu.total_i;
      sumA += stu.total_a;
      sumT += stu.total_t;
      if (stu.attendance_percent !== null) {
        pctSum += stu.attendance_percent;
        pctCount += 1;
      }

      const vals: Array<string | number> = [
        stu.attendance_number ?? idx + 1,
        sanitizeExcelText(stu.nisn || stu.nis || "-"),
        sanitizeExcelText(toTitleCase(stu.student_name)),
      ];
      for (const dm of dayMeta) {
        vals.push(stu.days[dm.day] ?? "");
      }
      vals.push(
        stu.total_h,
        stu.total_s,
        stu.total_i,
        stu.total_a,
        stu.total_t,
        stu.attendance_percent !== null ? `${stu.attendance_percent.toFixed(1)}%` : "-"
      );

      const dr = ws.addRow(vals);
      dr.height = 20;
      const zebra = idx % 2 === 1;
      dr.eachCell((cell, colIdx) => {
        cell.border = EXCEL_THIN_BORDER;
        cell.font = { size: 9, color: { argb: "FF0F172A" } };
        if (zebra) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
        }
        if (colIdx >= 4 && colIdx <= 3 + daysInMonth) {
          const dm = dayMeta[colIdx - 4];
          if (dm?.isSunday) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFE4E6" } };
          } else if (dm?.isCalendarHoliday) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
          } else if (dm?.isNonEffectiveWeekend) {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
          }
        }
        cell.alignment = {
          vertical: "middle",
          horizontal: colIdx === 3 ? "left" : "center",
          wrapText: colIdx === 3,
        };
      });
    });

    const totVals: Array<string | number> = ["Total / Rata-rata Kelas", "", ""];
    for (let d = 1; d <= daysInMonth; d++) totVals.push("");
    totVals.push(
      sumH,
      sumS,
      sumI,
      sumA,
      sumT,
      pctCount > 0 ? `${(pctSum / pctCount).toFixed(1)}%` : "-"
    );
    const tr = ws.addRow(totVals);
    ws.mergeCells(`A${tr.number}:C${tr.number}`);
    tr.height = 22;
    tr.eachCell((cell, colIdx) => {
      cell.border = EXCEL_THIN_BORDER;
      cell.font = { bold: true, size: 9.5, color: { argb: "FF0F172A" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFCCFBF1" } };
      cell.alignment = {
        vertical: "middle",
        horizontal: colIdx <= 3 ? "right" : "center",
      };
    });
  }

  // Legenda & Blok Tanda Tangan
  ws.addRow([]);
  const legRow = ws.addRow([
    "Keterangan: H = Hadir · S = Sakit · I = Izin · A = Alpa · T = Terlambat · Merah = Minggu · Kuning = Libur Kalender · Abu-abu = Akhir Pekan non-efektif",
  ]);
  ws.mergeCells(`A${legRow.number}:${lastColLetter}${legRow.number}`);
  legRow.getCell(1).font = { italic: true, size: 9, color: { argb: "FF334155" } };

  ws.addRow([]);
  const placeCity = resolveSchoolReportPlace(params.school, "Tempat");
  const dateLabel = formatDateId(
    params.printDate || params.activeYear?.final_report_date || new Date(),
    formatDateId(new Date())
  );
  const principalName = params.school?.principal_name?.trim()
    ? toTitleCase(params.school.principal_name.trim())
    : "....................................";
  const principalNip = params.school?.principal_nip?.trim() || "-";
  const homeroomName =
    homeroomRaw && homeroomRaw !== "-"
      ? toTitleCase(homeroomRaw)
      : "....................................";
  const homeroomNip =
    params.activeClass.homeroom_teacher_nip?.trim() || params.session?.nip?.trim() || "-";

  const rightSigCol = Math.max(5, totalCols - 8);
  const makeSigRow = (leftText: string, rightText: string) => {
    const arr: string[] = new Array(totalCols).fill("");
    arr[1] = leftText;
    arr[rightSigCol - 1] = rightText;
    return ws.addRow(arr);
  };

  const s1 = makeSigRow("Mengetahui,", `${placeCity}, ${dateLabel}`);
  const s2 = makeSigRow("Kepala Sekolah", `Wali Kelas ${params.activeClass.name}`);
  ws.addRow([]);
  ws.addRow([]);
  const s3 = makeSigRow(principalName, homeroomName);
  const s4 = makeSigRow(`NIP. ${principalNip}`, `NIP. ${homeroomNip}`);
  for (const sr of [s1, s2, s3, s4]) {
    sr.eachCell((cell) => {
      cell.font = {
        size: 9.5,
        bold: sr === s2 || sr === s3,
        underline: sr === s3,
      };
    });
  }

  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = 14;
  ws.getColumn(3).width = 28;
  for (let c = 4; c <= 3 + daysInMonth; c++) {
    ws.getColumn(c).width = 3.6;
  }
  for (let c = 4 + daysInMonth; c <= 8 + daysInMonth; c++) {
    ws.getColumn(c).width = 5;
  }
  ws.getColumn(totalCols).width = 9;

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
