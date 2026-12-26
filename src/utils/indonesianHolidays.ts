import type { AcademicCalendarEventInput, CalendarEventType } from "../types";

export interface IndonesianHolidayTemplate {
  event_date: string;
  end_date: string | null;
  title: string;
  event_type: CalendarEventType;
  is_effective_day: boolean;
  notes: string;
}

const NOTE_SKB =
  "Acuan SKB 3 Menteri — sesuaikan bila ada perubahan/edaran Dinas Pendidikan daerah.";
const NOTE_KALDIK_RAMADHAN =
  "Perkiraan Libur Awal Ramadhan sesuai pola kalender pendidikan SD — sesuaikan dengan edaran Dinas Pendidikan daerah.";
const NOTE_KALDIK_LEBARAN =
  "Perkiraan Libur Sebelum & Sesudah Hari Raya Idul Fitri sesuai pola kalender pendidikan SD — sesuaikan dengan edaran Dinas Pendidikan daerah.";

function buildFixedNationalHolidays(year: number): IndonesianHolidayTemplate[] {
  return [
    {
      event_date: `${year}-01-01`,
      end_date: null,
      title: "Tahun Baru Masehi",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: NOTE_SKB,
    },
    {
      event_date: `${year}-05-01`,
      end_date: null,
      title: "Hari Buruh Internasional",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: NOTE_SKB,
    },
    {
      event_date: `${year}-06-01`,
      end_date: null,
      title: "Hari Lahir Pancasila",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: NOTE_SKB,
    },
    {
      event_date: `${year}-08-17`,
      end_date: null,
      title: "Hari Kemerdekaan RI (17 Agustus)",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: "Hari libur nasional HUT Kemerdekaan Republik Indonesia.",
    },
    {
      event_date: `${year}-12-25`,
      end_date: null,
      title: "Hari Raya Natal",
      event_type: "LIBUR_NASIONAL",
      is_effective_day: false,
      notes: NOTE_SKB,
    },
    {
      event_date: `${year}-12-26`,
      end_date: null,
      title: "Cuti Bersama Natal",
      event_type: "CUTI_BERSAMA",
      is_effective_day: false,
      notes: NOTE_SKB,
    },
  ];
}

