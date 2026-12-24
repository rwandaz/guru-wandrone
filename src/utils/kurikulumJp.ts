import type { Subject } from "../types";

export interface RecommendedJpResult {
  jpPerWeek: number;
  jpPerSemester: number;
  jpPerYear: number;
  effectiveWeeksPerYear: number;
  effectiveWeeksPerSemester: number;
  regulationLabel: string;
  note: string;
  isMatched: boolean;
}

const DEFAULT_REGULATION =
  "Permendikbudristek No. 12/2024 jo. Permendikdasmen No. 13/2025 (1 JP SD = 35 menit)";

/**
 * Mengurai angka kelas SD (1..6) dari label kelas (mis. "Kelas IV-A", "Kelas 4", "6B")
 * atau grade_level_id.
 */
export function resolveSdGradeNumber(
  gradeLabel?: string | null,
  gradeLevelId?: number | null
): number | null {
  if (gradeLabel) {
    const trimmed = gradeLabel.trim();
    const explicitGradeMatch = trimmed.match(/(?:kelas|kls)\.?\s*([1-6])(?:\b|[a-z])/i);
    if (explicitGradeMatch) return Number(explicitGradeMatch[1]);
    if (/\bVI\b/i.test(trimmed)) return 6;
    if (/\bV\b/i.test(trimmed)) return 5;
    if (/\bIV\b/i.test(trimmed)) return 4;
    if (/\bIII\b/i.test(trimmed)) return 3;
    if (/\bII\b/i.test(trimmed)) return 2;
    if (/\bI\b/i.test(trimmed)) return 1;
    const digitWordMatch = trimmed.match(/\b([1-6])\b/);
    if (digitWordMatch) return Number(digitWordMatch[1]);
    const digitMatch = trimmed.match(/([1-6])/);
    if (digitMatch) return Number(digitMatch[1]);
  }
  if (gradeLevelId && gradeLevelId >= 1 && gradeLevelId <= 6) {
    return gradeLevelId;
  }
  return null;
}

/**
 * Rekomendasi alokasi Jam Pelajaran (JP) intrakurikuler per minggu untuk SD
 * berdasarkan Permendikbudristek No. 12 Tahun 2024 jo. Permendikdasmen No. 13 Tahun 2025.
 * (Asumsi 36 minggu efektif/tahun untuk Kelas I–V; 32 minggu untuk Kelas VI.)
 */
