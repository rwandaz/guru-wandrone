import assert from "node:assert/strict";
import test from "node:test";
import { generateSensibleDefaultCalendarEvents } from "../src/utils/academicCalendar";
import { getIndonesianHolidaysInRange } from "../src/utils/indonesianHolidays";
import {
  generateTeachingJournalDrafts,
  groupScheduleBlocksByDay,
} from "../src/utils/teachingJournalGenerator";
import type { AcademicCalendarEvent, AcademicYear, AtpTpItem, LessonScheduleItem } from "../src/types";

test("indonesianHolidays: includes Ramadhan, pre/post Idul Fitri, and national holidays for 2025-2028", () => {
  for (const year of [2025, 2026, 2027, 2028]) {
    const items = getIndonesianHolidaysInRange({
      academicYearId: `yr-${year}`,
      startDate: `${year}-01-01`,
      endDate: `${year}-12-31`,
    });
    const titles = items.map((i) => i.title.toLowerCase());
    assert.ok(titles.some((t) => t.includes("awal ramadhan")), `${year}: missing Awal Ramadhan`);
    assert.ok(titles.some((t) => t.includes("sebelum hari raya idul fitri")), `${year}: missing pre-Idul Fitri`);
    assert.ok(titles.some((t) => t.includes("hari raya idul fitri")), `${year}: missing Idul Fitri`);
    assert.ok(titles.some((t) => t.includes("sesudah hari raya idul fitri")), `${year}: missing post-Idul Fitri`);
    assert.ok(titles.some((t) => t.includes("kemerdekaan")), `${year}: missing 17 Agustus`);
    assert.ok(titles.some((t) => t.includes("natal")), `${year}: missing Natal`);
    assert.ok(items.every((i) => i.is_effective_day === false), `${year}: holidays must be non-effective`);
  }
});

test("academicCalendar: default Genap 2026 includes Ramadhan & Idul Fitri without duplicates", () => {
  const year: AcademicYear = {
    id: "ay-2026-2",
    school_id: "s1",
    year_label: "2025/2026",
    semester: 2,
    start_date: "2026-01-01",
    end_date: "2026-06-30",
    final_report_date: "2026-06-20",
    is_active: true,
    is_final_locked: false,
  };
  const evs = generateSensibleDefaultCalendarEvents(year);
  const keys = evs.map((e) => `${e.event_date}::${e.title.toLowerCase()}`);
  assert.equal(keys.length, new Set(keys).size, "Default events must be deduplicated");
  assert.ok(evs.some((e) => e.title.toLowerCase().includes("awal ramadhan")));
  assert.ok(evs.some((e) => e.title.toLowerCase().includes("idul fitri")));
  assert.ok(evs.some((e) => e.title.toLowerCase().includes("isra mi'raj")));
  assert.ok(evs.some((e) => e.title.toLowerCase().includes("nyepi")));
});

test("teachingJournalGenerator: merges slots, skips holidays/weekends, advances ATP by JP, and flags duplicates", () => {
  const schedules: LessonScheduleItem[] = [
    {
      id: "sc1", school_id: "s1", academic_year_id: "ay1", class_group_id: "c1",
      subject_id: "mtk", subject_name: "Matematika", day_of_week: 1, lesson_slot: 1,
      start_time: "07:30", end_time: "08:05", jp_count: 1, slot_kind: "PELAJARAN", notes: null,
    },
    {
      id: "sc2", school_id: "s1", academic_year_id: "ay1", class_group_id: "c1",
      subject_id: "mtk", subject_name: "Matematika", day_of_week: 1, lesson_slot: 2,
      start_time: "08:05", end_time: "08:40", jp_count: 1, slot_kind: "PELAJARAN", notes: null,
    },
    {
      id: "sc3", school_id: "s1", academic_year_id: "ay1", class_group_id: "c1",
      subject_id: "mtk", subject_name: "Matematika", day_of_week: 2, lesson_slot: 1,
      start_time: "07:30", end_time: "08:40", jp_count: 2, slot_kind: "PELAJARAN", notes: null,
    },
    {
      id: "sc4", school_id: "s1", academic_year_id: "ay1", class_group_id: "c1",
      subject_id: "mtk", subject_name: "Matematika", day_of_week: 3, lesson_slot: 1,
      start_time: "07:30", end_time: "08:40", jp_count: 2, slot_kind: "PELAJARAN", notes: null,
    },
  ];

  const blocks = groupScheduleBlocksByDay(schedules);
  assert.equal(blocks.get(1)?.length, 1);
  assert.equal(blocks.get(1)?.[0].lessonHours, "1–2");
  assert.equal(blocks.get(1)?.[0].jpCount, 2);

  const atpBySubject = new Map<string, AtpTpItem[]>([
    [
      "mtk",
      [
        {
          id: "tp1", school_id: "s1", academic_year_id: "ay1", subject_id: "mtk",
          tp_code: "TP 5.1", description: "Bilangan cacah", target_semester: 1,
          atp_order: 1, material_scope: "Bilangan", jp_allocation: 2, status: "PLANNED",
        } as AtpTpItem,
        {
          id: "tp2", school_id: "s1", academic_year_id: "ay1", subject_id: "mtk",
          tp_code: "TP 5.2", description: "Pecahan", target_semester: 1,
          atp_order: 2, material_scope: "Pecahan", jp_allocation: 2, status: "PLANNED",
        } as AtpTpItem,
      ],
    ],
  ]);

  const calendarEvents: AcademicCalendarEvent[] = [
    {
      id: "ev1", school_id: "s1", academic_year_id: "ay1",
      event_date: "2026-08-17", end_date: null,
      title: "Hari Kemerdekaan RI", event_type: "LIBUR_NASIONAL",
      is_effective_day: false, notes: null,
    },
  ];

  // 2026-08-17 = Monday (holiday), 2026-08-18 = Tuesday (TP 5.1), 2026-08-19 = Wednesday (TP 5.2)
  const res = generateTeachingJournalDrafts({
    startDate: "2026-08-17",
    endDate: "2026-08-19",
    schedules,
    calendarEvents,
    schoolDaysPerWeek: 5,
    atpBySubject,
    existingJournals: [
      {
        id: "j1", school_id: "s1", academic_year_id: "ay1", class_group_id: "c1",
        subject_id: "mtk", tp_id: null, journal_date: "2026-08-18", lesson_hours: "1",
        topic: "Existing", activities_summary: null, learning_media: null,
        reflection: null, follow_up: null, attendance_snapshot: null,
      },
    ],
  });

  assert.equal(res.skippedHolidayDays, 1);
  assert.equal(res.drafts.length, 2);
  assert.equal(res.drafts[0].journal_date, "2026-08-18");
  assert.equal(res.drafts[0].isDuplicate, true);
  assert.equal(res.drafts[0].selected, false);
  assert.equal(res.drafts[0].tp_code, "TP 5.1");
  assert.equal(res.drafts[1].journal_date, "2026-08-19");
  assert.equal(res.drafts[1].isDuplicate, false);
  assert.equal(res.drafts[1].selected, true);
  assert.equal(res.drafts[1].tp_code, "TP 5.2");
});
