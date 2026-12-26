import type { AcademicYear, AtpTpItem, ClassGroup, School, Subject } from "../types";
import { formatDateId } from "./dateFormat";
import { resolveSchoolReportPlace } from "./textFormat";
import { GRADUATE_PROFILE_DIMENSIONS, KKTP_VALUE_INTERVALS } from "./atpRubric";
import { getRecommendedWeeklyJp } from "./kurikulumJp";
import type { PedomanPhaseData, PedomanSubjectData, SdPhase } from "./pedomanData";

export type AiPromptKind = "modul_ajar" | "kisi_soal" | "rubrik_kktp";
export type AiPromptStyle = "ringkas" | "lengkap";

export type ModulLearningModel =
  | "Discovery Learning (Penemuan)"
  | "Problem Based Learning (Berbasis Masalah)"
  | "Project Based Learning (Berbasis Proyek)"
  | "Pembelajaran Kooperatif (Diskusi Kelompok)"
  | "Demonstrasi & Praktik Langsung";

export type ModulTemplateFormat = "pembelajaran_mendalam_baku" | "modul_ringkas";

export interface AiModulAjarConfig {
  templateFormat: ModulTemplateFormat;
  meetings: number;
  learningModel: ModulLearningModel;
  lkmQuestionCount: number;
  rppDate: string;
  includeLkpd: boolean;
  includeGroupLkm: boolean;
  includeMaterial: boolean;
  includeKisiKisiSoal: boolean;
  includeAssessmentRubric: boolean;
  includeDifferentiation: boolean;
  includeReflection: boolean;
  includeGlossary: boolean;
  includeStudentNames: boolean;
  classroomContext: string;
}

export const DEFAULT_MODUL_AJAR_CONFIG: AiModulAjarConfig = {
  templateFormat: "pembelajaran_mendalam_baku",
  meetings: 0, // 0 = otomatis hitung dari JP
  learningModel: "Problem Based Learning (Berbasis Masalah)",
  lkmQuestionCount: 10,
  rppDate: "",
  includeLkpd: true,
  includeGroupLkm: false,
  includeMaterial: true,
  includeKisiKisiSoal: true,
  includeAssessmentRubric: true,
  includeDifferentiation: false,
  includeReflection: false,
  includeGlossary: false,
  includeStudentNames: true,
  classroomContext: "",
};

export type PersistedModulAjarPrefs = Pick<
  AiModulAjarConfig,
  | "includeMaterial"
  | "includeKisiKisiSoal"
  | "includeLkpd"
  | "includeGroupLkm"
  | "includeReflection"
  | "includeAssessmentRubric"
  | "includeDifferentiation"
  | "includeGlossary"
  | "includeStudentNames"
  | "classroomContext"
>;

const MODUL_PREFS_PREFIX = "wandrone.modul_ajar_prefs.";

export function loadModulAjarPrefs(scopeKey: string): Partial<PersistedModulAjarPrefs> {
  try {
    const raw = window.localStorage.getItem(`${MODUL_PREFS_PREFIX}${scopeKey}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<PersistedModulAjarPrefs>;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Partial<PersistedModulAjarPrefs> = {};
    const boolKeys = [
      "includeMaterial",
      "includeKisiKisiSoal",
      "includeLkpd",
      "includeGroupLkm",
      "includeReflection",
      "includeAssessmentRubric",
      "includeDifferentiation",
      "includeGlossary",
      "includeStudentNames",
    ] as const;
    for (const k of boolKeys) {
      if (typeof parsed[k] === "boolean") out[k] = parsed[k];
    }
    if (typeof parsed.classroomContext === "string") {
      out.classroomContext = parsed.classroomContext;
    }
    return out;
  } catch {
    return {};
  }
}

export function saveModulAjarPrefs(scopeKey: string, cfg: AiModulAjarConfig): void {
  try {
    const payload: PersistedModulAjarPrefs = {
      includeMaterial: cfg.includeMaterial,
      includeKisiKisiSoal: cfg.includeKisiKisiSoal,
      includeLkpd: cfg.includeLkpd,
      includeGroupLkm: cfg.includeGroupLkm,
      includeReflection: cfg.includeReflection,
      includeAssessmentRubric: cfg.includeAssessmentRubric,
      includeDifferentiation: cfg.includeDifferentiation,
      includeGlossary: cfg.includeGlossary,
      includeStudentNames: cfg.includeStudentNames,
      classroomContext: cfg.classroomContext,
    };
    window.localStorage.setItem(`${MODUL_PREFS_PREFIX}${scopeKey}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota / privacy errors
  }
}

export interface AiPromptContextOptions {
  includeCp: boolean;
  includeJp: boolean;
  includePedomanMaterials: boolean;
  includeDimensions: boolean;
}

export type WordPaperSize = "A4" | "F4";
export type WordOrientation = "portrait" | "landscape";
export type WordFontChoice = "Arial 11 pt" | "Times New Roman 12 pt" | "Calibri 11 pt";
export type WordMarginChoice = "Standar (2 cm)" | "Rapi (2,5 cm)" | "Rapat (1,5 cm)";

export interface AiWordOutputConfig {
  paperSize: WordPaperSize;
  orientation: WordOrientation;
  fontChoice: WordFontChoice;
  marginChoice: WordMarginChoice;
  includeKop: boolean;
  includeSignatures: boolean;
  includePageNumbers: boolean;
  includeBorderedTables: boolean;
  outputFileName: string;
}

export const DEFAULT_WORD_OUTPUT_CONFIG: AiWordOutputConfig = {
  paperSize: "A4",
  orientation: "portrait",
  fontChoice: "Arial 11 pt",
  marginChoice: "Standar (2 cm)",
  includeKop: true,
  includeSignatures: true,
  includePageNumbers: true,
  includeBorderedTables: true,
  outputFileName: "",
};

export interface BuildAiPromptParams {
  kind: AiPromptKind;
  style: AiPromptStyle;
  school?: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  teacherFallbackName?: string | null;
  teacherFallbackNip?: string | null;
  semesterOverride?: 1 | 2;
  studentNames?: string[];
  subject?: Pick<Subject, "code" | "dapodik_code" | "name"> | null;
  subjectName: string;
  phase: SdPhase;
  tpItem?: AtpTpItem | null;
  tpItems?: AtpTpItem[];
  pgCount?: number;
  essayCount?: number;
  examTitle?: string;
  pedoman?: PedomanSubjectData | null;
  options: AiPromptContextOptions;
  wordOutput?: Partial<AiWordOutputConfig>;
  modulConfig?: Partial<AiModulAjarConfig>;
}

export function buildWordOutputFileName(params: {
  kind: AiPromptKind;
  subjectName: string;
  phase: SdPhase;
  semester?: 1 | 2;
  tpCode?: string | null;
}): string {
  const clean = (s: string) =>
    s
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 28) || "Dokumen";
  const prefix =
    params.kind === "modul_ajar"
      ? "Perencanaan_Pembelajaran"
      : params.kind === "kisi_soal"
      ? "Soal_dan_Kisi"
      : "Rubrik_KKTP";
  const smt = params.semester ? `_Smt_${params.semester}` : "";
  const tp = params.tpCode ? `_${clean(params.tpCode)}` : "";
  return `${prefix}_${clean(params.subjectName)}_Fase_${params.phase}${smt}${tp}.docx`;
}

export const DEFAULT_AI_PROMPT_OPTIONS: AiPromptContextOptions = {
  includeCp: true,
  includeJp: true,
  includePedomanMaterials: true,
  includeDimensions: true,
};

const SCHEMA_VERSION = "PRD-SD-1.1";

