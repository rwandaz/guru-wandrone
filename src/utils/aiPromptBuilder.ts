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

export interface AiModulAjarConfig {
  meetings: number;
  learningModel: ModulLearningModel;
  includeLkpd: boolean;
  includeMaterial: boolean;
  includeAssessmentRubric: boolean;
  includeDifferentiation: boolean;
  includeReflection: boolean;
  includeGlossary: boolean;
  classroomContext: string;
}

export const DEFAULT_MODUL_AJAR_CONFIG: AiModulAjarConfig = {
  meetings: 0, // 0 = otomatis hitung dari JP
  learningModel: "Discovery Learning (Penemuan)",
  includeLkpd: true,
  includeMaterial: true,
  includeAssessmentRubric: true,
  includeDifferentiation: true,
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

  const elements: string[] = [];
  if (wc.includeKop) elements.push(`Kop sekolah resmi (${params.school?.name || "[Nama Sekolah]"})`);
  if (wc.includeBorderedTables) elements.push("Tabel berbingkai rapi dengan header diulang bila pindah halaman");
  if (wc.includePageNumbers) elements.push("Nomor halaman di footer kanan bawah");
  if (wc.includeSignatures) {
    elements.push(`Blok tanda tangan resmi: Kepala Sekolah (${principal}, NIP. ${principalNip}) & Guru/Wali Kelas (${teacher}, NIP. ${teacherNip})`);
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

      return [
        `# PRD: Paket Modul Ajar Satu Mata Pelajaran — ${subjectName} (${tpItems.length} TP)`,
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
        "### Daftar Lengkap TP yang Wajib Dibuatkan Modul Ajarnya",
        "| No | Kode TP | Lingkup Materi | Deskripsi TP | JP | Level |",
        "| :--- | :--- | :--- | :--- | :--- | :--- |",
        ...tpRows,
        "",
        "## 2. Tujuan & Kriteria Keberhasilan",
        `- Menghasilkan **paket Modul Ajar utuh** untuk **seluruh ${tpItems.length} TP** ${subjectName} secara lengkap, runtut, dan saling berkesinambungan.`,
        "- Setiap TP memiliki modul ajar **sendiri yang lengkap** (dilarang menyingkat, menggabung sembarangan, atau menulis *\"lanjutkan dengan pola yang sama\"*).",
        `- Total durasi seluruh modul tepat berjumlah **${totalMinutesAll} menit (${totalJp} JP)**.`,
        `- Langkah kegiatan menerapkan sintaks **${mc.learningModel}** secara nyata dan realistis di SD.`,
        "",
        buildCommonGuardrails(true),
        "",
        buildWordSpecSection(params),
        "",
        "## 5. Kontrak Isi & Struktur Dokumen (WAJIB Persis)",
        "Buat **Daftar Isi / Ringkasan Peta Modul** di awal, lalu **ulang struktur berikut secara lengkap untuk SETIAP TP** (dipisah halaman baru di `.docx`):",
        "",
        "```markdown",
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
        "```",
        "",
        "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
        "- [ ] File `.docx` telah dibuat sesuai spesifikasi Bagian 4 (atau cadangan Markdown bersih).",
        `- [ ] Seluruh **${tpItems.length} TP** telah dibuatkan Modul Ajar lengkap (tidak ada yang dilewati/disingkat).`,
        `- [ ] Total durasi seluruh unit tepat **${totalMinutesAll} menit (${totalJp} JP)**.`,
        `- [ ] Aktivitas menerapkan sintaks **${mc.learningModel}**.`,
        "- [ ] Tidak memakai istilah *P5 / 6 Dimensi* dan tidak ada data pribadi siswa.",
        "- [ ] Output langsung berupa dokumen lengkap yang siap dipakai guru (tanpa pembuka basa-basi).",
      ].join("\n");
    }

    const tpCode = tpItem?.tp_code || "TP";
    const tpDesc = tpItem?.description || "-";
    const scope = tpItem?.material_scope || "-";
    const tax = tpItem?.taxonomy_level || "C2 Memahami";
    const jpCount = tpItem?.jp_allocation || 2;
    const totalMinutes = jpCount * 35;
    const meetings =
      mc.meetings && mc.meetings > 0
        ? mc.meetings
        : Math.max(1, Math.ceil(jpCount / 2));
    const minutesPerMeeting = Math.round(totalMinutes / meetings);

    return [
      `# PRD: Modul Ajar Pembelajaran Mendalam — ${subjectName} (${tpCode})`,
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
      `- Menghasilkan Modul Ajar SD utuh, detail, mudah dipahami, dan siap pakai yang selaras dengan ${tpCode}.`,
      `- Seluruh alokasi waktu pada Langkah Pembelajaran **tepat berjumlah ${totalMinutes} menit**.`,
      `- Langkah kegiatan mengikuti sintaks **${mc.learningModel}** secara nyata (bukan sekadar teori).`,
      "- Aktivitas belajar memakai alat/media sederhana yang realistis tersedia di SD.",
      "",
      buildCommonGuardrails(true),
      "",
      buildWordSpecSection(params),
      "",
      "## 5. Kontrak Isi & Struktur Dokumen (WAJIB Persis)",
      "Gunakan **urutan heading Markdown berikut persis tanpa menambah/mengubah judul**:",
      "",
      "```markdown",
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
      "```",
      "",
      "## 6. Daftar Cek Verifikasi Mandiri (Cek Sebelum Menjawab)",
      "- [ ] File `.docx` telah dibuat sesuai kertas, orientasi, font, margin & nama file di Bagian 4 (atau cadangan Markdown bersih).",
      `- [ ] Semua heading \`## A.\` sampai \`## E.\` lengkap dan urut persis.`,
      `- [ ] Seluruh ${meetings} pertemuan ditulis lengkap (tidak disingkat) dan total durasi tepat **${totalMinutes} menit**.`,
      `- [ ] Aktivitas benar-benar menerapkan sintaks **${mc.learningModel}**.`,
      "- [ ] Tidak memakai istilah *P5 / 6 Dimensi* dan tidak ada data pribadi siswa.",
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
