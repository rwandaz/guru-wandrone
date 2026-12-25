import type { AcademicYear, AtpTpItem, ClassGroup, School, Subject } from "../types";
import { GRADUATE_PROFILE_DIMENSIONS, KKTP_VALUE_INTERVALS } from "./atpRubric";
import { getRecommendedWeeklyJp } from "./kurikulumJp";
import type { PedomanPhaseData, PedomanSubjectData, SdPhase } from "./pedomanData";

export type AiPromptKind = "modul_ajar" | "kisi_soal" | "rubrik_kktp";
export type AiPromptStyle = "ringkas" | "lengkap";

export interface AiPromptContextOptions {
  includeCp: boolean;
  includeJp: boolean;
  includePedomanMaterials: boolean;
  includeDimensions: boolean;
}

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
}

export const DEFAULT_AI_PROMPT_OPTIONS: AiPromptContextOptions = {
  includeCp: true,
  includeJp: true,
  includePedomanMaterials: true,
  includeDimensions: true,
};

function getPhaseData(pedoman?: PedomanSubjectData | null, phase?: SdPhase): PedomanPhaseData | null {
  if (!pedoman || !phase) return null;
  return pedoman.phases[phase] ?? null;
}

function buildContextLines(params: BuildAiPromptParams): string[] {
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
  } = params;

  const jpRec = getRecommendedWeeklyJp({
    subject: subject ?? { code: "", dapodik_code: null, name: subjectName },
    gradeLabel: activeClass?.grade_label,
    gradeLevelId: activeClass?.grade_level_id,
  });

  const lines: string[] = [
    `- Jenjang/Kelas: SD ${activeClass?.grade_label || activeClass?.name || "-"} (Fase ${phase})`,
    `- Mata Pelajaran: ${subjectName}`,
    `- Semester/TA: Semester ${activeYear?.semester ?? 1} · ${activeYear?.year_label || "-"}`,
  ];
  if (school?.name) {
    lines.push(`- Satuan Pendidikan: ${school.name}`);
  }
  if (options.includeJp) {
    const tpJp = tpItem?.jp_allocation ? `${tpItem.jp_allocation} JP untuk TP ini; ` : "";
    lines.push(
      `- Alokasi JP Resmi (${tpJp}acuan wajib ${jpRec.jpPerWeek} JP/minggu × ${jpRec.effectiveWeeksPerSemester} minggu efektif = ${jpRec.jpPerSemester} JP/semester, 1 JP SD = 35 menit). JANGAN mengubah angka JP ini.`
    );
  }
  if (options.includeDimensions) {
    lines.push(
      `- Dimensi Profil Lulusan (Kemendikdasmen 2025): ${GRADUATE_PROFILE_DIMENSIONS.join(", ")}.`
    );
  }

  const phaseData = getPhaseData(pedoman, phase);
  if (options.includeCp) {
    const cpText =
      tpItem?.cp_description?.trim() ||
      phaseData?.cpElements?.[0]?.text ||
      "";
    if (cpText) {
      lines.push(`- Acuan CP Resmi (${pedoman?.regulationLabel || "BSKAP 046/2025"}): ${cpText.slice(0, 700)}`);
    }
  }
  if (options.includePedomanMaterials && phaseData) {
    if (phaseData.essentialMaterials.length > 0) {
      lines.push(
        `- Materi Esensial Panduan Resmi: ${phaseData.essentialMaterials.slice(0, 8).join("; ")}.`
      );
    }
    if (pedoman?.characteristicSummary) {
      lines.push(`- Karakteristik Mapel: ${pedoman.characteristicSummary.slice(0, 320)}`);
    }
  }

  return lines;
}