function getPhaseData(pedoman?: PedomanSubjectData | null, phase?: SdPhase): PedomanPhaseData | null {
  if (!pedoman || !phase) return null;
  return pedoman.phases[phase] ?? null;
}

function buildMetadataTable(params: BuildAiPromptParams): string {
  const {
    school,
    activeYear,
    activeClass,
    subject,
    subjectName,
    phase,
    tpItem,
    pedoman,
    options,
    style,
  } = params;

  const jpRec = getRecommendedWeeklyJp({
    subject: subject ?? { code: "", dapodik_code: null, name: subjectName },
    gradeLabel: activeClass?.grade_label,
    gradeLevelId: activeClass?.grade_level_id,
  });

  const rows: [string, string][] = [
    ["Standar Dokumen", `${SCHEMA_VERSION} (Markdown / PRD Lintas AI)`],
    ["Satuan Pendidikan", school?.name || "-"],
    ["Jenjang / Kelas / Fase", `SD · ${activeClass?.grade_label || activeClass?.name || "-"} · Fase ${phase}`],
    ["Mata Pelajaran", subjectName],
    ["Semester / Tahun Ajaran", `Semester ${activeYear?.semester ?? 1} · ${activeYear?.year_label || "-"}`],
    ["Mode Kedalaman", style === "lengkap" ? "Lengkap (Siap Supervisi)" : "Ringkas (Harian)"],
    ["Regulasi Acuan", pedoman?.regulationLabel || "Kep. Kepala BSKAP No. 046/H/KR/2025"],
  ];

  if (options.includeJp) {
    const tpJpText = tpItem?.jp_allocation ? `${tpItem.jp_allocation} JP (${tpItem.jp_allocation * 35} menit) · ` : "";
    rows.push([
      "Alokasi JP Resmi",
      `${tpJpText}${jpRec.jpPerWeek} JP/mgg × ${jpRec.effectiveWeeksPerSemester} mgg = ${jpRec.jpPerSemester} JP/smt (Permendikdasmen 13/2025)`,
    ]);
  }

  return [
    "| Field | Nilai |",
    "| :--- | :--- |",
    ...rows.map(([k, v]) => `| ${k} | ${v} |`),
  ].join("\n");
}

function buildOptionalReferenceBlock(params: BuildAiPromptParams): string {
  const { phase, tpItem, pedoman, options } = params;
  const phaseData = getPhaseData(pedoman, phase);
  const parts: string[] = [];

  if (options.includeDimensions) {
    parts.push(`- **8 Dimensi Profil Lulusan:** ${GRADUATE_PROFILE_DIMENSIONS.join(", ")}.`);
  }
  if (options.includeCp) {
    const cpText = tpItem?.cp_description?.trim() || phaseData?.cpElements?.[0]?.text || "";
    if (cpText) {
      parts.push(`- **Capaian Pembelajaran (CP):** ${cpText.slice(0, 700)}`);
    }
  }
  if (options.includePedomanMaterials && phaseData) {
    if (phaseData.essentialMaterials.length > 0) {
      parts.push(
        `- **Materi Esensial Panduan Resmi:** ${phaseData.essentialMaterials.slice(0, 8).join("; ")}.`
      );
    }
    if (pedoman?.characteristicSummary) {
      parts.push(`- **Karakteristik Mapel:** ${pedoman.characteristicSummary.slice(0, 320)}`);
    }
  }
  return parts.length > 0 ? parts.join("\n") : "- (Gunakan acuan standar Kurikulum Nasional SD 2025/2026.)";
}

function buildWordSpecSection(params: BuildAiPromptParams): string {
  const wc: AiWordOutputConfig = {
    ...DEFAULT_WORD_OUTPUT_CONFIG,
    ...(params.wordOutput ?? {}),
  };
  const smt: 1 | 2 =
    params.semesterOverride ??
    (params.tpItem?.target_semester === 2 || params.activeYear?.semester === 2 ? 2 : 1);
  const fileName = (wc.outputFileName || "").trim() || buildWordOutputFileName({
    kind: params.kind,
    subjectName: params.subjectName,
    phase: params.phase,
    semester: params.kind === "modul_ajar" ? smt : undefined,
    tpCode: params.tpItem?.tp_code,
  });
  const paperDesc =
    wc.paperSize === "F4" ? "F4 / Folio (215 × 330 mm)" : "A4 (210 × 297 mm)";
  const orientDesc = wc.orientation === "landscape" ? "Lanskap (Landscape)" : "Potret (Portrait)";
  const principal = params.school?.principal_name?.trim() || "[Nama Kepala Sekolah]";
  const principalNip = params.school?.principal_nip?.trim() || "-";
  const teacher =
    params.activeClass?.homeroom_teacher_name?.trim() ||
    params.teacherFallbackName?.trim() ||
    "[Nama Penyusun]";
  const teacherNip =
    params.activeClass?.homeroom_teacher_nip?.trim() ||
    params.teacherFallbackNip?.trim() ||
    "-";
  const isDeepBaku =
    params.kind === "modul_ajar" &&
    (params.modulConfig?.templateFormat ?? DEFAULT_MODUL_AJAR_CONFIG.templateFormat) ===
      "pembelajaran_mendalam_baku";

  const elements: string[] = [];
  if (!isDeepBaku && wc.includeKop) {
    elements.push(`Kop sekolah (${params.school?.name || "[Nama Sekolah]"})`);
  }
  if (isDeepBaku) {
    elements.push("TANPA kop sekolah di halaman 1 (langsung judul rata tengah: Perencanaan Pembelajaran)");
    elements.push("Gaya polos hitam-putih bersih tanpa warna latar, tanpa emoji, border tipis 0.5 pt");
    elements.push("Native Word numbering (1. 2. 3.) ber-indentasi rapi di dalam sel tabel (DILARANG memakai tag <br>)");
    elements.push("Tabel Identitas WAJIB 3 kolom lebar tetap (Label 28% | ':' 3% rata tengah | Nilai 69%) tanpa garis vertikal di sisi titik dua, cantSplit pada tiap baris, dan indentasi gantung (hanging indent) agar teks panjang yang turun baris atau berlanjut ke halaman berikutnya tetap lurus sejajar tepat setelah titik dua (:)");
    elements.push("Seluruh tanda titik dua (:) di bagian mana pun (Tabel Identitas, Kisi-Kisi, LKM, LKM Kelompok, Lembar Refleksi, Asesmen, Lampiran) WAJIB sejajar lurus vertikal dengan tabel 3 kolom lebar tetap atau tab stop — DILARANG memakai spasi biasa (spacebar)");
  }
  if (wc.includeBorderedTables) {
    elements.push("Tabel berbingkai rapi dengan header diulang (tblHeader) dan cantSplit bila pindah halaman");
  }
  if (wc.includePageNumbers) {
    elements.push(
      isDeepBaku
        ? `Footer kanan bawah miring tipis: "Rencana Pembelajaran — ${teacher}"`
        : "Nomor halaman di footer kanan bawah"
    );
  }
  if (wc.includeSignatures) {
    elements.push(
      `Blok tanda tangan 2 kolom TANPA border tepat setelah Bagian D: Mengetahui Kepala Sekolah (${principal}, NIP. ${principalNip}) di kiri & Guru Kelas (${teacher}, NIP. ${teacherNip}) di kanan`
    );
  }
  if (isDeepBaku) {
    elements.push("Page Break baru sebelum setiap lampiran besar");
  }

  return [
    "## 4. Target File Output Microsoft Word (`.docx`)",
    "**PERINTAH UTAMA:** Jika platform AI ini mendukung pembuatan file (mis. Python / `python-docx` / Code Interpreter / Artifact), **WAJIB langsung hasilkan dan berikan tautan unduh file Microsoft Word (`.docx`)** dengan spesifikasi persis:",
    "",
    "| Pengaturan Word | Nilai Wajib |",
    "| :--- | :--- |",
    `| Nama File | \`${fileName}\` |`,
    `| Ukuran Kertas | ${paperDesc} |`,
    `| Orientasi | ${orientDesc} |`,
    `| Huruf & Ukuran | ${wc.fontChoice} |`,
    `| Margin | ${wc.marginChoice} |`,
    `| Elemen Wajib | ${elements.length > 0 ? elements.join("; ") : "Dokumen bersih tanpa kop/TTD"} |`,
    "",
    "**Cadangan Lintas AI:** Jika platform ini **tidak** mendukung pembuatan tautan unduh `.docx`, keluarkan isi dokumen dalam **Markdown bersih berstruktur persis** sesuai Bagian 5 (tanpa basa-basi) agar siap disalin ke Microsoft Word / Google Docs atau diunduh via tombol **`Unduh Word`** di aplikasi.",
  ].join("\n");
}

