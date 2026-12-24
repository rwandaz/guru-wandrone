import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpTpItem,
  AtpUpdateInput,
  ClassGroup,
  Subject,
} from "../types";
import {
  computeMonthlyCalendarBreakdown,
  getDefaultSemesterDateRange,
  getDaysInMonth,
  getDayOfWeekLocal,
  formatIsoDate,
  resolveCalendarDateStatus,
} from "./academicCalendar";
import { getRecommendedWeeklyJp } from "./kurikulumJp";
import { extractCompetencyAndScope } from "./tpGenerator";

export type AtpGenerateMode = "fill_empty" | "overwrite_all";

export interface GeneratedAtpPlanRow {
  tp: AtpTpItem;
  before: {
    atp_order: number;
    material_scope: string | null;
    taxonomy_level: string | null;
    jp_allocation: number | null;
    planned_month: number | null;
    planned_week: number | null;
    kktp_criteria: string | null;
  };
  after: {
    atp_order: number;
    material_scope: string;
    taxonomy_level: string;
    jp_allocation: number;
    planned_month: number;
    planned_week: number;
    kktp_criteria: string;
  };
  hasChanges: boolean;
}

export interface GeneratedAtpPlanResult {
  rows: GeneratedAtpPlanRow[];
  updates: AtpUpdateInput[];
  summary: {
    totalTp: number;
    changedCount: number;
    totalJp: number;
    weeklyJp: number;
    recommendedWeeklyJp: number;
    effectiveWeeks: number;
    weeksSource: "calendar" | "standard";
    regulationLabel: string;
  };
}

function parseCognitiveRank(taxonomyLevel?: string | null): number {
  const m = String(taxonomyLevel ?? "").match(/C([1-6])/i);
  if (m) return Number(m[1]);
  return 2; // default C2 Memahami
}

function getCognitiveWeight(rank: number): number {
  switch (rank) {
    case 1:
      return 1.0;
    case 2:
      return 1.15;
    case 3:
      return 1.35;
    case 4:
      return 1.55;
    case 5:
      return 1.7;
    case 6:
      return 1.85;
    default:
      return 1.2;
  }
}

function shortenScope(raw: string, maxLen = 120): string {
  const clean = raw.replace(/\s+/g, " ").replace(/[.。,;:]+$/g, "").trim();
  if (!clean) return "materi pembelajaran";
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).replace(/[.。,;:]+$/g, "").trim();
}

function buildKktpDraft(competency: string, scope: string, rank: number): string {
  const verb = (competency.split(",")[0] || "memahami").trim().toLowerCase();
  const shortScope = shortenScope(scope, 110);
  if (rank >= 5) {
    return `Peserta didik mampu ${verb} ${shortScope} serta menyajikan simpulan atau hasil karya yang logis dan lengkap.`;
  }
  if (rank >= 3) {
    return `Peserta didik mampu ${verb} ${shortScope} dengan langkah penyelesaian yang runtut dan tepat pada soal kontekstual.`;
  }
  return `Peserta didik mampu ${verb} ${shortScope} secara tepat melalui latihan terbimbing maupun mandiri.`;
}

interface WeekSlot {
  month: number;
  week: number;
  effectiveDays: number;
  capacityJp: number;
}

