import assert from "node:assert/strict";
import test from "node:test";
import { generateSensibleDefaultCalendarEvents } from "../src/utils/academicCalendar";
import { getIndonesianHolidaysInRange } from "../src/utils/indonesianHolidays";
import {
  generateTeachingJournalDrafts,
  groupScheduleBlocksByDay,
  parseLessonHoursToJp,
} from "../src/utils/teachingJournalGenerator";
import { buildSemesterAssessmentPlan, buildSubjectRmeBreakdown } from "../src/utils/effectiveWeeks";
import { buildAiPromptText, DEFAULT_AI_PROMPT_OPTIONS } from "../src/utils/aiPromptBuilder";
import type { AcademicCalendarEvent, AcademicYear, AtpTpItem, ClassGroup, LessonScheduleItem, Subject } from "../src/types";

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

test("teachingJournalGenerator: parseLessonHoursToJp reads single & range hours accurately", () => {
  assert.equal(parseLessonHoursToJp("1"), 1);
  assert.equal(parseLessonHoursToJp("1–2"), 2);
  assert.equal(parseLessonHoursToJp("3-5"), 3);
  assert.equal(parseLessonHoursToJp("  "), 2);
});

test("effectiveWeeks: SLS skips STS/SAS months, Grade 6 Smt 2 includes TKA, override JP works", () => {
  const smt1 = buildSemesterAssessmentPlan({
    semester: 1,
    gradeLabel: "Kelas 5",
    gradeLevelId: 5,
  });
  // Jul-Dec: STS Sep (9), SAS Dec (12) -> SLS in Jul, Agu, Okt, Nov = 4x (8 JP)
  assert.equal(smt1.counts.slsCount, 4);
  assert.equal(smt1.counts.slsJp, 8);
  assert.equal(smt1.tkaMonth, null);
  assert.ok(!smt1.slsMonths.includes(smt1.stsMonth));
  assert.ok(!smt1.slsMonths.includes(smt1.sasMonth));

  const smt2Grade6 = buildSemesterAssessmentPlan({
    semester: 2,
    gradeLabel: "Kelas 6",
    gradeLevelId: 6,
    jpOverride: { SLS: 3, STS: 4, SAS: 4, TKA: 3 },
  });
  assert.ok(smt2Grade6.tkaMonth !== null, "Kelas 6 Smt 2 must include TKA");
  assert.equal(smt2Grade6.counts.slsJp, 12);
  assert.equal(smt2Grade6.counts.stsJp, 4);
  assert.equal(smt2Grade6.counts.sasJp, 4);
  assert.equal(smt2Grade6.counts.tkaJp, 3);

  const rme = buildSubjectRmeBreakdown({
    subjects: [
      { id: "mtk", code: "MTK", name: "Matematika", is_active: true } as Subject,
    ],
    effectiveWeeks: 18,
    activeYear: { id: "ay1", semester: 1, year_label: "2026/2027" } as AcademicYear,
    activeClass: { id: "c1", name: "5A", grade_label: "Kelas 5", grade_level_id: 5 } as ClassGroup,
  });
  assert.equal(rme.rows[0].grossJp, 18 * 5);
  assert.equal(rme.rows[0].netMaterialJp, 90 - 8 - 2 - 2);
  assert.equal(rme.kokurikuler.jpPerWeek, 7);
});

