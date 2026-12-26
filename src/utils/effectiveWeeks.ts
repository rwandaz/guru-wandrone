import type { AcademicCalendarEvent, AcademicYear, ClassGroup, Subject } from "../types";
import { MONTH_NAMES_ID, parseIsoDateParts } from "./academicCalendar";
import { getRecommendedWeeklyJp, resolveSdGradeNumber } from "./kurikulumJp";

export type PromesAssessmentKind = "SLS" | "STS" | "SAS" | "TKA";

export interface PromesAssessmentRow {
  id: string;
  kind: PromesAssessmentKind;
  label: string;
  shortLabel: string;
  month: number;
  monthName: string;
  week: number;
  jp: number;
  note: string;
  source: "calendar" | "default";
}

export interface SemesterAssessmentPlan {
  semester: 1 | 2;
  months: number[];
  stsMonth: number;
  sasMonth: number;
  tkaMonth: number | null;
  slsMonths: number[];
  rows: PromesAssessmentRow[];
  counts: {
    slsCount: number;
    slsJp: number;
    stsJp: number;
    sasJp: number;
    tkaJp: number;
    totalAssessmentJp: number;
  };
}

export interface SubjectRmeBreakdownRow {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  jpPerWeek: number;
  effectiveWeeks: number;
  grossJp: number;
  slsCount: number;
  slsJp: number;
  stsJp: number;
  sasJp: number;
  tkaJp: number;
  totalAssessmentJp: number;
  netMaterialJp: number;
}

export interface KokurikulerRmeSummary {
  grade: number | null;
  effectiveWeeks: number;
  jpPerWeek: number;
  jpPerSemester: number;
  jpPerYear: number;
  note: string;
}

export const DEFAULT_ASSESSMENT_JP = {
  SLS: 2,
  STS: 2,
  SAS: 2,
  TKA: 2,
} as const;

export interface AssessmentJpOverride {
  SLS: number;
  STS: number;
  SAS: number;
  TKA: number;
}

const ASSESSMENT_JP_KEY_PREFIX = "wandrone.assessment_jp.";