function buildCommonGuardrails(lockJp: boolean): string {
  return [
    "## 3. Batasan Wajib (Guardrails)",
    "- **Konsistensi lintas AI:** Ikuti urutan & kontrak format di Bagian 4 dan 5 persis tanpa basa-basi pembuka atau penutup di luar dokumen.",
    "- **Istilah resmi terbaru:** Gunakan istilah **8 Dimensi Profil Lulusan** dan **Kokurikuler** (bukan *P5 / 6 Dimensi Profil Pelajar Pancasila*).",
    "- **Bahasa:** Bahasa Indonesia formal, jelas, ramah guru & siswa SD.",
    lockJp
      ? "- **Kunci JP & Waktu:** **DILARANG** mengubah angka JP, minggu efektif, maupun total menit yang tertulis di Bagian 1."
      : "- **Kunci Ketepatan:** Setiap butir/kriteria harus spesifik ke materi TP, bukan kalimat umum yang berulang.",
    "- **Privasi:** **DILARANG** mencantumkan nama lengkap, NISN, atau data pribadi siswa nyata. Gunakan placeholder `[Nama Siswa]` bila diperlukan.",
    "- **Anti-halusinasi:** Jika ada data yang tidak tersedia di dokumen ini, tulis `[Sesuaikan sekolah]` — jangan mengarang nomor surat, tanggal, atau aturan baru.",
  ].join("\n");
}

export function buildAiPromptFileName(params: {
  kind: AiPromptKind;
  subjectName: string;
  phase: SdPhase;
  tpCode?: string | null;
}): string {
  const slug = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "dokumen";
  const prefix =
    params.kind === "modul_ajar"
      ? "prd-modul-ajar"
      : params.kind === "kisi_soal"
      ? "prd-soal-ujian"
      : "prd-rubrik-kktp";
  const code = params.tpCode ? `-${slug(params.tpCode)}` : "";
  return `${prefix}-${slug(params.subjectName)}-fase-${params.phase.toLowerCase()}${code}.md`;
}

