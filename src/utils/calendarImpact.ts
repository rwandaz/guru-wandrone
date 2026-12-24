import type {
  AcademicCalendarEvent,
  AcademicYear,
  LessonScheduleItem,
} from "../types";
import {
  formatIsoDate,
  getDayOfWeekLocal,
  getDaysInMonth,
  getDefaultSemesterDateRange,
  resolveCalendarDateStatus,
} from "./academicCalendar";

export interface RmeMonthRow {
  year: number;
  month: number;
  label: string;
  totalWeeks: number;
  nonEffectiveWeeks: number;
  effectiveWeeks: number;
  effectiveDays: number;
  nonEffectiveDays: number;
  notes: string[];
}

export interface RmeSummaryResult {
  months: RmeMonthRow[];
  totalWeeks: number;
  nonEffectiveWeeks: number;
  effectiveWeeks: number;
  totalEffectiveDays: number;
  schoolDaysPerWeek: 5 | 6;
}

/**
 * #3 Menghitung Rincian Minggu Efektif (RME) resmi Kemendikdasmen per bulan dalam semester.
 */
export function computeRmeBreakdown(params: {
  activeYear: AcademicYear;
  events: AcademicCalendarEvent[];
  schoolDaysPerWeek: 5 | 6;
}): RmeSummaryResult {
  const { activeYear, events, schoolDaysPerWeek } = params;
  const range = getDefaultSemesterDateRange(activeYear);

  const months: RmeMonthRow[] = range.months.map((m) => {
    const dim = getDaysInMonth(m.year, m.month);
    let effectiveDays = 0;
    let nonEffectiveDays = 0;
    const noteSet = new Set<string>();

    // Count calendar weeks touching this month (Monday-start practical SD rule)
    let totalWeeks = 0;
    let weekEff = 0;
    let weekNonEff = 0;
    let nonEffectiveWeeks = 0;

    for (let d = 1; d <= dim; d += 1) {
      const iso = formatIsoDate(m.year, m.month, d);
      if (iso < range.startDate || iso > range.endDate) continue;
      const st = resolveCalendarDateStatus(iso, events, schoolDaysPerWeek);
      if (!st.isWeekend) {
        if (st.isEffective) {
          effectiveDays += 1;
          weekEff += 1;
        } else {
          nonEffectiveDays += 1;
          weekNonEff += 1;
          if (st.coveringEvents.length > 0) {
            st.coveringEvents.forEach((ev) => {
              if (!ev.is_effective_day && ev.title) noteSet.add(ev.title);
            });
          }
        }
      }
      const dow = getDayOfWeekLocal(iso);
      if (dow === 0 || d === dim) {
        totalWeeks += 1;
        // A week is considered non-effective if >= majority of weekday slots are non-effective
        if (weekEff === 0 && weekNonEff > 0) {
          nonEffectiveWeeks += 1;
        } else if (weekNonEff > weekEff && weekNonEff >= 3) {
          nonEffectiveWeeks += 1;
        }
        weekEff = 0;
        weekNonEff = 0;
      }
    }

    const effectiveWeeks = Math.max(0, totalWeeks - nonEffectiveWeeks);

    return {
      year: m.year,
      month: m.month,
      label: m.label,
      totalWeeks,
      nonEffectiveWeeks,
      effectiveWeeks,
      effectiveDays,
      nonEffectiveDays,
      notes: Array.from(noteSet).slice(0, 4),
    };
  });

  return {
    months,
    totalWeeks: months.reduce((s, r) => s + r.totalWeeks, 0),
    nonEffectiveWeeks: months.reduce((s, r) => s + r.nonEffectiveWeeks, 0),
    effectiveWeeks: months.reduce((s, r) => s + r.effectiveWeeks, 0),
    totalEffectiveDays: months.reduce((s, r) => s + r.effectiveDays, 0),
    schoolDaysPerWeek,
  };
}

export interface HolidayScheduleImpact {
  eventDate: string;
  eventTitle: string;
  dayOfWeek: number;
  affectedSessions: number;
  affectedJp: number;
  subjects: string[];
}

/**
 * #11 Deteksi sesi jadwal pelajaran yang bertepatan dengan hari libur non-efektif.
 */
export function detectHolidayImpactOnSchedule(params: {
  events: AcademicCalendarEvent[];
  scheduleItems: LessonScheduleItem[];
  schoolDaysPerWeek: 5 | 6;
}): HolidayScheduleImpact[] {
  const { events, scheduleItems, schoolDaysPerWeek } = params;
  if (events.length === 0 || scheduleItems.length === 0) return [];

  const nonEffEvents = events.filter((ev) => !ev.is_effective_day);
  const impacts: HolidayScheduleImpact[] = [];

  for (const ev of nonEffEvents) {
    const start = ev.event_date;
    const end = ev.end_date || ev.event_date;
    let d = new Date(`${start}T00:00:00`);
    const endDt = new Date(`${end}T00:00:00`);
    let safety = 0;

    while (d <= endDt && safety < 60) {
      safety += 1;
      const iso = formatIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
      const jsDow = d.getDay(); // 0=Sun..6=Sat
      const isWeekend = jsDow === 0 || (schoolDaysPerWeek === 5 && jsDow === 6);
      if (!isWeekend && jsDow >= 1 && jsDow <= 6) {
        const hits = scheduleItems.filter(
          (it) => it.day_of_week === jsDow && (it.slot_kind ?? "PELAJARAN") === "PELAJARAN"
        );
        if (hits.length > 0) {
          impacts.push({
            eventDate: iso,
            eventTitle: ev.title,
            dayOfWeek: jsDow,
            affectedSessions: hits.length,
            affectedJp: hits.reduce((s, h) => s + (h.jp_count || 1), 0),
            subjects: Array.from(new Set(hits.map((h) => h.subject_name || "Mapel"))),
          });
        }
      }
      d.setDate(d.getDate() + 1);
    }
  }

  return impacts.slice(0, 20);
}
