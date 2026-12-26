import ExcelJS from "exceljs";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpImportPreviewData,
  AtpImportPreviewRow,
  AtpStatus,
  AtpTpItem,
  ClassGroup,
  School,
} from "../types";
import { buildSemesterAssessmentPlan } from "./effectiveWeeks";
import {
  formatAtpStatusLabel,
  getMonthFullLabel,
  getMonthShortLabel,
  getSemesterMonthsList,
  normalizeAtpStatus,
} from "../api/atpApi";
import { buildTpRubric, KKTP_VALUE_INTERVALS } from "./atpRubric";

const TEAL_DEEP = "FF0F766E";
const DARK_INK = "FF0A0E16";
const LIGHT_MIST = "FFF3F5F8";
const TEAL_SOFT = "FFCCFBF1";
const BORDER_COLOR = "FFD6DCE5";

function applyThinBorders(cell: ExcelJS.Cell) {
  cell.border = {
    top: { style: "thin", color: { argb: BORDER_COLOR } },
    left: { style: "thin", color: { argb: BORDER_COLOR } },
    bottom: { style: "thin", color: { argb: BORDER_COLOR } },
    right: { style: "thin", color: { argb: BORDER_COLOR } },
  };
}

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function buildAtpExcelBuffer(params: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  subjectName: string;
  items: AtpTpItem[];
}): Promise<ArrayBuffer> {
  const { school, activeYear, activeClass, subjectName, items } = params;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Manajemen Guru Kelas by WanDrone APP";
  wb.created = new Date();

  const ws = wb.addWorksheet("ATP", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  const headers = [
    "Urutan",
    "Kode TP",
    "Elemen CP",
    "Lingkup Materi",
    "Rumusan Tujuan Pembelajaran (TP)",
    "Level Kognitif",
    "Alokasi JP",
    "Bulan Target (1-12)",
    "Minggu Ke- (1-6)",
    "KKTP / Kriteria Ketercapaian",
    "Status",
  ];

  // Kop ringkas di atas
  ws.mergeCells(1, 1, 1, headers.length);
  ws.getCell(1, 1).value = `ALUR TUJUAN PEMBELAJARAN (ATP) — ${subjectName.toUpperCase()}`;
  ws.getCell(1, 1).font = { name: "Arial", size: 13, bold: true, color: { argb: DARK_INK } };
  ws.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 24;

  ws.mergeCells(2, 1, 2, headers.length);
  ws.getCell(2, 1).value = `${school?.name ?? "Sekolah Dasar"} | Kelas ${
    activeClass?.name ?? "-"
  } (Fase ${activeClass?.phase_code ?? "-"}) | TA ${activeYear?.year_label ?? "-"} Semester ${
    activeYear?.semester ?? "-"
  }`;
  ws.getCell(2, 1).font = { name: "Arial", size: 10, color: { argb: "FF3A4657" } };
  ws.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 18;

  const headerRow = ws.getRow(4);
  headerRow.values = headers;
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK_INK } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    applyThinBorders(cell);
  });

  let totalJp = 0;
  items.forEach((item, idx) => {
    totalJp += item.jp_allocation ?? 0;
    const row = ws.addRow([
      item.atp_order || idx + 1,
      item.tp_code,
      item.cp_element ?? "-",
      item.material_scope ?? "",
      item.description,
      item.taxonomy_level ?? "",
      item.jp_allocation ?? "",
      item.planned_month ?? "",
      item.planned_week ?? "",
      item.kktp_criteria ?? "",
      formatAtpStatusLabel(item.status),
    ]);
    row.eachCell((cell, colNumber) => {
      cell.font = { name: "Arial", size: 9.5, color: { argb: DARK_INK } };
      cell.alignment = {
        horizontal: [1, 2, 6, 7, 8, 9, 11].includes(colNumber) ? "center" : "left",
        vertical: "top",
        wrapText: true,
      };
      if (idx % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_MIST } };
      }
      applyThinBorders(cell);
    });
  });

  const totalRow = ws.addRow([
    "",
    "",
    "",
    "TOTAL ALOKASI JP",
    `${items.length} Tujuan Pembelajaran`,
    "",
    totalJp,
    "",
    "",
    "",
    "",
  ]);
  totalRow.eachCell((cell, colNumber) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: DARK_INK } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_SOFT } };
    cell.alignment = {
      horizontal: colNumber === 7 ? "center" : "left",
      vertical: "middle",
    };
    applyThinBorders(cell);
  });

  const widths = [8, 13, 18, 22, 42, 16, 11, 14, 13, 30, 12];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  // Worksheet 2: Lampiran Rubrik KKTP 4 Tingkat, Interval Nilai & Dimensi Profil Lulusan
  const wsRubric = wb.addWorksheet("Rubrik KKTP", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });

  wsRubric.mergeCells(1, 1, 1, 8);
  wsRubric.getCell(1, 1).value = `RUBRIK KKTP & INTERVAL NILAI — ${subjectName.toUpperCase()}`;
  wsRubric.getCell(1, 1).font = { name: "Arial", size: 13, bold: true, color: { argb: DARK_INK } };
  wsRubric.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };
  wsRubric.getRow(1).height = 24;

  wsRubric.mergeCells(2, 1, 2, 8);
  wsRubric.getCell(2, 1).value =
    "Acuan Panduan Pembelajaran & Asesmen (PPA) Kemendikdasmen · 8 Dimensi Profil Lulusan";
  wsRubric.getCell(2, 1).font = { name: "Arial", size: 9.5, color: { argb: "FF3A4657" } };
  wsRubric.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };

  // Tabel Interval Nilai
  const ivHeader = wsRubric.getRow(4);
  ivHeader.values = ["Interval Nilai", "Kategori", "Status Ketuntasan", "Tindak Lanjut Guru"];
  ivHeader.eachCell((cell) => {
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_DEEP } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    applyThinBorders(cell);
  });
  KKTP_VALUE_INTERVALS.forEach((iv) => {
    const r = wsRubric.addRow([iv.range, iv.level, iv.status, iv.followUp]);
    r.eachCell((cell, col) => {
      cell.font = { name: "Arial", size: 9, color: { argb: DARK_INK } };
      cell.alignment = { horizontal: col === 1 ? "center" : "left", vertical: "middle", wrapText: true };
      applyThinBorders(cell);
    });
  });

  wsRubric.addRow([]);
  const rubricHeader = wsRubric.addRow([
    "Kode TP",
    "Elemen CP",
    "Rumusan TP",
    "Dimensi Profil Lulusan",
    "Baru Berkembang (0–40%)",
    "Layak (41–65%)",
    "Cakap (66–85%)",
    "Mahir (86–100%)",
  ]);
  rubricHeader.height = 28;
  rubricHeader.eachCell((cell) => {
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK_INK } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    applyThinBorders(cell);
  });

  items.forEach((item, idx) => {
    const rubric = buildTpRubric(item, subjectName);
    const r = wsRubric.addRow([
      item.tp_code,
      item.cp_element ?? "-",
      item.description,
      rubric.dimensions.join(", "),
      rubric.levels.baruBerkembang,
      rubric.levels.layak,
      rubric.levels.cakap,
      rubric.levels.mahir,
    ]);
    r.eachCell((cell, col) => {
      cell.font = { name: "Arial", size: 8.8, color: { argb: DARK_INK } };
      cell.alignment = { horizontal: col === 1 ? "center" : "left", vertical: "top", wrapText: true };
      if (idx % 2 === 1) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LIGHT_MIST } };
      }
      applyThinBorders(cell);
    });
  });

  const rubricWidths = [12, 18, 34, 24, 30, 30, 30, 30];
  rubricWidths.forEach((w, i) => {
    wsRubric.getColumn(i + 1).width = w;
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function buildAtpTemplateExcelBuffer(params: {
  subjectName?: string;
  items?: AtpTpItem[];
}): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Manajemen Guru Kelas by WanDrone APP";

  const ws = wb.addWorksheet("Template_ATP");
  const headers = [
    "Urutan",
    "Kode TP",
    "Lingkup Materi",
    "Level Kognitif",
    "Alokasi JP",
    "Bulan Target (1-12)",
    "Minggu Ke- (1-6)",
    "KKTP / Kriteria Ketercapaian",
    "Status (PLANNED/IN_PROGRESS/COMPLETED)",
  ];
  const headerRow = ws.getRow(1);
  headerRow.values = headers;
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_DEEP } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    applyThinBorders(cell);
  });

  if (params.items && params.items.length > 0) {
    params.items.forEach((item, idx) => {
      const r = ws.addRow([
        item.atp_order || idx + 1,
        item.tp_code,
        item.material_scope ?? "",
        item.taxonomy_level ?? "",
        item.jp_allocation ?? "",
        item.planned_month ?? "",
        item.planned_week ?? "",
        item.kktp_criteria ?? "",
        item.status,
      ]);
      r.eachCell((c) => applyThinBorders(c));
    });
  } else {
    const sample = ws.addRow([
      1,
      "TP 4.1",
      "Bilangan cacah s.d. 10.000",
      "Memahami (C2)",
      8,
      7,
      2,
      "Mampu mengurutkan minimal 8 dari 10 soal benar",
      "PLANNED",
    ]);
    sample.eachCell((c) => applyThinBorders(c));
  }

  [9, 14, 26, 18, 12, 16, 14, 34, 28].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const guide = wb.addWorksheet("Petunjuk");
  guide.addRow(["PETUNJUK PENGISIAN TEMPLATE IMPOR ATP"]);
  guide.getCell("A1").font = { name: "Arial", size: 12, bold: true };
  guide.addRow([`Mata Pelajaran: ${params.subjectName ?? "Sesuai pilihan di aplikasi"}`]);
  guide.addRow(["1. Kolom 'Kode TP' WAJIB sama dengan Kode TP yang sudah terdaftar di menu CP & TP."]);
  guide.addRow(["2. 'Alokasi JP': angka bulat 1–200."]);
  guide.addRow(["3. 'Bulan Target': angka 1 (Jan) s.d. 12 (Des). Semester 1 umumnya 7–12, Semester 2 umumnya 1–6."]);
  guide.addRow(["4. 'Minggu Ke-': angka 1 s.d. 6."]);
  guide.addRow(["5. 'Status': PLANNED (Terjadwal), IN_PROGRESS (Berjalan), atau COMPLETED (Selesai)."]);
  guide.getColumn(1).width = 90;

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export async function parseAtpImportExcel(params: {
  buffer: ArrayBuffer;
  fileName: string;
  subjectName: string;
  existingItems: AtpTpItem[];
}): Promise<AtpImportPreviewData> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(params.buffer);
  const ws = wb.worksheets[0];
  if (!ws) {
    throw new Error("File Excel tidak memiliki lembar kerja.");
  }

  // Deteksi baris header (baris 1 untuk template, atau baris 4 untuk hasil ekspor ATP)
  let headerRowNum = 1;
  let colMap: Record<string, number> = {};
  for (let r = 1; r <= Math.min(8, ws.rowCount); r += 1) {
    const map: Record<string, number> = {};
    ws.getRow(r).eachCell({ includeEmpty: false }, (cell, col) => {
      const h = normalizeHeader(cell.value);
      if (h) map[h] = col;
    });
    const hasTpCode = Object.keys(map).some((k) => k.includes("kode tp") || k === "tp");
    if (hasTpCode) {
      headerRowNum = r;
      colMap = map;
      break;
    }
  }

  const findCol = (predicates: string[]): number | null => {
    for (const [k, c] of Object.entries(colMap)) {
      if (predicates.some((p) => k.includes(p))) return c;
    }
    return null;
  };

  const cOrder = findCol(["urutan", "order", "no"]);
  const cCode = findCol(["kode tp"]);
  const cScope = findCol(["lingkup materi", "materi"]);
  const cTax = findCol(["level kognitif", "taksonomi", "kko"]);
  const cJp = findCol(["alokasi jp", "jp"]);
  const cMonth = findCol(["bulan target", "bulan"]);
  const cWeek = findCol(["minggu ke", "minggu"]);
  const cKktp = findCol(["kktp", "kriteria"]);
  const cStatus = findCol(["status"]);

  if (!cCode) {
    throw new Error(
      "Kolom 'Kode TP' tidak ditemukan. Gunakan Template Impor ATP resmi atau file Ekspor ATP dari aplikasi."
    );
  }

  const byCode = new Map<string, AtpTpItem>();
  params.existingItems.forEach((it) => {
    byCode.set(it.tp_code.trim().toLowerCase(), it);
  });

  const rows: AtpImportPreviewRow[] = [];
  for (let r = headerRowNum + 1; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    const tpCodeRaw = String(row.getCell(cCode).text ?? row.getCell(cCode).value ?? "").trim();
    if (!tpCodeRaw) continue;
    // Skip baris total pada file ekspor
    if (tpCodeRaw.toUpperCase().startsWith("TOTAL")) continue;

    const match = byCode.get(tpCodeRaw.toLowerCase()) ?? null;
    const rawOrder = cOrder ? Number(row.getCell(cOrder).value) : rows.length + 1;
    const rawScope = cScope ? String(row.getCell(cScope).text ?? "").trim() : "";
    const rawTax = cTax ? String(row.getCell(cTax).text ?? "").trim() : "";
    const rawJpVal = cJp ? row.getCell(cJp).value : null;
    const rawJp =
      rawJpVal === null || rawJpVal === undefined || String(rawJpVal).trim() === ""
        ? null
        : Number(rawJpVal);
    const rawMonthVal = cMonth ? row.getCell(cMonth).value : null;
    const rawMonth =
      rawMonthVal === null || rawMonthVal === undefined || String(rawMonthVal).trim() === ""
        ? null
        : Number(rawMonthVal);
    const rawWeekVal = cWeek ? row.getCell(cWeek).value : null;
    const rawWeek =
      rawWeekVal === null || rawWeekVal === undefined || String(rawWeekVal).trim() === ""
        ? null
        : Number(rawWeekVal);
    const rawKktp = cKktp ? String(row.getCell(cKktp).text ?? "").trim() : "";
    const rawStatus = cStatus ? String(row.getCell(cStatus).text ?? "").trim() : "PLANNED";

    let matchStatus: AtpImportPreviewRow["matchStatus"] = match ? "update" : "missing_tp";
    let errorReason: string | undefined;

    if (!match) {
      errorReason = `Kode TP "${tpCodeRaw}" tidak ditemukan pada mata pelajaran ${params.subjectName}.`;
    } else if (rawJp !== null && (!Number.isFinite(rawJp) || rawJp < 1 || rawJp > 200)) {
      matchStatus = "error";
      errorReason = "Alokasi JP harus antara 1 s.d. 200.";
    } else if (rawMonth !== null && (!Number.isFinite(rawMonth) || rawMonth < 1 || rawMonth > 12)) {
      matchStatus = "error";
      errorReason = "Bulan target harus antara 1 s.d. 12.";
    } else if (rawWeek !== null && (!Number.isFinite(rawWeek) || rawWeek < 1 || rawWeek > 6)) {
      matchStatus = "error";
      errorReason = "Minggu ke- harus antara 1 s.d. 6.";
    }

    const status: AtpStatus = normalizeAtpStatus(rawStatus);
    rows.push({
      rowKey: `${r}-${tpCodeRaw}`,
      rowNumber: r,
      tpCode: tpCodeRaw,
      targetTpId: match?.id ?? null,
      tpDescription: match?.description ?? null,
      atpOrder:
        Number.isFinite(rawOrder) && rawOrder > 0 ? Math.round(rawOrder) : rows.length + 1,
      materialScope: rawScope || null,
      jpAllocation: rawJp !== null && Number.isFinite(rawJp) ? Math.round(rawJp) : null,
      plannedMonth: rawMonth !== null && Number.isFinite(rawMonth) ? Math.round(rawMonth) : null,
      plannedWeek: rawWeek !== null && Number.isFinite(rawWeek) ? Math.round(rawWeek) : null,
      taxonomyLevel: rawTax || null,
      kktpCriteria: rawKktp || null,
      status,
      matchStatus,
      errorReason,
    });
  }

  return {
    fileName: params.fileName,
    subjectName: params.subjectName,
    rows,
  };
}

