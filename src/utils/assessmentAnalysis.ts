export type MasteryBandKey = "BARU_BERKEMBANG" | "LAYAK" | "CAKAP" | "MAHIR";

export interface StudentAssessmentRow {
  enrollmentId: string;
  studentName: string;
  nisn?: string | null;
  score: number | null;
}

export interface AnalyzedStudentRow extends StudentAssessmentRow {
  band: MasteryBandKey | null;
  bandLabel: string;
  status: "BELUM_DINILAI" | "REMEDIAL" | "TUNTAS" | "PENGAYAAN";
  followUpAction: string;
}

export interface AssessmentAnalysisSummary {
  rows: AnalyzedStudentRow[];
  totalStudents: number;
  gradedCount: number;
  averageScore: number | null;
  highestScore: number | null;
  lowestScore: number | null;
  masteryCount: number;
  masteryPercent: number;
  remedialCount: number;
  enrichmentCount: number;
  bands: {
    baruBerkembang: number;
    layak: number;
    cakap: number;
    mahir: number;
  };
}

export function classifyKktpScore(score: number): {
  band: MasteryBandKey;
  bandLabel: string;
  status: "REMEDIAL" | "TUNTAS" | "PENGAYAAN";
  followUpAction: string;
} {
  if (score <= 40) {
    return {
      band: "BARU_BERKEMBANG",
      bandLabel: "Baru Berkembang (0–40)",
      status: "REMEDIAL",
      followUpAction: "Remedial di seluruh bagian",
    };
  }
  if (score <= 65) {
    return {
      band: "LAYAK",
      bandLabel: "Layak (41–65)",
      status: "REMEDIAL",
      followUpAction: "Remedial di bagian yang diperlukan",
    };
  }
  if (score <= 85) {
    return {
      band: "CAKAP",
      bandLabel: "Cakap (66–85)",
      status: "TUNTAS",
      followUpAction: "Tidak perlu remedial",
    };
  }
  return {
    band: "MAHIR",
    bandLabel: "Mahir (86–100)",
    status: "PENGAYAAN",
    followUpAction: "Pengayaan atau tantangan lebih",
  };
}

/**
 * #5 Analisis Ketuntasan Klasikal, distribusi KKTP, daftar Remedial & Pengayaan.
 */
export function analyzeAssessmentScores(
  students: StudentAssessmentRow[]
): AssessmentAnalysisSummary {
  const bands = { baruBerkembang: 0, layak: 0, cakap: 0, mahir: 0 };
  const gradedScores: number[] = [];
  let remedialCount = 0;
  let masteryCount = 0;
  let enrichmentCount = 0;

  const rows: AnalyzedStudentRow[] = students.map((st) => {
    if (st.score == null || !Number.isFinite(st.score)) {
      return {
        ...st,
        band: null,
        bandLabel: "-",
        status: "BELUM_DINILAI",
        followUpAction: "Belum ada nilai",
      };
    }
    const clamped = Math.max(0, Math.min(100, st.score));
    gradedScores.push(clamped);
    const cls = classifyKktpScore(clamped);
    if (cls.band === "BARU_BERKEMBANG") bands.baruBerkembang += 1;
    else if (cls.band === "LAYAK") bands.layak += 1;
    else if (cls.band === "CAKAP") bands.cakap += 1;
    else bands.mahir += 1;

    if (cls.status === "REMEDIAL") remedialCount += 1;
    else {
      masteryCount += 1;
      if (cls.status === "PENGAYAAN") enrichmentCount += 1;
    }

    return {
      ...st,
      score: clamped,
      ...cls,
    };
  });

  const gradedCount = gradedScores.length;
  const averageScore =
    gradedCount > 0
      ? Math.round((gradedScores.reduce((s, v) => s + v, 0) / gradedCount) * 10) / 10
      : null;

  return {
    rows,
    totalStudents: students.length,
    gradedCount,
    averageScore,
    highestScore: gradedCount > 0 ? Math.max(...gradedScores) : null,
    lowestScore: gradedCount > 0 ? Math.min(...gradedScores) : null,
    masteryCount,
    masteryPercent: gradedCount > 0 ? Math.round((masteryCount / gradedCount) * 100) : 0,
    remedialCount,
    enrichmentCount,
    bands,
  };
}