test("aiPromptBuilder: PRD-SD-2.0 enforces cross-AI table specs, balanced Pilihan Ganda + Isian Singkat, blank rows & glossary per scope", () => {
  const prompt = buildAiPromptText({
    kind: "modul_ajar",
    style: "lengkap",
    subjectName: "IPAS",
    phase: "C",
    options: DEFAULT_AI_PROMPT_OPTIONS,
    modulConfig: {
      templateFormat: "pembelajaran_mendalam_baku",
      lkmQuestionCount: 10,
      questionType: "pg_dan_isian",
      includeMaterial: true,
      includeMaterialImages: true,
      includeKisiKisiSoal: true,
      includeLkpd: true,
      includeAssessmentRubric: true,
      includeGlossary: true,
      includeStudentNames: false,
      blankAssessmentRows: 15,
    },
    tpItem: {
      id: "tp1",
      tp_code: "TP 5.1",
      material_scope: "Rangkaian Listrik",
      description: "Membedakan rangkaian seri dan paralel.",
      jp_allocation: 2,
      target_semester: 1,
    } as AtpTpItem,
  });

  assert.ok(prompt.includes("Standar Format Deterministik Lintas AI"));
  assert.ok(prompt.includes("5 soal Pilihan Ganda & 5 soal Isian Singkat"));
  assert.ok(!/\bPG\b/.test(prompt), "Prompt tidak boleh memakai singkatan PG");
  assert.ok(prompt.includes("15 baris kosong bernomor 1–15"));
  assert.ok(prompt.includes("Ilustrasi & Visual Pembelajaran"));
  assert.ok(prompt.includes("12,0 cm × 6,75 cm"));
  assert.ok(prompt.includes("WD_ROW_HEIGHT_RULE.EXACTLY"));
  assert.ok(prompt.includes("<w:picture/>"));
  assert.ok(prompt.includes("Prompt Gambar Siap Salin (Terpisah dari File `.docx`"));
  assert.ok(prompt.includes("SAMA PERSIS 1-ke-1"));
  assert.ok(prompt.includes("bebas 100%"));
  assert.ok(prompt.includes("GLOSARIUM & DAFTAR PUSTAKA — RANGKAIAN LISTRIK"));
  assert.ok(prompt.includes("BAHAN AJAR — RANGKAIAN LISTRIK"));
  assert.ok(prompt.includes("MEDIA PEMBELAJARAN — RANGKAIAN LISTRIK"));
  assert.ok(prompt.includes("Cek Verifikasi Mandiri"));

  const customSplitPrompt = buildAiPromptText({
    kind: "modul_ajar",
    style: "lengkap",
    subjectName: "Matematika",
    phase: "C",
    options: DEFAULT_AI_PROMPT_OPTIONS,
    modulConfig: {
      templateFormat: "pembelajaran_mendalam_baku",
      lkmQuestionCount: 15,
      pgQuestionCount: 10,
      isianQuestionCount: 5,
      questionType: "pg_dan_isian",
      includeKisiKisiSoal: true,
      includeLkpd: true,
    },
    tpItem: {
      id: "tp2",
      tp_code: "TP 5.2",
      material_scope: "Pecahan",
      description: "Menjumlahkan pecahan berpenyebut berbeda.",
      jp_allocation: 2,
      target_semester: 1,
    } as AtpTpItem,
  });
  assert.ok(customSplitPrompt.includes("10 soal Pilihan Ganda & 5 soal Isian Singkat"));
  assert.ok(customSplitPrompt.includes("No. 1–10 Pilihan Ganda, No. 11–15 Isian Singkat"));
  assert.ok(customSplitPrompt.includes("1 LKM tunggal yang menyatu"));
  assert.ok(customSplitPrompt.includes("Bagian A. Pilihan Ganda (No. 1–10)"));
  assert.ok(customSplitPrompt.includes("Bagian B. Isian Singkat (No. 11–15)"));
  assert.ok(prompt.includes("`10%` spacer kosong | `36%` rata kiri | `18%` jarak tengah kosong | `36%` rata kiri"));

  const ringkasPrompt = buildAiPromptText({
    kind: "modul_ajar",
    style: "ringkas",
    subjectName: "Bahasa Indonesia",
    phase: "C",
    options: DEFAULT_AI_PROMPT_OPTIONS,
    modulConfig: {
      templateFormat: "modul_ringkas",
      lkmQuestionCount: 10,
      pgQuestionCount: 5,
      isianQuestionCount: 5,
      questionType: "pg_dan_isian",
      includeMaterial: true,
      includeKisiKisiSoal: true,
      includeLkpd: true,
      includeAssessmentRubric: true,
      includeGlossary: true,
    },
    tpItem: {
      id: "tp3",
      tp_code: "TP 5.3",
      material_scope: "Teks Eksposisi",
      description: "Menemukan gagasan pokok pada paragraf.",
      jp_allocation: 2,
      target_semester: 1,
    } as AtpTpItem,
  });
  assert.ok(ringkasPrompt.startsWith("Buatkan file Microsoft Word (.docx)"));
  assert.ok(ringkasPrompt.includes("## 3. Batasan Wajib (Guardrails)"));
  assert.ok(ringkasPrompt.includes("Modul Ajar Ringkas Standar"));
  assert.ok(ringkasPrompt.includes("Header kosong bersih"));
  assert.ok(ringkasPrompt.includes("NIP. "));
  assert.ok(!ringkasPrompt.includes("Kop sekolah ("), "Modul Ajar Ringkas tidak boleh memuat Kop sekolah");
  assert.ok(ringkasPrompt.includes("Tabel Identitas (tanpa baris header, 3 kolom lebar tetap"));
  assert.ok(ringkasPrompt.includes("Tabel Interval KKTP"));
  assert.ok(ringkasPrompt.includes("`Memahami`: 4–5 langkah bernomor"));
  assert.ok(ringkasPrompt.includes("`10%` spacer kosong | `36%` rata kiri | `18%` jarak tengah kosong | `36%` rata kiri"));

  const tnrPrompt = buildAiPromptText({
    kind: "modul_ajar",
    style: "lengkap",
    subjectName: "PPKn",
    phase: "C",
    options: DEFAULT_AI_PROMPT_OPTIONS,
    wordOutput: {
      paperSize: "A4",
      orientation: "portrait",
      fontChoice: "Times New Roman 12 pt",
      marginChoice: "Standar (2 cm)",
    },
    modulConfig: {
      templateFormat: "pembelajaran_mendalam_baku",
      includeMaterial: true,
      includeMaterialImages: true,
    },
    tpItem: {
      id: "tp4",
      tp_code: "TP 5.4",
      material_scope: "Nilai Pancasila",
      description: "Menerapkan nilai gotong royong di sekolah.",
      jp_allocation: 2,
      target_semester: 1,
    } as AtpTpItem,
  });
  assert.ok(tnrPrompt.includes("Times New Roman"));
  assert.ok(tnrPrompt.includes("Isi `12 pt`"));
  assert.ok(!tnrPrompt.includes("10–11 pt"), "Tidak boleh kontradiksi dengan Times New Roman 12 pt");
  assert.ok(tnrPrompt.includes("17,0 cm"));
  assert.ok(tnrPrompt.includes("w:numPr"));
  assert.ok(tnrPrompt.includes("In Line with Text"));
  assert.ok(tnrPrompt.includes("PAGE"));
  assert.ok(tnrPrompt.includes("NUMPAGES"));
  assert.ok(tnrPrompt.includes("page_break_before=True"));

  const compactPrintPrompt = buildAiPromptText({
    kind: "modul_ajar",
    style: "lengkap",
    subjectName: "IPAS",
    phase: "C",
    options: DEFAULT_AI_PROMPT_OPTIONS,
    modulConfig: {
      templateFormat: "pembelajaran_mendalam_baku",
      includeMaterial: true,
      includeKisiKisiSoal: true,
      includeLkpd: true,
      includeReflection: true,
      includeAssessmentRubric: true,
      includeDifferentiation: true,
      includeGlossary: true,
      includeStudentNames: false,
      blankAssessmentRows: 13,
    },
    tpItem: {
      id: "tp5",
      tp_code: "TP 5.5",
      material_scope: "Rantai Makanan",
      description: "Menjelaskan hubungan antarmakhluk hidup.",
      jp_allocation: 2,
      target_semester: 1,
    } as AtpTpItem,
  });
  assert.ok(compactPrintPrompt.includes("SIAP FOTOKOPI, TANPA KUNCI JAWABAN"));
  assert.ok(compactPrintPrompt.includes("Urutan Halaman Dokumen (WAJIB Persis"));
  assert.ok(compactPrintPrompt.includes("akhir halaman Bahan Ajar"));
  assert.ok(compactPrintPrompt.includes("tepat di bawah Kunci Jawaban"));
  assert.ok(compactPrintPrompt.includes("gabung Asesmen Formatif & Rubrik"));
  assert.ok(compactPrintPrompt.includes("di bawah Format Asesmen Sumatif"));

  // Pastikan urutan posisi lampiran aktual 100% konsisten: Bahan Ajar -> Media -> LKM -> Refleksi -> Kisi-Kisi -> Kunci -> Diagnostik -> Sumatif
  const idxBahan = compactPrintPrompt.indexOf("BAHAN AJAR — RANTAI MAKANAN");
  const idxMedia = compactPrintPrompt.indexOf("MEDIA PEMBELAJARAN — RANTAI MAKANAN");
  const idxLkm = compactPrintPrompt.indexOf("LKM (LEMBAR KERJA MURID");
  const idxRefl = compactPrintPrompt.indexOf("LEMBAR REFLEKSI (SIAP FOTOKOPI");
  const idxKisi = compactPrintPrompt.indexOf("KISI-KISI SOAL (ARSIP PEGANGAN GURU)");
  const idxKunci = compactPrintPrompt.indexOf("KUNCI JAWABAN — RANTAI MAKANAN");
  const idxDiag = compactPrintPrompt.indexOf("FORMAT ASESMEN DIAGNOSTIK (AWAL)");
  const idxSum = compactPrintPrompt.indexOf("FORMAT ASESMEN SUMATIF (AKHIR)");
  assert.ok(
    idxBahan > 0 &&
      idxBahan < idxMedia &&
      idxMedia < idxLkm &&
      idxLkm < idxRefl &&
      idxRefl < idxKisi &&
      idxKisi < idxKunci &&
      idxKunci < idxDiag &&
      idxDiag < idxSum,
    "Urutan aktual lampiran harus selalu konsisten"
  );

  const kisiPrompt = buildAiPromptText({
    kind: "kisi_soal",
    style: "lengkap",
    subjectName: "Matematika",
    phase: "C",
    pgCount: 10,
    essayCount: 5,
    options: DEFAULT_AI_PROMPT_OPTIONS,
    wordOutput: {
      paperSize: "A4",
      orientation: "portrait",
      fontChoice: "Times New Roman 12 pt",
      marginChoice: "Standar (2 cm)",
    },
  });
  assert.ok(kisiPrompt.includes("w:numPr"));
  assert.ok(kisiPrompt.includes("PAGE"));
  assert.ok(kisiPrompt.includes("NUMPAGES"));
  assert.ok(kisiPrompt.includes("17,0 cm"));
  assert.ok(kisiPrompt.includes("Anti-tanda-tangan-yatim"));
  assert.ok(kisiPrompt.includes('kiri "Sumatif Akhir Semester (SAS) — Matematika"'));
  assert.ok(!kisiPrompt.includes('kiri "Modul Ajar — Matematika"'));
  assert.ok(tnrPrompt.includes("Anti-tanda-tangan-yatim"));

  const kktpPrompt = buildAiPromptText({
    kind: "rubrik_kktp",
    style: "lengkap",
    subjectName: "IPAS",
    phase: "C",
    options: DEFAULT_AI_PROMPT_OPTIONS,
    wordOutput: {
      paperSize: "A4",
      orientation: "portrait",
      fontChoice: "Arial 11 pt",
      marginChoice: "Standar (2 cm)",
    },
  });
  assert.ok(kktpPrompt.includes("## 4. Target File Output Microsoft Word"));
  assert.ok(kktpPrompt.includes("17,0 cm"));
  assert.ok(kktpPrompt.includes("PAGE"));
  assert.ok(kktpPrompt.includes("NUMPAGES"));
  assert.ok(kktpPrompt.includes('kiri "Rubrik KKTP — IPAS"'));
  assert.ok(kktpPrompt.includes("garis tipis atas 0.5 pt #888888"));
});

test("effectiveWeeks: loads schoolId-scoped JP overrides from storage when omitted", () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    },
  };
  try {
    store.set(
      "wandrone.assessment_jp.sch-test",
      JSON.stringify({ SLS: 3, STS: 4, SAS: 4, TKA: 2 })
    );
    const plan = buildSemesterAssessmentPlan({
      semester: 1,
      schoolId: "sch-test",
    });
    assert.equal(plan.counts.stsJp, 4);
    assert.equal(plan.counts.sasJp, 4);
    assert.equal(plan.counts.slsJp, 12); // 4 bulan x 3 JP
  } finally {
    if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = prevWindow;
  }
});