function buildEffectiveWeekSlots(params: {
  activeYear?: AcademicYear | null;
  calendarEvents: AcademicCalendarEvent[];
  schoolDaysPerWeek: 5 | 6;
  weeklyJp: number;
  maxEffectiveWeeks: number;
}): { slots: WeekSlot[]; effectiveWeeks: number; weeksSource: "calendar" | "standard" } {
  const { activeYear, calendarEvents, schoolDaysPerWeek, weeklyJp, maxEffectiveWeeks } = params;
  const fallbackYear = new Date().getFullYear();
  const range = getDefaultSemesterDateRange(
    activeYear ?? {
      year_label: `${fallbackYear}/${fallbackYear + 1}`,
      semester: 1,
      start_date: null,
      end_date: null,
    }
  );
  const months = range.months;

  const hasCalendarData = calendarEvents.length > 0;
  const monthlyStats = hasCalendarData
    ? months.map((m) =>
        computeMonthlyCalendarBreakdown({
          year: m.year,
          month: m.month,
          events: calendarEvents,
          schoolDaysPerWeek,
        })
      )
    : [];

  const totalEffectiveDays = monthlyStats.reduce((sum, m) => sum + m.effectiveDays, 0);
  const rawSlots: WeekSlot[] = [];

  if (hasCalendarData && totalEffectiveDays >= schoolDaysPerWeek * 8) {
    for (const m of months) {
      const dim = getDaysInMonth(m.year, m.month);
      let weekNum = 1;
      let weekEffective = 0;

      for (let d = 1; d <= dim; d += 1) {
        const iso = formatIsoDate(m.year, m.month, d);
        if (iso < range.startDate || iso > range.endDate) continue;
        const st = resolveCalendarDateStatus(iso, calendarEvents, schoolDaysPerWeek);
        if (st.isEffective) weekEffective += 1;
        const dow = getDayOfWeekLocal(iso);
        if (dow === 0 || d === dim) {
          if (weekEffective > 0) {
            rawSlots.push({
              month: m.month,
              week: Math.min(6, weekNum),
              effectiveDays: weekEffective,
              capacityJp: Math.max(1, Math.round((weeklyJp * weekEffective) / schoolDaysPerWeek)),
            });
          }
          weekEffective = 0;
          weekNum += 1;
        }
      }
    }

    if (rawSlots.length >= 4) {
      const approxWeeks = Math.max(1, Math.round(totalEffectiveDays / schoolDaysPerWeek));
      return {
        slots: rawSlots,
        effectiveWeeks: Math.min(maxEffectiveWeeks, approxWeeks),
        weeksSource: "calendar",
      };
    }
  }

  // Fallback standar Kemendikbud (tepat 18 minggu/smt Kelas I–V; 16 minggu/smt Kelas VI)
  const fallbackMonths = months.length > 0
    ? months.map((m) => m.month)
    : activeYear?.semester === 2
    ? [1, 2, 3, 4, 5, 6]
    : [7, 8, 9, 10, 11, 12];

  const fallbackSlots: WeekSlot[] = [];
  let added = 0;
  fallbackMonths.forEach((monthNum, idx) => {
    const remaining = maxEffectiveWeeks - added;
    if (remaining <= 0) return;
    const weeksLeft = fallbackMonths.length - idx;
    const weeksInMonth = Math.max(1, Math.min(remaining, Math.round(remaining / weeksLeft)));
    for (let w = 1; w <= weeksInMonth; w += 1) {
      fallbackSlots.push({
        month: monthNum,
        week: w,
        effectiveDays: schoolDaysPerWeek,
        capacityJp: Math.max(1, weeklyJp),
      });
      added += 1;
    }
  });

  return {
    slots: fallbackSlots,
    effectiveWeeks: maxEffectiveWeeks,
    weeksSource: "standard",
  };
}

/**
 * Generator ATP Otomatis berbasis prinsip Kurikulum Merdeka (BSKAP/Kemendikdasmen):
 * - Mengelompokkan berdasarkan Elemen CP & mengurutkan C1 -> C6 (sederhana -> kompleks)
 * - Mengekstrak Lingkup Materi & Level Kognitif via taksonomi KKO tpGenerator.ts
 * - Membagi alokasi JP proporsional sesuai Struktur Kurikulum Resmi & Kalender Pendidikan
 * - Memetakan bulan/minggu efektif nyata (melewati libur/ujian bila kalender tersedia)
 * - Menyusun draf KKTP deskriptif per TP
 */
