import type {
  AcademicCalendarEvent,
  AcademicCalendarEventInput,
  AcademicYear,
  CalendarEventType,
} from "../types";
import { getIndonesianHolidaysInRange } from "./indonesianHolidays";

export const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export const DAY_NAMES_SHORT_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"] as const;

export interface CalendarEventTypeMeta {
  label: string;
  shortCode: string;
  defaultEffective: boolean;
  badgeClass: string;
  dotClass: string;
}

export const EVENT_TYPE_META: Record<CalendarEventType, CalendarEventTypeMeta> = {
  LIBUR_NASIONAL: {
    label: "Libur Nasional",
    shortCode: "LN",
    defaultEffective: false,
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    dotClass: "bg-red-500",
  },
  LIBUR_SEMESTER: {
    label: "Libur Semester",
    shortCode: "LS",
    defaultEffective: false,
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotClass: "bg-rose-500",
  },
  CUTI_BERSAMA: {
    label: "Cuti Bersama",
    shortCode: "CB",
    defaultEffective: false,
    badgeClass: "bg-orange-50 text-orange-700 border-orange-200",
    dotClass: "bg-orange-500",
  },
  UJIAN_ASESMEN: {
    label: "Ujian / Asesmen",
    shortCode: "UA",
    defaultEffective: true,
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  PEMBAGIAN_RAPOR: {
    label: "Pembagian Rapor",
    shortCode: "PR",
    defaultEffective: true,
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    dotClass: "bg-teal-600",
  },
  KEGIATAN_SEKOLAH: {
    label: "Kegiatan Sekolah",
    shortCode: "KS",
    defaultEffective: true,
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    dotClass: "bg-sky-500",
  },
  HARI_EFEKTIF_KHUSUS: {
    label: "Hari Efektif Khusus",
    shortCode: "HEK",
    defaultEffective: true,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
};

export function parseIsoDateParts(
  iso: string | null | undefined
): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const m = String(iso).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const probe = new Date(year, month - 1, day);
  if (
    probe.getFullYear() !== year ||
    probe.getMonth() !== month - 1 ||
    probe.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function formatIsoDate(year: number, month: number, day: number): string {
  const yyyy = String(year).padStart(4, "0");
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function getTodayIsoLocal(refDate: Date = new Date()): string {
  return formatIsoDate(refDate.getFullYear(), refDate.getMonth() + 1, refDate.getDate());
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getDayOfWeekLocal(isoDate: string): number {
  const p = parseIsoDateParts(isoDate);
  if (!p) return 0;
  return new Date(p.year, p.month - 1, p.day).getDay();
}

export function formatMonthYearLabel(year: number, month: number): string {
  const name = MONTH_NAMES_ID[month - 1] ?? `Bulan ${month}`;
  return `${name} ${year}`;
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const p = parseIsoDateParts(isoDate);
  if (!p) return isoDate;
  const d = new Date(p.year, p.month - 1, p.day + deltaDays);
  return formatIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function listIsoDatesInRange(startDate: string, endDate: string): string[] {
  const s = parseIsoDateParts(startDate);
  const e = parseIsoDateParts(endDate);
  if (!s || !e) return [];
  const startIso = formatIsoDate(s.year, s.month, s.day);
  const endIso = formatIsoDate(e.year, e.month, e.day);
  if (startIso > endIso) return [];

  const out: string[] = [];
  let cursor = new Date(s.year, s.month - 1, s.day);
  const endTime = new Date(e.year, e.month - 1, e.day).getTime();
  // Batasi maksimal 800 hari sebagai pengaman loop agar rentang anomali tidak macet
  for (let i = 0; i < 800 && cursor.getTime() <= endTime; i++) {
    out.push(formatIsoDate(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate()));
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
  }
  return out;
}

function parseAcademicYearYears(yearLabel: string | null | undefined): {
  startYear: number;
  endYear: number;
} {
  const matches = String(yearLabel ?? "").match(/\d{4}/g);
  if (matches && matches.length >= 2) {
    const startYear = Number(matches[0]);
    const endYear = Number(matches[1]);
    return { startYear, endYear: endYear >= startYear ? endYear : startYear + 1 };
  }
  if (matches && matches.length === 1) {
    const startYear = Number(matches[0]);
    return { startYear, endYear: startYear + 1 };
  }
  const nowYear = new Date().getFullYear();
  return { startYear: nowYear, endYear: nowYear + 1 };
}

export function getDefaultSemesterDateRange(
  year: Pick<AcademicYear, "year_label" | "semester" | "start_date" | "end_date">
): {
  startDate: string;
  endDate: string;
  months: Array<{ year: number; month: number; label: string }>;
} {
  const { startYear, endYear } = parseAcademicYearYears(year.year_label);
  const isOddSemester = Number(year.semester) === 1;

  const fallbackStart = isOddSemester ? `${startYear}-07-01` : `${endYear}-01-01`;
  const fallbackEnd = isOddSemester ? `${startYear}-12-31` : `${endYear}-06-30`;

  const parsedStart = parseIsoDateParts(year.start_date);
  const parsedEnd = parseIsoDateParts(year.end_date);

  const startDate = parsedStart
    ? formatIsoDate(parsedStart.year, parsedStart.month, parsedStart.day)
    : fallbackStart;
  let endDate = parsedEnd
    ? formatIsoDate(parsedEnd.year, parsedEnd.month, parsedEnd.day)
    : fallbackEnd;

  if (endDate < startDate) {
    endDate = startDate === fallbackStart ? fallbackEnd : startDate;
  }

  const sp = parseIsoDateParts(startDate)!;
  const ep = parseIsoDateParts(endDate)!;
  const months: Array<{ year: number; month: number; label: string }> = [];

  let cy = sp.year;
  let cm = sp.month;
  for (let guard = 0; guard < 24; guard++) {
    months.push({ year: cy, month: cm, label: formatMonthYearLabel(cy, cm) });
    if (cy === ep.year && cm === ep.month) break;
    cm += 1;
    if (cm > 12) {
      cm = 1;
      cy += 1;
    }
  }

  return { startDate, endDate, months };
}

export function getDefaultMonthForAcademicYear(
  year?: Pick<AcademicYear, "year_label" | "semester" | "start_date" | "end_date"> | null,
  refDate: Date = new Date()
): { year: number; month: number } {
  const curY = refDate.getFullYear();
  const curM = refDate.getMonth() + 1;
  if (!year) {
    return { year: curY, month: curM };
  }

  const { months } = getDefaultSemesterDateRange(year);
  if (months.length === 0) {
    return { year: curY, month: curM };
  }

  const curYM = curY * 12 + curM;
  const first = months[0];
  const last = months[months.length - 1];
  const firstYM = first.year * 12 + first.month;
  const lastYM = last.year * 12 + last.month;

  if (curYM < firstYM) {
    return { year: first.year, month: first.month };
  }
  if (curYM > lastYM) {
    return { year: last.year, month: last.month };
  }
  return { year: curY, month: curM };
}

function nextMondayOnOrAfter(isoDate: string): string {
  const dow = getDayOfWeekLocal(isoDate);
  if (dow === 1) return isoDate;
  const offset = dow === 0 ? 1 : 8 - dow;
  return addDaysIso(isoDate, offset);
}

function shiftOffSunday(isoDate: string): string {
  const dow = getDayOfWeekLocal(isoDate);
  return dow === 0 ? addDaysIso(isoDate, -1) : isoDate;
}

export function generateSensibleDefaultCalendarEvents(
  year: AcademicYear
): AcademicCalendarEventInput[] {
  const { startYear, endYear } = parseAcademicYearYears(year.year_label);
  const { startDate, endDate } = getDefaultSemesterDateRange(year);
  const isOdd = Number(year.semester) === 1;

  const clampDate = (iso: string): string => {
    if (iso < startDate) return startDate;
    if (iso > endDate) return endDate;
    return iso;
  };

  const mergeWithIndonesianHolidays = (
    schoolEvents: AcademicCalendarEventInput[]
  ): AcademicCalendarEventInput[] => {
    const holidays = getIndonesianHolidaysInRange({
      academicYearId: year.id,
      startDate,
      endDate,
    });
    const seen = new Set<string>();
    const combined: AcademicCalendarEventInput[] = [];
    for (const ev of [...schoolEvents, ...holidays]) {
      const key = `${ev.event_date}::${ev.title.trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(ev);
    }
    return combined.sort(
      (a, b) =>
        a.event_date.localeCompare(b.event_date) ||
        a.title.localeCompare(b.title, "id")
    );
  };

  if (isOdd) {
    const mplsStart = nextMondayOnOrAfter(`${startYear}-07-13`);
    const mplsEnd = addDaysIso(mplsStart, 2);
    const stsStart = nextMondayOnOrAfter(`${startYear}-09-21`);
    const stsEnd = addDaysIso(stsStart, 4);
    const sasStart = nextMondayOnOrAfter(`${startYear}-12-07`);
    const sasEnd = addDaysIso(sasStart, 4);

    const parsedReport = parseIsoDateParts(year.final_report_date);
    const raporDate = parsedReport
      ? clampDate(formatIsoDate(parsedReport.year, parsedReport.month, parsedReport.day))
      : shiftOffSunday(`${startYear}-12-19`);

    const holidayStart = addDaysIso(raporDate, 1) <= `${startYear}-12-21`
      ? `${startYear}-12-21`
      : addDaysIso(raporDate, 1);

    const items: AcademicCalendarEventInput[] = [
      {
        academic_year_id: year.id,
        event_date: clampDate(mplsStart),
        end_date: clampDate(mplsEnd),
        title: "Hari Pertama Masuk & MPLS SD",
        event_type: "KEGIATAN_SEKOLAH",
        is_effective_day: true,
        notes: "Pengenalan lingkungan sekolah dan asesmen awal pembelajaran.",
      },
      {
        academic_year_id: year.id,
        event_date: `${startYear}-08-17`,
        end_date: null,
        title: "Hari Kemerdekaan RI (17 Agustus)",
        event_type: "LIBUR_NASIONAL",
        is_effective_day: false,
        notes: "Hari libur nasional HUT Kemerdekaan Republik Indonesia.",
      },
      {
        academic_year_id: year.id,
        event_date: clampDate(stsStart),
        end_date: clampDate(stsEnd),
        title: "Sumatif Tengah Semester (STS) Ganjil",
        event_type: "UJIAN_ASESMEN",
        is_effective_day: true,
        notes: "Asesmen sumatif tengah semester 1.",
      },
      {
        academic_year_id: year.id,
        event_date: clampDate(sasStart),
        end_date: clampDate(sasEnd),
        title: "Sumatif Akhir Semester (SAS) Ganjil",
        event_type: "UJIAN_ASESMEN",
        is_effective_day: true,
        notes: "Asesmen sumatif akhir semester 1.",
      },
      {
        academic_year_id: year.id,
        event_date: raporDate,
        end_date: null,
        title: "Pembagian Rapor Semester Ganjil",
        event_type: "PEMBAGIAN_RAPOR",
        is_effective_day: true,
        notes: "Penyerahan Laporan Hasil Belajar (E-Rapor) kepada orang tua/wali.",
      },
      {
        academic_year_id: year.id,
        event_date: `${startYear}-12-25`,
        end_date: null,
        title: "Hari Raya Natal",
        event_type: "LIBUR_NASIONAL",
        is_effective_day: false,
        notes: "Hari libur nasional.",
      },
    ];

    if (holidayStart <= `${startYear}-12-31`) {
      items.push({
        academic_year_id: year.id,
        event_date: clampDate(holidayStart),
        end_date: clampDate(`${startYear}-12-31`),
        title: "Libur Akhir Semester Ganjil",
        event_type: "LIBUR_SEMESTER",
        is_effective_day: false,
        notes: "Libur jeda akhir semester 1.",
      });
    }

    return mergeWithIndonesianHolidays(items);
  }

  // Semester 2 (Genap)
  const firstDayGenap = nextMondayOnOrAfter(`${endYear}-01-05`);
  const stsStart = nextMondayOnOrAfter(`${endYear}-03-09`);
  const stsEnd = addDaysIso(stsStart, 4);
  const sasStart = nextMondayOnOrAfter(`${endYear}-06-08`);
  const sasEnd = addDaysIso(sasStart, 4);

  const parsedReport = parseIsoDateParts(year.final_report_date);
  const raporDate = parsedReport
    ? clampDate(formatIsoDate(parsedReport.year, parsedReport.month, parsedReport.day))
    : shiftOffSunday(`${endYear}-06-19`);

  const holidayStart = addDaysIso(raporDate, 1) <= `${endYear}-06-22`
    ? `${endYear}-06-22`
    : addDaysIso(raporDate, 1);

  const items: AcademicCalendarEventInput[] = [
    {
      academic_year_id: year.id,
      event_date: `${endYear}-01-01`,
      end_date: null,
      title: "Tahun Baru Masehi",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: "Hari libur nasional awal tahun.",
    },
    {
      academic_year_id: year.id,
      event_date: clampDate(firstDayGenap),
      end_date: null,
      title: "Hari Pertama Masuk Semester Genap",
      event_type: "KEGIATAN_SEKOLAH",
      is_effective_day: true,
      notes: "Awal kegiatan belajar mengajar semester 2.",
    },
    {
      academic_year_id: year.id,
      event_date: clampDate(stsStart),
      end_date: clampDate(stsEnd),
      title: "Sumatif Tengah Semester (STS) Genap",
      event_type: "UJIAN_ASESMEN",
      is_effective_day: true,
      notes: "Asesmen sumatif tengah semester 2.",
    },
    {
      academic_year_id: year.id,
      event_date: `${endYear}-05-01`,
      end_date: null,
      title: "Hari Buruh Internasional",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: "Hari libur nasional.",
    },
    {
      academic_year_id: year.id,
      event_date: `${endYear}-05-02`,
      end_date: null,
      title: "Hari Pendidikan Nasional",
      event_type: "KEGIATAN_SEKOLAH",
      is_effective_day: true,
      notes: "Peringatan Hari Pendidikan Nasional.",
    },
    {
      academic_year_id: year.id,
      event_date: `${endYear}-06-01`,
      end_date: null,
      title: "Hari Lahir Pancasila",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: "Hari libur nasional.",
    },
    {
      academic_year_id: year.id,
      event_date: clampDate(sasStart),
      end_date: clampDate(sasEnd),
      title: "Sumatif Akhir Tahun (SAT / SAS Genap)",
      event_type: "UJIAN_ASESMEN",
      is_effective_day: true,
      notes: "Asesmen sumatif akhir tahun ajaran.",
    },
    {
      academic_year_id: year.id,
      event_date: raporDate,
      end_date: null,
      title: "Pembagian Rapor Semester Genap / Kenaikan Kelas",
      event_type: "PEMBAGIAN_RAPOR",
      is_effective_day: true,
      notes: "Penyerahan rapor kenaikan kelas / kelulusan.",
    },
  ];

  if (holidayStart <= `${endYear}-06-30`) {
    items.push({
      academic_year_id: year.id,
      event_date: clampDate(holidayStart),
      end_date: clampDate(`${endYear}-06-30`),
      title: "Libur Akhir Tahun Ajaran",
      event_type: "LIBUR_SEMESTER",
      is_effective_day: false,
      notes: "Libur kenaikan kelas / akhir tahun pelajaran.",
    });
  }

  return mergeWithIndonesianHolidays(items);
}

export const buildDefaultIndonesianCalendarEvents = generateSensibleDefaultCalendarEvents;

export interface ResolvedCalendarDateStatus {
  isoDate: string;
  isEffective: boolean;
  isWeekend: boolean;
  isHoliday: boolean;
  coveringEvents: AcademicCalendarEvent[];
}

export function resolveCalendarDateStatus(
  isoDate: string,
  events: AcademicCalendarEvent[],
  schoolDaysPerWeek: 5 | 6 = 5
): ResolvedCalendarDateStatus {
  const coveringEvents = events.filter((ev) => {
    const start = ev.event_date;
    const end = ev.end_date || ev.event_date;
    return start <= isoDate && isoDate <= end;
  });

  const dow = getDayOfWeekLocal(isoDate);
  const isRegularWeekend = dow === 0 || (schoolDaysPerWeek === 5 && dow === 6);

  // Precedence 1: Any covering event with is_effective_day === false marks the day non-effective
  const hasBlockingHoliday = coveringEvents.some((ev) => ev.is_effective_day === false);
  if (hasBlockingHoliday) {
    return {
      isoDate,
      isEffective: false,
      isWeekend: isRegularWeekend,
      isHoliday: true,
      coveringEvents,
    };
  }

  // Precedence 2: Overlapping HARI_EFEKTIF_KHUSUS (or explicit is_effective_day === true event on weekend)
  const hasSpecialEffective = coveringEvents.some(
    (ev) => ev.event_type === "HARI_EFEKTIF_KHUSUS" || (isRegularWeekend && ev.is_effective_day === true)
  );
  if (hasSpecialEffective) {
    return {
      isoDate,
      isEffective: true,
      isWeekend: false,
      isHoliday: false,
      coveringEvents,
    };
  }

  // Precedence 3: Standard weekend vs weekday
  if (isRegularWeekend) {
    return {
      isoDate,
      isEffective: false,
      isWeekend: true,
      isHoliday: false,
      coveringEvents,
    };
  }

  return {
    isoDate,
    isEffective: true,
    isWeekend: false,
    isHoliday: false,
    coveringEvents,
  };
}

export interface MonthlyCalendarBreakdownItem {
  year: number;
  month: number;
  label: string;
  totalDays: number;
  effectiveDays: number;
  holidayDays: number;
  effectiveWeeks: number;
}

export interface CalendarDaySummary {
  totalCalendarDays: number;
  weekendDays: number;
  holidayDays: number;
  effectiveDays: number;
  effectiveWeeks: number;
  monthlyBreakdown: MonthlyCalendarBreakdownItem[];
}

export function computeCalendarDaySummary(params: {
  startDate: string;
  endDate: string;
  events: AcademicCalendarEvent[];
  schoolDaysPerWeek?: 5 | 6;
}): CalendarDaySummary {
  const schoolDaysPerWeek = params.schoolDaysPerWeek ?? 5;
  const allDates = listIsoDatesInRange(params.startDate, params.endDate);

  let totalCalendarDays = 0;
  let weekendDays = 0;
  let holidayDays = 0;
  let effectiveDays = 0;

  const monthBuckets = new Map<
    string,
    { year: number; month: number; totalDays: number; effectiveDays: number; holidayDays: number }
  >();

  for (const iso of allDates) {
    const p = parseIsoDateParts(iso);
    if (!p) continue;
    totalCalendarDays += 1;

    const status = resolveCalendarDateStatus(iso, params.events, schoolDaysPerWeek);
    const key = `${p.year}-${String(p.month).padStart(2, "0")}`;
    let bucket = monthBuckets.get(key);
    if (!bucket) {
      bucket = {
        year: p.year,
        month: p.month,
        totalDays: 0,
        effectiveDays: 0,
        holidayDays: 0,
      };
      monthBuckets.set(key, bucket);
    }
    bucket.totalDays += 1;

    if (status.isEffective) {
      effectiveDays += 1;
      bucket.effectiveDays += 1;
    } else if (status.isHoliday && !status.isWeekend) {
      holidayDays += 1;
      bucket.holidayDays += 1;
    } else {
      weekendDays += 1;
    }
  }

  const effectiveWeeks = Math.round((effectiveDays / schoolDaysPerWeek) * 10) / 10;
  const monthlyBreakdown: MonthlyCalendarBreakdownItem[] = Array.from(monthBuckets.values())
    .sort((a, b) => a.year - b.year || a.month - b.month)
    .map((b) => ({
      year: b.year,
      month: b.month,
      label: formatMonthYearLabel(b.year, b.month),
      totalDays: b.totalDays,
      effectiveDays: b.effectiveDays,
      holidayDays: b.holidayDays,
      effectiveWeeks: Math.round((b.effectiveDays / schoolDaysPerWeek) * 10) / 10,
    }));

  return {
    totalCalendarDays,
    weekendDays,
    holidayDays,
    effectiveDays,
    effectiveWeeks,
    monthlyBreakdown,
  };
}

export function computeMonthlyCalendarBreakdown(params: {
  year: number;
  month: number;
  events: AcademicCalendarEvent[];
  schoolDaysPerWeek?: 5 | 6;
}): MonthlyCalendarBreakdownItem {
  const days = getDaysInMonth(params.year, params.month);
  const startDate = formatIsoDate(params.year, params.month, 1);
  const endDate = formatIsoDate(params.year, params.month, days);
  const summary = computeCalendarDaySummary({
    startDate,
    endDate,
    events: params.events,
    schoolDaysPerWeek: params.schoolDaysPerWeek,
  });
  return (
    summary.monthlyBreakdown[0] ?? {
      year: params.year,
      month: params.month,
      label: formatMonthYearLabel(params.year, params.month),
      totalDays: days,
      effectiveDays: 0,
      holidayDays: 0,
      effectiveWeeks: 0,
    }
  );
}