export async function buildProtaPromesExcelBuffer(params: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  subjectName: string;
  items: AtpTpItem[];
  calendarEvents?: AcademicCalendarEvent[];
}): Promise<ArrayBuffer> {
  const { school, activeYear, activeClass, subjectName, items, calendarEvents = [] } = params;
  const semester: 1 | 2 = activeYear?.semester === 2 ? 2 : 1;
  const months = getSemesterMonthsList(semester);
  const assessmentPlan = buildSemesterAssessmentPlan({
    semester,
    calendarEvents,
    gradeLabel: activeClass?.grade_label,
    gradeLevelId: activeClass?.grade_level_id,
    schoolId: school?.id,
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "Manajemen Guru Kelas by WanDrone APP";

  // Sheet 1: Program Semester (Promes)
  const wsPromes = wb.addWorksheet("Promes", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1 },
  });
  const totalCols = 4 + months.length;
  wsPromes.mergeCells(1, 1, 1, totalCols);
  wsPromes.getCell(1, 1).value = `PROGRAM SEMESTER (PROMES) — ${subjectName.toUpperCase()}`;
  wsPromes.getCell(1, 1).font = { name: "Arial", size: 13, bold: true, color: { argb: DARK_INK } };
  wsPromes.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };

  wsPromes.mergeCells(2, 1, 2, totalCols);
  wsPromes.getCell(2, 1).value = `${school?.name ?? "Sekolah Dasar"} | Kelas ${
    activeClass?.name ?? "-"
  } (Fase ${activeClass?.phase_code ?? "-"}) | TA ${activeYear?.year_label ?? "-"} Semester ${semester}`;
  wsPromes.getCell(2, 1).font = { name: "Arial", size: 10, color: { argb: "FF3A4657" } };
  wsPromes.getCell(2, 1).alignment = { horizontal: "center", vertical: "middle" };

  const promesHeader = wsPromes.getRow(4);
  promesHeader.values = [
    "No",
    "Kode TP",
    "Lingkup Materi / Tujuan Pembelajaran",
    "JP",
    ...months.map((m) => m.shortLabel),
  ];
  promesHeader.height = 24;
  promesHeader.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: DARK_INK } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    applyThinBorders(cell);
  });

  items.forEach((item, idx) => {
    const jp = item.jp_allocation ?? 0;
    const row = wsPromes.addRow([
      item.atp_order || idx + 1,
      item.tp_code,
      item.material_scope || item.description,
      jp || "",
      ...months.map((m) => (item.planned_month === m.month ? (jp || "✓") : "")),
    ]);
    row.eachCell((cell, col) => {
      cell.font = { name: "Arial", size: 9.5, color: { argb: DARK_INK } };
      cell.alignment = {
        horizontal: col === 3 ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
      if (col > 4 && cell.value) {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_SOFT } };
        cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: TEAL_DEEP } };
      }
      applyThinBorders(cell);
    });
  });

  // Baris asesmen semester (SLS/UH 2 JP/bulan skip STS/SAS, STS, SAS, TKA) khusus Promes
  assessmentPlan.rows.forEach((ar) => {
    const row = wsPromes.addRow([
      "AS",
      ar.shortLabel,
      `${ar.label} (${ar.note})`,
      ar.jp,
      ...months.map((m) => (ar.month === m.month ? `${ar.jp} (M${ar.week})` : "")),
    ]);
    row.eachCell((cell, col) => {
      cell.font = { name: "Arial", size: 9.5, bold: col === 2 || col > 4, color: { argb: DARK_INK } };
      cell.alignment = {
        horizontal: col === 3 ? "left" : "center",
        vertical: "middle",
        wrapText: true,
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: ar.kind === "STS" || ar.kind === "SAS" ? "FFFEE2E2" : "FFFEF3C7" },
      };
      applyThinBorders(cell);
    });
  });

  const totalMaterialJp = items.reduce((s, it) => s + (it.jp_allocation ?? 0), 0);
  const totalPromesJp = totalMaterialJp + assessmentPlan.counts.totalAssessmentJp;
  const totalRow = wsPromes.addRow([
    "",
    "TOTAL",
    "TOTAL JP PER BULAN (Materi + Asesmen)",
    totalPromesJp,
    ...months.map((m) => {
      const mMat = items
        .filter((it) => it.planned_month === m.month)
        .reduce((s, it) => s + (it.jp_allocation ?? 0), 0);
      const mAss = assessmentPlan.rows
        .filter((ar) => ar.month === m.month)
        .reduce((s, ar) => s + ar.jp, 0);
      return mMat + mAss || "";
    }),
  ]);
  totalRow.eachCell((cell, col) => {
    cell.font = { name: "Arial", size: 9.5, bold: true, color: { argb: DARK_INK } };
    cell.alignment = { horizontal: col === 3 ? "right" : "center", vertical: "middle" };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
    applyThinBorders(cell);
  });

  [6, 12, 46, 8, ...months.map(() => 10)].forEach((w, i) => {
    wsPromes.getColumn(i + 1).width = w;
  });

  // Sheet 2: Program Tahunan (Prota)
  const wsProta = wb.addWorksheet("Prota", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1 },
  });
  wsProta.mergeCells(1, 1, 1, 6);
  wsProta.getCell(1, 1).value = `PROGRAM TAHUNAN (PROTA) — ${subjectName.toUpperCase()}`;
  wsProta.getCell(1, 1).font = { name: "Arial", size: 13, bold: true, color: { argb: DARK_INK } };
  wsProta.getCell(1, 1).alignment = { horizontal: "center", vertical: "middle" };

  const protaHeader = wsProta.getRow(3);
  protaHeader.values = ["No", "Semester", "Kode TP", "Tujuan Pembelajaran", "Alokasi JP", "Bulan / Status"];
  protaHeader.height = 24;
  protaHeader.eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL_DEEP } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    applyThinBorders(cell);
  });

  items.forEach((item, idx) => {
    const r = wsProta.addRow([
      item.atp_order || idx + 1,
      item.target_semester,
      item.tp_code,
      item.description,
      item.jp_allocation ?? "",
      `${getMonthFullLabel(item.planned_month)} (${formatAtpStatusLabel(item.status)})`,
    ]);
    r.eachCell((c, col) => {
      c.font = { name: "Arial", size: 9.5 };
      c.alignment = { horizontal: col === 4 ? "left" : "center", vertical: "top", wrapText: true };
      applyThinBorders(c);
    });
  });

  [6, 7, 13, 48, 12, 22].forEach((w, i) => {
    wsProta.getColumn(i + 1).width = w;
  });

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

export { getMonthShortLabel };