export function buildAiPromptText(params: BuildAiPromptParams): string {
  const { kind, style, subjectName, activeClass, phase, tpItem, tpItems = [], pgCount = 20, essayCount = 5, examTitle = "Sumatif Akhir Semester (SAS)" } = params;
  const ctx = buildContextLines(params).join("\n");
  const isFull = style === "lengkap";

  if (kind === "modul_ajar") {
    const tpCode = tpItem?.tp_code || "TP";
    const tpDesc = tpItem?.description || "-";
    const scope = tpItem?.material_scope || "-";
    const tax = tpItem?.taxonomy_level || "C2 Memahami";
    const jpCount = tpItem?.jp_allocation || 2;
    const meetings = Math.max(1, Math.ceil(jpCount / 2));

    return [
      `Bertindaklah sebagai guru SD profesional yang menguasai Kurikulum Nasional terbaru (Permendikbudristek No. 12/2024 jo. Permendikdasmen No. 13/2025) dan pendekatan Pembelajaran Mendalam (Deep Learning: berkesadaran, bermakna, menggembirakan).`,
      "",
      `Susunlah **Modul Ajar / Perencanaan Pembelajaran Mendalam** untuk:`,
      ctx,
      `- Kode & Deskripsi TP: ${tpCode} — ${tpDesc}`,
      `- Lingkup Materi: ${scope}`,
      `- Level Kognitif: ${tax}`,
      `- Rencana Pertemuan: ${meetings} pertemuan (${jpCount} JP × 35 menit)`,
      "",
      `Gunakan bahasa Indonesia formal yang ramah guru dan siswa SD. Susun dengan bagian berikut:`,
      `1. **Identifikasi**: Kesiapan murid, karakteristik materi, dimensi profil lulusan terpilih (maks. 3 relevan).`,
      `2. **Desain Pembelajaran**: Tujuan pembelajaran, praktik pedagogis, kemitraan/lingkungan belajar, pemanfaatan media sederhana yang realistis untuk SD.`,
      `3. **Pengalaman Belajar** per pertemuan (Pendahuluan, Inti: *Memahami → Mengaplikasi → Merefleksi*, Penutup) lengkap estimasi menit tepat ${jpCount * 35} menit total.`,
      `4. **Asesmen**: Asesmen awal (diagnostik ringan), asesmen proses (formatif + rubrik singkat 4 tingkat), dan asesmen akhir (sumatif).`,
      isFull
        ? `5. **Lampiran Lengkap**: Lembar Kerja Peserta Didik (LKPD) siap cetak, bahan bacaan ringkas siswa, rencana diferensiasi (remedial & pengayaan), serta pertanyaan refleksi guru dan murid.`
        : `5. **Lampiran Ringkas**: 3–5 soal latihan/LKPD singkat serta 2 pertanyaan refleksi murid.`,
      "",
      `Aturan tambahan: Jangan menyertakan data pribadi siswa. Jangan mengubah alokasi JP yang tertulis di atas.`,
    ].join("\n");
  }

  if (kind === "kisi_soal") {
    const tpList = tpItems.length > 0 ? tpItems : tpItem ? [tpItem] : [];
    const tpLines = tpList.map(
      (t, i) => `  ${i + 1}. ${t.tp_code}: ${t.description} (${t.taxonomy_level || "C2 Memahami"})`
    );

    return [
      `Bertindaklah sebagai penulis soal SD profesional sesuai Panduan Pembelajaran dan Asesmen Kemendikdasmen 2025.`,
      "",
      `Buatkan **Naskah Soal Lengkap, Kunci Jawaban, dan Pedoman Penskoran** untuk **${examTitle}**:`,
      ctx,
      `- Jumlah Soal: **${pgCount} Pilihan Ganda** (opsi A, B, C, D untuk SD) dan **${essayCount} Uraian / Isian**.`,
      `- Daftar Tujuan Pembelajaran (TP) yang harus terwakili secara proporsional:`,
      tpLines.length > 0 ? tpLines.join("\n") : `  (Tidak ada daftar TP spesifik; sesuaikan dengan Fase ${phase} ${subjectName})`,
      "",
      `Sajikan berurutan:`,
      `1. **Tabel Kisi-Kisi Singkat** (No Soal | Kode TP | Indikator Soal | Level Kognitif | Bentuk Soal).`,
      `2. **Naskah Soal** (bahasa sederhana, kontekstual kehidupan sehari-hari siswa ${activeClass?.grade_label || `Fase ${phase}`}, bebas bias & tanpa gambar rumit — beri deskripsi jelas bila perlu ilustrasi).`,
      `3. **Kunci Jawaban Pilihan Ganda** (nomor 1–${pgCount}).`,
      isFull
        ? `4. **Kunci Jawaban & Rubrik Penskoran Uraian** (skor bertahap 0–4 per soal + rumus konversi nilai akhir 0–100 + catatan remedial/pengayaan).`
        : `4. **Kunci Jawaban Singkat & Skor Maksimal Uraian**.`,
      "",
      `Aturan tambahan: Pastikan setiap soal punya 1 jawaban benar yang pasti, pengecoh logis, dan tidak mengandung nama pribadi siswa nyata.`,
    ].join("\n");
  }

  // rubrik_kktp
  const tpCode = tpItem?.tp_code || "TP";
  const tpDesc = tpItem?.description || "-";
  const intervalLines = KKTP_VALUE_INTERVALS.map((iv) => `  - ${iv.level} (${iv.range})`).join("\n");

  return [
    `Bertindaklah sebagai pengembang asesmen SD yang memahami Panduan Pembelajaran dan Asesmen (PPA) Kemendikdasmen 2025.`,
    "",
    `Susunlah **Rubrik KKTP 4 Tingkat yang Spesifik dan Mudah Diamati Guru** untuk TP berikut:`,
    ctx,
    `- Kode & Deskripsi TP: ${tpCode} — ${tpDesc}`,
    `- Lingkup Materi: ${tpItem?.material_scope || "-"}`,
    `- Rentang Nilai Interval KKTP:`,
    intervalLines,
    "",
    `WAJIB kembalikan hasil **tepat dalam 4 baris berlabel berikut** agar mudah saya salin balik ke aplikasi:`,
    `Baru Berkembang: [1 kalimat konkret tentang tanda awal/perlu bimbingan pada materi ini]`,
    `Layak: [1 kalimat konkret tentang capaian dasar/cukup pada materi ini]`,
    `Cakap: [1 kalimat konkret tentang capaian sesuai harapan pada materi ini]`,
    `Mahir: [1 kalimat konkret tentang capaian sangat baik/mandiri/bernalar tinggi pada materi ini]`,
    isFull
      ? `\nSetelah 4 baris tersebut, tambahkan juga: (1) 2 dimensi profil lulusan paling relevan beserta alasannya, dan (2) 1 contoh instrumen ceklis observasi singkat untuk guru.`
      : "",
    "",
    `Aturan tambahan: Setiap deskriptor harus menyebutkan perilaku/hasil nyata siswa terkait materi TP (bukan kalimat umum seperti "belum paham" atau "sudah sangat paham").`,
  ]
    .filter((line) => line !== undefined)
    .join("\n")
    .trim();
}

/**
 * Mengurai 4 baris rubrik hasil tempel balik dari AI (Baru Berkembang / Layak / Cakap / Mahir).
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

  for (const line of rawText.split(/\r?\n/)) {
    const clean = line.replace(/^\*+|\*+$/g, "").replace(/^[-•\d.)\s]+/, "").trim();
    const mBB = clean.match(/^baru\s+berkembang\s*[:\-]\s*(.+)$/i);
    if (mBB) {
      result.baruBerkembang = mBB[1].trim();
      continue;
    }
    const mL = clean.match(/^layak\s*[:\-]\s*(.+)$/i);
    if (mL) {
      result.layak = mL[1].trim();
      continue;
    }
    const mC = clean.match(/^cakap\s*[:\-]\s*(.+)$/i);
    if (mC) {
      result.cakap = mC[1].trim();
      continue;
    }
    const mM = clean.match(/^mahir\s*[:\-]\s*(.+)$/i);
    if (mM) {
      result.mahir = mM[1].trim();
    }
  }
  return result;
}