export function buildAiPromptText(params: BuildAiPromptParams): string {
  const {
    kind,
    style,
    subjectName,
    activeClass,
    phase,
    tpItem,
    tpItems = [],
    pgCount = 20,
    essayCount = 5,
    examTitle = "Sumatif Akhir Semester (SAS)",
  } = params;
  const isFull = style === "lengkap";
  const metaTable = buildMetadataTable(params);
  const refs = buildOptionalReferenceBlock(params);

  if (kind === "modul_ajar") {
    const mc: AiModulAjarConfig = {
      ...DEFAULT_MODUL_AJAR_CONFIG,
      ...(params.modulConfig ?? {}),
    };
    const isBakuRpp = mc.templateFormat === "pembelajaran_mendalam_baku";
    const smt: 1 | 2 =
      params.semesterOverride ??
      (tpItem?.target_semester === 2 || params.activeYear?.semester === 2 ? 2 : 1);
    const teacherName =
      activeClass?.homeroom_teacher_name?.trim() ||
      params.teacherFallbackName?.trim() ||
      "[Nama Penyusun]";
    const schoolName = params.school?.name?.trim() || "[Nama Sekolah]";
    const gradeLabel = activeClass?.grade_label || activeClass?.name || "-";
    const gradePhase = `${gradeLabel} / ${phase} (Semester ${smt})`;
    const principalName = params.school?.principal_name?.trim() || "[Nama Kepala Sekolah]";
    const principalNip = params.school?.principal_nip?.trim() || "-";
    const teacherNip =
      activeClass?.homeroom_teacher_nip?.trim() ||
      params.teacherFallbackNip?.trim() ||
      "-";
    const placeCity = resolveSchoolReportPlace(params.school, "Tempat");
    const rppDateLabel = formatDateId(
      mc.rppDate || params.activeYear?.final_report_date || new Date(),
      formatDateId(new Date())
    );
    const qCount = Math.max(1, Math.min(30, Math.round(mc.lkmQuestionCount || 10)));
    const studentList = (params.studentNames ?? []).map((n) => n.trim()).filter(Boolean);
    const shouldIncludeStudents = mc.includeStudentNames && studentList.length > 0;
    const studentListBlock = studentList.map((name, idx) => `${idx + 1}. ${name}`).join("\n");
    const assessmentRowInstruction = shouldIncludeStudents
      ? `isi langsung ${studentList.length} baris sesuai daftar murid kelas aktif di Bagian 1`
      : "sediakan 10 baris kosong bernomor 1–10 (kolom Nama Murid dikosongkan)";
    const hasQuestionBank = mc.includeLkpd || mc.includeKisiKisiSoal;
    const questionPurposeLabel =
      mc.includeLkpd && mc.includeKisiKisiSoal
        ? "Lembar Kerja Siswa & Kisi-Kisi"
        : mc.includeKisiKisiSoal
        ? "Kisi-Kisi Soal"
        : "Lembar Kerja Siswa";
    const sumatifHeaderCols = Array.from({ length: qCount }, (_, i) => String(i + 1)).join(" | ");
    const kktpNote = tpItem?.kktp_criteria?.trim() || "";

    const buildBakuLampiranLines = (materiLabel: string): string[] => {
      const lines: string[] = [];
      if (mc.includeMaterial) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "BAHAN AJAR",
          `1. Ringkasan materi inti tentang ${materiLabel} yang jelas dan sesuai tingkat SD (${gradeLabel}, Semester ${smt}).`,
          "2. Contoh nyata / sumber bacaan atau referensi belajar pendukung.",
          "",
          "MEDIA PEMBELAJARAN",
          "1. Slide / Kartu Alur Pembelajaran (materi, contoh, tugas, ice breaking).",
          "2. Alat peraga konkret / media digital sederhana yang sesuai konteks kelas."
        );
      }
      if (mc.includeKisiKisiSoal) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "KISI-KISI SOAL",
          `Buat ${qCount} tabel kartu terpisah (No. 1 sampai No. ${qCount}) dengan kolom 1 di-merge vertikal untuk label "No. N", dan 7 baris rincian persis berikut:`,
          "- Tujuan Pembelajaran",
          "- Indikator Soal",
          "- Level Kognitif (C1/C2/C3/C4 beserta keterangan)",
          "- Bentuk Soal (Pilihan Ganda)",
          "- Soal (pertanyaan + pilihan A, B, C, D lengkap)",
          "- Kunci Jawaban (huruf & teks jawaban benar)",
          `- Skor (${Math.round(100 / qCount) || 10} poin per soal; total disesuaikan tepat 100)`
        );
      }
      if (mc.includeLkpd) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "LKM (LEMBAR KERJA MURID)",
          "Tabel Isian Identitas (3 kolom TANPA border: Label 24% | ':' 3% rata tengah | Garis Isian 73% — DILARANG spasi biasa):",
          "- NAMA | : | ________________________________________",
          "- NOMOR ABSEN | : | ________________________________________",
          "- KELAS | : | ________________________________________",
          `Tuliskan ${qCount} soal Pilihan Ganda (A, B, C, D) ${
            mc.includeKisiKisiSoal
              ? "yang sama persis dengan Kisi-Kisi Soal di atas."
              : "yang sesuai TP dan materi di atas."
          }`,
          "",
          "[PAGE BREAK]",
          `KUNCI JAWABAN — ${materiLabel.toUpperCase()}`,
          `Daftar bernomor 1 sampai ${qCount} (format: "1. B. Teks jawaban benar").`
        );
      }
      if (mc.includeGroupLkm) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "LKM KELOMPOK (LEMBAR KERJA MURID)",
          "Tabel Isian Identitas (3 kolom TANPA border: Label 26% | ':' 3% rata tengah | Garis Isian 71% — DILARANG spasi biasa):",
          "- NAMA KELOMPOK | : | _________________________________",
          "- KELAS | : | _________________________________",
          "1. Instruksi praktik / eksplorasi kelompok langkah demi langkah sesuai materi.",
          "2. Tugas pengamatan dan penyimpulan kelompok pada buku catatan / lembar jawab."
        );
      }
      if (mc.includeReflection) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "LEMBAR REFLEKSI",
          "Tabel Isian Identitas (3 kolom TANPA border: Label 24% | ':' 3% rata tengah | Garis Isian 73% — DILARANG spasi biasa):",
          "- NAMA | : | ________________________________________",
          "- NOMOR ABSEN | : | ________________________________________",
          "- KELAS | : | ________________________________________",
          "Tulis 5 pertanyaan refleksi pemahaman, pengalaman praktik, & kerja kelompok dengan pilihan A, B, C, D.",
          "",
          "[PAGE BREAK]",
          "RUMUS PENILAIAN REFLEKSI MURID",
          "1. Pemberian Skor Jawaban (A = 1, B = 2, C = 3, D = 4)",
          "2. Rumus Total Skor per Murid = Skor Soal 1 + 2 + 3 + 4 + 5 (Skor maksimal = 20)",
          "3. Rumus Rata-Rata Kelas = (Total Skor Seluruh Murid) ÷ (Jumlah Murid)",
          "4. Kategori Interpretasi Skor (5–8 Perlu pendampingan intensif; 9–12 Cukup, perlu latihan lagi; 13–16 Baik, cukup mandiri; 17–20 Sangat baik, siap lanjut materi berikutnya)"
        );
      }
      if (mc.includeAssessmentRubric) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "FORMAT ASESMEN DIAGNOSTIK (AWAL)",
          `Kolom: No. | Nama Murid | Pertanyaan lisan | Jawaban Benar | Jawaban Salah | Catatan Guru (${assessmentRowInstruction}).`,
          "",
          "[PAGE BREAK]",
          "FORMAT ASESMEN FORMATIF (PROSES)",
          `Kolom: No. | Nama Murid | Partisipasi Diskusi | Kolaborasi | Skor | Keterangan (${assessmentRowInstruction}).`,
          "",
          "RUBRIK ASESMEN FORMATIF (PROSES)",
          "Kolom: Aspek | Skor 4 (SB) | Skor 3 (B) | Skor 2 (C) | Skor 1 (K) — untuk aspek Partisipasi Diskusi & Kolaborasi.",
          "Konversi Skor: SB (Sangat Baik) = 4, B (Baik) = 3, C (Cukup) = 2, K (Kurang) = 1.",
          "",
          "[PAGE BREAK]",
          "FORMAT ASESMEN SUMATIF (AKHIR)",
          hasQuestionBank
            ? `Header 2 tingkat: No. | Nama Murid | Skor (di-merge mencakup sub-kolom: ${sumatifHeaderCols}) | Skor | Nilai Akhir | Ket. (${assessmentRowInstruction}).`
            : `Kolom: No. | Nama Murid | Bentuk Penilaian | Nilai Akhir | Ket. (${assessmentRowInstruction}).`
        );
      }
      if (mc.includeDifferentiation) {
        lines.push(
          "",
          "STRATEGI DIFERENSIASI",
          "- Pendampingan Awal / Perlu Bimbingan: ...",
          "- Pengayaan / Tingkat Lanjut: ..."
        );
      }
      if (mc.includeGlossary) {
        lines.push("", "GLOSARIUM & DAFTAR PUSTAKA RINGKAS", "- ...");
      }
      return lines;
    };

    const buildBakuUnitSkeleton = (opts: {
      unitTitlePrefix?: string;
      materi: string;
      durasiText: string;
      meetingsRow: string;
      tpText: string;
      kktpText?: string;
      meetingsLabel?: string;
    }): string[] => [
      opts.unitTitlePrefix ? opts.unitTitlePrefix : "Perencanaan Pembelajaran (bold, rata tengah, TANPA kop sekolah)",
      "Tabel Identitas (tanpa baris header, 3 kolom lebar tetap: Label 28% | ':' 3% rata tengah | Nilai 69%, border luar tipis 0.5 pt tanpa garis vertikal di sekitar ':', cantSplit tiap baris):",
      `- Nama Penyusun | : | ${teacherName}`,
      `- Instansi | : | ${schoolName}`,
      `- Jenjang | : | Sekolah Dasar`,
      `- Kelas/Fase | : | ${gradePhase}`,
      `- Mata Pelajaran | : | ${subjectName}`,
      `- Materi | : | ${opts.materi}`,
      `- Durasi / Alokasi | : | ${opts.durasiText}`,
      `- Jumlah Pertemuan | : | ${opts.meetingsRow}`,
      "  (Aturan wrapping wajib: bila teks nilai panjang hingga turun baris atau melewati halaman dan berlanjut ke bawah, teks lanjutan WAJIB tetap lurus di dalam kolom nilai tepat setelah titik dua — DILARANG melebar ke bawah label atau terpotong di tengah kalimat.)",
      "",
      "Tabel A. Identifikasi (baris judul di-merge 2 kolom, border tipis 0.5 pt):",
      "- Kesiapan Murid: daftar bernomor 1. Tingkat Awal, 2. Tingkat Menengah, 3. Tingkat Lanjut.",
      "- Dimensi Profil Lulusan: daftar bernomor (pilih 3–4 dimensi paling relevan dari 8 Dimensi Profil Lulusan beserta uraian penerapannya).",
      "",
      "Tabel B. Desain Pembelajaran (baris judul di-merge 2 kolom, border tipis 0.5 pt):",
      `- Tujuan Pembelajaran: daftar bernomor indikator pencapaian dari TP: ${opts.tpText}${opts.kktpText ? ` (Acuan KKTP: ${opts.kktpText})` : ""}.`,
      `- Praktik Pedagogik: daftar bernomor penerapan ${mc.learningModel}.`,
      "- Kemitraan Pembelajaran: komunitas belajar sekolah / orang tua / lingkungan sekitar.",
      "- Lingkungan Pembelajaran: 1. Kelas (penataan ruang diskusi & praktik), 2. Alat dan Bahan.",
      "- Pemanfaatan Digital: media digital sederhana / alat peraga konkret sesuai kondisi kelas.",
      "",
      "Tabel C. Pengalaman Belajar (3 kolom: Tahap Pembelajaran | Kegiatan | Durasi):",
      ...(opts.meetingsLabel ? [`(${opts.meetingsLabel})`] : []),
      "- Baris 1: Memahami (berkesadaran, bermakna, menggembirakan) — langkah bernomor native Word + durasi menit.",
      "- Baris 2: Mengaplikasikan (berkesadaran, bermakna, menggembirakan) — langkah bernomor native Word + durasi menit.",
      "- Baris 3: Merefleksi (berkesadaran, bermakna) — langkah bernomor native Word + durasi menit.",
      "",
      "Tabel D. Asesmen Pembelajaran (baris judul di-merge 2 kolom, border tipis 0.5 pt):",
      "- Asesmen Diagnostik (Awal): pertanyaan lisan untuk mengukur pengetahuan awal murid.",
      "- Asesmen Formatif (Proses): observasi partisipasi dan kolaborasi murid dalam kelompok.",
      hasQuestionBank
        ? `- Asesmen Sumatif (Akhir): penilaian melalui ${questionPurposeLabel} sebanyak ${qCount} soal.`
        : "- Asesmen Sumatif (Akhir): penilaian akhir melalui tes tertulis / unjuk kerja sesuai TP.",
      "",
      "Blok Tanda Tangan (2 kolom TANPA border, tepat setelah Tabel D):",
      `- Kiri: Mengetahui, / Kepala Sekolah, / [ruang tanda tangan] / ${principalName} / NIP ${principalNip}`,
      `- Kanan: ${placeCity}, ${rppDateLabel} / Guru Kelas, / [ruang tanda tangan] / ${teacherName} / NIP ${teacherNip}`,
      ...buildBakuLampiranLines(opts.materi),
    ];

    const lampiranItems: string[] = [];
    if (mc.includeLkpd) {
      lampiranItems.push(`LKPD Siap Cetak (${qCount} soal beserta ruang jawab)`);
    }
    if (mc.includeMaterial) {
      lampiranItems.push("Bahan Bacaan / Materi Ajar Ringkas beserta contoh konkret sesuai kehidupan SD");
    }
    if (mc.includeDifferentiation) {
      lampiranItems.push("Diferensiasi (strategi pendampingan bagi siswa perlu bimbingan & pengayaan bagi siswa mahir)");
    }
    if (mc.includeReflection) {
      lampiranItems.push("Pertanyaan Refleksi Guru & Refleksi Murid");
    }
    if (mc.includeGlossary) {
      lampiranItems.push("Glosarium Istilah Penting & Daftar Pustaka Ringkas");
    }
    const lampiranBlock =
      lampiranItems.length > 0
        ? [
            isFull ? "## E. Lampiran Lengkap" : "## E. Lampiran Ringkas",
            ...lampiranItems.map((l, idx) => `### ${idx + 1}. ${l}`),
          ].join("\n")
        : "## E. Lampiran Ringkas\n### 1. Catatan Tindak Lanjut Guru";

    const assessmentBlock = mc.includeAssessmentRubric
      ? [
          "## D. Asesmen & Rubrik KKTP",
          "- Asesmen Awal: ...",
          "- Asesmen Proses (Formatif): ...",
          "- Asesmen Akhir (Sumatif + Kunci Jawaban Singkat): ...",
          "| Tingkat | Interval | Deskriptor Konkret |",
          "| :--- | :--- | :--- |",
          "| Baru Berkembang | 0 – 40% | ... |",
          "| Layak | 41 – 65% | ... |",
          "| Cakap | 66 – 85% | ... |",
          "| Mahir | 86 – 100% | ... |",
        ].join("\n")
      : "## D. Asesmen Pembelajaran\n- Asesmen Awal: ...\n- Asesmen Proses (Formatif): ...\n- Asesmen Akhir (Sumatif): ...";

    const contextLine = mc.classroomContext.trim()
      ? `- **Konteks & Sarana Kelas:** ${mc.classroomContext.trim()}`
      : "- **Konteks & Sarana Kelas:** Sesuaikan dengan sarana standar SD (papan tulis, buku paket, alat peraga sederhana).";

    const isMultiTp = !tpItem && tpItems.length > 0;
    if (isMultiTp) {
      const totalJp = tpItems.reduce((sum, t) => sum + (t.jp_allocation || 2), 0);
      const totalMinutesAll = totalJp * 35;
      const tpRows = tpItems.map(
        (t, i) =>
          `| ${i + 1} | ${t.tp_code} | ${t.material_scope || "-"} | ${t.description} | ${t.jp_allocation || 2} JP | ${t.taxonomy_level || "C2 Memahami"} | ${t.kktp_criteria?.trim() || "-"} |`
      );
      const meetingsNote =
        mc.meetings && mc.meetings > 0
          ? `${mc.meetings} pertemuan per TP`
          : "otomatis proporsional dari JP masing-masing TP (1 pertemuan = ±2 JP / 70 menit)";

      return [
        isBakuRpp
          ? `Buatkan file Microsoft Word (.docx) bernama "${(params.wordOutput?.outputFileName || "").trim() || buildWordOutputFileName({ kind: "modul_ajar", subjectName, phase, semester: smt })}" berisi Paket Perencanaan Pembelajaran Mendalam — ${subjectName} Semester ${smt} (${tpItems.length} Unit ATP).`
          : `# Paket Modul Ajar ${subjectName} — Semester ${smt} (${tpItems.length} Unit)`,
        "",
        "## 1. Data Resmi (Terisi Otomatis — Gunakan Persis)",
        `- Satuan Pendidikan : ${schoolName}`,
        `- Nama Penyusun     : ${teacherName} (NIP ${teacherNip})`,
        `- Kepala Sekolah    : ${principalName} (NIP ${principalNip})`,
        `- Tempat & Tanggal  : ${placeCity}, ${rppDateLabel}`,
        `- Jenjang / Kelas / Fase / Semester : Sekolah Dasar · ${gradePhase}`,
        `- Mata Pelajaran    : ${subjectName}`,
        `- Tahun Ajaran      : ${params.activeYear?.year_label || "-"}`,
        `- Model Pembelajaran: ${mc.learningModel}`,
        `- Rencana Pertemuan : ${meetingsNote}`,
        `- Total Durasi      : ${totalJp} JP (${totalMinutesAll} menit)`,
        ...(hasQuestionBank
          ? [`- Jumlah Soal per Unit : ${qCount} soal Pilihan Ganda (untuk ${questionPurposeLabel})`]
          : []),
        contextLine,
        refs,
        "",
        "### Daftar Unit ATP Semester " + smt,
        "| No | Kode TP | Lingkup Materi | Deskripsi TP | JP | Level | KKTP |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
        ...tpRows,
        ...(isBakuRpp && shouldIncludeStudents
          ? ["", `### Daftar Murid Kelas Aktif (${studentList.length} siswa — masukkan langsung ke 3 tabel asesmen)`, studentListBlock]
          : []),
        "",
        "## 2. Aturan Format Dokumen Word (.docx)",
        "- Ukuran kertas, orientasi, font, margin, footer & blok tanda tangan WAJIB persis sesuai Bagian 4.",
        "- Gunakan **penomoran asli Word (native numbering)** di dalam sel tabel, **DILARANG** memakai tag `<br>`, emoji, shading warna berlebihan, atau baris header palsu.",
        "- **Seluruh titik dua (`:`) WAJIB sejajar lurus vertikal di seluruh dokumen:** Setiap daftar `Label : Nilai` atau baris isian (**Tabel Identitas, Kisi-Kisi, LKM, LKM Kelompok, Lembar Refleksi, Asesmen, maupun Lampiran**) **WAJIB** menggunakan **tabel 3 kolom lebar tetap** (`Label | ':' | Nilai`, tanpa garis vertikal di sisi `:`) atau **tab stop / hanging indent** di Word — **DILARANG** memakai spasi biasa (*spacebar*) karena pada font proporsional titik dua tidak akan sejajar. Teks panjang yang turun baris maupun berpindah ke halaman berikutnya WAJIB tetap lurus tepat di belakang titik dua (`:`). Aktifkan `cantSplit` pada tiap baris pendek dan `tblHeader` pada header tabel panjang.",
        "- Setiap unit ATP wajib lengkap sendiri (dilarang menyingkat atau menulis *\"lanjutkan dengan pola yang sama\"*), dipisah **Page Break** baru.",
        "- Gunakan istilah resmi **8 Dimensi Profil Lulusan** (bukan *P5 / 6 Dimensi*).",
        "",
        buildWordSpecSection(params),
        "",
        "## 5. Susunan Halaman Dokumen (WAJIB Persis)",
        "Buat Peta Alokasi Waktu di halaman awal (Unit | Kode TP | Lingkup Materi | JP | Pertemuan), lalu ulang susunan berikut untuk setiap unit ATP:",
        "",
        ...(isBakuRpp
          ? buildBakuUnitSkeleton({
              unitTitlePrefix: "Perencanaan Pembelajaran — Unit [N] ([Kode TP]) (TANPA kop sekolah)",
              materi: "[Lingkup Materi Unit N]",
              durasiText: "[X] JP ([Y] menit)",
              meetingsRow:
                mc.meetings && mc.meetings > 0
                  ? `${mc.meetings} kali pertemuan (@ ±[Z] menit/pertemuan)`
                  : "[M] kali pertemuan (otomatis 1 pertemuan = ±2 JP / 70 menit)",
              tpText: "[Deskripsi TP Unit N]",
              meetingsLabel: "Wajib sebutkan pembagian Pertemuan 1..[M]; total menit seluruh tahap wajib tepat [Y] menit",
            })
          : [
              `# Modul Ajar Unit 1 — [Kode TP]`,
              "## A. Identifikasi",
              "## B. Desain Pembelajaran",
              "## C. Pengalaman Belajar",
              assessmentBlock,
              lampiranBlock,
            ]),
        "",
        "Langsung hasilkan file `.docx` siap cetak tanpa pembuka atau penutup basa-basi.",
      ].join("\n");
    }

    const tpCode = tpItem?.tp_code || "TP";
    const tpDesc = tpItem?.description || "-";
    const scope = tpItem?.material_scope || tpDesc;
    const tax = tpItem?.taxonomy_level || "C2 Memahami";
    const jpCount = tpItem?.jp_allocation || 2;
    const totalMinutes = jpCount * 35;
    const meetings =
      mc.meetings && mc.meetings > 0
        ? mc.meetings
        : Math.max(1, Math.ceil(jpCount / 2));
    const minutesPerMeeting = Math.round(totalMinutes / meetings);

    return [
      isBakuRpp
        ? `Buatkan file Microsoft Word (.docx) bernama "${(params.wordOutput?.outputFileName || "").trim() || buildWordOutputFileName({ kind: "modul_ajar", subjectName, phase, semester: smt, tpCode })}" dengan format bersih polos hitam-putih persis struktur Perencanaan Pembelajaran Mendalam berikut.`
        : `# Modul Ajar ${subjectName} — Semester ${smt} (${tpCode})`,
      "",
      "## 1. Data Resmi (Terisi Otomatis — Gunakan Persis)",
      `- Satuan Pendidikan : ${schoolName}`,
      `- Nama Penyusun     : ${teacherName} (NIP ${teacherNip})`,
      `- Kepala Sekolah    : ${principalName} (NIP ${principalNip})`,
      `- Tempat & Tanggal  : ${placeCity}, ${rppDateLabel}`,
      `- Jenjang / Kelas / Fase / Semester : Sekolah Dasar · ${gradePhase}`,
      `- Mata Pelajaran    : ${subjectName}`,
      `- Tahun Ajaran      : ${params.activeYear?.year_label || "-"}`,
      `- Kode & Deskripsi TP : ${tpCode} — ${tpDesc}`,
      `- Materi            : ${scope}`,
      `- Level Kognitif    : ${tax}`,
      ...(kktpNote ? [`- Acuan KKTP        : ${kktpNote}`] : []),
      `- Model Pembelajaran: ${mc.learningModel}`,
      `- Durasi            : ${jpCount} JP (${totalMinutes} menit) · ${meetings} pertemuan (±${minutesPerMeeting} menit/pertemuan)`,
      ...(hasQuestionBank
        ? [`- Jumlah Soal       : ${qCount} soal Pilihan Ganda (untuk ${questionPurposeLabel})`]
        : []),
      contextLine,
      refs,
      ...(isBakuRpp && shouldIncludeStudents
        ? ["", `### Daftar Murid Kelas Aktif (${studentList.length} siswa — masukkan langsung ke 3 tabel asesmen)`, studentListBlock]
        : []),
      "",
      "## 2. Aturan Format Dokumen Word (.docx)",
      `- Total durasi pada C. Pengalaman Belajar WAJIB tepat **${totalMinutes} menit** dan dibagi jelas menjadi **${meetings} kali pertemuan** (±${minutesPerMeeting} menit/pertemuan).`,
      "- Gunakan **penomoran asli Word (native numbering)** di dalam sel tabel, **DILARANG** memakai tag `<br>`, emoji, shading warna berlebihan, atau baris header palsu.",
      "- **Seluruh titik dua (`:`) WAJIB sejajar lurus vertikal di seluruh dokumen:** Setiap daftar `Label : Nilai` atau baris isian (**Tabel Identitas, Kisi-Kisi, LKM, LKM Kelompok, Lembar Refleksi, Asesmen, maupun Lampiran**) **WAJIB** menggunakan **tabel 3 kolom lebar tetap** (`Label | ':' | Nilai`, tanpa garis vertikal di sisi `:`) atau **tab stop / hanging indent** di Word — **DILARANG** memakai spasi biasa (*spacebar*) karena pada font proporsional titik dua tidak akan sejajar. Teks panjang yang turun baris maupun berpindah ke halaman berikutnya WAJIB tetap lurus tepat di belakang titik dua (`:`). Aktifkan `cantSplit` pada tiap baris pendek dan `tblHeader` pada header tabel panjang.",
      "- Gunakan istilah resmi **8 Dimensi Profil Lulusan** (bukan *P5 / 6 Dimensi*).",
      "",
      buildWordSpecSection(params),
      "",
      "## 5. Susunan Halaman Dokumen (WAJIB Persis)",
      ...(isBakuRpp
        ? buildBakuUnitSkeleton({
            materi: scope,
            durasiText: `${jpCount} JP (${totalMinutes} menit)`,
            meetingsRow: `${meetings} kali pertemuan (±${minutesPerMeeting} menit/pertemuan)`,
            tpText: tpDesc,
            kktpText: kktpNote,
            meetingsLabel:
              meetings > 1
                ? `Jabarkan lengkap ${meetings} pertemuan (@ ±${minutesPerMeeting} menit); jumlah menit keseluruhan tepat ${totalMinutes} menit`
                : `Jumlah menit Memahami + Mengaplikasikan + Merefleksi tepat ${totalMinutes} menit`,
          })
        : [
            `# Modul Ajar ${subjectName} — ${tpCode}`,
            "## A. Identifikasi",
            "## B. Desain Pembelajaran",
            "## C. Pengalaman Belajar",
            assessmentBlock,
            lampiranBlock,
          ]),
      "",
      "Langsung hasilkan file `.docx` siap cetak tanpa pembuka atau penutup basa-basi.",
    ].join("\n");
  }

  if (kind === "kisi_soal") {
    const tpList = tpItems.length > 0 ? tpItems : tpItem ? [tpItem] : [];
    const totalQuestions = pgCount + essayCount;
    const kisiPrincipal = params.school?.principal_name?.trim() || "[Nama Kepala Sekolah]";
    const kisiPrincipalNip = params.school?.principal_nip?.trim() || "-";
    const kisiTeacher =
      activeClass?.homeroom_teacher_name?.trim() ||
      params.teacherFallbackName?.trim() ||
      "[Nama Guru Kelas]";
    const kisiTeacherNip =
      activeClass?.homeroom_teacher_nip?.trim() ||
      params.teacherFallbackNip?.trim() ||
      "-";
    const kisiPlace = resolveSchoolReportPlace(params.school, "Tempat");
    const kisiDateLabel = formatDateId(
      params.activeYear?.final_report_date || new Date(),
      formatDateId(new Date())
    );
    const tpLines = tpList.map(
      (t, i) => `| ${i + 1} | ${t.tp_code} | ${t.description} | ${t.taxonomy_level || "C2 Memahami"} |`
    );

    return [
      `# PRD: Kisi-Kisi, Naskah Soal & Kunci Jawaban — ${examTitle}`,
      "",
      "## 1. Peran & Konteks Resmi",
      "Anda adalah **Penulis Soal SD Profesional** sesuai Panduan Pembelajaran dan Asesmen Kemendikdasmen 2025.",
      "",
      metaTable,
      "",
      "### Bahan Resmi Acuan",
      refs,
      `- **Jenis Asesmen:** ${examTitle}`,
      `- **Komposisi Soal Wajib:** **Total ${totalQuestions} soal** — terdiri dari **${pgCount} Pilihan Ganda** (A–D) dan **${essayCount} Uraian / Isian**`,
      "",
      "### Daftar Tujuan Pembelajaran (TP)",
      tpLines.length > 0
        ? ["| No | Kode TP | Deskripsi TP | Level |", "| :--- | :--- | :--- | :--- |", ...tpLines].join("\n")
        : `- (Sesuaikan dengan Fase ${phase} ${subjectName}.)`,
      "",
      "## 2. Tujuan & Kriteria Keberhasilan",
      `- Jumlah soal **tepat ${totalQuestions} soal** (${pgCount} PG + ${essayCount} Uraian), terbagi proporsional ke seluruh TP.`,
      `- Sebaran tingkat kesukaran seimbang: **Mudah (C1–C2) ±30%**, **Sedang (C3) ±50%**, **Sulit/Penalaran ringan (C4) ±20%**.`,
      `- Bahasa sederhana, kontekstual kehidupan sehari-hari siswa ${activeClass?.grade_label || `Fase ${phase}`}.`,
      "- Setiap PG memiliki tepat **1 jawaban benar pasti** dan 3 pengecoh logis.",
      "- **Perataan titik dua (`:`) WAJIB sejajar lurus vertikal di seluruh dokumen:** setiap baris `Label : Nilai` maupun isian identitas (`Nama`, `No. Absen`, `Kelas`, `Hari/Tanggal`, `Nilai`) **WAJIB** menggunakan **tabel 3 kolom lebar tetap** (`Label | ':' | Nilai`, tanpa garis vertikal di sisi `:`) atau **tab stop / hanging indent** — **DILARANG** memakai spasi biasa (*spacebar*).",
      "- Gunakan **`[PAGE BREAK]`** agar guru dapat memfotokopi **Naskah Soal** tanpa ikut mencetak Kisi-Kisi maupun Kunci Jawaban.",
      "",
      buildCommonGuardrails(false),
      "",
      buildWordSpecSection(params),
      "",
      "## 5. Kontrak Isi & Struktur Dokumen (WAJIB Persis)",
      "```markdown",
      `# Kisi-Kisi, Naskah Soal & Kunci Jawaban — ${examTitle} (${subjectName})`,
      "## A. Ringkasan Sebaran Soal & Level Kognitif",
      `- Total Soal: ${totalQuestions} soal (${pgCount} PG + ${essayCount} Uraian)`,
      "| Level Kognitif | Kategori | Jumlah Soal | Nomor Soal |",
      "| :--- | :--- | :--- | :--- |",
      "| C1–C2 | Mudah | ... | ... |",
      "| C3 | Sedang | ... | ... |",
      "| C4 | Sulit | ... | ... |",
      "",
      "## B. Tabel Kisi-Kisi Soal",
      "| No Soal | Kode TP | Indikator Soal | Level Kognitif | Bentuk |",
      "| :--- | :--- | :--- | :--- | :--- |",
      "| 1 | ... | ... | C2 | PG |",
      "",
      `Blok Tanda Tangan (2 kolom TANPA border, tepat di bawah Tabel Kisi-Kisi):`,
      `- Kiri: Mengetahui, / Kepala Sekolah, / [ruang tanda tangan] / ${kisiPrincipal} / NIP ${kisiPrincipalNip}`,
      `- Kanan: ${kisiPlace}, ${kisiDateLabel} / Guru Kelas, / [ruang tanda tangan] / ${kisiTeacher} / NIP ${kisiTeacherNip}`,
      "",
      "[PAGE BREAK]",
      `# NASKAH SOAL ${examTitle.toUpperCase()} — ${subjectName.toUpperCase()}`,
      "Tabel Identitas Peserta Didik (3 kolom TANPA border: Label 24% | ':' 3% rata tengah | Isian 73% — DILARANG spasi biasa):",
      "- Nama | : | ________________________________________",
      "- No. Absen | : | ________________________________________",
      "- Kelas | : | ________________________________________",
      "- Hari / Tanggal | : | ________________________________________",
      "- Nilai | : | ____________________",
      "",
      "**Petunjuk Pengerjaan:**",
      "1. Berdoalah sebelum mengerjakan soal.",
      "2. Tulis nama lengkap, nomor absen, dan kelas dengan rapi.",
      "3. Kerjakan soal yang paling mudah terlebih dahulu.",
      "4. Periksa kembali jawaban sebelum dikumpulkan.",
      "",
      "### I. Soal Pilihan Ganda",
      "1. [Pertanyaan jelas tanpa gambar rumit]",
      "   - A. ...",
      "   - B. ...",
      "   - C. ...",
      "   - D. ...",
      "### II. Soal Uraian / Isian",
      "1. [Pertanyaan uraian]",
      "",
      "[PAGE BREAK]",
      `# KUNCI JAWABAN & PEDOMAN PENSKORAN — ${examTitle.toUpperCase()}`,
      "### I. Kunci Jawaban Pilihan Ganda",
      "| No | Kunci |",
      "| :--- | :--- |",
      "| 1 | A |",
      isFull
        ? "### II. Kunci & Rubrik Penskoran Uraian\n| No | Kunci Jawaban | Skor Maks | Kriteria Penskoran (0–4) |\n| :--- | :--- | :--- | :--- |\n| 1 | ... | 4 | ... |\n### III. Rumus Nilai Akhir & Tindak Lanjut\n- Rumus skor 0–100 + ringkasan tindak lanjut (<66 Remedial, 66–85 Tuntas, 86–100 Pengayaan)."
        : "### II. Kunci Jawaban Singkat Uraian\n| No | Kunci Jawaban | Skor Maks |\n| :--- | :--- | :--- |\n| 1 | ... | 4 |",
      "",
      `Blok Tanda Tangan (2 kolom TANPA border, tepat di bawah Kunci & Penskoran):`,
      `- Kiri: Mengetahui, / Kepala Sekolah, / [ruang tanda tangan] / ${kisiPrincipal} / NIP ${kisiPrincipalNip}`,
      `- Kanan: ${kisiPlace}, ${kisiDateLabel} / Guru Kelas, / [ruang tanda tangan] / ${kisiTeacher} / NIP ${kisiTeacherNip}`,
      "```",
      "",
      "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
      "- [ ] File `.docx` telah dibuat sesuai kertas, orientasi, font, margin & nama file di Bagian 4 (atau cadangan Markdown bersih).",
      `- [ ] Jumlah nomor PG tepat **${pgCount}**, Uraian tepat **${essayCount}**, dan total tepat **${totalQuestions}**.`,
      "- [ ] Setiap nomor di Ringkasan Sebaran & Kisi-Kisi cocok 100% dengan nomor di Naskah Soal dan Kunci Jawaban.",
      "- [ ] Seluruh titik dua (`:`) sejajar lurus vertikal tanpa spasi biasa (*spacebar*).",
      "- [ ] `Kisi-Kisi`, `Naskah Soal`, dan `Kunci Jawaban` sudah dipisah **`[PAGE BREAK]`** dan blok TTD Kepala Sekolah/Guru lengkap.",
      "- [ ] Tidak ada jawaban ganda, tidak ada soal ambigu, tidak ada nama siswa nyata.",
      "- [ ] Output langsung berupa dokumen bersih (tanpa pembuka basa-basi).",
    ].join("\n");
  }

  // rubrik_kktp
  const tpCode = tpItem?.tp_code || "TP";
  const tpDesc = tpItem?.description || "-";
  const intervalTable = [
    "| Tingkat | Interval Nilai | Makna Resmi |",
    "| :--- | :--- | :--- |",
    ...KKTP_VALUE_INTERVALS.map((iv) => `| ${iv.level} | ${iv.range} | ${iv.status} |`),
  ].join("\n");

  return [
    `# PRD: Rubrik KKTP 4 Tingkat — ${subjectName} (${tpCode})`,
    "",
    "## 1. Peran & Konteks Resmi",
    "Anda adalah **Pengembang Asesmen SD** yang menguasai Panduan Pembelajaran dan Asesmen (PPA) Kemendikdasmen 2025.",
    "",
    metaTable,
    "",
    "### Bahan Resmi Acuan",
    refs,
    `- **Kode & Deskripsi TP:** ${tpCode} — ${tpDesc}`,
    `- **Lingkup Materi:** ${tpItem?.material_scope || "-"}`,
    "",
    intervalTable,
    "",
    "## 2. Tujuan & Kriteria Keberhasilan",
    "- Setiap tingkat menggambarkan **perilaku/hasil nyata siswa** terkait materi TP (bukan kalimat umum seperti *belum paham* / *sudah sangat paham*).",
    "- Siap **langsung ditempel balik** ke form edit Rubrik KKTP aplikasi tanpa merapikan manual.",
    "",
    buildCommonGuardrails(false),
    "",
    "## 4. Kontrak Format Output (WAJIB Persis)",
    "Kembalikan **tepat 4 baris berlabel berikut** di bagian paling atas (tanpa nomor urut atau bullet):",
    "",
    "```markdown",
    "Baru Berkembang: [1 kalimat konkret indikator awal/perlu bimbingan pada materi ini]",
    "Layak: [1 kalimat konkret indikator dasar/cukup pada materi ini]",
    "Cakap: [1 kalimat konkret indikator sesuai harapan pada materi ini]",
    "Mahir: [1 kalimat konkret indikator sangat baik/mandiri/bernalar tinggi pada materi ini]",
    "```",
    ...(isFull
      ? [
          "",
          "Setelah blok 4 baris di atas, tambahkan tepat 2 bagian berikut:",
          "```markdown",
          "## Dimensi Profil Lulusan Relevan",
          "- [Nama Dimensi 1]: [alasan singkat]",
          "- [Nama Dimensi 2]: [alasan singkat]",
          "## Ceklis Observasi Guru",
          "| Indikator Pengamatan | Ya | Belum | Catatan |",
          "| :--- | :--- | :--- | :--- |",
          "| ... | ☐ | ☐ | ... |",
          "```",
        ]
      : []),
    "",
    "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
    "- [ ] File `.docx` telah dibuat sesuai kertas, orientasi, font, margin & nama file di Bagian 4 (atau cadangan Markdown bersih).",
    "- [ ] Tepat 4 baris `Baru Berkembang:`, `Layak:`, `Cakap:`, `Mahir:` hadir dengan awalan persis.",
    "- [ ] Setiap baris menyebut objek/materi spesifik dari TP.",
    "- [ ] Tidak ada nama/NISN siswa dan tidak ada pembuka basa-basi.",
  ].join("\n");
}

