import type { AcademicYear, AtpTpItem, ClassGroup, School, Subject } from "../types";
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
  includeLkpd: boolean;
  includeGroupLkm: boolean;
  includeMaterial: boolean;
  includeKisiKisiSoal: boolean;
  includeAssessmentRubric: boolean;
  includeDifferentiation: boolean;
  includeReflection: boolean;
  includeGlossary: boolean;
  classroomContext: string;
}

export const DEFAULT_MODUL_AJAR_CONFIG: AiModulAjarConfig = {
  templateFormat: "pembelajaran_mendalam_baku",
  meetings: 0, // 0 = otomatis hitung dari JP
  learningModel: "Problem Based Learning (Berbasis Masalah)",
  includeLkpd: true,
  includeGroupLkm: true,
  includeMaterial: true,
  includeKisiKisiSoal: true,
  includeAssessmentRubric: true,
  includeDifferentiation: false,
  includeReflection: true,
  includeGlossary: false,
  classroomContext: "",
};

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
      ? "Modul_Ajar"
      : params.kind === "kisi_soal"
      ? "Soal_dan_Kisi"
      : "Rubrik_KKTP";
  const tp = params.tpCode ? `_${clean(params.tpCode)}` : "";
  return `${prefix}_${clean(params.subjectName)}_Fase_${params.phase}${tp}.docx`;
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
  const fileName = (wc.outputFileName || "").trim() || buildWordOutputFileName({
    kind: params.kind,
    subjectName: params.subjectName,
    phase: params.phase,
    tpCode: params.tpItem?.tp_code,
  });
  const paperDesc =
    wc.paperSize === "F4" ? "F4 / Folio (215 × 330 mm)" : "A4 (210 × 297 mm)";
  const orientDesc = wc.orientation === "landscape" ? "Lanskap (Landscape)" : "Potret (Portrait)";
  const principal = params.school?.principal_name || "[Nama Kepala Sekolah]";
  const principalNip = params.school?.principal_nip || "-";
  const teacher = params.activeClass?.homeroom_teacher_name || "[Nama Wali Kelas]";
  const teacherNip = params.activeClass?.homeroom_teacher_nip || "-";
  const isDeepBaku =
    params.kind === "modul_ajar" &&
    (params.modulConfig?.templateFormat ?? DEFAULT_MODUL_AJAR_CONFIG.templateFormat) ===
      "pembelajaran_mendalam_baku";

  const elements: string[] = [];
  if (wc.includeKop) elements.push(`Kop/Identitas penyusun (${params.school?.name || "[Nama Sekolah]"})`);
  if (wc.includeBorderedTables) elements.push("Tabel berbingkai rapi dengan header diulang bila pindah halaman");
  if (wc.includePageNumbers) {
    elements.push(
      isDeepBaku
        ? `Footer halaman: "Rencana Pembelajaran — ${teacher}" + nomor halaman`
        : "Nomor halaman di footer kanan bawah"
    );
  }
  if (wc.includeSignatures) {
    elements.push(
      `Blok tanda tangan resmi tepat setelah Bagian D: Mengetahui Kepala Sekolah (${principal}, NIP. ${principalNip}) di kiri & Guru Kelas (${teacher}, NIP. ${teacherNip}) di kanan`
    );
  }
  if (isDeepBaku) {
    elements.push("Page Break (halaman baru) sebelum setiap lampiran besar (Bahan Ajar, Kisi-Kisi, LKM, Kunci Jawaban, LKM Kelompok, Refleksi, Rumus Skor, Format Diagnostik/Formatif/Rubrik/Sumatif)");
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
    const teacherName = activeClass?.homeroom_teacher_name || "[Nama Penyusun]";
    const schoolName = params.school?.name || "[Nama Sekolah]";
    const gradePhase = `${activeClass?.grade_label || activeClass?.name || "-"} / ${phase}`;
    const principalName = params.school?.principal_name || "[Nama Kepala Sekolah]";
    const principalNip = params.school?.principal_nip || "-";
    const teacherNip = activeClass?.homeroom_teacher_nip || "-";

    const buildBakuLampiranLines = (materiLabel: string): string[] => {
      const lines: string[] = [];
      if (mc.includeMaterial) {
        lines.push(
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## BAHAN AJAR",
          `1. Ringkasan materi ajar inti tentang **${materiLabel}** (jelas, runtut, sesuai tingkat SD ${gradePhase}).`,
          "2. Contoh nyata / sumber bacaan tambahan untuk murid.",
          "## MEDIA PEMBELAJARAN",
          "1. Slide / Kartu Alur Pembelajaran (materi, contoh, tugas, ice breaking).",
          "2. Alat peraga / media konkret / pemanfaatan digital sederhana yang sesuai konteks kelas."
        );
      }
      if (mc.includeKisiKisiSoal) {
        lines.push(
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## KISI-KISI SOAL",
          "*(Buat tabel kartu per nomor soal 1 s.d. 10 persis format 2 kolom berikut)*",
          "| No. 1 | Tujuan Pembelajaran | [Rumusan TP butir 1] |",
          "| :--- | :--- | :--- |",
          "| | **Indikator Soal** | [Indikator spesifik butir 1] |",
          "| | **Level Kognitif** | C1 / C2 / C3 / C4 (...) |",
          "| | **Bentuk Soal** | Pilihan Ganda |",
          "| | **Soal** | [Pertanyaan + pilihan A, B, C, D lengkap] |",
          "| | **Kunci Jawaban** | [Huruf & teks jawaban benar] |",
          "| | **Skor** | 10 |",
          "*(Ulangi persis blok tabel di atas untuk No. 2 s.d. No. 10)*"
        );
      }
      if (mc.includeLkpd) {
        lines.push(
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          `## LKM (LEMBAR KERJA MURID)`,
          "NAMA : ________________________________________",
          "NOMOR ABSEN : ________________________________________",
          "KELAS : ________________________________________",
          "1. [Soal 1 lengkap beserta pilihan A, B, C, D siap cetak untuk murid]",
          "*(Lanjutkan rapi s.d. Soal 10)*",
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          `## KUNCI JAWABAN — ${materiLabel.toUpperCase()}`,
          "1. [Huruf]. [Teks jawaban] ... *(lengkap No. 1 s.d. 10)*"
        );
      }
      if (mc.includeGroupLkm) {
        lines.push(
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## LKM KELOMPOK (LEMBAR KERJA MURID)",
          "NAMA KELOMPOK : _________________________________",
          "1. [Instruksi praktik / eksplorasi kelompok langkah demi langkah sesuai materi]",
          "2. [Tugas pengamatan & kesimpulan kelompok di buku catatan / lembar jawab]"
        );
      }
      if (mc.includeReflection) {
        lines.push(
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## LEMBAR REFLEKSI",
          "NAMA : ________________________________________",
          "NOMOR ABSEN : ________________________________________",
          "KELAS : ________________________________________",
          "1. [5 pertanyaan refleksi pemahaman, pengalaman praktik, & kerja kelompok dengan 4 opsi A, B, C, D]",
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## RUMUS PENILAIAN REFLEKSI MURID",
          "1. Pemberian Skor Jawaban (A = 1, B = 2, C = 3, D = 4)",
          "2. Rumus Total Skor per Murid (Skor Soal 1 + ... + Skor Soal 5; Skor maksimal = 20)",
          "3. Rumus Rata-Rata Kelas = (Total Skor Seluruh Murid) ÷ (Jumlah Murid)",
          "4. Kategori Interpretasi Skor (5–8 Perlu pendampingan intensif; 9–12 Cukup; 13–16 Baik; 17–20 Sangat baik)"
        );
      }
      if (mc.includeAssessmentRubric) {
        lines.push(
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## FORMAT ASESMEN DIAGNOSTIK (AWAL)",
          "| No. | Nama Murid | Pertanyaan lisan | Jawaban Benar | Jawaban Salah | Catatan Guru |",
          "| :--- | :--- | :--- | :---: | :---: | :--- |",
          "| 1 | | | | | |",
          "*(Sediakan 10 baris nomor urut kosong 1–10 agar siap dicetak dan diisi nama kelas oleh guru)*",
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## FORMAT ASESMEN FORMATIF (PROSES)",
          "| No. | Nama Murid | Partisipasi Diskusi | Kolaborasi | Skor | Keterangan |",
          "| :--- | :--- | :---: | :---: | :---: | :--- |",
          "| 1 | | | | | |",
          "*(Sediakan 10 baris kosong 1–10)*",
          "",
          "## RUBRIK ASESMEN FORMATIF (PROSES)",
          "| Aspek | Skor 4 (SB) | Skor 3 (B) | Skor 2 (C) | Skor 1 (K) |",
          "| :--- | :--- | :--- | :--- | :--- |",
          "| Partisipasi Diskusi | ... | ... | ... | ... |",
          "| Kolaborasi | ... | ... | ... | ... |",
          "- **Konversi Skor:** SB (Sangat Baik) = 4 · B (Baik) = 3 · C (Cukup) = 2 · K (Kurang) = 1",
          "",
          "--- *(PAGE BREAK di .docx)* ---",
          "## FORMAT ASESMEN SUMATIF (AKHIR)",
          "| No. | Nama Murid | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | Skor | Nilai Akhir | Ket |",
          "| :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :---: | :---: | :--- |",
          "| 1 | | | | | | | | | | | | | | |",
          "*(Sediakan 10 baris kosong 1–10)*"
        );
      }
      if (mc.includeDifferentiation) {
        lines.push(
          "",
          "## STRATEGI DIFERENSIASI",
          "- **Pendampingan Awal / Perlu Bimbingan:** ...",
          "- **Pengayaan / Tingkat Lanjut:** ..."
        );
      }
      if (mc.includeGlossary) {
        lines.push("", "## GLOSARIUM & DAFTAR PUSTAKA RINGKAS", "- ...");
      }
      return lines;
    };

    const buildBakuUnitSkeleton = (opts: {
      unitTitlePrefix?: string;
      materi: string;
      durasiText: string;
      tpText: string;
      meetingsLabel?: string;
    }): string[] => [
      opts.unitTitlePrefix ? `# ${opts.unitTitlePrefix}` : "# Perencanaan Pembelajaran",
      "| Field | Isi |",
      "| :--- | :--- |",
      `| **Nama Penyusun** | ${teacherName} |`,
      `| **Instansi** | ${schoolName} |`,
      `| **Jenjang** | Sekolah Dasar |`,
      `| **Kelas/Fase** | ${gradePhase} |`,
      `| **Mata Pelajaran** | ${subjectName} |`,
      `| **Materi** | ${opts.materi} |`,
      `| **Durasi** | ${opts.durasiText} |`,
      "",
      "## A. Identifikasi",
      "| Komponen | Rincian |",
      "| :--- | :--- |",
      "| **Kesiapan Murid** | 1. **Tingkat Awal:** ...<br>2. **Tingkat Menengah:** ...<br>3. **Tingkat Lanjut:** ... |",
      "| **Dimensi Profil Lulusan** | *(Pilih 3–4 dimensi paling relevan dari 8 Dimensi Profil Lulusan, masing-masing disertai alasan penerapannya)* |",
      "",
      "## B. Desain Pembelajaran",
      "| Komponen | Rincian |",
      "| :--- | :--- |",
      `| **Tujuan Pembelajaran** | 1. [Turunan indikator 1 dari: ${opts.tpText}]<br>2. [Indikator 2]<br>3. [Indikator 3] |`,
      `| **Praktik Pedagogik** | 1. **${mc.learningModel}:** [penjelasan konkret cara penerapannya di kelas] |`,
      "| **Kemitraan Pembelajaran** | 1. Komunitas Belajar Sekolah / Orang Tua / Lingkungan sekitar: ... |",
      "| **Lingkungan Pembelajaran** | 1. **Kelas:** [penataan ruang duduk/kelompok]<br>2. **Alat dan Bahan:** [daftar alat/bahan nyata] |",
      "| **Pemanfaatan Digital** | 1. [Video/slide/aplikasi sederhana atau tulis 'Media cetak & alat peraga lokal' bila tanpa LCD] |",
      "",
      "## C. Pengalaman Belajar",
      ...(opts.meetingsLabel ? [`*(${opts.meetingsLabel})*`] : []),
      "| Tahap Pembelajaran | Kegiatan | Durasi |",
      "| :--- | :--- | :---: |",
      "| **Memahami**<br>*(berkesadaran, bermakna, menggembirakan)* | 1. Pertanyaan pemantik ...<br>2. Ice breaking ...<br>3. Menyampaikan tujuan pembelajaran ...<br>4. Mengamati fenomena / materi & tanya jawab ... | ... Menit |",
      "| **Mengaplikasikan**<br>*(berkesadaran, bermakna, menggembirakan)* | 1. Membentuk kelompok & penguatan konsep ...<br>2. Membagikan LKM & praktik terbimbing ...<br>3. Guru berkeliling membimbing & ice breaking singkat ...<br>4. Presentasi hasil, tanggapan teman, pelurusan konsep & apresiasi ... | ... Menit |",
      "| **Merefleksi**<br>*(berkesadaran, bermakna)* | 1. Evaluasi mengerjakan LKM mandiri & lembar refleksi ...<br>2. Menyimpulkan pembelajaran bersama ...<br>3. Refleksi guru & murid + arahan pertemuan berikutnya ... | ... Menit |",
      "",
      "## D. Asesmen Pembelajaran",
      "| Jenis Asesmen | Instrumen & Keterangan |",
      "| :--- | :--- |",
      "| **Asesmen Diagnostik (Awal)** | Pertanyaan lisan untuk mengukur pengetahuan awal murid. |",
      "| **Asesmen Formatif (Proses)** | Penilaian observasi terhadap partisipasi dan kolaborasi murid dalam kelompok. |",
      "| **Asesmen Sumatif (Akhir)** | Penilaian melalui LKM (Lembar Kerja Murid) yang relevan dengan materi. |",
      "",
      "**Blok Tanda Tangan Resmi (Sejajar 2 Kolom di .docx):**",
      `- Kiri: Mengetahui, Kepala Sekolah → **${principalName}** (NIP. ${principalNip})`,
      `- Kanan: [Kabupaten/Kota], [Tanggal Cetak] · Guru Kelas → **${teacherName}** (NIP. ${teacherNip})`,
      ...buildBakuLampiranLines(opts.materi),
    ];

    const lampiranItems: string[] = [];
    if (mc.includeLkpd) {
      lampiranItems.push("LKPD Siap Cetak (petunjuk jelas, tabel/ruang jawab siswa, dan rubrik penilaian singkat)");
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
          `| ${i + 1} | ${t.tp_code} | ${t.material_scope || "-"} | ${t.description} | ${t.jp_allocation || 2} JP | ${t.taxonomy_level || "C2 Memahami"} |`
      );
      const meetingsNote =
        mc.meetings && mc.meetings > 0
          ? `${mc.meetings} pertemuan per TP`
          : "otomatis proporsional dari JP masing-masing TP (1 pertemuan = ±2 JP / 70 menit)";

      const contractBlock = isBakuRpp
        ? [
            `# Paket Perencanaan Pembelajaran ${subjectName} — Fase ${phase}`,
            "## Peta Alokasi Waktu & Ringkasan Unit",
            "| Unit | Kode TP | Lingkup Materi | JP | Jumlah Pertemuan |",
            "| :--- | :--- | :--- | :--- | :--- |",
            "*(Isi semua TP sesuai tabel input)*",
            "",
            "--- *(PAGE BREAK di .docx)* ---",
            ...buildBakuUnitSkeleton({
              unitTitlePrefix: "Perencanaan Pembelajaran — Unit 1 ([Kode TP])",
              materi: "[Lingkup Materi Unit 1]",
              durasiText: "[X] JP ([Y] menit)",
              tpText: "[Deskripsi TP Unit 1]",
              meetingsLabel: "Bila TP terdiri atas >1 pertemuan, jabarkan tiap pertemuan dengan total menit tepat [Y] menit",
            }),
            "",
            "*(Ulangi persis seluruh struktur Perencanaan Pembelajaran + TTD + Lampiran di atas untuk Unit 2, Unit 3, ... sampai seluruh TP selesai)*",
          ]
        : [
            `# Paket Modul Ajar ${subjectName} — Fase ${phase}`,
            "## Peta Alokasi Waktu & Ringkasan Unit",
            "| Unit | Kode TP | Lingkup Materi | JP | Jumlah Pertemuan |",
            "| :--- | :--- | :--- | :--- | :--- |",
            "*(Isi semua TP sesuai tabel input)*",
            "",
            "---",
            `# Modul Ajar Unit 1 — [Kode TP]`,
            "## A. Identifikasi",
            "- Kesiapan Murid, Karakteristik Materi, Dimensi Profil Lulusan (maks. 3)",
            "## B. Desain Pembelajaran",
            `- Tujuan Pembelajaran, Praktik Pedagogis (${mc.learningModel}), Kemitraan, Media/Alat`,
            "## C. Pengalaman Belajar",
            "| Tahap | Aktivitas Guru & Murid | Prinsip | Durasi |",
            "| :--- | :--- | :--- | :--- |",
            "| Pendahuluan | ... | Berkesadaran | ... menit |",
            "| Inti — Memahami | ... | Bermakna | ... menit |",
            "| Inti — Mengaplikasi | ... | Menggembirakan | ... menit |",
            "| Inti — Merefleksi | ... | Berkesadaran | ... menit |",
            "| Penutup | ... | Bermakna | ... menit |",
            assessmentBlock,
            lampiranBlock,
            "*(Ulangi lengkap untuk Unit 2, Unit 3, ... sampai seluruh TP selesai)*",
          ];

      return [
        `# PRD: Paket ${isBakuRpp ? "Perencanaan Pembelajaran Mendalam (Format Baku)" : "Modul Ajar"} Satu Mata Pelajaran — ${subjectName} (${tpItems.length} TP)`,
        "",
        "## 1. Peran & Konteks Resmi",
        "Anda adalah **Guru SD Profesional** yang menguasai Kurikulum Nasional terbaru (Permendikbudristek No. 12/2024 jo. Permendikdasmen No. 13/2025) dan pendekatan **Pembelajaran Mendalam (*Deep Learning*: berkesadaran, bermakna, menggembirakan)**.",
        "",
        metaTable,
        "",
        "### Bahan Resmi Acuan",
        refs,
        `- **Cakupan:** Seluruh **${tpItems.length} TP** dalam 1 mata pelajaran (**${totalJp} JP = ${totalMinutesAll} menit total**)`,
        `- **Model Pembelajaran Utama:** ${mc.learningModel}`,
        `- **Rencana Pertemuan:** ${meetingsNote}`,
        contextLine,
        "",
        "### Daftar Lengkap TP yang Wajib Dibuatkan Perencanaan Pembelajarannya",
        "| No | Kode TP | Lingkup Materi | Deskripsi TP | JP | Level |",
        "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ...tpRows,
        "",
        "## 2. Tujuan & Kriteria Keberhasilan",
        `- Menghasilkan **paket dokumen utuh** untuk **seluruh ${tpItems.length} TP** ${subjectName} persis mengikuti kontrak struktur di Bagian 5.`,
        "- Setiap TP memiliki dokumen **sendiri yang lengkap** (dilarang menyingkat, menggabung sembarangan, atau menulis *\"lanjutkan dengan pola yang sama\"*).",
        `- Total durasi seluruh modul tepat berjumlah **${totalMinutesAll} menit (${totalJp} JP)**.`,
        `- Langkah kegiatan menerapkan sintaks **${mc.learningModel}** serta prinsip **berkesadaran, bermakna, menggembirakan** secara nyata.`,
        "",
        buildCommonGuardrails(true),
        "",
        buildWordSpecSection(params),
        "",
        "## 5. Kontrak Isi & Struktur Dokumen (WAJIB Persis)",
        "Buat **Peta Alokasi Waktu** di awal, lalu **ulang struktur berikut secara persis & lengkap untuk SETIAP TP** (dipisah halaman baru di `.docx`):",
        "",
        "```markdown",
        ...contractBlock,
        "```",
        "",
        "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
        "- [ ] File `.docx` telah dibuat sesuai spesifikasi Bagian 4 (atau cadangan Markdown bersih).",
        `- [ ] Seluruh **${tpItems.length} TP** telah dibuatkan lengkap persis format Bagian 5 (tidak ada yang dilewati/disingkat).`,
        `- [ ] Total durasi seluruh unit tepat **${totalMinutesAll} menit (${totalJp} JP)**.`,
        `- [ ] Aktivitas menerapkan sintaks **${mc.learningModel}** pada tahap Memahami, Mengaplikasikan, dan Merefleksi.`,
        "- [ ] Tidak memakai istilah *P5 / 6 Dimensi* dan tidak ada nama/NISN siswa nyata (tabel asesmen menggunakan baris nomor kosong 1–10).",
        "- [ ] Output langsung berupa dokumen lengkap yang siap dipakai guru (tanpa pembuka basa-basi).",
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

    const singleContractBlock = isBakuRpp
      ? buildBakuUnitSkeleton({
          materi: scope,
          durasiText: `${jpCount} JP (${totalMinutes} menit) · ${meetings} pertemuan`,
          tpText: tpDesc,
          meetingsLabel:
            meetings > 1
              ? `Jabarkan lengkap ${meetings} pertemuan (@ ±${minutesPerMeeting} menit); jumlah menit keseluruhan WAJIB tepat ${totalMinutes} menit`
              : `Jumlah menit Memahami + Mengaplikasikan + Merefleksi WAJIB tepat ${totalMinutes} menit`,
        })
      : [
          `# Modul Ajar ${subjectName} — ${tpCode}`,
          "## A. Identifikasi",
          "- Kesiapan Murid: ...",
          "- Karakteristik Materi: ...",
          "- Dimensi Profil Lulusan (maks. 3): ...",
          "## B. Desain Pembelajaran",
          "- Tujuan Pembelajaran: ...",
          `- Praktik Pedagogis (Model): ${mc.learningModel}`,
          "- Kemitraan & Lingkungan Belajar: ...",
          "- Media / Alat Peraga / Pemanfaatan Digital Sederhana: ...",
          "## C. Pengalaman Belajar",
          `*(Buat lengkap untuk seluruh ${meetings} pertemuan; total menit wajib pas ${totalMinutes} menit)*`,
          `### Pertemuan 1 (±${minutesPerMeeting} menit)`,
          "| Tahap | Aktivitas Guru & Murid | Prinsip | Durasi |",
          "| :--- | :--- | :--- | :--- |",
          "| Pendahuluan | ... | Berkesadaran | ... menit |",
          "| Inti — Memahami | ... | Bermakna | ... menit |",
          "| Inti — Mengaplikasi | ... | Menggembirakan | ... menit |",
          "| Inti — Merefleksi | ... | Berkesadaran | ... menit |",
          "| Penutup | ... | Bermakna | ... menit |",
          assessmentBlock,
          lampiranBlock,
        ];

    return [
      `# PRD: ${isBakuRpp ? "Perencanaan Pembelajaran Mendalam (Format Baku)" : "Modul Ajar Pembelajaran Mendalam"} — ${subjectName} (${tpCode})`,
      "",
      "## 1. Peran & Konteks Resmi",
      "Anda adalah **Guru SD Profesional** yang menguasai Kurikulum Nasional terbaru (Permendikbudristek No. 12/2024 jo. Permendikdasmen No. 13/2025) dan pendekatan **Pembelajaran Mendalam (*Deep Learning*: berkesadaran, bermakna, menggembirakan)**.",
      "",
      metaTable,
      "",
      "### Bahan Resmi Acuan",
      refs,
      `- **Kode & Deskripsi TP:** ${tpCode} — ${tpDesc}`,
      `- **Lingkup Materi:** ${scope}`,
      `- **Level Kognitif:** ${tax}`,
      `- **Model Pembelajaran:** ${mc.learningModel}`,
      `- **Rencana Pertemuan:** ${meetings} pertemuan (±${minutesPerMeeting} menit/pertemuan; ${jpCount} JP × 35 menit = **${totalMinutes} menit total**)`,
      contextLine,
      "",
      "## 2. Tujuan & Kriteria Keberhasilan",
      `- Menghasilkan dokumen Perencanaan Pembelajaran SD utuh, siap cetak Word (\`.docx\`), persis mengikuti struktur baku pada Bagian 5 dan selaras dengan ${tpCode}.`,
      `- Seluruh alokasi waktu pada Langkah Pembelajaran **tepat berjumlah ${totalMinutes} menit**.`,
      `- Langkah kegiatan mengikuti sintaks **${mc.learningModel}** serta 3 pengalaman belajar (*Memahami, Mengaplikasikan, Merefleksi*) secara nyata.`,
      "- Aktivitas belajar memakai alat/media sederhana yang realistis tersedia di SD.",
      "",
      buildCommonGuardrails(true),
      "",
      buildWordSpecSection(params),
      "",
      "## 5. Kontrak Isi & Struktur Dokumen (WAJIB Persis)",
      "Gunakan **urutan bagian, nama tabel, dan pemecahan halaman (Page Break) berikut persis tanpa mengubah susunan**:",
      "",
      "```markdown",
      ...singleContractBlock,
      "```",
      "",
      "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
      "- [ ] File `.docx` telah dibuat sesuai kertas, orientasi, font, margin, footer & nama file di Bagian 4 (atau cadangan Markdown bersih).",
      `- [ ] Semua bagian \`A. Identifikasi\` sampai \`D. Asesmen Pembelajaran\`, tanda tangan, serta seluruh lampiran aktif di Bagian 5 terisi lengkap persis format.`,
      `- [ ] Seluruh ${meetings} pertemuan ditulis lengkap (tidak disingkat) dan total durasi tepat **${totalMinutes} menit**.`,
      `- [ ] Aktivitas menerapkan sintaks **${mc.learningModel}** dengan prinsip berkesadaran, bermakna, menggembirakan.`,
      "- [ ] Tidak memakai istilah *P5 / 6 Dimensi* dan tidak ada nama/NISN siswa nyata (tabel asesmen menggunakan baris nomor kosong 1–10).",
      "- [ ] Output langsung berupa dokumen lengkap yang siap dipakai guru (tanpa pembuka basa-basi).",
    ].join("\n");
  }

  if (kind === "kisi_soal") {
    const tpList = tpItems.length > 0 ? tpItems : tpItem ? [tpItem] : [];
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
      `- **Komposisi Soal Wajib:** **${pgCount} Pilihan Ganda** (A–D) dan **${essayCount} Uraian / Isian**`,
      "",
      "### Daftar Tujuan Pembelajaran (TP)",
      tpLines.length > 0
        ? ["| No | Kode TP | Deskripsi TP | Level |", "| :--- | :--- | :--- | :--- |", ...tpLines].join("\n")
        : `- (Sesuaikan dengan Fase ${phase} ${subjectName}.)`,
      "",
      "## 2. Tujuan & Kriteria Keberhasilan",
      `- Jumlah soal **tepat ${pgCount} PG + ${essayCount} Uraian**, terbagi proporsional ke seluruh TP.`,
      `- Bahasa sederhana, kontekstual kehidupan sehari-hari siswa ${activeClass?.grade_label || `Fase ${phase}`}.`,
      "- Setiap PG memiliki tepat **1 jawaban benar pasti** dan 3 pengecoh logis.",
      "",
      buildCommonGuardrails(false),
      "",
      buildWordSpecSection(params),
      "",
      "## 5. Kontrak Isi & Struktur Dokumen (WAJIB Persis)",
      "```markdown",
      `# Naskah Asesmen ${examTitle} — ${subjectName}`,
      "## A. Tabel Kisi-Kisi Soal",
      "| No Soal | Kode TP | Indikator Soal | Level Kognitif | Bentuk |",
      "| :--- | :--- | :--- | :--- | :--- |",
      "| 1 | ... | ... | C2 | PG |",
      "## B. Soal Pilihan Ganda",
      "1. [Pertanyaan jelas tanpa gambar rumit]",
      "   - A. ...",
      "   - B. ...",
      "   - C. ...",
      "   - D. ...",
      "## C. Soal Uraian / Isian",
      "1. [Pertanyaan uraian]",
      "## D. Kunci Jawaban Pilihan Ganda",
      "| No | Kunci |",
      "| :--- | :--- |",
      "| 1 | A |",
      isFull
        ? "## E. Kunci & Rubrik Penskoran Uraian\n| No | Kunci Jawaban | Skor Maks | Kriteria Penskoran (0–4) |\n| :--- | :--- | :--- | :--- |\n| 1 | ... | 4 | ... |\n## F. Rumus Nilai Akhir & Tindak Lanjut\n- Rumus skor 0–100 + ringkasan tindak lanjut (<66 Remedial, 66–85 Tuntas, 86–100 Pengayaan)."
        : "## E. Kunci Jawaban Singkat Uraian\n| No | Kunci Jawaban | Skor Maks |\n| :--- | :--- | :--- |\n| 1 | ... | 4 |",
      "```",
      "",
      "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
      "- [ ] File `.docx` telah dibuat sesuai kertas, orientasi, font, margin & nama file di Bagian 4 (atau cadangan Markdown bersih).",
      `- [ ] Jumlah nomor PG tepat **${pgCount}** dan Uraian tepat **${essayCount}**.`,
      "- [ ] Setiap nomor di Kisi-Kisi cocok 100% dengan nomor di Naskah Soal dan Kunci Jawaban.",
      "- [ ] Tidak ada jawaban ganda, tidak ada soal ambigu, tidak ada nama siswa nyata.",
      "- [ ] Output langsung berupa dokumen Markdown bersih (tanpa pembuka basa-basi).",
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
