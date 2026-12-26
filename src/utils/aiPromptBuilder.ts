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
export type ModulQuestionType = "pg_dan_isian" | "pg" | "isian_singkat";

export interface AiModulAjarConfig {
  templateFormat: ModulTemplateFormat;
  meetings: number;
  learningModel: ModulLearningModel;
  lkmQuestionCount: number;
  pgQuestionCount?: number;
  isianQuestionCount?: number;
  questionType: ModulQuestionType;
  rppDate: string;
  includeLkpd: boolean;
  includeGroupLkm: boolean;
  includeMaterial: boolean;
  includeMaterialImages: boolean;
  includeKisiKisiSoal: boolean;
  includeAssessmentRubric: boolean;
  includeDifferentiation: boolean;
  includeReflection: boolean;
  includeGlossary: boolean;
  includeStudentNames: boolean;
  blankAssessmentRows: number;
  classroomContext: string;
}

export const DEFAULT_MODUL_AJAR_CONFIG: AiModulAjarConfig = {
  templateFormat: "pembelajaran_mendalam_baku",
  meetings: 0, // 0 = otomatis hitung dari JP
  learningModel: "Problem Based Learning (Berbasis Masalah)",
  lkmQuestionCount: 10,
  pgQuestionCount: 5,
  isianQuestionCount: 5,
  questionType: "pg_dan_isian",
  rppDate: "",
  includeLkpd: true,
  includeGroupLkm: false,
  includeMaterial: true,
  includeMaterialImages: true,
  includeKisiKisiSoal: true,
  includeAssessmentRubric: true,
  includeDifferentiation: false,
  includeReflection: false,
  includeGlossary: true,
  includeStudentNames: true,
  blankAssessmentRows: 10,
  classroomContext: "",
};