export function loadAssessmentJpOverride(schoolId?: string | null): AssessmentJpOverride {
  const fallback: AssessmentJpOverride = { ...DEFAULT_ASSESSMENT_JP };
  try {
    if (typeof window === "undefined") return fallback;
    const raw = window.localStorage.getItem(`${ASSESSMENT_JP_KEY_PREFIX}${schoolId || "default"}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AssessmentJpOverride>;
    const clamp = (v: unknown, def: number) =>
      typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(20, Math.round(v))) : def;
    return {
      SLS: clamp(parsed.SLS, DEFAULT_ASSESSMENT_JP.SLS),
      STS: clamp(parsed.STS, DEFAULT_ASSESSMENT_JP.STS),
      SAS: clamp(parsed.SAS, DEFAULT_ASSESSMENT_JP.SAS),
      TKA: clamp(parsed.TKA, DEFAULT_ASSESSMENT_JP.TKA),
    };
  } catch {
    return fallback;
  }
}

export function saveAssessmentJpOverride(
  schoolId: string | null | undefined,
  value: AssessmentJpOverride
): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      `${ASSESSMENT_JP_KEY_PREFIX}${schoolId || "default"}`,
      JSON.stringify(value)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function getSemesterMonthNumbers(semester: 1 | 2): number[] {
  return semester === 2 ? [1, 2, 3, 4, 5, 6] : [7, 8, 9, 10, 11, 12];
}

function findCalendarMonth(
  events: AcademicCalendarEvent[],
  semesterMonths: number[],
  pattern: RegExp
): number | null {
  for (const ev of events) {
    const hay = `${ev.title || ""} ${ev.notes || ""}`.toLowerCase();
    if (!pattern.test(hay)) continue;
    const p = parseIsoDateParts(ev.event_date);
    if (!p) continue;
    if (semesterMonths.includes(p.month)) {
      return p.month;
    }
  }
  return null;
}

/**
 * Menyusun rencana asesmen semester (SLS/Ulangan Harian, STS, SAS, dan TKA opsional/Kelas 6).
 * Aturan baku:
 * - SLS (Ulangan Harian) berlangsung 1x per bulan sebesar 2 JP.
 * - Tidak ada SLS pada bulan yang sudah memiliki STS atau SAS.
 */
export function buildSemesterAssessmentPlan(params: {
  semester: 1 | 2;
  calendarEvents?: AcademicCalendarEvent[];
  gradeLabel?: string | null;
  gradeLevelId?: number | null;
  includeTkaOverride?: boolean;
  jpOverride?: Partial<AssessmentJpOverride>;
  schoolId?: string | null;
}): SemesterAssessmentPlan {
  const {
    semester,
    calendarEvents = [],
    gradeLabel,
    gradeLevelId,
    includeTkaOverride,
    jpOverride,
    schoolId,
  } = params;
  const stored = jpOverride ? null : loadAssessmentJpOverride(schoolId);
  const jpCfg: AssessmentJpOverride = {
    SLS: jpOverride?.SLS ?? stored?.SLS ?? DEFAULT_ASSESSMENT_JP.SLS,
    STS: jpOverride?.STS ?? stored?.STS ?? DEFAULT_ASSESSMENT_JP.STS,
    SAS: jpOverride?.SAS ?? stored?.SAS ?? DEFAULT_ASSESSMENT_JP.SAS,
    TKA: jpOverride?.TKA ?? stored?.TKA ?? DEFAULT_ASSESSMENT_JP.TKA,
  };
  const months = getSemesterMonthNumbers(semester);
  const grade = resolveSdGradeNumber(gradeLabel, gradeLevelId);

  const calStsMonth = findCalendarMonth(
    calendarEvents,
    months,
    /\b(sts|pts|tengah semester)\b/i
  );
  const calSasMonth = findCalendarMonth(
    calendarEvents,
    months,
    /\b(sas|pas|pat|akhir semester|akhir tahun)\b/i
  );
  const calTkaMonth = findCalendarMonth(
    calendarEvents,
    months,
    /\b(tka|tes kemampuan akademik)\b/i
  );

  const stsMonth = calStsMonth ?? (semester === 2 ? 3 : 9);
  const sasMonth = calSasMonth ?? (semester === 2 ? 6 : 12);

  const shouldIncludeTka =
    includeTkaOverride !== undefined
      ? includeTkaOverride
      : Boolean(calTkaMonth) || (grade === 6 && semester === 2);

  const tkaMonth = shouldIncludeTka ? calTkaMonth ?? (semester === 2 ? 5 : null) : null;

  // SLS (Ulangan Harian): 1x per bulan, lewati bulan STS atau SAS
  const slsMonths = months.filter((m) => m !== stsMonth && m !== sasMonth);

  const rows: PromesAssessmentRow[] = [];

  for (const m of months) {
    const monthName = MONTH_NAMES_ID[m - 1] ?? `Bulan ${m}`;
    if (m === stsMonth) {
      rows.push({
        id: `sts-${semester}-${m}`,
        kind: "STS",
        label: "Sumatif Tengah Semester (STS)",
        shortLabel: "STS",
        month: m,
        monthName,
        week: 2,
        jp: jpCfg.STS,
        note: "Tanpa SLS/UH pada bulan ini",
        source: calStsMonth ? "calendar" : "default",
      });
    } else if (m === sasMonth) {
      rows.push({
        id: `sas-${semester}-${m}`,
        kind: "SAS",
        label: "Sumatif Akhir Semester (SAS)",
        shortLabel: "SAS",
        month: m,
        monthName,
        week: 2,
        jp: jpCfg.SAS,
        note: "Tanpa SLS/UH pada bulan ini",
        source: calSasMonth ? "calendar" : "default",
      });
    } else {
      rows.push({
        id: `sls-${semester}-${m}`,
        kind: "SLS",
        label: `Sumatif Lingkup Materi / UH (${monthName})`,
        shortLabel: "SLS/UH",
        month: m,
        monthName,
        week: 4,
        jp: jpCfg.SLS,
        note: `1× sebulan (${jpCfg.SLS} JP)`,
        source: "default",
      });
    }

    if (tkaMonth && m === tkaMonth) {
      rows.push({
        id: `tka-${semester}-${m}`,
        kind: "TKA",
        label: "Tes Kemampuan Akademik (TKA)",
        shortLabel: "TKA",
        month: m,
        monthName,
        week: 3,
        jp: jpCfg.TKA,
        note: grade === 6 ? "Khusus Kelas VI" : "Asesmen tambahan",
        source: calTkaMonth ? "calendar" : "default",
      });
    }
  }

  const slsCount = slsMonths.length;
  const slsJp = slsCount * jpCfg.SLS;
  const stsJp = jpCfg.STS;
  const sasJp = jpCfg.SAS;
  const tkaJp = tkaMonth ? jpCfg.TKA : 0;

  return {
    semester,
    months,
    stsMonth,
    sasMonth,
    tkaMonth,
    slsMonths,
    rows,
    counts: {
      slsCount,
      slsJp,
      stsJp,
      sasJp,
      tkaJp,
      totalAssessmentJp: slsJp + stsJp + sasJp + tkaJp,
    },
  };
}

/**
 * Menghitung Rincian Minggu Efektif (RME) & Alokasi Jam Pelajaran per mata pelajaran,
 * memisahkan JP Materi Intrakurikuler dari SLS/UH, STS, SAS, dan TKA.
 */
export function buildSubjectRmeBreakdown(params: {
  subjects: Subject[];
  effectiveWeeks: number;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  calendarEvents?: AcademicCalendarEvent[];
  jpOverride?: Partial<AssessmentJpOverride>;
  schoolId?: string | null;
}): {
  assessmentPlan: SemesterAssessmentPlan;
  rows: SubjectRmeBreakdownRow[];
  kokurikuler: KokurikulerRmeSummary;
} {
  const {
    subjects,
    effectiveWeeks,
    activeYear,
    activeClass,
    calendarEvents = [],
    jpOverride,
    schoolId,
  } = params;
  const semester: 1 | 2 = activeYear?.semester === 2 ? 2 : 1;
  const safeWeeks = Math.max(0, Math.round(effectiveWeeks));
  const grade = resolveSdGradeNumber(activeClass?.grade_label, activeClass?.grade_level_id);

  const assessmentPlan = buildSemesterAssessmentPlan({
    semester,
    calendarEvents,
    gradeLabel: activeClass?.grade_label,
    gradeLevelId: activeClass?.grade_level_id,
    jpOverride,
    schoolId,
  });

  const rows: SubjectRmeBreakdownRow[] = subjects
    .filter((s) => s.is_active)
    .map((subject) => {
      const rec = getRecommendedWeeklyJp({
        subject,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
      });
      const grossJp = safeWeeks * rec.jpPerWeek;
      const slsJp = assessmentPlan.counts.slsJp;
      const stsJp = assessmentPlan.counts.stsJp;
      const sasJp = assessmentPlan.counts.sasJp;
      const tkaJp = assessmentPlan.counts.tkaJp;
      const totalAssessmentJp = slsJp + stsJp + sasJp + tkaJp;

      return {
        subjectId: subject.id,
        subjectName: subject.name,
        subjectCode: subject.code || "-",
        jpPerWeek: rec.jpPerWeek,
        effectiveWeeks: safeWeeks,
        grossJp,
        slsCount: assessmentPlan.counts.slsCount,
        slsJp,
        stsJp,
        sasJp,
        tkaJp,
        totalAssessmentJp,
        netMaterialJp: Math.max(0, grossJp - totalAssessmentJp),
      };
    });

  // Alokasi jam khusus Kokurikuler SD (terpisah dari intrakurikuler)
  // Acuan struktur kurikulum: ~7 JP/minggu (Kelas I–V: 36 mgg = 252 JP/th; Kelas VI: 32 mgg = 224 JP/th)
  const kokuWeeksPerYear = grade === 6 ? 32 : 36;
  const kokuJpPerWeek = 7;
  const kokurikuler: KokurikulerRmeSummary = {
    grade,
    effectiveWeeks: safeWeeks,
    jpPerWeek: kokuWeeksPerYear > 0 ? kokuJpPerWeek : 7,
    jpPerSemester: safeWeeks * kokuJpPerWeek,
    jpPerYear: kokuWeeksPerYear * kokuJpPerWeek,
    note:
      grade === 6
        ? "Alokasi jam khusus Kokurikuler Kelas VI (acuan 32 minggu/tahun = 224 JP/tahun)."
        : "Alokasi jam khusus Kokurikuler Kelas I–V (acuan 36 minggu/tahun = 252 JP/tahun).",
  };

  return { assessmentPlan, rows, kokurikuler };
}