export function generateAtpPlan(params: {
  items: AtpTpItem[];
  subject?: Pick<Subject, "code" | "dapodik_code" | "name"> | null;
  activeYear?: AcademicYear | null;
  activeClass?: Pick<ClassGroup, "grade_label" | "grade_level_id"> | null;
  calendarEvents?: AcademicCalendarEvent[];
  schoolDaysPerWeek?: 5 | 6;
  mode?: AtpGenerateMode;
  customWeeklyJp?: number | null;
}): GeneratedAtpPlanResult {
  const {
    items,
    subject = null,
    activeYear = null,
    activeClass = null,
    calendarEvents = [],
    schoolDaysPerWeek = 5,
    mode = "fill_empty",
    customWeeklyJp = null,
  } = params;

  const rec = getRecommendedWeeklyJp({
    subject,
    gradeLabel: activeClass?.grade_label,
    gradeLevelId: activeClass?.grade_level_id,
  });

  const weeklyJp =
    customWeeklyJp && Number.isFinite(customWeeklyJp) && customWeeklyJp > 0
      ? Math.max(1, Math.min(20, Math.round(customWeeklyJp)))
      : rec.jpPerWeek;

  const { slots, effectiveWeeks, weeksSource } = buildEffectiveWeekSlots({
    activeYear,
    calendarEvents,
    schoolDaysPerWeek,
    weeklyJp,
    maxEffectiveWeeks: rec.effectiveWeeksPerSemester,
  });

  // 1. Analisis KKO, Level Kognitif, Lingkup Materi & Bobot
  const analyzed = items.map((tp, origIdx) => {
    const parsed = extractCompetencyAndScope(tp.description || "");
    const nextTax = parsed.taxonomyLevel || "C2 Memahami";
    const rank = parseCognitiveRank(nextTax);
    const shortScope = shortenScope(parsed.materialScope || tp.description || "", 120);
    const kktp = buildKktpDraft(parsed.competency, shortScope, rank);
    return {
      tp,
      origIdx,
      elementKey: (tp.cp_element || "Umum").trim().toLowerCase(),
      competency: parsed.competency,
      taxonomy: nextTax,
      rank,
      weight: getCognitiveWeight(rank),
      scope: shortScope,
      kktp,
    };
  });

  // 2. Pengurutan ATP
  const ordered = [...analyzed];
  if (mode === "overwrite_all") {
    ordered.sort((a, b) => {
      if (a.tp.target_semester !== b.tp.target_semester) {
        return a.tp.target_semester - b.tp.target_semester;
      }
      if (a.elementKey !== b.elementKey) {
        return a.elementKey.localeCompare(b.elementKey, "id");
      }
      if (a.rank !== b.rank) {
        return a.rank - b.rank; // C1 -> C6 (mudah ke kompleks)
      }
      return (a.tp.tp_code || "").localeCompare(b.tp.tp_code || "", "id", { numeric: true });
    });
  } else {
    ordered.sort((a, b) => {
      const oa = a.tp.atp_order > 0 ? a.tp.atp_order : Number.MAX_SAFE_INTEGER;
      const ob = b.tp.atp_order > 0 ? b.tp.atp_order : Number.MAX_SAFE_INTEGER;
      if (oa !== ob) return oa - ob;
      return a.origIdx - b.origIdx;
    });
  }

  // 3. Hitung Alokasi JP Proporsional (budget resmi * minggu efektif)
  const targetBudgetJp =
    items.length === 0 ? 0 : Math.max(items.length * 2, Math.round(weeklyJp * effectiveWeeks));

  const isOverwriteMode = mode === "overwrite_all";
  const emptyEntries = isOverwriteMode
    ? ordered
    : ordered.filter((x) => !x.tp.jp_allocation || x.tp.jp_allocation <= 0);
  const alreadyFilledJp = isOverwriteMode
    ? 0
    : ordered.reduce(
        (s, x) => s + (x.tp.jp_allocation && x.tp.jp_allocation > 0 ? x.tp.jp_allocation : 0),
        0
      );
  const emptyBudgetJp =
    emptyEntries.length === 0
      ? 0
      : Math.max(emptyEntries.length * 2, targetBudgetJp - alreadyFilledJp);

  const emptyTotalWeight = emptyEntries.reduce((s, x) => s + x.weight, 0) || 1;
  const computedEmptyJp = emptyEntries.map((x) =>
    Math.max(2, Math.round((x.weight / emptyTotalWeight) * emptyBudgetJp))
  );

  // Koreksi selisih pembulatan agar total JP sesuai target anggaran
  if (emptyEntries.length > 0) {
    let diff = emptyBudgetJp - computedEmptyJp.reduce((s, v) => s + v, 0);
    let safety = 0;
    while (diff !== 0 && safety < 200) {
      safety += 1;
      for (let i = emptyEntries.length - 1; i >= 0 && diff !== 0; i -= 1) {
        if (diff > 0) {
          computedEmptyJp[i] += 1;
          diff -= 1;
        } else if (computedEmptyJp[i] > 2) {
          computedEmptyJp[i] -= 1;
          diff += 1;
        }
      }
    }
  }

  const emptyJpMap = new Map<string, number>();
  emptyEntries.forEach((entry, i) => {
    emptyJpMap.set(entry.tp.id, computedEmptyJp[i]);
  });
  const computedJp = ordered.map((entry) => emptyJpMap.get(entry.tp.id) ?? (entry.tp.jp_allocation || 2));

  // 4. Petakan ke Bulan & Minggu Efektif
  const slotRemaining = slots.map((s) => s.capacityJp);
  let cursor = 0;

  const rows: GeneratedAtpPlanRow[] = ordered.map((entry, idx) => {
    const tp = entry.tp;
    const isOverwrite = mode === "overwrite_all";

    const nextOrder = isOverwrite ? idx + 1 : tp.atp_order > 0 ? tp.atp_order : idx + 1;
    const nextScope =
      isOverwrite || !tp.material_scope?.trim() ? entry.scope : tp.material_scope.trim();
    const nextTax =
      isOverwrite || !tp.taxonomy_level?.trim() ? entry.taxonomy : tp.taxonomy_level.trim();
    const nextJp =
      isOverwrite || !tp.jp_allocation || tp.jp_allocation <= 0
        ? computedJp[idx]
        : tp.jp_allocation;
    const nextKktp =
      isOverwrite || !tp.kktp_criteria?.trim() ? entry.kktp : tp.kktp_criteria.trim();

    // Tentukan bulan & minggu dari slot kalender efektif
    const chosenSlot = slots[Math.min(cursor, Math.max(0, slots.length - 1))] ?? {
      month: activeYear?.semester === 2 ? 1 : 7,
      week: 1,
    };

    const nextMonth =
      isOverwrite || !tp.planned_month ? chosenSlot.month : tp.planned_month;
    const nextWeek =
      isOverwrite || !tp.planned_week ? chosenSlot.week : tp.planned_week;

    // Majukan cursor sesuai konsumsi JP TP ini
    let toConsume = nextJp;
    while (toConsume > 0 && cursor < slots.length - 1) {
      if (slotRemaining[cursor] > toConsume) {
        slotRemaining[cursor] -= toConsume;
        toConsume = 0;
      } else {
        toConsume -= slotRemaining[cursor];
        slotRemaining[cursor] = 0;
        cursor += 1;
      }
    }

    const before = {
      atp_order: tp.atp_order,
      material_scope: tp.material_scope ?? null,
      taxonomy_level: tp.taxonomy_level ?? null,
      jp_allocation: tp.jp_allocation ?? null,
      planned_month: tp.planned_month ?? null,
      planned_week: tp.planned_week ?? null,
      kktp_criteria: tp.kktp_criteria ?? null,
    };

    const after = {
      atp_order: nextOrder,
      material_scope: nextScope,
      taxonomy_level: nextTax,
      jp_allocation: nextJp,
      planned_month: nextMonth,
      planned_week: nextWeek,
      kktp_criteria: nextKktp,
    };

    const hasChanges =
      before.atp_order !== after.atp_order ||
      (before.material_scope ?? "") !== after.material_scope ||
      (before.taxonomy_level ?? "") !== after.taxonomy_level ||
      (before.jp_allocation ?? null) !== after.jp_allocation ||
      (before.planned_month ?? null) !== after.planned_month ||
      (before.planned_week ?? null) !== after.planned_week ||
      (before.kktp_criteria ?? "") !== after.kktp_criteria;

    return { tp, before, after, hasChanges };
  });

  const updates: AtpUpdateInput[] = rows
    .filter((r) => r.hasChanges)
    .map((r) => ({
      id: r.tp.id,
      atp_order: r.after.atp_order,
      material_scope: r.after.material_scope,
      taxonomy_level: r.after.taxonomy_level,
      jp_allocation: r.after.jp_allocation,
      planned_month: r.after.planned_month,
      planned_week: r.after.planned_week,
      kktp_criteria: r.after.kktp_criteria,
    }));

  const totalJp = rows.reduce((s, r) => s + r.after.jp_allocation, 0);

  return {
    rows,
    updates,
    summary: {
      totalTp: rows.length,
      changedCount: updates.length,
      totalJp,
      weeklyJp,
      recommendedWeeklyJp: rec.jpPerWeek,
      effectiveWeeks,
      weeksSource,
      regulationLabel: rec.regulationLabel,
    },
  };
}