export type PersistedModulAjarPrefs = Pick<
  AiModulAjarConfig,
  | "includeMaterial"
  | "includeMaterialImages"
  | "includeKisiKisiSoal"
  | "includeLkpd"
  | "includeGroupLkm"
  | "includeReflection"
  | "includeAssessmentRubric"
  | "includeDifferentiation"
  | "includeGlossary"
  | "includeStudentNames"
  | "questionType"
  | "pgQuestionCount"
  | "isianQuestionCount"
  | "blankAssessmentRows"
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
      "includeMaterialImages",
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
    if (
      parsed.questionType === "pg_dan_isian" ||
      parsed.questionType === "pg" ||
      parsed.questionType === "isian_singkat"
    ) {
      out.questionType = parsed.questionType;
    }
    if (typeof parsed.pgQuestionCount === "number" && Number.isFinite(parsed.pgQuestionCount)) {
      out.pgQuestionCount = Math.max(0, Math.min(50, Math.round(parsed.pgQuestionCount)));
    }
    if (typeof parsed.isianQuestionCount === "number" && Number.isFinite(parsed.isianQuestionCount)) {
      out.isianQuestionCount = Math.max(0, Math.min(50, Math.round(parsed.isianQuestionCount)));
    }
    if (typeof parsed.blankAssessmentRows === "number" && Number.isFinite(parsed.blankAssessmentRows)) {
      out.blankAssessmentRows = Math.max(1, Math.min(60, Math.round(parsed.blankAssessmentRows)));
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
      includeMaterialImages: cfg.includeMaterialImages,
      includeKisiKisiSoal: cfg.includeKisiKisiSoal,
      includeLkpd: cfg.includeLkpd,
      includeGroupLkm: cfg.includeGroupLkm,
      includeReflection: cfg.includeReflection,
      includeAssessmentRubric: cfg.includeAssessmentRubric,
      includeDifferentiation: cfg.includeDifferentiation,
      includeGlossary: cfg.includeGlossary,
      includeStudentNames: cfg.includeStudentNames,
      questionType: cfg.questionType,
      pgQuestionCount: cfg.pgQuestionCount,
      isianQuestionCount: cfg.isianQuestionCount,
      blankAssessmentRows: cfg.blankAssessmentRows,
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

const SCHEMA_VERSION = "PRD-SD-2.0";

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
      `${tpJpText}${jpRec.jpPerWeek} JP/minggu × ${jpRec.effectiveWeeksPerSemester} minggu = ${jpRec.jpPerSemester} JP/semester (Permendikdasmen 13/2025)`,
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

function resolveWordMetrics(wc: AiWordOutputConfig): {
  fontFamily: string;
  bodyPt: number;
  titlePt: number;
  subHeadingPt: number;
  denseTablePt: number;
  captionPt: number;
  footerPt: number;
  marginCm: number;
  marginCmLabel: string;
  paperWidthCm: number;
  paperHeightCm: number;
  printableWidthCm: number;
  printableWidthLabel: string;
  headerFooterCmLabel: string;
} {
  const fontFamily = wc.fontChoice.startsWith("Times New Roman")
    ? "Times New Roman"
    : wc.fontChoice.startsWith("Calibri")
    ? "Calibri"
    : "Arial";
  const bodyPt = wc.fontChoice.includes("12 pt") ? 12 : 11;
  const titlePt = bodyPt + 2;
  const subHeadingPt = bodyPt;
  const denseTablePt = bodyPt === 12 ? 10 : 9.5;
  const captionPt = bodyPt === 12 ? 10 : 9.5;
  const footerPt = bodyPt === 12 ? 9.5 : 9;

  const marginCm =
    wc.marginChoice === "Rapi (2,5 cm)"
      ? 2.5
      : wc.marginChoice === "Rapat (1,5 cm)"
      ? 1.5
      : 2.0;
  const fmtCm = (v: number) => v.toFixed(1).replace(".", ",");
  const baseW = wc.paperSize === "F4" ? 21.5 : 21.0;
  const baseH = wc.paperSize === "F4" ? 33.0 : 29.7;
  const paperWidthCm = wc.orientation === "landscape" ? baseH : baseW;
  const paperHeightCm = wc.orientation === "landscape" ? baseW : baseH;
  const printableWidthCm = Number((paperWidthCm - marginCm * 2).toFixed(1));

  return {
    fontFamily,
    bodyPt,
    titlePt,
    subHeadingPt,
    denseTablePt,
    captionPt,
    footerPt,
    marginCm,
    marginCmLabel: fmtCm(marginCm),
    paperWidthCm,
    paperHeightCm,
    printableWidthCm,
    printableWidthLabel: fmtCm(printableWidthCm),
    headerFooterCmLabel: fmtCm(Math.min(1.0, Math.max(0.8, marginCm * 0.5))),
  };
}

function buildWordSpecSection(params: BuildAiPromptParams): string {
  const wc: AiWordOutputConfig = {
    ...DEFAULT_WORD_OUTPUT_CONFIG,
    ...(params.wordOutput ?? {}),
  };
  const wm = resolveWordMetrics(wc);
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
  const isModulAjar = params.kind === "modul_ajar";

  const elements: string[] = [];
  if (!isModulAjar && wc.includeKop) {
    elements.push(`Kop sekolah (${params.school?.name || "[Nama Sekolah]"})`);
  }
  if (isModulAjar) {
    elements.push(
      isDeepBaku
        ? `TANPA kop sekolah di halaman 1 (langsung judul rata tengah: Perencanaan Pembelajaran, ${wm.titlePt} pt bold)`
        : `TANPA kop sekolah di halaman 1 (langsung judul rata tengah: Modul Ajar, ${wm.titlePt} pt bold)`
    );
    elements.push(`1 font global seragam \`${wm.fontFamily}\` di Normal style, seluruh rFonts (ascii/hAnsi/cs/eastAsia), paragraf, sel tabel, caption gambar, & footer (isi ${wm.bodyPt} pt, tabel padat ${wm.denseTablePt} pt, caption ${wm.captionPt} pt, footer ${wm.footerPt} pt)`);
    elements.push("Gaya polos hitam-putih bersih tanpa warna latar mencolok, tanpa emoji, border tipis 0.5 pt hitam (#000000), tblLayout=fixed, autofit=False, dan tblGrid eksplisit");
    elements.push("Native Word numbering (w:numPr / abstractNum dengan numId terpisah agar mulai ulang dari 1 di tiap daftar/sel, hanging indent 0,55 cm — DILARANG angka manual teks biasa & DILARANG tag <br>)");
    elements.push("Tabel Identitas WAJIB 3 kolom lebar tetap (Label 28% | ':' 3% rata tengah | Nilai 69%) tanpa garis vertikal di sisi titik dua, cantSplit pada tiap baris, dan indentasi gantung (hanging indent) agar teks panjang yang turun baris atau berlanjut ke halaman berikutnya tetap lurus sejajar tepat setelah titik dua (:)");
    elements.push("Seluruh tanda titik dua (:) di bagian mana pun (Tabel Identitas, Kisi-Kisi, LKM, LKM Kelompok, Lembar Refleksi, Asesmen, Lampiran) WAJIB sejajar lurus vertikal dengan tabel 3 kolom lebar tetap atau tab stop — DILARANG memakai spasi biasa (spacebar)");
  }
  if (wc.includeBorderedTables) {
    elements.push("Tabel berbingkai rapi dengan header diulang (tblHeader) dan cantSplit bila pindah halaman");
  }
  elements.push("Header kosong bersih (tidak mengulang judul atau kop di halaman 2+)");
  if (wc.includePageNumbers) {
    const footerLeftLabel =
      params.kind === "modul_ajar"
        ? isDeepBaku
          ? `Perencanaan Pembelajaran — ${params.subjectName} · ${teacher}`
          : `Modul Ajar — ${params.subjectName} · ${teacher}`
        : params.kind === "kisi_soal"
        ? `${params.examTitle || "Sumatif Akhir Semester (SAS)"} — ${params.subjectName}`
        : `Rubrik KKTP — ${params.subjectName}`;
    elements.push(
      `Footer asli Word seragam (footer_distance ${wm.headerFooterCmLabel} cm, garis tipis atas 0.5 pt #888888, font ${wm.fontFamily} ${wm.footerPt} pt miring warna #444444, tabel 2 kolom tanpa border 70% kiri | 30% kanan): kiri "${footerLeftLabel}", kanan field asli Word PAGE / NUMPAGES ("Halaman X dari Y")`
    );
  }
  if (wc.includeSignatures) {
    elements.push(
      `Blok tanda tangan 4 kolom TANPA border (lebar tetap 10% kosong | 36% rata kiri | 18% kosong | 36% rata kiri, cantSplit, autofit=False, jarak atas 12 pt): teks rata kiri namun tergeser ke kanan agar simetris kiri-kanan — Kepala Sekolah (${principal}, NIP. ${principalNip}) di kolom 2 & Guru Kelas (${teacher}, NIP. ${teacherNip}) di kolom 4`
    );
  }
  if (isModulAjar) {
    elements.push("Pindah halaman memakai page_break_before=True pada judul lampiran (anti halaman kosong berlebih)");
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
    `| Huruf Global | \`${wm.fontFamily}\` — Judul \`${wm.titlePt} pt\`, Subjudul \`${wm.subHeadingPt} pt\`, Isi \`${wm.bodyPt} pt\`, Tabel Padat \`${wm.denseTablePt} pt\`, Caption \`${wm.captionPt} pt\`, Footer \`${wm.footerPt} pt\` |`,
    `| Margin Eksak | Atas \`${wm.marginCmLabel} cm\`, Bawah \`${wm.marginCmLabel} cm\`, Kiri \`${wm.marginCmLabel} cm\`, Kanan \`${wm.marginCmLabel} cm\`, Gutter \`0 cm\`, Jarak Header/Footer \`${wm.headerFooterCmLabel} cm\` (Lebar area cetak bersih: **\`${wm.printableWidthLabel} cm\`**) |`,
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
    const wm = resolveWordMetrics({
      ...DEFAULT_WORD_OUTPUT_CONFIG,
      ...(params.wordOutput ?? {}),
    });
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
    const qType = mc.questionType || "pg_dan_isian";
    const clampQ = (n: number, min = 1, max = 50) => Math.max(min, Math.min(max, Math.round(n)));
    const fallbackTotal = clampQ(mc.lkmQuestionCount || 10, 1, 50);
    const hasExplicitPg =
      typeof params.modulConfig?.pgQuestionCount === "number" &&
      Number.isFinite(params.modulConfig.pgQuestionCount) &&
      params.modulConfig.pgQuestionCount > 0;
    const hasExplicitIsian =
      typeof params.modulConfig?.isianQuestionCount === "number" &&
      Number.isFinite(params.modulConfig.isianQuestionCount) &&
      params.modulConfig.isianQuestionCount > 0;
    const pgSplit =
      qType === "isian_singkat"
        ? 0
        : qType === "pg"
        ? clampQ(hasExplicitPg ? Number(params.modulConfig?.pgQuestionCount) : fallbackTotal)
        : hasExplicitPg && hasExplicitIsian
        ? clampQ(Number(params.modulConfig?.pgQuestionCount))
        : Math.ceil(fallbackTotal / 2);
    const isianSplit =
      qType === "pg"
        ? 0
        : qType === "isian_singkat"
        ? clampQ(hasExplicitIsian ? Number(params.modulConfig?.isianQuestionCount) : fallbackTotal)
        : hasExplicitPg && hasExplicitIsian
        ? clampQ(Number(params.modulConfig?.isianQuestionCount))
        : Math.max(1, fallbackTotal - pgSplit);
    const qCount = pgSplit + isianSplit;
    const blankRows = Math.max(1, Math.min(60, Math.round(mc.blankAssessmentRows || 10)));
    const questionTypeLabel =
      qType === "pg"
        ? `${pgSplit} soal Pilihan Ganda`
        : qType === "isian_singkat"
        ? `${isianSplit} soal Isian Singkat`
        : `${pgSplit} soal Pilihan Ganda & ${isianSplit} soal Isian Singkat`;
    const studentList = (params.studentNames ?? []).map((n) => n.trim()).filter(Boolean);
    const shouldIncludeStudents = mc.includeStudentNames && studentList.length > 0;
    const studentListBlock = studentList.map((name, idx) => `${idx + 1}. ${name}`).join("\n");
    const assessmentRowInstruction = shouldIncludeStudents
      ? `isi langsung ${studentList.length} baris sesuai daftar murid kelas aktif di Bagian 1`
      : `sediakan ${blankRows} baris kosong bernomor 1–${blankRows} (kolom Nama Murid dikosongkan)`;
    const hasQuestionBank = mc.includeLkpd || mc.includeKisiKisiSoal;
    const questionPurposeLabel =
      mc.includeLkpd && mc.includeKisiKisiSoal
        ? "Lembar Kerja Siswa & Kisi-Kisi"
        : mc.includeKisiKisiSoal
        ? "Kisi-Kisi Soal"
        : "Lembar Kerja Siswa";
    const sumatifHeaderCols = Array.from({ length: qCount }, (_, i) => String(i + 1)).join(" | ");
    const kktpNote = tpItem?.kktp_criteria?.trim() || "";

    const rowCountForSheet = shouldIncludeStudents ? studentList.length : blankRows;
    const canMergeDiagFormatif = rowCountForSheet <= 20;

    const buildCanonicalPageOrderBlock = (): string[] => {
      const steps: string[] = [
        isBakuRpp
          ? "Inti Perencanaan Pembelajaran + Blok Tanda Tangan (Judul → Tabel Identitas → A. Identifikasi → B. Desain Pembelajaran → C. Pengalaman Belajar → D. Asesmen Pembelajaran → Blok Tanda Tangan 4 Kolom Simetris)"
          : "Inti Modul Ajar + Blok Tanda Tangan (Judul → Tabel Identitas → A. Identifikasi → B. Desain Pembelajaran → C. Pengalaman Belajar → D. Asesmen & Tabel KKTP → Blok Tanda Tangan 4 Kolom Simetris)",
      ];
      if (mc.includeMaterial) {
        steps.push(
          mc.includeGlossary
            ? "Bahan Ajar + Glosarium & Daftar Pustaka (menyatu di akhir Bahan Ajar)"
            : "Bahan Ajar"
        );
      } else if (mc.includeGlossary) {
        steps.push("Glosarium & Daftar Pustaka");
      }
      if (mc.includeMaterial) {
        steps.push(
          mc.includeMaterialImages
            ? "Media Pembelajaran + Ilustrasi & Visual Pembelajaran (menyatu)"
            : "Media Pembelajaran"
        );
      }
      if (mc.includeLkpd) steps.push("LKM Individu (siap fotokopi, tanpa kunci jawaban)");
      if (mc.includeGroupLkm) steps.push("LKM Kelompok (siap fotokopi)");
      if (mc.includeReflection) steps.push("Lembar Refleksi Murid (siap fotokopi)");
      if (mc.includeKisiKisiSoal) steps.push("Kisi-Kisi Soal (arsip guru)");
      if (mc.includeLkpd) {
        steps.push(
          mc.includeReflection
            ? "Kunci Jawaban + Rumus Penilaian Refleksi (arsip guru)"
            : "Kunci Jawaban (arsip guru)"
        );
      } else if (mc.includeReflection) {
        steps.push("Rumus Penilaian Refleksi (arsip guru)");
      }
      if (mc.includeAssessmentRubric) {
        steps.push(
          canMergeDiagFormatif
            ? `Format Asesmen Diagnostik + Format & Rubrik Asesmen Formatif (digabung 1 halaman — ${rowCountForSheet} baris, arsip guru)`
            : "Format Asesmen Diagnostik (arsip guru)"
        );
        if (!canMergeDiagFormatif) {
          steps.push("Format & Rubrik Asesmen Formatif (arsip guru)");
        }
        steps.push(
          mc.includeDifferentiation
            ? "Format Asesmen Sumatif + Strategi Diferensiasi (arsip guru)"
            : "Format Asesmen Sumatif (arsip guru)"
        );
      } else if (mc.includeDifferentiation) {
        steps.push("Strategi Diferensiasi (Pendampingan & Pengayaan)");
      }
      return [
        "### Urutan Halaman Dokumen (WAJIB Persis — DILARANG Menukar atau Memindahkan Lampiran)",
        ...steps.map((s, idx) => `${idx + 1}. ${s}`),
        "",
      ];
    };

    const buildBakuLampiranLines = (materiLabel: string): string[] => {
      const lines: string[] = [];

      // 1. Bahan Ajar (+ Glosarium & Daftar Pustaka menyatu di akhir agar hemat kertas)
      if (mc.includeMaterial) {
        lines.push(
          "",
          "[PAGE BREAK]",
          `BAHAN AJAR — ${materiLabel.toUpperCase()}`,
          "WAJIB selaras 1-ke-1 dengan setiap konsep, contoh, dan langkah pada Tabel C. Pengalaman Belajar (tidak boleh ada materi yang disebut di Tabel C tetapi tidak dijelaskan di sini). Susun persis urutan subbagian berikut:",
          `A. Identitas Bahan Ajar — Tabel 3 kolom tanpa border (24% | 3% | 73%): Mata Pelajaran (${subjectName}), Kelas/Fase (${gradePhase}), Lingkup Materi (${materiLabel}), Acuan TP.`,
          "B. Peta Alur Materi — daftar bernomor subtopik dari mudah ke sulit yang urutannya sama persis dengan alur pertemuan di Tabel C.",
          `C. Uraian Materi Lengkap (Siap Baca Murid SD ${gradeLabel}) — jelaskan tiap subtopik secara rinci, konkret, bahasa mudah dipahami anak SD, dilengkapi poin-poin inti dan tabel perbandingan/ringkasan 2–3 kolom (border 0.5 pt) bila ada konsep yang dibandingkan.`,
          "D. Contoh Konkret Kehidupan Sehari-hari & Langkah Penyelesaian — minimal 2–3 contoh nyata dekat dunia anak SD yang dibahas step-by-step (selaras aktivitas Mengaplikasikan di Tabel C).",
          "E. Pelurusan Miskonsepsi Umum — Tabel 2 kolom (45% | 55%, border 0.5 pt, tblHeader): `Anggapan Keliru yang Sering Muncul` | `Penjelasan Benar yang Mudah Dipahami` (minimal 3 baris).",
          "F. Rangkuman Inti Siap Catat — 4–5 butir kalimat singkat yang mudah diingat murid.",
          "G. Sumber Bacaan Pendukung — buku siswa/guru resmi Kemendikdasmen yang relevan (tanpa mengarang ISBN/URL fiktif)."
        );
      }
      if (mc.includeGlossary) {
        lines.push(
          "",
          ...(mc.includeMaterial
            ? ["*(Hemat kertas: langsung sambung di akhir halaman Bahan Ajar dengan jarak atas 12 pt, tanpa Page Break baru.)*"]
            : ["[PAGE BREAK]"]),
          `GLOSARIUM & DAFTAR PUSTAKA — ${materiLabel.toUpperCase()}`,
          "Susun khusus untuk lingkup materi / unit ATP ini (jangan dicampur umum):",
          "1. Glosarium — Tabel 3 kolom (7% | 28% | 65%, border 0.5 pt, tblHeader): `No.` | `Istilah Penting` | `Arti Sederhana untuk Murid SD` (minimal 6 istilah kunci dari materi ini).",
          "2. Daftar Pustaka — daftar bernomor sumber buku siswa/guru Kemendikdasmen atau referensi resmi yang relevan dengan lingkup materi ini (tanpa mengarang ISBN/URL fiktif)."
        );
      }

      // 2. Media Pembelajaran (+ Ilustrasi menyatu, tanpa halaman terpisah)
      if (mc.includeMaterial) {
        lines.push(
          "",
          "[PAGE BREAK]",
          `MEDIA PEMBELAJARAN — ${materiLabel.toUpperCase()}`,
          "WAJIB memuat SELURUH media, alat peraga, gambar, kartu, atau slide yang disebutkan di Tabel C. Pengalaman Belajar. Susun persis urutan berikut:",
          "A. Tabel Daftar Media & Alat Peraga — Tabel 5 kolom (6% | 22% | 14% | 18% | 40%, border 0.5 pt, tblHeader): `No.` | `Nama Media / Alat` | `Jenis (Cetak/Konkret/Digital)` | `Tahap di Tabel C` | `Cara Penggunaan Step-by-Step di Kelas` (minimal 4 baris).",
          "B. Rancangan Rinci Slide / Kartu Alur Pembelajaran — Tabel 3 kolom (12% | 26% | 62%, border 0.5 pt, tblHeader): `Slide/Kartu` | `Bagian Alur` | `Isi Teks, Contoh & Instruksi yang Ditampilkan` (wajib mencakup: Slide 1 Apersepsi & Pertanyaan Pemantik, Slide 2 Tujuan Belajar, Slide 3–5 Konsep Inti & Contoh, Slide 6 Panduan Aktivitas/Praktik, Slide 7 Ice Breaking, Slide 8 Refleksi & Evaluasi).",
          ...(mc.includeMaterialImages
            ? [
                "C. Ilustrasi & Visual Pembelajaran (WAJIB BERSIH & SIAP CETAK — DILARANG menulis teks \"Prompt Gambar AI\" atau istilah teknis AI di dalam file `.docx`):",
                `   - **Ukuran & rasio tunggal seragam (ANTI-ATUR ULANG):** seluruh gambar & kotak ilustrasi memakai **1 rasio baku \`16:9\`** dengan ukuran eksak **\`12,0 cm × 6,75 cm\`** (tidak pernah melebihi area cetak ${wm.printableWidthLabel} cm), tajam minimal 150–300 DPI, disisipkan \`In Line with Text\` (DILARANG *floating/absolute anchor*).`,
                "   - **Ruang ilustrasi siap *drag & drop* di MS Word (WAJIB persis untuk setiap slot `Gambar 1`, `Gambar 2`, ..., `Gambar N`):** gunakan **tabel 1×1 rata tengah (`WD_TABLE_ALIGNMENT.CENTER`)**, `tblLayout=fixed`, `autofit=False`, `tblGrid` & `tcW` lebar tepat **`12,0 cm`**, tinggi baris eksak **`6,75 cm` (`WD_ROW_HEIGHT_RULE.EXACTLY`)**, `tblCellMar` **`0 dxa`** (nol padding agar gambar `16:9` langsung pas penuh), border tipis `0.5 pt #94A3B8`, `cantSplit`, `keep_with_next=True`. Bila mendukung OOXML `w:sdt`, bungkus isi sel dengan **Picture Content Control (`<w:sdt>` + `<w:picture/>`)**; bila tidak, isi 1 baris tipis abu `#94A3B8` rata tengah vertikal & horizontal `\"[Seret & lepaskan Gambar N di sini — 16:9]\"`. Dengan demikian guru tinggal *drag & drop* gambar hasil generate ke dalam kotak dan ukurannya langsung pas tanpa menggeser margin/teks.",
                "   - Jika platform mendukung pembuatan gambar langsung: buat & sematkan minimal 3 ilustrasi edukatif SD rasio **`16:9`** tepat di dalam kotak `12,0 cm × 6,75 cm` (`lock_aspect_ratio`, cerah, latar putih bersih, tanpa teks kecil/acak) pada posisi relevan di **Bahan Ajar**, **Media Pembelajaran**, atau **LKM**.",
                `   - **Caption resmi tepat di bawah tiap kotak/gambar:** font \`${wm.fontFamily}\` ukuran \`${wm.captionPt} pt\`, rata tengah, \`space_before=3 pt\`, \`space_after=8 pt\`, bernomor urut kontinu **\`Gambar 1. [Judul singkat]\`**, **\`Gambar 2. ...\`**, ..., **\`Gambar N. ...\`**. JANGAN menulis teks prompt AI di dalam kotak maupun tabel file \`.docx\`.`,
              ]
            : [])
        );
      }

      // 3. Lembar Siap Fotokopi Murid (WAJIB masing-masing halaman sendiri & terpisah dari kunci jawaban!)
      if (mc.includeLkpd) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "LKM (LEMBAR KERJA MURID — SIAP FOTOKOPI, TANPA KUNCI JAWABAN)",
          "Tabel Isian Identitas (3 kolom TANPA border: Label 24% | ':' 3% rata tengah | Garis Isian 73% — DILARANG spasi biasa):",
          "- NAMA | : | ________________________________________",
          "- NOMOR ABSEN | : | ________________________________________",
          "- KELAS | : | ________________________________________",
          "Petunjuk Pengerjaan: 3 butir singkat bernomor native Word.",
          `Tuliskan seluruh ${qCount} soal (${questionTypeLabel}) dalam **1 LKM tunggal yang menyatu** (1 tabel Identitas saja, TANPA memisah menjadi 2 LKM dan TANPA Page Break di antara bagian soal) ${
            mc.includeKisiKisiSoal
              ? "yang sama persis dengan Kisi-Kisi Soal pada berkas pegangan guru di bagian belakang."
              : "yang sesuai TP dan materi di atas."
          }${
            qType === "pg_dan_isian"
              ? ` Susun persis 2 subbagian berurutan di dalam LKM yang sama: **Bagian A. Pilihan Ganda (No. 1–${pgSplit})** dengan pilihan A, B, C, D, langsung dilanjutkan **Bagian B. Isian Singkat (No. ${pgSplit + 1}–${qCount})** dengan garis jawaban yang rapi (tanpa mengulang header NAMA/KELAS).`
              : qType === "isian_singkat"
              ? " Sediakan garis jawaban yang rapi untuk setiap soal Isian Singkat."
              : ""
          }`
        );
      }
      if (mc.includeGroupLkm) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "LKM KELOMPOK (LEMBAR KERJA MURID — SIAP FOTOKOPI)",
          "Tabel Isian Identitas (3 kolom TANPA border: Label 26% | ':' 3% rata tengah | Garis Isian 71% — DILARANG spasi biasa):",
          "- NAMA KELOMPOK | : | _________________________________",
          "- ANGGOTA | : | _________________________________",
          "- KELAS | : | _________________________________",
          "1. Alat & Bahan yang disiapkan kelompok (selaras Media Pembelajaran).",
          "2. Instruksi praktik / eksplorasi kelompok step-by-step bernomor (selaras tahap Mengaplikasikan di Tabel C).",
          "3. Tabel Hasil Pengamatan / Diskusi Kelompok (border 0.5 pt, 3–4 kolom dengan baris kosong siap tulis).",
          "4. Pertanyaan penyimpulan kelompok (2–3 butir dengan garis jawaban)."
        );
      }
      if (mc.includeReflection) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "LEMBAR REFLEKSI (SIAP FOTOKOPI MURID)",
          "Tabel Isian Identitas (3 kolom TANPA border: Label 24% | ':' 3% rata tengah | Garis Isian 73% — DILARANG spasi biasa):",
          "- NAMA | : | ________________________________________",
          "- NOMOR ABSEN | : | ________________________________________",
          "- KELAS | : | ________________________________________",
          "Tulis 5 pertanyaan refleksi pemahaman, pengalaman praktik, & kerja kelompok dengan pilihan A, B, C, D."
        );
      }

      // 4. Berkas Pegangan Guru: Kisi-Kisi, lalu Kunci Jawaban + Rumus Penilaian Refleksi (digabung 1 halaman!)
      if (mc.includeKisiKisiSoal) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "KISI-KISI SOAL (ARSIP PEGANGAN GURU)",
          `Buat ${qCount} tabel kartu terpisah (No. 1 sampai No. ${qCount}) dengan bentuk soal: ${questionTypeLabel}. Spesifikasi wajib tiap tabel: 3 kolom lebar tetap (10% | 24% | 66%), border 0.5 pt, cantSplit, kolom 1 di-merge vertikal 7 baris bertuliskan "No. N" (rata tengah vertikal & horizontal), kolom 2 label bold, kolom 3 isi persis 7 baris berikut:`,
          "- Tujuan Pembelajaran",
          "- Indikator Soal",
          "- Level Kognitif (C1/C2/C3/C4 beserta keterangan)",
          `- Bentuk Soal (${qType === "pg" ? "Pilihan Ganda" : qType === "isian_singkat" ? "Isian Singkat" : `No. 1–${pgSplit} Pilihan Ganda, No. ${pgSplit + 1}–${qCount} Isian Singkat`})`,
          qType === "isian_singkat"
            ? "- Soal (pertanyaan isian singkat yang jelas & tidak multitafsir)"
            : qType === "pg"
            ? "- Soal (pertanyaan + pilihan A, B, C, D lengkap)"
            : "- Soal (Pilihan Ganda lengkap A, B, C, D; Isian Singkat berupa pertanyaan dengan ruang jawaban singkat)",
          "- Kunci Jawaban (huruf & teks jawaban benar untuk Pilihan Ganda; kata/angka/frasa singkat pasti untuk Isian Singkat)",
          `- Skor (sesuaikan bobot hingga total seluruh ${qCount} soal tepat 100)`
        );
      }
      if (mc.includeLkpd) {
        lines.push(
          "",
          "[PAGE BREAK]",
          `KUNCI JAWABAN — ${materiLabel.toUpperCase()} (ARSIP PEGANGAN GURU)`,
          `Tabel 3 kolom (8% | 74% | 18%, border 0.5 pt, tblHeader): \`No.\` | \`Kunci Jawaban\` | \`Skor\` untuk nomor 1 sampai ${qCount} (Pilihan Ganda: "B. Teks jawaban benar"; Isian Singkat: "Jawaban singkat pasti"), ditutup 1 baris TOTAL SKOR = 100.`
        );
      }
      if (mc.includeReflection) {
        lines.push(
          "",
          ...(mc.includeLkpd
            ? ["*(Hemat kertas: gabung di halaman yang sama tepat di bawah Kunci Jawaban dengan jarak atas 12 pt, tanpa Page Break baru.)*"]
            : ["[PAGE BREAK]"]),
          "RUMUS PENILAIAN REFLEKSI MURID",
          "1. Pemberian Skor Jawaban (A = 1, B = 2, C = 3, D = 4)",
          "2. Rumus Total Skor per Murid = Skor Soal 1 + 2 + 3 + 4 + 5 (Skor maksimal = 20)",
          "3. Rumus Rata-Rata Kelas = (Total Skor Seluruh Murid) ÷ (Jumlah Murid)",
          "4. Tabel Kategori Interpretasi Skor — 2 kolom (25% | 75%, border 0.5 pt): 5–8 Perlu pendampingan intensif; 9–12 Cukup, perlu latihan lagi; 13–16 Baik, cukup mandiri; 17–20 Sangat baik, siap lanjut materi berikutnya."
        );
      }

      // 5. Instrumen Penilaian Guru (Diagnostik + Formatif/Rubrik digabung 1 halaman bila ≤ 20 baris; Sumatif + Diferensiasi digabung 1 halaman!)
      if (mc.includeAssessmentRubric) {
        lines.push(
          "",
          "[PAGE BREAK]",
          "FORMAT ASESMEN DIAGNOSTIK (AWAL)",
          `Tabel 6 kolom lebar tetap (6% | 26% | 22% | 11% | 11% | 24%, border 0.5 pt, tblHeader): \`No.\` | \`Nama Murid\` | \`Pertanyaan Lisan\` | \`Jawaban Benar\` | \`Jawaban Salah\` | \`Catatan Guru\` (${assessmentRowInstruction}).`,
          "",
          ...(canMergeDiagFormatif
            ? [`*(Hemat kertas — ${rowCountForSheet} baris: gabung Asesmen Formatif & Rubrik dalam 1 halaman yang sama di bawah Asesmen Diagnostik dengan jarak atas 12 pt.)*`]
            : ["[PAGE BREAK]"]),
          "FORMAT ASESMEN FORMATIF (PROSES)",
          `Tabel 6 kolom lebar tetap (6% | 30% | 18% | 18% | 10% | 18%, border 0.5 pt, tblHeader): \`No.\` | \`Nama Murid\` | \`Partisipasi Diskusi\` | \`Kolaborasi\` | \`Skor\` | \`Keterangan\` (${assessmentRowInstruction}).`,
          "",
          "RUBRIK ASESMEN FORMATIF (PROSES)",
          "Tabel 5 kolom lebar tetap (20% | 20% | 20% | 20% | 20%, border 0.5 pt, tblHeader): `Aspek` | `Skor 4 (SB)` | `Skor 3 (B)` | `Skor 2 (C)` | `Skor 1 (K)` — untuk aspek Partisipasi Diskusi & Kolaborasi.",
          "Konversi Skor: SB (Sangat Baik) = 4, B (Baik) = 3, C (Cukup) = 2, K (Kurang) = 1.",
          "",
          "[PAGE BREAK]",
          "FORMAT ASESMEN SUMATIF (AKHIR)",
          hasQuestionBank
            ? `Tabel header 2 tingkat (border 0.5 pt, tblHeader): \`No.\` (5%) | \`Nama Murid\` (25%) | \`Skor\` (45%, di-merge mencakup sub-kolom rata: ${sumatifHeaderCols}) | \`Skor\` (8%) | \`Nilai Akhir\` (9%) | \`Ket.\` (8%) — (${assessmentRowInstruction}).`
            : `Tabel 5 kolom lebar tetap (6% | 34% | 24% | 16% | 20%, border 0.5 pt, tblHeader): \`No.\` | \`Nama Murid\` | \`Bentuk Penilaian\` | \`Nilai Akhir\` | \`Ket.\` (${assessmentRowInstruction}).`
        );
      }
      if (mc.includeDifferentiation) {
        lines.push(
          "",
          ...(mc.includeAssessmentRubric
            ? ["*(Hemat kertas: langsung sambung di bawah Format Asesmen Sumatif dalam 1 halaman pegangan guru dengan jarak atas 12 pt.)*"]
            : ["[PAGE BREAK]"]),
          "STRATEGI DIFERENSIASI (PENDAMPINGAN & PENGAYAAN)",
          "Tabel 3 kolom (22% | 38% | 40%, border 0.5 pt, tblHeader): `Kelompok Kesiapan` | `Ciri Murid` | `Strategi Pendampingan & Tugas Konkret` — 3 baris: Tingkat Awal (Perlu Bimbingan), Tingkat Menengah (Cakap), Tingkat Lanjut (Pengayaan)."
        );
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
      opts.unitTitlePrefix ? opts.unitTitlePrefix : `Perencanaan Pembelajaran (bold, rata tengah, ${wm.titlePt} pt, ${wm.fontFamily}, TANPA kop sekolah)`,
      "Tabel Identitas (tanpa baris header, 3 kolom lebar tetap: Label 28% | ':' 3% rata tengah | Nilai 69%, border luar & dalam tipis 0.5 pt hitam tanpa garis vertikal di sisi ':', cantSplit tiap baris):",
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
      "Tabel A. Identifikasi (2 kolom lebar tetap: 28% | 72%, baris judul `A. Identifikasi` di-merge 2 kolom bold, border tipis 0.5 pt hitam, cantSplit tiap baris):",
      "- Kesiapan Murid: daftar bernomor native Word: 1. Tingkat Awal (...), 2. Tingkat Menengah (...), 3. Tingkat Lanjut (...).",
      "- Dimensi Profil Lulusan: daftar bernomor native Word (pilih 3–4 dimensi paling relevan dari 8 Dimensi Profil Lulusan beserta uraian penerapan konkretnya pada materi ini).",
      "",
      "Tabel B. Desain Pembelajaran (2 kolom lebar tetap: 28% | 72%, baris judul `B. Desain Pembelajaran` di-merge 2 kolom bold, border tipis 0.5 pt hitam, cantSplit tiap baris):",
      `- Tujuan Pembelajaran: daftar bernomor native Word indikator pencapaian dari TP: ${opts.tpText}${opts.kktpText ? ` (Acuan KKTP: ${opts.kktpText})` : ""}.`,
      `- Praktik Pedagogik: daftar bernomor native Word penerapan ${mc.learningModel} secara konkret pada materi ini.`,
      "- Kemitraan Pembelajaran: daftar bernomor (komunitas belajar sekolah / orang tua / lingkungan sekitar).",
      "- Lingkungan Pembelajaran: 1. Kelas (penataan ruang kolaborasi & presentasi), 2. Alat dan Bahan (HARUS sama persis dengan Media Pembelajaran di lampiran).",
      "- Pemanfaatan Digital: daftar bernomor media digital/konkret sederhana sesuai kondisi kelas (selaras Media Pembelajaran).",
      "",
      "Tabel C. Pengalaman Belajar (3 kolom lebar tetap: `Tahap Pembelajaran` 20% | `Kegiatan` 68% | `Durasi` 12%, baris judul `C. Pengalaman Belajar` di-merge 3 kolom bold, baris header `Tahap Pembelajaran | Kegiatan | Durasi` bold rata tengah dengan `tblHeader`, border tipis 0.5 pt hitam, sel Durasi rata tengah):",
      ...(opts.meetingsLabel ? [`(${opts.meetingsLabel}. Bila lebih dari 1 pertemuan, wajib buat baris pemisah di-merge 3 kolom bertuliskan "Pertemuan ke-N — [Subtopik] ([Z] Menit)" sebelum 3 baris tahap untuk setiap pertemuan.)`] : []),
      "WAJIB detail, operasional, dan step-by-step (guru langsung bisa mempraktikkan di kelas tanpa menebak) serta 100% sinkron dengan Bahan Ajar & Media Pembelajaran:",
      "- Baris 1 — Kolom 1: `Memahami (berkesadaran, bermakna, menggembirakan)` | Kolom 2: 6–7 langkah bernomor native Word secara berurutan: (1) Salam, doa, cek kehadiran & pertanyaan pemantik tertulis LENGKAP dalam tanda kutip yang mengaitkan materi dengan pengalaman nyata murid; (2) Ice breaking singkat spesifik (sebutkan nama/caranya); (3) Penyampaian tujuan pembelajaran dengan bahasa anak SD; (4) Guru menampilkan gambar/benda konkret/media (sebutkan nama media yang sama persis dengan Lampiran Media); (5) Murid mengamati & didorong mengajukan pertanyaan; (6) Guru memandu eksplorasi konsep inti dengan contoh konkret (selaras Lampiran Bahan Ajar); (7) Cek pemahaman awal lewat 1–2 pertanyaan lisan singkat | Kolom 3: ~15% total menit pertemuan (mis. `10 Menit`).",
      "- Baris 2 — Kolom 1: `Mengaplikasikan (berkesadaran, bermakna, menggembirakan)` | Kolom 2: 9–12 langkah bernomor native Word secara berurutan: (1) Pembentukan kelompok heterogen; (2) Guru menjelaskan langkah kerja & konsep kunci memakai slide/alat peraga (sebutkan media spesifik); (3) Guru membagikan panduan/LKM dan memberi contoh 1 cara pengerjaan agar murid tidak bingung; (4) Murid secara berkelompok mempraktikkan/memecahkan masalah kontekstual langkah demi langkah; (5) Guru berkeliling membimbing, memantau kesulitan & memberi bantuan bertahap (scaffolding); (6) Penyegaran singkat/motivasi agar fokus terjaga; (7) Perwakilan kelompok mempresentasikan hasil temuan di depan kelas; (8) Kelompok lain menanggapi & bertanya; (9) Guru memberikan penguatan & meluruskan miskonsepsi (selaras tabel miskonsepsi di Bahan Ajar); (10) Kesempatan bertanya bagi murid yang masih bingung; (11) Guru memberi apresiasi & mencatat observasi asesmen formatif | Kolom 3: ~70% total menit pertemuan (mis. `50 Menit`).",
      "- Baris 3 — Kolom 1: `Merefleksi (berkesadaran, bermakna)` | Kolom 2: 4–5 langkah bernomor native Word secara berurutan: (1) Murid mengerjakan evaluasi/LKM individu secara mandiri; (2) Guru & murid menyimpulkan inti materi hari ini bersama (sebutkan 2–3 poin simpulan); (3) Refleksi terbimbing tentang hal yang sudah dipahami, hal yang masih sulit, dan perasaan belajar hari ini; (4) Apresiasi proses belajar murid; (5) Penyampaian rencana materi pertemuan berikutnya & doa penutup | Kolom 3: ~15% total menit pertemuan (mis. `10 Menit`).",
      "",
      "Tabel D. Asesmen Pembelajaran (2 kolom lebar tetap: 28% | 72%, baris judul `D. Asesmen Pembelajaran` di-merge 2 kolom bold, border tipis 0.5 pt hitam, cantSplit tiap baris):",
      "- Asesmen Diagnostik (Awal): pertanyaan lisan untuk mengukur pengetahuan awal murid (terhubung dengan Format Asesmen Diagnostik di lampiran).",
      "- Asesmen Formatif (Proses): observasi partisipasi dan kolaborasi murid dalam kelompok (terhubung dengan Format & Rubrik Formatif di lampiran).",
      hasQuestionBank
        ? `- Asesmen Sumatif (Akhir): penilaian melalui ${questionPurposeLabel} sebanyak ${qCount} soal (${questionTypeLabel}) (terhubung dengan Format Asesmen Sumatif di lampiran).`
        : "- Asesmen Sumatif (Akhir): penilaian akhir melalui tes tertulis / unjuk kerja sesuai TP.",
      "",
      "Blok Tanda Tangan (4 kolom lebar tetap TANPA border: `10%` spacer kosong | `36%` rata kiri | `18%` jarak tengah kosong | `36%` rata kiri; `cantSplit`, `autofit=False`, jarak atas 12 pt tepat setelah Tabel D — teks di dalam masing-masing blok tetap RATA KIRI (`LEFT`), namun digeser ke kanan lewat kolom spacer 10% agar simetris & seimbang kiri-kanan di halaman):",
      `- Kolom 1 (10%): [kosong — menggeser blok kiri agar tidak menempel tepi margin]`,
      `- Kolom 2 (36%, rata kiri): Mengetahui, / Kepala Sekolah, / [3 baris kosong tanda tangan] / ${principalName} (bold underline) / NIP. ${principalNip}`,
      `- Kolom 3 (18%): [kosong — jarak tengah]`,
      `- Kolom 4 (36%, rata kiri): ${placeCity}, ${rppDateLabel} / Guru Kelas, / [3 baris kosong tanda tangan] / ${teacherName} (bold underline) / NIP. ${teacherNip}`,
      ...buildBakuLampiranLines(opts.materi),
    ];

    const buildRingkasUnitSkeleton = (opts: {
      unitTitlePrefix?: string;
      materi: string;
      durasiText: string;
      meetingsRow: string;
      tpText: string;
      kktpText?: string;
      meetingsLabel?: string;
    }): string[] => [
      opts.unitTitlePrefix ? opts.unitTitlePrefix : `Modul Ajar (bold, rata tengah, ${wm.titlePt} pt, ${wm.fontFamily}, TANPA kop sekolah)`,
      "Tabel Identitas (tanpa baris header, 3 kolom lebar tetap: Label 28% | ':' 3% rata tengah | Nilai 69%, border luar & dalam tipis 0.5 pt hitam tanpa garis vertikal di sisi ':', cantSplit tiap baris, autofit=False):",
      `- Nama Penyusun | : | ${teacherName}`,
      `- Instansi | : | ${schoolName}`,
      `- Jenjang | : | Sekolah Dasar`,
      `- Kelas/Fase | : | ${gradePhase}`,
      `- Mata Pelajaran | : | ${subjectName}`,
      `- Materi | : | ${opts.materi}`,
      `- Durasi / Alokasi | : | ${opts.durasiText}`,
      `- Jumlah Pertemuan | : | ${opts.meetingsRow}`,
      "  (Wrapping wajib: bila teks nilai panjang, baris lanjutan tetap lurus di kolom nilai tepat setelah titik dua — DILARANG melebar ke bawah label.)",
      "",
      "Tabel A. Identifikasi (2 kolom lebar tetap: 28% | 72%, baris judul `A. Identifikasi` di-merge 2 kolom bold, border 0.5 pt hitam, cantSplit):",
      "- Kesiapan Murid: 3 butir bernomor singkat (1. Tingkat Awal, 2. Tingkat Menengah, 3. Tingkat Lanjut).",
      "- Dimensi Profil Lulusan: 3–4 dimensi paling relevan dari 8 Dimensi Profil Lulusan beserta 1 kalimat penerapannya.",
      "",
      "Tabel B. Desain Pembelajaran (2 kolom lebar tetap: 28% | 72%, baris judul `B. Desain Pembelajaran` di-merge 2 kolom bold, border 0.5 pt hitam, cantSplit):",
      `- Tujuan Pembelajaran: daftar bernomor indikator pencapaian dari TP: ${opts.tpText}${opts.kktpText ? ` (Acuan KKTP: ${opts.kktpText})` : ""}.`,
      `- Praktik Pedagogik: penerapan ringkas namun operasional model ${mc.learningModel}.`,
      "- Kemitraan Pembelajaran: peran singkat sekolah / orang tua / lingkungan sekitar.",
      "- Lingkungan & Alat/Bahan: penataan kelas serta daftar alat/media yang SAMA PERSIS dengan Lampiran Media Pembelajaran.",
      "- Pemanfaatan Digital: media digital/konkret sederhana yang benar-benar tersedia di SD.",
      "",
      "Tabel C. Pengalaman Belajar (3 kolom lebar tetap: `Tahap Pembelajaran` 20% | `Kegiatan` 68% | `Durasi` 12%, baris judul `C. Pengalaman Belajar` di-merge 3 kolom bold, header bold rata tengah `tblHeader`, border 0.5 pt hitam, sel Durasi rata tengah):",
      ...(opts.meetingsLabel ? [`(${opts.meetingsLabel}. Bila >1 pertemuan, beri baris pemisah di-merge 3 kolom: "Pertemuan ke-N — [Subtopik] ([Z] Menit)".)`] : []),
      "Wajib ringkas namun operasional (langkah bernomor native Word, siap langsung dipraktikkan di kelas):",
      "- Baris 1 — `Memahami`: 4–5 langkah bernomor (salam/doa/cek hadir, pertanyaan pemantik konkret dalam tanda kutip, penyampaian tujuan belajar, pengamatan media/contoh awal, cek pemahaman awal) | ~15% total menit.",
      "- Baris 2 — `Mengaplikasikan`: 6–8 langkah bernomor (pembagian kelompok/tugas, panduan kerja dengan contoh 1 pengerjaan, praktik/diskusi inti, pendampingan guru, presentasi singkat, penguatan konsep & pelurusan miskonsepsi, catatan observasi formatif) | ~70% total menit.",
      "- Baris 3 — `Merefleksi`: 3–4 langkah bernomor (latihan/evaluasi individu, simpulan inti 2–3 poin bersama murid, refleksi singkat perasaan & kesulitan, tindak lanjut & doa penutup) | ~15% total menit.",
      "",
      "Tabel D. Asesmen & Rubrik KKTP (2 kolom lebar tetap: 28% | 72%, baris judul `D. Asesmen Pembelajaran` di-merge 2 kolom bold, border 0.5 pt hitam, cantSplit):",
      "- Asesmen Diagnostik (Awal): pertanyaan lisan pembuka untuk memetakan pemahaman awal.",
      "- Asesmen Formatif (Proses): lembar observasi partisipasi & kolaborasi kelompok.",
      hasQuestionBank
        ? `- Asesmen Sumatif (Akhir): ${questionPurposeLabel} sebanyak ${qCount} soal (${questionTypeLabel}).`
        : "- Asesmen Sumatif (Akhir): tes tertulis / unjuk kerja sesuai TP.",
      "- Tabel Interval KKTP (3 kolom lebar tetap: `22% | 18% | 60%`, border 0.5 pt, tblHeader): `Tingkat` | `Interval` | `Deskriptor Konkret pada Materi` — 4 baris persis: Baru Berkembang (`0 – 40%`), Layak (`41 – 65%`), Cakap (`66 – 85%`), Mahir (`86 – 100%`).",
      "",
      "Blok Tanda Tangan (4 kolom lebar tetap TANPA border: `10%` spacer kosong | `36%` rata kiri | `18%` jarak tengah kosong | `36%` rata kiri; `cantSplit`, `autofit=False`, jarak atas 12 pt tepat setelah Tabel D — teks RATA KIRI di dalam kolomnya namun tergeser ke kanan agar simetris kiri-kanan):",
      `- Kolom 1 (10%): [kosong — menggeser blok kiri agar tidak menempel tepi margin]`,
      `- Kolom 2 (36%, rata kiri): Mengetahui, / Kepala Sekolah, / [3 baris kosong tanda tangan] / ${principalName} (bold underline) / NIP. ${principalNip}`,
      `- Kolom 3 (18%): [kosong — jarak tengah]`,
      `- Kolom 4 (36%, rata kiri): ${placeCity}, ${rppDateLabel} / Guru Kelas, / [3 baris kosong tanda tangan] / ${teacherName} (bold underline) / NIP. ${teacherNip}`,
      ...buildBakuLampiranLines(opts.materi),
    ];

    const crossAiStandardBlock = [
      "## 2. Standar Format Deterministik Lintas AI & Alat Asli MS Word (WAJIB Identik di ChatGPT / Gemini / Claude / DeepSeek)",
      `- **Format target aktif:** **${isBakuRpp ? "Pembelajaran Mendalam (Format Baku RPP Lengkap)" : "Modul Ajar Ringkas Standar (Operasional & Terstruktur)"}** — wajib patuhi struktur tiap tabel dan urutan bagian di Bagian 5 tanpa mencampur format lain.`,
      "- **Target keseragaman:** Hasil dokumen dari AI mana pun WAJIB memiliki struktur judul, jumlah & lebar kolom tabel, urutan halaman, dan gaya visual yang **identik & seragam** — **DILARANG** berimprovisasi mengubah struktur tabel, menambah warna latar mencolok, atau menyingkat langkah.",
      `- **Konsistensi font tunggal (ANTI-CAMPUR):** Gunakan **1 keluarga font saja** (\`${wm.fontFamily}\`) di \`Normal\` style, \`rFonts\` (\`ascii\`, \`hAnsi\`, \`cs\`, \`eastAsia\`), seluruh heading, isi paragraf, sel tabel, caption gambar, header & footer — judul \`${wm.titlePt} pt bold\` rata tengah (tanpa kop sekolah), subjudul bagian \`${wm.subHeadingPt} pt bold\` (\`keep_with_next=True\`), isi \`${wm.bodyPt} pt\`, tabel padat \`${wm.denseTablePt} pt\`, caption gambar \`${wm.captionPt} pt\`, footer \`${wm.footerPt} pt\`. DILARANG ada font *theme* default Calibri/Cambria/biru terselip.`,
      `- **Margin & area cetak konsisten:** Atas/Bawah/Kiri/Kanan tepat **\`${wm.marginCmLabel} cm\`**, gutter \`0 cm\`, header/footer distance **\`${wm.headerFooterCmLabel} cm\`**; lebar total setiap tabel **tepat \`${wm.printableWidthLabel} cm\`** (100% area cetak bersih).`,
      "- **Spasi paragraf & baris baku:** Paragraf luar tabel `line_spacing=1.15`, `space_before=0 pt`, `space_after=4 pt`; isi sel tabel `line_spacing=1.10`, `space_before=0 pt`, `space_after=2 pt` (baris terakhir di sel `space_after=0 pt`); subjudul `space_before=10 pt`, `space_after=4 pt`, `keep_with_next=True`; aktifkan `widow_control=True` di seluruh paragraf.",
      "- **Struktur tabel asli MS Word:** Terapkan `tblLayout=fixed`, `autofit=False`, definisikan **`tblGrid`/`gridCol` & `tcW` eksplisit** sesuai persentase lebar kolom dari lebar area cetak, `tblCellMar` (`top/bottom=80 dxa`, `left/right=120 dxa`), border solid tipis `0.5 pt` (`#000000`), `vAlign=center` untuk header/nomor/skor/durasi dan `vAlign=top` untuk deskripsi panjang, perataan teks kolom uraian **`left`** (bukan `justify` pada kolom sempit agar tidak muncul spasi bolong).",
      "- **Penomoran & tanda baca asli MS Word:** Gunakan **OOXML native numbering (`w:numPr` + `abstractNum`, `numId` terpisah per daftar agar nomor SELALU mulai ulang dari `1` di tiap bagian/sel)** dengan **`hanging indent` `0,55 cm`** (DILARANG mengetik angka `1. `/`2. ` manual & DILARANG `<br>`). **Seluruh titik dua (`:`) WAJIB sejajar lurus vertikal** memakai **tabel 3 kolom lebar tetap** (`Label | ':' | Nilai`, tanpa garis vertikal di sisi `:`) atau *tab stop* asli Word — **DILARANG** memakai *spacebar*.",
      "- **Format angka, tanggal & satuan Indonesia:** Desimal koma (`1,5 cm`), ribuan titik (`1.000`), tanggal baku (`dd Mmmm yyyy`), nomor soal urut (`1., 2., 3., ...`), dan tanpa singkatan kasual (`Pilihan Ganda`, `Semester`, `Minggu`, `Jumlah`, `Tidak`, `Kelas`).",
      "- **Blok tanda tangan simetris kiri-kanan:** WAJIB memakai **tabel 4 kolom lebar tetap TANPA border (`10%` kosong | `36%` rata kiri | `18%` kosong | `36%` rata kiri)**, jarak atas `12 pt`, `cantSplit`, `autofit=False`, agar teks tanda tangan tetap rata kiri rapi tetapi tergeser ke kanan secara simetris di halaman.",
      "- **Anti-tanda-tangan-yatim (WAJIB):** **DILARANG keras** halaman kedua atau halaman terakhir hanya berisi blok tanda tangan saja. Aktifkan **`keep_with_next=True`** pada minimal 1–2 baris/paragraf terakhir sebelum blok tanda tangan. Jika tanda tangan hampir terdorong ke halaman baru hanya karena kelebihan 1–4 baris, rapatkan sedikit `space_after`, padding sel (`top/bottom=60 dxa`), `line_spacing` (`1.08–1.10`), atau ruang tanda tangan (`2,5–3 baris kosong`) agar tetap menyatu rapi dengan isi; bila memang harus pindah halaman, tarik minimal **2–3 baris akhir konten** ikut bersama blok tanda tangan.",
      "- **Kontrol pindah halaman & footer asli Word:** Aktifkan `cantSplit` pada tiap baris pendek & kartu kisi-kisi, `tblHeader` pada baris header tabel panjang, **`page_break_before=True`** pada heading setiap `[PAGE BREAK]` (anti halaman kosong berlebih), dan footer memakai **field asli MS Word `PAGE` / `NUMPAGES`** (`Halaman X dari Y`).",
      "- **Gaya visual tunggal:** Polos hitam-putih bersih tanpa shading warna berlebihan, tanpa emoji, tanpa tag HTML (`<br>`).",
      "- **Sinkronisasi ketat Pengalaman Belajar ↔ Bahan Ajar ↔ Media Pembelajaran:** Setiap konsep, contoh, pertanyaan pemantik, miskonsepsi, dan alat/media yang disebut pada langkah **Tabel C. Pengalaman Belajar** WAJIB tersedia uraian lengkapnya pada **BAHAN AJAR** dan **MEDIA PEMBELAJARAN**.",
      "- **Istilah resmi:** Gunakan **8 Dimensi Profil Lulusan** (bukan *P5 / 6 Dimensi*).",
    ];

    const crossAiChecklistBlock = [
      "## 6. Cek Verifikasi Mandiri Sebelum Output Final (WAJIB Lolos Semua)",
      `1. **Alat & tata letak MS Word:** 1 font global \`${wm.fontFamily}\` konsisten (termasuk \`rFonts\`, tabel, caption, footer); 4 margin tepat \`${wm.marginCmLabel} cm\`; lebar seluruh tabel tepat \`${wm.printableWidthLabel} cm\` (\`tblLayout=fixed\`, \`autofit=False\`, \`tblGrid\`, \`tblHeader\`, \`cantSplit\`); spasi baris & paragraf seragam; \`page_break_before=True\` tanpa halaman kosong.`,
      "2. **Penomoran & perataan:** Seluruh daftar memakai **OOXML native numbering (`w:numPr`)** yang mulai ulang dari `1` per bagian/sel dengan *hanging indent*; seluruh titik dua (`:`) lurus vertikal tanpa *spacebar*; nol `<br>`, nol emoji, nol singkatan kasual (selalu tulis kata utuh: `Pilihan Ganda`, `Semester`, `Minggu`, `Jumlah`, `Tidak`, `Kelas`).",
      "3. **Blok tanda tangan & footer:** Blok TTD memakai **4 kolom TANPA border (`10% | 36% rata kiri | 18% | 36% rata kiri`)** yang simetris kiri-kanan, **tidak pernah berdiri sendiri di halaman kosong/halaman 2** (`keep_with_next=True` pada baris akhir di atasnya); footer memakai field asli **`PAGE` / `NUMPAGES`**.",
      "4. **Urutan halaman baku:** Urutan bagian & lampiran sama **100%** dengan daftar `Urutan Halaman Dokumen` di Bagian 5 (DILARANG menukar atau memindahkan posisi lampiran).",
      "5. **Tabel C. Pengalaman Belajar** memuat langkah bernomor step-by-step yang rinci & mudah dipraktikkan (" +
        (isBakuRpp
          ? "`Memahami` 6–7 langkah, `Mengaplikasikan` 9–12 langkah, `Merefleksi` 4–5 langkah"
          : "`Memahami` 4–5 langkah, `Mengaplikasikan` 6–8 langkah, `Merefleksi` 3–4 langkah") +
        ") dengan total menit **tepat sama** dengan durasi di Bagian 1.",
      "6. **Bahan Ajar** & **Media Pembelajaran** merinci penuh setiap konsep, contoh, miskonsepsi, alat peraga, dan slide yang muncul di Tabel C (tanpa kalimat *\"lanjutkan dengan pola yang sama\"*).",
      ...(hasQuestionBank
        ? [
            `7. Jumlah soal **Kisi-Kisi = LKM (1 LKM tunggal tanpa dipisah) = Kunci Jawaban (1 tabel tunggal) = sub-kolom Asesmen Sumatif = tepat ${qCount} soal** (${questionTypeLabel}) dengan total skor tepat **100**.`,
          ]
        : []),
      ...(mc.includeMaterial && mc.includeMaterialImages
        ? [
            `${hasQuestionBank ? "8" : "7"}. **Gambar & visual:** setiap slot ilustrasi di \`.docx\` memakai ukuran seragam **\`12,0 cm × 6,75 cm\` (rasio \`16:9\`)**, tabel 1×1 \`tblLayout=fixed\` + \`WD_ROW_HEIGHT_RULE.EXACTLY\` + \`tblCellMar=0 dxa\` (siap *drag & drop* langsung pas), \`In Line with Text\`, \`keep_with_next=True\`, caption **\`Gambar 1.\` s.d. \`Gambar N.\`** font \`${wm.fontFamily} ${wm.captionPt} pt\`; file \`.docx\` **bebas 100%** dari teks/tabel *\"Prompt Gambar AI\"*; jumlah & nomor prompt di balasan chat **cocok 1-ke-1** dengan seluruh slot \`Gambar 1..N\` di \`.docx\`.`,
          ]
        : []),
      "",
      "Langsung hasilkan file `.docx` siap cetak (atau Markdown identik bila platform tidak mendukung pembuatan file) tanpa pembuka atau penutup basa-basi.",
      ...(mc.includeMaterial && mc.includeMaterialImages
        ? [
            "",
            "### Prompt Gambar Siap Salin (Terpisah dari File `.docx` — HANYA ditulis di pesan chat, JANGAN dimasukkan ke Word)",
            "WAJIB sertakan **1 prompt terpisah untuk SETIAP gambar** yang muncul di dalam `.docx` dengan **nomor yang SAMA PERSIS 1-ke-1** (`Gambar 1`, `Gambar 2`, ..., `Gambar N` — tidak boleh ada gambar di Word yang terlewat atau berbeda nomor) agar guru mudah men-generate lalu langsung *drag & drop* ke kotaknya. Gunakan format baku berikut untuk tiap gambar:",
            "- **Gambar [N] — [Judul Singkat sama persis dengan caption di Word]**",
            "  - **Letak di Word:** [Nama bagian & subbagian, mis. Bahan Ajar — Subtopik C / Media Pembelajaran — Slide 3 / LKM — Soal No. 4]",
            "  - **Rasio & Ukuran Wajib:** `16:9` (otomatis pas pada kotak `12,0 cm × 6,75 cm` di Word — tinggal *drag & drop* tanpa ubah ukuran)",
            "  - **Prompt Siap Salin:** `[Tulis prompt deskriptif lengkap rasio 16:9, gaya ilustrasi buku pelajaran SD cerah ramah anak, latar putih bersih, objek jelas, TANPA teks acak di dalam gambar]`",
          ]
        : []),
    ];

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

      const multiDocName =
        (params.wordOutput?.outputFileName || "").trim() ||
        buildWordOutputFileName({ kind: "modul_ajar", subjectName, phase, semester: smt });

      return [
        `Buatkan file Microsoft Word (.docx) bernama "${multiDocName}" berisi ${
          isBakuRpp ? "Paket Perencanaan Pembelajaran Mendalam" : "Paket Modul Ajar Ringkas Standar"
        } — ${subjectName} Semester ${smt} (${tpItems.length} Unit ATP) dengan format polos hitam-putih persis struktur berikut.`,
        "",
        "## 1. Data Resmi (Terisi Otomatis — Gunakan Persis)",
        `- Satuan Pendidikan : ${schoolName}`,
        `- Nama Penyusun     : ${teacherName} (NIP. ${teacherNip})`,
        `- Kepala Sekolah    : ${principalName} (NIP. ${principalNip})`,
        `- Tempat & Tanggal  : ${placeCity}, ${rppDateLabel}`,
        `- Jenjang / Kelas / Fase / Semester : Sekolah Dasar · ${gradePhase}`,
        `- Mata Pelajaran    : ${subjectName}`,
        `- Tahun Ajaran      : ${params.activeYear?.year_label || "-"}`,
        `- Model Pembelajaran: ${mc.learningModel}`,
        `- Rencana Pertemuan : ${meetingsNote}`,
        `- Total Durasi      : ${totalJp} JP (${totalMinutesAll} menit)`,
        ...(hasQuestionBank
          ? [`- Jumlah & Bentuk Soal per Unit : ${qCount} soal — ${questionTypeLabel} (untuk ${questionPurposeLabel})`]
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
        ...crossAiStandardBlock,
        "- **Kelengkapan paket:** Setiap unit ATP wajib lengkap sendiri (dilarang menyingkat atau menulis *\"lanjutkan dengan pola yang sama\"*), dipisah **Page Break** baru.",
        "",
        "## 3. Batasan Wajib (Guardrails)",
        "- **Kunci durasi & data resmi:** DILARANG mengubah angka JP, jumlah pertemuan, total menit, identitas sekolah/guru, maupun urutan bagian yang tertulis di Bagian 1 dan 5.",
        "- **Privasi & anti-halusinasi:** Gunakan hanya daftar nama murid yang diberikan di Bagian 1 (tanpa NISN/NIK/alamat); jangan mengarang nomor surat, ISBN, atau tautan fiktif.",
        "- **Bahasa baku:** Bahasa Indonesia formal, jelas, ramah anak SD, dan bebas singkatan kasual.",
        "",
        buildWordSpecSection(params),
        "",
        "## 5. Susunan Halaman Dokumen (WAJIB Persis)",
        "Buat Peta Alokasi Waktu di halaman awal — Tabel 5 kolom (8% | 14% | 44% | 14% | 20%, border 0.5 pt, tblHeader): `Unit` | `Kode TP` | `Lingkup Materi` | `JP` | `Pertemuan`, lalu ulang susunan berikut untuk setiap unit ATP:",
        "",
        ...buildCanonicalPageOrderBlock(),
        ...(isBakuRpp
          ? buildBakuUnitSkeleton({
              unitTitlePrefix: `Perencanaan Pembelajaran — Unit [N] ([Kode TP]) (bold, rata tengah, ${wm.titlePt} pt, ${wm.fontFamily}, TANPA kop sekolah)`,
              materi: "[Lingkup Materi Unit N]",
              durasiText: "[X] JP ([Y] menit)",
              meetingsRow:
                mc.meetings && mc.meetings > 0
                  ? `${mc.meetings} kali pertemuan (@ ±[Z] menit/pertemuan)`
                  : "[M] kali pertemuan (otomatis 1 pertemuan = ±2 JP / 70 menit)",
              tpText: "[Deskripsi TP Unit N]",
              meetingsLabel: "Wajib sebutkan pembagian Pertemuan 1..[M]; total menit seluruh tahap wajib tepat [Y] menit",
            })
          : buildRingkasUnitSkeleton({
              unitTitlePrefix: `Modul Ajar — Unit [N] ([Kode TP]) (bold, rata tengah, ${wm.titlePt} pt, ${wm.fontFamily}, TANPA kop sekolah)`,
              materi: "[Lingkup Materi Unit N]",
              durasiText: "[X] JP ([Y] menit)",
              meetingsRow:
                mc.meetings && mc.meetings > 0
                  ? `${mc.meetings} kali pertemuan (@ ±[Z] menit/pertemuan)`
                  : "[M] kali pertemuan (otomatis 1 pertemuan = ±2 JP / 70 menit)",
              tpText: "[Deskripsi TP Unit N]",
              meetingsLabel: "Wajib sebutkan pembagian Pertemuan 1..[M]; total menit seluruh tahap wajib tepat [Y] menit",
            })),
        "",
        ...crossAiChecklistBlock,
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

    const singleDocName =
      (params.wordOutput?.outputFileName || "").trim() ||
      buildWordOutputFileName({ kind: "modul_ajar", subjectName, phase, semester: smt, tpCode });

    return [
      `Buatkan file Microsoft Word (.docx) bernama "${singleDocName}" dengan format bersih polos hitam-putih persis struktur ${
        isBakuRpp ? "Perencanaan Pembelajaran Mendalam" : "Modul Ajar Ringkas Standar"
      } berikut.`,
      "",
      "## 1. Data Resmi (Terisi Otomatis — Gunakan Persis)",
      `- Satuan Pendidikan : ${schoolName}`,
      `- Nama Penyusun     : ${teacherName} (NIP. ${teacherNip})`,
      `- Kepala Sekolah    : ${principalName} (NIP. ${principalNip})`,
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
        ? [`- Jumlah & Bentuk Soal : ${qCount} soal — ${questionTypeLabel} (untuk ${questionPurposeLabel})`]
        : []),
      contextLine,
      refs,
      ...(isBakuRpp && shouldIncludeStudents
        ? ["", `### Daftar Murid Kelas Aktif (${studentList.length} siswa — masukkan langsung ke 3 tabel asesmen)`, studentListBlock]
        : []),
      "",
        ...crossAiStandardBlock,
        `- **Kunci waktu:** Total durasi pada Tabel C. Pengalaman Belajar WAJIB tepat **${totalMinutes} menit** dan dibagi jelas menjadi **${meetings} kali pertemuan** (±${minutesPerMeeting} menit/pertemuan).`,
        "",
        "## 3. Batasan Wajib (Guardrails)",
        "- **Kunci durasi & data resmi:** DILARANG mengubah angka JP, jumlah pertemuan, total menit, identitas sekolah/guru, maupun urutan bagian yang tertulis di Bagian 1 dan 5.",
        "- **Privasi & anti-halusinasi:** Gunakan hanya daftar nama murid yang diberikan di Bagian 1 (tanpa NISN/NIK/alamat); jangan mengarang nomor surat, ISBN, atau tautan fiktif.",
        "- **Bahasa baku:** Bahasa Indonesia formal, jelas, ramah anak SD, dan bebas singkatan kasual.",
        "",
        buildWordSpecSection(params),
        "",
        "## 5. Susunan Halaman Dokumen (WAJIB Persis)",
        ...buildCanonicalPageOrderBlock(),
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
          : buildRingkasUnitSkeleton({
              materi: scope,
              durasiText: `${jpCount} JP (${totalMinutes} menit)`,
              meetingsRow: `${meetings} kali pertemuan (±${minutesPerMeeting} menit/pertemuan)`,
              tpText: tpDesc,
              kktpText: kktpNote,
              meetingsLabel:
                meetings > 1
                  ? `Jabarkan lengkap ${meetings} pertemuan (@ ±${minutesPerMeeting} menit); jumlah menit keseluruhan tepat ${totalMinutes} menit`
                  : `Jumlah menit Memahami + Mengaplikasikan + Merefleksi tepat ${totalMinutes} menit`,
            })),
        "",
        ...crossAiChecklistBlock,
      ].join("\n");
  }

  if (kind === "kisi_soal") {
    const wm = resolveWordMetrics({
      ...DEFAULT_WORD_OUTPUT_CONFIG,
      ...(params.wordOutput ?? {}),
    });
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
      `- Jumlah soal **tepat ${totalQuestions} soal** (${pgCount} Pilihan Ganda + ${essayCount} Uraian), terbagi proporsional ke seluruh TP.`,
      `- Sebaran tingkat kesukaran seimbang: **Mudah (C1–C2) ±30%**, **Sedang (C3) ±50%**, **Sulit/Penalaran ringan (C4) ±20%**.`,
      `- Bahasa sederhana, kontekstual kehidupan sehari-hari siswa ${activeClass?.grade_label || `Fase ${phase}`}.`,
      "- Setiap soal Pilihan Ganda memiliki tepat **1 jawaban benar pasti** dan 3 pengecoh logis.",
      "- **Perataan titik dua (`:`) WAJIB sejajar lurus vertikal di seluruh dokumen:** setiap baris `Label : Nilai` maupun isian identitas (`Nama`, `No. Absen`, `Kelas`, `Hari/Tanggal`, `Nilai`) **WAJIB** menggunakan **tabel 3 kolom lebar tetap** (`Label | ':' | Nilai`, tanpa garis vertikal di sisi `:`) atau **tab stop / hanging indent** — **DILARANG** memakai spasi biasa (*spacebar*).",
      `- **Standar alat asli MS Word (identik lintas AI):** 1 font global \`${wm.fontFamily}\` (\`Normal\`, \`rFonts\`, heading, tabel, footer — judul \`${wm.titlePt} pt bold\`, isi \`${wm.bodyPt} pt\`, tabel padat \`${wm.denseTablePt} pt\`, footer \`${wm.footerPt} pt\`), 4 margin tepat \`${wm.marginCmLabel} cm\` (lebar area cetak **\`${wm.printableWidthLabel} cm\`**), \`tblLayout=fixed\`, \`autofit=False\`, \`tblGrid\`, \`tblHeader\`, \`cantSplit\`, \`tblCellMar\` (\`80/120 dxa\`), penomoran OOXML \`w:numPr\` (mulai ulang dari \`1\` di tiap daftar) + *hanging indent* \`0,55 cm\`, spasi baris \`1.15\` (sel tabel \`1.10\`), \`keep_with_next=True\` pada judul, \`widow_control=True\`, **` + "`page_break_before=True`" + `** (anti halaman kosong), dan footer memakai field asli **\`PAGE\` / \`NUMPAGES\`**.`,
      "- Gunakan **`[PAGE BREAK]`** agar guru dapat memfotokopi **Naskah Soal** tanpa ikut mencetak Kisi-Kisi maupun Kunci Jawaban.",
      "- **Anti-tanda-tangan-yatim (WAJIB):** **DILARANG** halaman kedua/terakhir hanya berisi blok tanda tangan saja — aktifkan **`keep_with_next=True`** pada baris terakhir tabel di atas blok tanda tangan (rapatkan sedikit `space_after`/padding `60 dxa` bila hanya lebih 1–4 baris).",
      "",
      buildCommonGuardrails(false),
      "",
      buildWordSpecSection(params),
      "",
      "## 5. Kontrak Isi & Struktur Dokumen (WAJIB Persis)",
      "```markdown",
      `# Kisi-Kisi, Naskah Soal & Kunci Jawaban — ${examTitle} (${subjectName})`,
      "## A. Ringkasan Sebaran Soal & Level Kognitif",
      `- Total Soal: ${totalQuestions} soal (${pgCount} Pilihan Ganda + ${essayCount} Uraian)`,
      "| Level Kognitif | Kategori | Jumlah Soal | Nomor Soal |",
      "| :--- | :--- | :--- | :--- |",
      "| C1–C2 | Mudah | ... | ... |",
      "| C3 | Sedang | ... | ... |",
      "| C4 | Sulit | ... | ... |",
      "",
      "## B. Tabel Kisi-Kisi Soal",
      "| No Soal | Kode TP | Indikator Soal | Level Kognitif | Bentuk |",
      "| :--- | :--- | :--- | :--- | :--- |",
      "| 1 | ... | ... | C2 | Pilihan Ganda |",
      "",
      `Blok Tanda Tangan (4 kolom lebar tetap TANPA border: \`10%\` spacer kosong | \`36%\` rata kiri | \`18%\` jarak tengah kosong | \`36%\` rata kiri; \`cantSplit\`, \`autofit=False\`, jarak atas 12 pt tepat di bawah Tabel Kisi-Kisi — teks RATA KIRI namun tergeser ke kanan agar simetris kiri-kanan):`,
      `- Kolom 1 (10%): [kosong — spacer kiri]`,
      `- Kolom 2 (36%, rata kiri): Mengetahui, / Kepala Sekolah, / [3 baris kosong tanda tangan] / ${kisiPrincipal} (bold underline) / NIP. ${kisiPrincipalNip}`,
      `- Kolom 3 (18%): [kosong — jarak tengah]`,
      `- Kolom 4 (36%, rata kiri): ${kisiPlace}, ${kisiDateLabel} / Guru Kelas, / [3 baris kosong tanda tangan] / ${kisiTeacher} (bold underline) / NIP. ${kisiTeacherNip}`,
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
      `Blok Tanda Tangan (4 kolom lebar tetap TANPA border: \`10%\` spacer kosong | \`36%\` rata kiri | \`18%\` jarak tengah kosong | \`36%\` rata kiri; \`cantSplit\`, \`autofit=False\`, jarak atas 12 pt tepat di bawah Kunci & Penskoran — teks RATA KIRI namun tergeser ke kanan agar simetris kiri-kanan):`,
      `- Kolom 1 (10%): [kosong — spacer kiri]`,
      `- Kolom 2 (36%, rata kiri): Mengetahui, / Kepala Sekolah, / [3 baris kosong tanda tangan] / ${kisiPrincipal} (bold underline) / NIP. ${kisiPrincipalNip}`,
      `- Kolom 3 (18%): [kosong — jarak tengah]`,
      `- Kolom 4 (36%, rata kiri): ${kisiPlace}, ${kisiDateLabel} / Guru Kelas, / [3 baris kosong tanda tangan] / ${kisiTeacher} (bold underline) / NIP. ${kisiTeacherNip}`,
      "```",
      "",
      "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
      "- [ ] File `.docx` telah dibuat sesuai kertas, orientasi, font global, margin eksak & lebar area cetak di Bagian 4 (atau cadangan Markdown bersih).",
      `- [ ] \`tblLayout=fixed\`, \`autofit=False\`, \`tblGrid\`, \`w:numPr\` (restart \`1\`), \`page_break_before=True\`, dan footer \`PAGE\` / \`NUMPAGES\` aktif.`,
      `- [ ] Jumlah nomor Pilihan Ganda tepat **${pgCount}**, Uraian tepat **${essayCount}**, dan total tepat **${totalQuestions}**.`,
      "- [ ] Setiap nomor di Ringkasan Sebaran & Kisi-Kisi cocok 100% dengan nomor di Naskah Soal dan Kunci Jawaban.",
      "- [ ] Seluruh titik dua (`:`) sejajar lurus vertikal tanpa spasi biasa (*spacebar*).",
      "- [ ] `Kisi-Kisi`, `Naskah Soal`, dan `Kunci Jawaban` sudah dipisah **`[PAGE BREAK]`** dan blok TTD Kepala Sekolah/Guru lengkap.",
      "- [ ] Tidak ada jawaban ganda, tidak ada soal ambigu, tidak ada nama siswa nyata.",
      "- [ ] Output langsung berupa dokumen bersih (tanpa pembuka basa-basi).",
    ].join("\n");
  }

  // rubrik_kktp
  const wmKktp = resolveWordMetrics({
    ...DEFAULT_WORD_OUTPUT_CONFIG,
    ...(params.wordOutput ?? {}),
  });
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
    buildWordSpecSection(params),
    "",
    `- **Standar alat asli MS Word:** 1 font global \`${wmKktp.fontFamily}\` (isi \`${wmKktp.bodyPt} pt\`, tabel \`${wmKktp.denseTablePt} pt\`, footer \`${wmKktp.footerPt} pt\`), 4 margin tepat \`${wmKktp.marginCmLabel} cm\` (lebar area cetak **\`${wmKktp.printableWidthLabel} cm\`**), \`tblLayout=fixed\`, \`autofit=False\`, \`tblGrid\`, \`cantSplit\`, \`tblHeader\`, \`tblCellMar\` (\`80/120 dxa\`), \`widow_control=True\`, dan footer field asli \`PAGE\` / \`NUMPAGES\`.`,
    "",
    "## 5. Kontrak Format Output (WAJIB Persis)",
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
