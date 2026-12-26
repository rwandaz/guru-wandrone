import type { AcademicYear } from "../types";

/**
 * Membersihkan segmen nama file agar aman di semua sistem operasi
 * (Windows/macOS/Linux) sambil tetap mudah dibaca manusia.
 */
export function sanitizeFileSegment(
  raw?: string | null,
  fallback = "Dokumen",
  maxLen = 64
): string {
  const cleaned = (raw ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/[^\p{L}\p{N}._-]+/gu, "_")
    .replace(/_+/g, "_")
    .replace(/-+/g, "-")
    .replace(/^[_.-]+|[_.-]+$/g, "");

  if (!cleaned) return fallback;
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen).replace(/[_.-]+$/g, "") || fallback;
}

export function ensureFileExtension(fileName: string, ext: string): string {
  const normalizedExt = ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
  const trimmed = fileName.trim();
  if (!trimmed) return `Dokumen${normalizedExt}`;
  if (trimmed.toLowerCase().endsWith(normalizedExt)) {
    return trimmed;
  }
  return `${trimmed}${normalizedExt}`;
}

export function stripFileExtension(fileName: string): string {
  return fileName.replace(/\.[a-z0-9]{1,8}$/i, "");
}

export function formatYearSegment(year?: Pick<AcademicYear, "year_label"> | null): string {
  const label = (year?.year_label ?? "").trim();
  if (!label) return "";
  return sanitizeFileSegment(label.replace(/\//g, "-"), "");
}

export function formatSemesterSegment(year?: Pick<AcademicYear, "semester"> | null): string {
  if (!year?.semester) return "";
  return `Smt_${year.semester}`;
}

function joinParts(parts: Array<string | null | undefined>): string {
  return parts
    .map((p) => (p ?? "").trim())
    .filter(Boolean)
    .join("_");
}

export function buildRaporPdfFileName(params: {
  studentName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
  isBatch?: boolean;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  const base = params.isBatch
    ? joinParts(["Rapor_Semua_Siswa", `Kelas_${cls}`, smt, yr])
    : joinParts([
        "Rapor",
        sanitizeFileSegment(params.studentName, "Siswa"),
        `Kelas_${cls}`,
        smt,
        yr,
      ]);
  return ensureFileExtension(base, ".pdf");
}

export function buildSampulBiodataPdfFileName(params: {
  studentName?: string | null;
  className?: string | null;
  isBatch?: boolean;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const base = params.isBatch
    ? joinParts(["Sampul_Biodata_Semua_Siswa", `Kelas_${cls}`])
    : joinParts(["Sampul_Biodata", sanitizeFileSegment(params.studentName, "Siswa"), `Kelas_${cls}`]);
  return ensureFileExtension(base, ".pdf");
}

export function buildLegerPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Leger_Nilai", `Kelas_${cls}`, smt, yr]), ".pdf");
}

export function buildLegerExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Leger_Nilai", `Kelas_${cls}`, smt, yr]), ".xlsx");
}

export function buildBukuIndukPdfFileName(params: {
  studentName?: string | null;
  nisn?: string | null;
}): string {
  const student = sanitizeFileSegment(params.studentName, "Siswa");
  const nisn = sanitizeFileSegment(params.nisn, "");
  return ensureFileExtension(joinParts(["Buku_Induk", student, nisn || null]), ".pdf");
}

export function buildDaftarNilaiPdfFileName(params: {
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Daftar_Nilai", subj, `Kelas_${cls}`, smt, yr]), ".pdf");
}

export function buildBukuNilaiExcelFileName(params: {
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Buku_Nilai", subj, `Kelas_${cls}`, smt, yr]), ".xlsx");
}

export function buildTemplateNilaiExcelFileName(params: {
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Template_Nilai", subj, cls || null, smt || null]), ".xlsx");
}

export function buildDataSiswaExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label"> | null;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Data_Siswa", `Kelas_${cls}`, yr]), ".xlsx");
}

export function buildTemplateSiswaExcelFileName(): string {
  return "Template_Import_Siswa_SD.xlsx";
}

export function buildRekapKehadiranExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Rekap_Kehadiran_Catatan", `Kelas_${cls}`, smt, yr]),
    ".xlsx"
  );
}

export function buildRekapEkskulExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Rekap_Ekstrakurikuler", `Kelas_${cls}`, smt, yr]),
    ".xlsx"
  );
}

export function buildRekapKokurikulerExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Rekap_Kokurikuler", `Kelas_${cls}`, smt, yr]),
    ".xlsx"
  );
}

export function buildEraporTpExcelFileName(params: {
  subjectName?: string | null;
  className?: string | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  return ensureFileExtension(joinParts([`f_tp__${subj}`, cls || null]), ".xlsx");
}

export function buildKalenderPendidikanPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Kalender_Pendidikan", cls || null, smt, yr]),
    ".pdf"
  );
}