// Dataset hari libur keagamaan bergerak, cuti bersama, awal Ramadhan, dan pra/pasca Idul Fitri (2025–2028)
const MOVABLE_HOLIDAYS_BY_YEAR: Record<number, IndonesianHolidayTemplate[]> = {
  2025: [
    { event_date: "2025-01-27", end_date: null, title: "Isra Mi'raj Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-01-28", end_date: null, title: "Cuti Bersama Tahun Baru Imlek", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-01-29", end_date: null, title: "Tahun Baru Imlek 2576 Kongzili", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-02-27", end_date: "2025-03-01", title: "Libur Awal Ramadhan", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_RAMADHAN },
    { event_date: "2025-03-27", end_date: "2025-03-30", title: "Libur Sebelum Hari Raya Idul Fitri", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2025-03-28", end_date: null, title: "Cuti Bersama Hari Suci Nyepi", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-03-29", end_date: null, title: "Hari Suci Nyepi (Tahun Baru Saka 1947)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-03-31", end_date: "2025-04-01", title: "Hari Raya Idul Fitri 1446 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-04-02", end_date: "2025-04-07", title: "Libur Sesudah Hari Raya Idul Fitri & Cuti Bersama", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2025-04-18", end_date: null, title: "Wafat Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-04-20", end_date: null, title: "Kebangkitan Yesus Kristus (Paskah)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-05-12", end_date: null, title: "Hari Raya Waisak 2569 BE", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-05-13", end_date: null, title: "Cuti Bersama Hari Raya Waisak", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-05-29", end_date: null, title: "Kenaikan Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-05-30", end_date: null, title: "Cuti Bersama Kenaikan Yesus Kristus", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-06-06", end_date: null, title: "Hari Raya Idul Adha 1446 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-06-09", end_date: null, title: "Cuti Bersama Hari Raya Idul Adha", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-06-27", end_date: null, title: "Tahun Baru Islam 1447 H (1 Muharram)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2025-09-05", end_date: null, title: "Maulid Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
  ],
  2026: [
    { event_date: "2026-01-16", end_date: null, title: "Isra Mi'raj Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-02-16", end_date: null, title: "Cuti Bersama Tahun Baru Imlek", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-02-17", end_date: null, title: "Tahun Baru Imlek 2577 Kongzili", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-02-18", end_date: "2026-02-20", title: "Libur Awal Ramadhan", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_RAMADHAN },
    { event_date: "2026-03-16", end_date: "2026-03-19", title: "Libur Sebelum Hari Raya Idul Fitri", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2026-03-18", end_date: null, title: "Cuti Bersama Hari Suci Nyepi", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-03-19", end_date: null, title: "Hari Suci Nyepi (Tahun Baru Saka 1948)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-03-20", end_date: "2026-03-21", title: "Hari Raya Idul Fitri 1447 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-03-22", end_date: "2026-03-27", title: "Libur Sesudah Hari Raya Idul Fitri & Cuti Bersama", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2026-04-03", end_date: null, title: "Wafat Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-04-05", end_date: null, title: "Kebangkitan Yesus Kristus (Paskah)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-05-14", end_date: null, title: "Kenaikan Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-05-15", end_date: null, title: "Cuti Bersama Kenaikan Yesus Kristus", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-05-27", end_date: null, title: "Hari Raya Idul Adha 1447 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-05-28", end_date: null, title: "Cuti Bersama Hari Raya Idul Adha", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-05-31", end_date: null, title: "Hari Raya Waisak 2570 BE", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-06-16", end_date: null, title: "Tahun Baru Islam 1448 H (1 Muharram)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2026-08-25", end_date: null, title: "Maulid Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
  ],
  2027: [
    { event_date: "2027-01-05", end_date: null, title: "Isra Mi'raj Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-02-05", end_date: null, title: "Cuti Bersama Tahun Baru Imlek", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-02-06", end_date: null, title: "Tahun Baru Imlek 2578 Kongzili", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-02-08", end_date: "2027-02-10", title: "Libur Awal Ramadhan", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_RAMADHAN },
    { event_date: "2027-03-05", end_date: "2027-03-08", title: "Libur Sebelum Hari Raya Idul Fitri", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2027-03-08", end_date: null, title: "Hari Suci Nyepi (Tahun Baru Saka 1949)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-03-09", end_date: "2027-03-10", title: "Hari Raya Idul Fitri 1448 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-03-11", end_date: "2027-03-16", title: "Libur Sesudah Hari Raya Idul Fitri & Cuti Bersama", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2027-03-26", end_date: null, title: "Wafat Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-03-28", end_date: null, title: "Kebangkitan Yesus Kristus (Paskah)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-05-06", end_date: null, title: "Kenaikan Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-05-07", end_date: null, title: "Cuti Bersama Kenaikan Yesus Kristus", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-05-16", end_date: null, title: "Hari Raya Idul Adha 1448 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-05-20", end_date: null, title: "Hari Raya Waisak 2571 BE", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-06-06", end_date: null, title: "Tahun Baru Islam 1449 H (1 Muharram)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-08-15", end_date: null, title: "Maulid Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2027-12-26", end_date: null, title: "Isra Mi'raj Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
  ],
  2028: [
    { event_date: "2028-01-25", end_date: null, title: "Cuti Bersama Tahun Baru Imlek", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-01-26", end_date: null, title: "Tahun Baru Imlek 2579 Kongzili", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-01-27", end_date: "2028-01-29", title: "Libur Awal Ramadhan", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_RAMADHAN },
    { event_date: "2028-02-23", end_date: "2028-02-26", title: "Libur Sebelum Hari Raya Idul Fitri", event_type: "LIBUR_SEMESTER", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2028-02-27", end_date: "2028-02-28", title: "Hari Raya Idul Fitri 1449 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-02-29", end_date: "2028-03-04", title: "Libur Sesudah Hari Raya Idul Fitri & Cuti Bersama", event_type: "CUTI_BERSAMA", is_effective_day: false, notes: NOTE_KALDIK_LEBARAN },
    { event_date: "2028-03-26", end_date: null, title: "Hari Suci Nyepi (Tahun Baru Saka 1950)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-04-14", end_date: null, title: "Wafat Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-04-16", end_date: null, title: "Kebangkitan Yesus Kristus (Paskah)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-05-05", end_date: null, title: "Hari Raya Idul Adha 1449 H", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-05-09", end_date: null, title: "Hari Raya Waisak 2572 BE", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-05-25", end_date: null, title: "Kenaikan Yesus Kristus", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-05-26", end_date: null, title: "Tahun Baru Islam 1450 H (1 Muharram)", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-08-03", end_date: null, title: "Maulid Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
    { event_date: "2028-12-14", end_date: null, title: "Isra Mi'raj Nabi Muhammad SAW", event_type: "LIBUR_NASIONAL", is_effective_day: false, notes: NOTE_SKB },
  ],
};

/**
 * Mengembalikan seluruh Hari Libur Nasional, Cuti Bersama, Libur Awal Ramadhan,
 * dan Libur Sebelum & Sesudah Idul Fitri yang beririsan dengan rentang [startDate, endDate].
 * Tanggal otomatis di-clamp ke rentang tersebut agar rapi sesuai semester aktif.
 */
export function getIndonesianHolidaysInRange(params: {
  academicYearId: string;
  startDate: string;
  endDate: string;
}): AcademicCalendarEventInput[] {
  const { academicYearId, startDate, endDate } = params;
  const startYear = Number(startDate.slice(0, 4));
  const endYear = Number(endDate.slice(0, 4));
  if (!Number.isFinite(startYear) || !Number.isFinite(endYear)) return [];

  const collected: AcademicCalendarEventInput[] = [];
  for (let y = startYear; y <= endYear; y += 1) {
    const combined = [
      ...buildFixedNationalHolidays(y),
      ...(MOVABLE_HOLIDAYS_BY_YEAR[y] ?? []),
    ];
    for (const item of combined) {
      const evStart = item.event_date;
      const evEnd = item.end_date ?? item.event_date;
      if (evEnd < startDate || evStart > endDate) continue;
      const clampedStart = evStart < startDate ? startDate : evStart;
      const clampedEnd = evEnd > endDate ? endDate : evEnd;
      collected.push({
        academic_year_id: academicYearId,
        event_date: clampedStart,
        end_date: clampedEnd > clampedStart ? clampedEnd : null,
        title: item.title,
        event_type: item.event_type,
        is_effective_day: item.is_effective_day,
        notes: item.notes,
      });
    }
  }

  return collected.sort(
    (a, b) =>
      a.event_date.localeCompare(b.event_date) ||
      a.title.localeCompare(b.title, "id")
  );
}