/**
 * Mengurai 4 tingkat rubrik hasil tempel balik dari AI mana pun.
 * Mendukung format baris berlabel (`Baru Berkembang: ...`), heading Markdown,
 * bold (`**Baru Berkembang**: ...`), maupun tabel Markdown (`| Baru Berkembang | 0–40% | ... |`).
 */
export function parseRubricPasteFromAi(rawText: string): Partial<{
  baruBerkembang: string;
  layak: string;
  cakap: string;
  mahir: string;
}> {
  const result: Partial<{
    baruBerkembang: string;
    layak: string;
    cakap: string;
    mahir: string;
  }> = {};

  for (const rawLine of rawText.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // 1. Format tabel Markdown: | Baru Berkembang | 0 - 40% | Deskripsi |
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => c.replace(/\*\*/g, "").trim());
      if (cells.length >= 2) {
        const label = cells[0].toLowerCase();
        const value = (cells.length >= 3 ? cells[2] : cells[1]).trim();
        if (!value || value === "..." || /^[-:]+$/.test(value)) continue;
        if (label.includes("baru berkembang")) result.baruBerkembang = value;
        else if (label === "layak") result.layak = value;
        else if (label === "cakap") result.cakap = value;
        else if (label === "mahir") result.mahir = value;
        continue;
      }
    }

    // 2. Format baris berlabel: "Baru Berkembang: ..." / "**Layak**: ..." / "- Cakap: ..."
    const clean = trimmed
      .replace(/^#{1,4}\s+/, "")
      .replace(/^[-•*]\s+/, "")
      .replace(/^\d+[.)]\s+/, "")
      .replace(/\*\*/g, "")
      .trim();

    const mBB = clean.match(/^baru\s+berkembang(?:\s*\([^)]*\))?\s*[:\-–]\s*(.+)$/i);
    if (mBB) {
      result.baruBerkembang = mBB[1].trim();
      continue;
    }
    const mL = clean.match(/^layak(?:\s*\([^)]*\))?\s*[:\-–]\s*(.+)$/i);
    if (mL) {
      result.layak = mL[1].trim();
      continue;
    }
    const mC = clean.match(/^cakap(?:\s*\([^)]*\))?\s*[:\-–]\s*(.+)$/i);
    if (mC) {
      result.cakap = mC[1].trim();
      continue;
    }
    const mM = clean.match(/^mahir(?:\s*\([^)]*\))?\s*[:\-–]\s*(.+)$/i);
    if (mM) {
      result.mahir = mM[1].trim();
    }
  }
  return result;
}