export function buildKalenderPendidikanExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Kalender_Pendidikan", cls || null, smt, yr]),
    ".xlsx"
  );
}

export function buildTemplateKalenderExcelFileName(): string {
  return "Template_Import_Kalender_Pendidikan.xlsx";
}

export function buildRekapAbsensiBulananPdfFileName(params: {
  className?: string | null;
  monthLabel?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const month = sanitizeFileSegment(params.monthLabel, "Bulan");
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Rekap_Absensi_Bulanan", month, `Kelas_${cls}`, smt, yr]),
    ".pdf"
  );
}

export function buildRekapAbsensiBulananExcelFileName(params: {
  className?: string | null;
  monthLabel?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const month = sanitizeFileSegment(params.monthLabel, "Bulan");
  const cls = sanitizeFileSegment(params.className, "Kelas");
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Rekap_Absensi_Bulanan", month, `Kelas_${cls}`, smt, yr]),
    ".xlsx"
  );
}

export function buildAtpPdfFileName(params: {
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["ATP", subj, cls || null, smt, yr]), ".pdf");
}

export function buildAtpExcelFileName(params: {
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["ATP", subj, cls || null, smt, yr]), ".xlsx");
}

export function buildTemplateAtpExcelFileName(params?: {
  subjectName?: string | null;
}): string {
  const subj = params?.subjectName ? sanitizeFileSegment(params.subjectName, "Mapel") : "";
  return ensureFileExtension(
    joinParts(["Template_Import_ATP", subj || null]),
    ".xlsx"
  );
}

export function buildProtaPromesPdfFileName(params: {
  mode: "prota" | "promes";
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const prefix = params.mode === "prota" ? "Prota" : "Promes";
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = params.mode === "promes" ? formatSemesterSegment(params.academicYear) : null;
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts([prefix, subj, cls || null, smt, yr]), ".pdf");
}

export function buildProtaPromesExcelFileName(params: {
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Prota_Promes", subj, cls || null, smt, yr]),
    ".xlsx"
  );
}

export function buildJadwalPelajaranPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Jadwal_Pelajaran", cls || null, smt, yr]), ".pdf");
}

export function buildJadwalPelajaranExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Jadwal_Pelajaran", cls || null, smt, yr]), ".xlsx");
}

export function buildJurnalMengajarPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Jurnal_Mengajar", cls || null, smt, yr]), ".pdf");
}

export function buildJurnalMengajarExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Jurnal_Mengajar", cls || null, smt, yr]), ".xlsx");
}

export function buildCatatanSiswaPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Catatan_Siswa", cls || null, smt, yr]), ".pdf");
}

export function buildCatatanSiswaExcelFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Catatan_Siswa", cls || null, smt, yr]), ".xlsx");
}

export function buildCpTpPdfFileName(params: {
  subjectName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Daftar_TP", subj, cls || null, yr]), ".pdf");
}

export function buildKokurikulerPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Rekap_Kokurikuler", cls || null, smt, yr]), ".pdf");
}

export function buildEkstrakurikulerPdfFileName(params: {
  ekskulName?: string | null;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const eks = params.ekskulName ? sanitizeFileSegment(params.ekskulName, "Ekskul") : "Semua";
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(
    joinParts(["Rekap_Ekstrakurikuler", eks, cls || null, smt, yr]),
    ".pdf"
  );
}

export function buildKehadiranNotesPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Rekap_Kehadiran_Catatan", cls || null, smt, yr]), ".pdf");
}

export function buildAdministrasiKelasPdfFileName(params: {
  tab: "struktur" | "piket" | "denah" | "inventaris";
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const labelMap = {
    struktur: "Struktur_Organisasi",
    piket: "Jadwal_Piket",
    denah: "Denah_Duduk",
    inventaris: "Inventaris_Kelas",
  };
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts([labelMap[params.tab], cls || null, yr]), ".pdf");
}

export function buildDaftarSiswaPdfFileName(params: {
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const smt = formatSemesterSegment(params.academicYear);
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["Daftar_Peserta_Didik", cls || null, smt, yr]), ".pdf");
}

export function buildKktpPdfFileName(params: {
  subjectName: string;
  className?: string | null;
  academicYear?: Pick<AcademicYear, "year_label" | "semester"> | null;
}): string {
  const subj = sanitizeFileSegment(params.subjectName, "Mapel");
  const cls = params.className ? `Kelas_${sanitizeFileSegment(params.className, "Kelas")}` : "";
  const yr = formatYearSegment(params.academicYear);
  return ensureFileExtension(joinParts(["KKTP", subj, cls || null, yr]), ".pdf");
}