export function getRecommendedWeeklyJp(params: {
  subject?: Pick<Subject, "code" | "dapodik_code" | "name"> | null;
  gradeLabel?: string | null;
  gradeLevelId?: number | null;
}): RecommendedJpResult {
  const grade = resolveSdGradeNumber(params.gradeLabel, params.gradeLevelId);
  const isGrade6 = grade === 6;
  const effectiveWeeksPerYear = isGrade6 ? 32 : 36;
  const effectiveWeeksPerSemester = isGrade6 ? 16 : 18;

  const make = (jpPerWeek: number, note: string, isMatched = true): RecommendedJpResult => ({
    jpPerWeek,
    jpPerSemester: jpPerWeek * effectiveWeeksPerSemester,
    jpPerYear: jpPerWeek * effectiveWeeksPerYear,
    effectiveWeeksPerYear,
    effectiveWeeksPerSemester,
    regulationLabel: DEFAULT_REGULATION,
    note,
    isMatched,
  });

  if (!params.subject) {
    return make(
      3,
      "Pilih mata pelajaran untuk mendapatkan rekomendasi JP resmi sesuai struktur kurikulum SD.",
      false
    );
  }

  const code = (params.subject.code || "").trim().toUpperCase();
  const dapodik = (params.subject.dapodik_code || "").trim();
  const name = (params.subject.name || "").trim().toLowerCase();

  // 1. Pendidikan Agama dan Budi Pekerti (semua agama: 3 JP/minggu Kelas 1–6)
  if (
    ["PAI", "PAK", "PAKAT", "PAH", "PAB", "PAKH"].includes(code) ||
    ["100011070", "100021070", "100031070", "100041070", "100051070", "100061070"].includes(dapodik) ||
    name.includes("agama")
  ) {
    return make(3, "Intrakurikuler Pendidikan Agama dan Budi Pekerti SD (Kelas I–VI).");
  }

  // 2. Pendidikan Pancasila / PPKn (4 JP/minggu Kelas 1–6)
  if (
    code === "PPKN" ||
    code === "PP" ||
    dapodik === "200010000" ||
    name.includes("pancasila") ||
    name.includes("ppkn")
  ) {
    return make(4, "Intrakurikuler Pendidikan Pancasila SD (Kelas I–VI).");
  }

  // 3. Bahasa Indonesia (Permendikdasmen 13/2025: Kelas I: 7 JP/252, Kelas II: 8 JP/288, Kelas III–VI: 6 JP/216 atau 192)
  if (code === "BIND" || code === "BIN" || dapodik === "300110000" || name.includes("bahasa indonesia")) {
    const jp = grade === 1 ? 7 : grade === 2 ? 8 : 6;
    const note =
      grade === 1
        ? "Intrakurikuler Bahasa Indonesia Kelas I SD (7 JP/minggu, Permendikdasmen 13/2025)."
        : grade === 2
        ? "Intrakurikuler Bahasa Indonesia Kelas II SD (8 JP/minggu, Permendikdasmen 13/2025)."
        : "Intrakurikuler Bahasa Indonesia SD (6 JP/minggu untuk Kelas III–VI).";
    return make(jp, note);
  }

  // 4. Matematika (Kelas I: 4 JP, Kelas II–VI: 5 JP)
  if (code === "MTK" || code === "MAT" || dapodik === "401000000" || name.includes("matematika")) {
    const jp = grade === 1 ? 4 : 5;
    const note =
      grade === 1
        ? "Intrakurikuler Matematika Kelas I SD (4 JP/minggu)."
        : "Intrakurikuler Matematika SD (5 JP/minggu untuk Kelas II–VI).";
    return make(jp, note);
  }

  // 5. IPAS (Kelas III–VI: 5 JP/minggu)
  if (code === "IPAS" || dapodik === "401900000" || name.includes("ipas") || name.includes("pengetahuan alam dan sosial")) {
    return make(
      5,
      grade === 1 || grade === 2
        ? "Catatan: IPAS umumnya dimulai di Kelas III SD (5 JP/minggu)."
        : "Intrakurikuler IPAS SD (5 JP/minggu untuk Kelas III–VI)."
    );
  }

  // 6. PJOK (3 JP/minggu Kelas 1–6)
  if (code === "PJOK" || dapodik === "500010000" || name.includes("jasmani") || name.includes("pjok")) {
    return make(3, "Intrakurikuler PJOK SD (Kelas I–VI).");
  }

  // 7. Seni dan Budaya (Seni Musik, Rupa, Tari, Teater: 3 JP/minggu Kelas 1–6)
  if (
    ["SBD", "SBDP", "SB", "SENI", "SRU", "SMU", "STA", "STE"].includes(code) ||
    name.includes("seni")
  ) {
    return make(3, "Intrakurikuler Seni dan Budaya SD (Musik/Rupa/Teater/Tari, Kelas I–VI).");
  }

  // 8. Bahasa Inggris (pilihan: 2 JP/minggu Kelas III–VI)
  if (code === "BING" || code === "BIG" || code === "ENG" || name.includes("bahasa inggris")) {
    return make(2, "Mata pelajaran pilihan Bahasa Inggris SD (2 JP/minggu).");
  }

  // 9. Koding dan Kecerdasan Artifisial (pilihan Permendikdasmen 13/2025: 2 JP/minggu Kelas V–VI)
  if (
    ["KKA", "KODING", "AI"].includes(code) ||
    name.includes("koding") ||
    name.includes("kecerdasan artifisial") ||
    name.includes("informatika")
  ) {
    return make(
      2,
      grade != null && grade < 5
        ? "Catatan: Pilihan Koding & KA dimulai di Kelas V–VI SD (2 JP/minggu, Permendikdasmen 13/2025)."
        : "Mata pelajaran pilihan Koding & KA SD (2 JP/minggu, Kelas V–VI, Permendikdasmen 13/2025)."
    );
  }

  // 10. Muatan Lokal (paling banyak 2 JP/minggu Kelas 1–6)
  if (
    code.startsWith("MUL") ||
    code.startsWith("ML") ||
    name.includes("muatan lokal") ||
    name.includes("bahasa daerah") ||
    name.includes("mulok")
  ) {
    return make(2, "Muatan Lokal SD (paling banyak 2 JP/minggu sesuai Permendikbudristek 12/2024 jo. Permendikdasmen 13/2025).");
  }

  return make(
    2,
    "Mapel khusus/tambahan belum terdaftar di tabel baku; silakan sesuaikan JP per minggu berdasarkan KOSP sekolah.",
    false
  );
}
