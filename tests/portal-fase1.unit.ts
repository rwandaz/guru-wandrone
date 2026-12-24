import test from "node:test";
import assert from "node:assert/strict";

// Install minimal browser globals BEFORE importing modules that touch window/sessionStorage
function setupOfflineEnvironment(initialBundleTables: Record<string, Record<string, unknown>[]>) {
  const storageMap = new Map<string, string>();
  const localMap = new Map<string, string>();

  const makeStorage = (m: Map<string, string>) => ({
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      m.set(k, String(v));
    },
    removeItem: (k: string) => {
      m.delete(k);
    },
    clear: () => m.clear(),
  });

  (globalThis as Record<string, unknown>).sessionStorage = makeStorage(storageMap);
  (globalThis as Record<string, unknown>).window = {
    __ERAPORT_OFFLINE__: true,
    __ERAPORT_OFFLINE_API__: "http://offline.local/api/offline",
    location: { pathname: "/offline", search: "", hash: "" },
    history: { replaceState: () => {} },
    localStorage: makeStorage(localMap),
  };

  const account = {
    school_id: "school-1",
    school_name: "SDN 01 WanDrone",
    education_level_code: "SD",
    user_id: "user-1",
    email: "guru@eraport.wandrone.web.id",
    username: "guru01",
    full_name: "Budi Santoso, S.Pd.",
    nip: "198501012010011001",
    role: "user",
  };

  (globalThis as Record<string, unknown>).fetch = async (input: string | URL) => {
    const url = String(input);
    if (url.endsWith("/status")) {
      return new Response(
        JSON.stringify({
          available: true,
          file_name: "test-backup.db",
          exported_at: "2026-12-24T00:00:00Z",
          accounts: [account],
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    if (url.includes("/bundle")) {
      return new Response(
        JSON.stringify({
          meta: {
            file_name: "test-backup.db",
            exported_at: "2026-12-24T00:00:00Z",
            app_version: "0.2.5",
            schema_version: 26,
          },
          tables: initialBundleTables,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ error: "Not Found" }), { status: 404 });
  };
}

const seedTables = {
  schools: [
    {
      id: "school-1",
      name: "SDN 01 WanDrone",
      education_level_code: "SD",
      address: "Jl. Pendidikan No. 1",
      city: "Palembang",
      province: "Sumatera Selatan",
      is_active: true,
    },
  ],
  users: [
    {
      id: "user-1",
      email: "guru@eraport.wandrone.web.id",
      username: "guru01",
      full_name: "Budi Santoso, S.Pd.",
      nip: "198501012010011001",
      role: "user",
      is_active: true,
      enabled_features: {},
    },
  ],
  school_memberships: [
    {
      id: "mem-1",
      user_id: "user-1",
      school_id: "school-1",
      role: "user",
      is_active: true,
    },
  ],
  academic_years: [
    {
      id: "year-open",
      school_id: "school-1",
      year_label: "2026/2027",
      semester: 1,
      start_date: null,
      end_date: null,
      final_report_date: "2026-12-19",
      is_active: true,
      is_midterm_locked: false,
      is_final_locked: false,
    },
    {
      id: "year-locked",
      school_id: "school-1",
      year_label: "2025/2026",
      semester: 2,
      start_date: "2026-01-01",
      end_date: "2026-06-30",
      final_report_date: "2026-06-20",
      is_active: false,
      is_midterm_locked: true,
      is_final_locked: true,
    },
  ],
  class_groups: [
    {
      id: "class-1",
      school_id: "school-1",
      academic_year_id: "year-open",
      name: "IV-A",
      grade_level_id: 4,
      homeroom_teacher_name: "Budi Santoso, S.Pd.",
      homeroom_teacher_nip: "198501012010011001",
    },
  ],
  students: [
    { id: "stu-1", school_id: "school-1", nis: "1001", nisn: "001", full_name: "Andi Pratama", status: "AKTIF" },
    { id: "stu-2", school_id: "school-1", nis: "1002", nisn: "002", full_name: "Bunga Citra", status: "AKTIF" },
    { id: "stu-3", school_id: "school-1", nis: "1003", nisn: "003", full_name: "Cahyo Nugroho", status: "AKTIF" },
  ],
  student_enrollments: [
    {
      id: "enr-1",
      school_id: "school-1",
      academic_year_id: "year-open",
      class_group_id: "class-1",
      student_id: "stu-1",
      attendance_number: 1,
    },
    {
      id: "enr-2",
      school_id: "school-1",
      academic_year_id: "year-open",
      class_group_id: "class-1",
      student_id: "stu-2",
      attendance_number: 2,
    },
    {
      id: "enr-3",
      school_id: "school-1",
      academic_year_id: "year-open",
      class_group_id: "class-1",
      student_id: "stu-3",
      attendance_number: 3,
    },
  ],
  student_attendance: [
    {
      id: "att-old-1",
      school_id: "school-1",
      student_enrollment_id: "enr-1",
      period_type: "AKHIR_SEMESTER",
      sick_days: 5,
      permission_days: 2,
      absent_days: 1,
    },
    {
      id: "att-old-3",
      school_id: "school-1",
      student_enrollment_id: "enr-3",
      period_type: "AKHIR_SEMESTER",
      sick_days: 4,
      permission_days: 1,
      absent_days: 0,
    },
  ],
  homeroom_notes: [
    {
      id: "note-1",
      school_id: "school-1",
      student_enrollment_id: "enr-1",
      period_type: "AKHIR_SEMESTER",
      teacher_note: "Pertahankan prestasi belajarmu.",
      promotion_status: "NAIK",
    },
  ],
  academic_calendar_events: [],
  daily_attendance_entries: [],
};

setupOfflineEnvironment(seedTables);

const cal = await import("../src/utils/academicCalendar");
const { createOfflineSupabaseClient } = await import("../src/api/offlineSupabaseShim");
const portalApi = await import("../src/api/learningPortalApi");
const filenames = await import("../src/utils/downloadFilename");
const portalExport = await import("../src/utils/portalExport");
const ExcelJS = (await import("exceljs")).default;

test("academicCalendar: semester date ranges & month clamping", () => {
  const smt1 = cal.getDefaultSemesterDateRange({
    year_label: "2026/2027",
    semester: 1,
    start_date: null,
    end_date: null,
  });
  assert.equal(smt1.startDate, "2026-07-01");
  assert.equal(smt1.endDate, "2026-12-31");
  assert.equal(smt1.months.length, 6);
  assert.deepEqual(
    smt1.months.map((m) => m.month),
    [7, 8, 9, 10, 11, 12]
  );

  const smt2 = cal.getDefaultSemesterDateRange({
    year_label: "2026/2027",
    semester: 2,
    start_date: null,
    end_date: null,
  });
  assert.equal(smt2.startDate, "2027-01-01");
  assert.equal(smt2.endDate, "2027-06-30");
  assert.equal(smt2.months.length, 6);

  const explicit = cal.getDefaultSemesterDateRange({
    year_label: "2026/2027",
    semester: 1,
    start_date: "2026-07-13",
    end_date: "2026-12-20",
  });
  assert.equal(explicit.startDate, "2026-07-13");
  assert.equal(explicit.endDate, "2026-12-20");

  // Clamping: before, inside, after
  const yearObj = { year_label: "2026/2027", semester: 1, start_date: null, end_date: null };
  assert.deepEqual(cal.getDefaultMonthForAcademicYear(yearObj, new Date(2026, 2, 15)), {
    year: 2026,
    month: 7,
  });
  assert.deepEqual(cal.getDefaultMonthForAcademicYear(yearObj, new Date(2026, 9, 10)), {
    year: 2026,
    month: 10,
  });
  assert.deepEqual(cal.getDefaultMonthForAcademicYear(yearObj, new Date(2027, 1, 5)), {
    year: 2026,
    month: 12,
  });
});

test("academicCalendar: sensible default events for Ganjil & Genap", () => {
  const ganjil = cal.generateSensibleDefaultCalendarEvents({
    id: "y1",
    school_id: "s1",
    year_label: "2026/2027",
    semester: 1,
    final_report_date: "2026-12-19",
    is_active: true,
    is_midterm_locked: false,
    is_final_locked: false,
  });
  assert.ok(ganjil.some((e) => e.event_date === "2026-08-17" && !e.is_effective_day));
  assert.ok(ganjil.some((e) => e.event_date === "2026-12-19" && e.event_type === "PEMBAGIAN_RAPOR"));
  assert.ok(ganjil.some((e) => e.event_type === "LIBUR_SEMESTER"));

  const genap = cal.generateSensibleDefaultCalendarEvents({
    id: "y2",
    school_id: "s1",
    year_label: "2026/2027",
    semester: 2,
    final_report_date: "2027-06-19",
    is_active: true,
    is_midterm_locked: false,
    is_final_locked: false,
  });
  assert.ok(genap.some((e) => e.event_date === "2027-01-01" && !e.is_effective_day));
  assert.ok(genap.some((e) => e.event_date === "2027-05-01" && !e.is_effective_day));
  assert.ok(genap.some((e) => e.event_date === "2027-06-01" && !e.is_effective_day));
});

test("academicCalendar: 5-day vs 6-day week, range expansion & overlap precedence", () => {
  // Week of Mon 2026-08-03 .. Sun 2026-08-09
  const events = [
    {
      id: "ev-libur-range",
      school_id: "s1",
      academic_year_id: "y1",
      event_date: "2026-08-05",
      end_date: "2026-08-06", // Wed & Thu blocked
      title: "Cuti Bersama",
      event_type: "CUTI_BERSAMA" as const,
      is_effective_day: false,
    },
    {
      id: "ev-hek-overlap",
      school_id: "s1",
      academic_year_id: "y1",
      event_date: "2026-08-06", // overlaps non-effective Thu -> holiday MUST win
      end_date: null,
      title: "Kegiatan Khusus",
      event_type: "HARI_EFEKTIF_KHUSUS" as const,
      is_effective_day: true,
    },
    {
      id: "ev-hek-saturday",
      school_id: "s1",
      academic_year_id: "y1",
      event_date: "2026-08-08", // Saturday -> effective even in 5-day mode
      end_date: null,
      title: "Sabtu Ceria Efektif",
      event_type: "HARI_EFEKTIF_KHUSUS" as const,
      is_effective_day: true,
    },
  ];

  // Precedence check on overlapping day 2026-08-06
  const overlapDay = cal.resolveCalendarDateStatus("2026-08-06", events, 5);
  assert.equal(overlapDay.isEffective, false);
  assert.equal(overlapDay.isHoliday, true);

  // HARI_EFEKTIF_KHUSUS on Saturday without holiday
  const specialSat = cal.resolveCalendarDateStatus("2026-08-08", events, 5);
  assert.equal(specialSat.isEffective, true);
  assert.equal(specialSat.isWeekend, false);

  // 5-day summary Mon-Sun (7 days): Mon, Tue, Fri, + Sat(HEK) = 4 effective; Wed, Thu = 2 holiday; Sun = 1 weekend
  const sum5 = cal.computeCalendarDaySummary({
    startDate: "2026-08-03",
    endDate: "2026-08-09",
    events,
    schoolDaysPerWeek: 5,
  });
  assert.equal(sum5.totalCalendarDays, 7);
  assert.equal(sum5.effectiveDays, 4);
  assert.equal(sum5.holidayDays, 2);
  assert.equal(sum5.weekendDays, 1);

  // 6-day mode on a plain week Mon 2026-08-10 .. Sun 2026-08-16 (no events): 6 effective, 1 weekend
  const sum6 = cal.computeCalendarDaySummary({
    startDate: "2026-08-10",
    endDate: "2026-08-16",
    events: [],
    schoolDaysPerWeek: 6,
  });
  assert.equal(sum6.effectiveDays, 6);
  assert.equal(sum6.weekendDays, 1);
  assert.equal(sum6.effectiveWeeks, 1);
});

test("offlineSupabaseShim: null-safe gte/lte and upsert onConflict + ignoreDuplicates", async () => {
  const sb = createOfflineSupabaseClient();

  // Upsert by composite key without id
  const first = await sb
    .from("daily_attendance_entries")
    .upsert(
      [
        {
          school_id: "school-1",
          academic_year_id: "year-open",
          class_group_id: "class-1",
          student_enrollment_id: "enr-1",
          attendance_date: "2026-08-10",
          status: "S",
          note: "Demam",
        },
        {
          school_id: "school-1",
          academic_year_id: "year-open",
          class_group_id: "class-1",
          student_enrollment_id: "enr-1",
          attendance_date: null, // null date to verify gte/lte null safety
          status: "H",
        },
      ],
      { onConflict: "student_enrollment_id,attendance_date" }
    )
    .select("*");
  assert.equal(first.error, null);
  assert.equal((first.data as unknown[]).length, 2);

  // ignoreDuplicates: true must NOT overwrite existing row
  await sb
    .from("daily_attendance_entries")
    .upsert(
      [
        {
          school_id: "school-1",
          academic_year_id: "year-open",
          class_group_id: "class-1",
          student_enrollment_id: "enr-1",
          attendance_date: "2026-08-10",
          status: "H",
          note: "ShouldBeIgnored",
        },
      ],
      { onConflict: "student_enrollment_id,attendance_date", ignoreDuplicates: true }
    );

  // Range filter must exclude null attendance_date and preserve status "S"
  const rangeRes = await sb
    .from("daily_attendance_entries")
    .select("*")
    .eq("student_enrollment_id", "enr-1")
    .gte("attendance_date", "2026-08-01")
    .lte("attendance_date", "2026-08-31");
  assert.equal(rangeRes.error, null);
  const rows = rangeRes.data as Array<{ status: string; note: string }>;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, "S");
  assert.equal(rows[0].note, "Demam");

  // Clean up test rows from shared offline tables
  await sb.from("daily_attendance_entries").delete().eq("student_enrollment_id", "enr-1");
});

test("learningPortalApi: empty UUID guards short-circuit without errors", async () => {
  const home = await portalApi.getPortalHomeSummary({
    academicYearId: "",
    activeClass: null,
    activeYear: null,
  });
  assert.equal(home.studentCount, 0);
  assert.equal(home.schemaStatus.ready, true);

  const calList = await portalApi.listAcademicCalendarEvents("");
  assert.deepEqual(calList.events, []);

  const attList = await portalApi.listDailyAttendanceByDate({
    academicYearId: "",
    classGroupId: "",
    date: "2026-08-10",
  });
  assert.deepEqual(attList.rows, []);

  const recap = await portalApi.getMonthlyAttendanceRecap({
    academicYearId: "",
    classGroupId: "class-1",
    year: 2026,
    month: 8,
  });
  assert.deepEqual(recap.rows, []);

  const diff = await portalApi.computeAttendanceSyncDiff({
    academicYearId: "year-open",
    classGroupId: "",
  });
  assert.deepEqual(diff.diffs, []);
});

test("learningPortalApi: rejects mutations when semester is final-locked", async () => {
  const lockedYear = seedTables.academic_years[1];
  await assert.rejects(
    () =>
      portalApi.upsertAcademicCalendarEvent({
        academic_year_id: "year-locked",
        event_date: "2026-02-10",
        title: "Kegiatan Terkunci",
        event_type: "KEGIATAN_SEKOLAH",
        is_effective_day: true,
      }),
    /TERKUNCI/i
  );

  await assert.rejects(
    () => portalApi.seedDefaultAcademicCalendar(lockedYear),
    /TERKUNCI/i
  );

  await assert.rejects(
    () =>
      portalApi.bulkImportAcademicCalendarEvents("year-locked", [
        {
          academic_year_id: "year-locked",
          event_date: "2026-02-11",
          title: "Impor Terkunci",
          event_type: "KEGIATAN_SEKOLAH",
          is_effective_day: true,
        },
      ]),
    /TERKUNCI/i
  );

  await assert.rejects(
    () => portalApi.deleteAcademicCalendarEvent("ev-1", "year-locked"),
    /TERKUNCI/i
  );

  await assert.rejects(
    () =>
      portalApi.saveDailyAttendanceBatch({
        academicYearId: "year-locked",
        classGroupId: "class-1",
        date: "2026-02-10",
        entries: [{ student_enrollment_id: "enr-1", status: "H" }],
      }),
    /TERKUNCI/i
  );

  await assert.rejects(
    () =>
      portalApi.applyAttendanceSyncToErapor({
        academicYearId: "year-locked",
        classGroupId: "class-1",
        diffs: [
          {
            student_enrollment_id: "enr-1",
            student_name: "Andi",
            daily_h: 10,
            daily_t: 0,
            daily_s: 1,
            daily_i: 0,
            daily_a: 0,
            current_s: 0,
            current_i: 0,
            current_a: 0,
            has_diff: true,
            recorded_days_count: 11,
          },
        ],
        selectedEnrollmentIds: ["enr-1"],
      }),
    /TERKUNCI/i
  );
});

test("learningPortalApi: attendance batch, monthly recap, H/T vs S/I/A diff, and zero-overwrite safeguard", async () => {
  // Save 2 days for Andi (enr-1: S, T), Bunga (enr-2: I, H), none for Cahyo (enr-3)
  await portalApi.saveDailyAttendanceBatch({
    academicYearId: "year-open",
    classGroupId: "class-1",
    date: "2026-08-10",
    entries: [
      { student_enrollment_id: "enr-1", status: "S", note: "Flu" },
      { student_enrollment_id: "enr-2", status: "I", note: "Acara keluarga" },
    ],
  });
  await portalApi.saveDailyAttendanceBatch({
    academicYearId: "year-open",
    classGroupId: "class-1",
    date: "2026-08-11",
    entries: [
      { student_enrollment_id: "enr-1", status: "T", note: "Terlambat 10m" },
      { student_enrollment_id: "enr-2", status: "A" },
    ],
  });

  const recap = await portalApi.getMonthlyAttendanceRecap({
    academicYearId: "year-open",
    classGroupId: "class-1",
    year: 2026,
    month: 8,
  });
  const andiRecap = recap.rows.find((r) => r.student_enrollment_id === "enr-1")!;
  assert.equal(andiRecap.total_s, 1);
  assert.equal(andiRecap.total_t, 1);
  assert.equal(andiRecap.total_i, 0);
  assert.equal(andiRecap.total_a, 0);
  assert.equal(andiRecap.attendance_percent, 50); // T counts as present (1 of 2 days)

  const diffRes = await portalApi.computeAttendanceSyncDiff({
    academicYearId: "year-open",
    classGroupId: "class-1",
  });
  assert.equal(diffRes.totalDailyEntries, 4);

  const andiDiff = diffRes.diffs.find((d) => d.student_enrollment_id === "enr-1")!;
  const bungaDiff = diffRes.diffs.find((d) => d.student_enrollment_id === "enr-2")!;
  const cahyoDiff = diffRes.diffs.find((d) => d.student_enrollment_id === "enr-3")!;

  // H & T do NOT increment S/I/A
  assert.equal(andiDiff.daily_t, 1);
  assert.equal(andiDiff.daily_s, 1);
  assert.equal(andiDiff.daily_i, 0);
  assert.equal(andiDiff.daily_a, 0);
  assert.equal(andiDiff.current_s, 5);
  assert.equal(andiDiff.has_diff, true);

  assert.equal(bungaDiff.daily_i, 1);
  assert.equal(bungaDiff.daily_a, 1);
  assert.equal(bungaDiff.has_diff, true);

  assert.equal(cahyoDiff.recorded_days_count, 0);
  assert.equal(cahyoDiff.current_s, 4);

  // Zero-overwrite safeguard 1: empty selectedEnrollmentIds returns 0 and mutates nothing
  const noopApply = await portalApi.applyAttendanceSyncToErapor({
    academicYearId: "year-open",
    classGroupId: "class-1",
    diffs: diffRes.diffs,
    selectedEnrollmentIds: [],
  });
  assert.equal(noopApply.updatedCount, 0);

  // Zero-overwrite safeguard 2: omitting selectedEnrollmentIds skips Cahyo (recorded_days_count === 0)
  const applyRes = await portalApi.applyAttendanceSyncToErapor({
    academicYearId: "year-open",
    classGroupId: "class-1",
    diffs: diffRes.diffs,
  });
  assert.equal(applyRes.updatedCount, 2);

  // Verify Cahyo's manual S=4 was NOT overwritten with 0, and Andi's homeroom_note is preserved
  const sb = createOfflineSupabaseClient();
  const cahyoAtt = await sb
    .from("student_attendance")
    .select("*")
    .eq("student_enrollment_id", "enr-3")
    .single();
  assert.equal((cahyoAtt.data as { sick_days: number }).sick_days, 4);

  const andiAtt = await sb
    .from("student_attendance")
    .select("*")
    .eq("student_enrollment_id", "enr-1")
    .single();
  assert.equal((andiAtt.data as { sick_days: number }).sick_days, 1);

  const andiNote = await sb
    .from("homeroom_notes")
    .select("*")
    .eq("student_enrollment_id", "enr-1")
    .single();
  assert.equal((andiNote.data as { teacher_note: string }).teacher_note, "Pertahankan prestasi belajarmu.");
});

test("downloadFilename (M2): all 5 Fase 1 filename builders return OS-safe formatted names", () => {
  const yr = { year_label: "2026/2027", semester: 1 };
  assert.equal(
    filenames.buildKalenderPendidikanPdfFileName({ className: "IV-A", academicYear: yr }),
    "Kalender_Pendidikan_Kelas_IV-A_Smt_1_2026-2027.pdf"
  );
  assert.equal(
    filenames.buildKalenderPendidikanExcelFileName({ className: "IV-A", academicYear: yr }),
    "Kalender_Pendidikan_Kelas_IV-A_Smt_1_2026-2027.xlsx"
  );
  assert.equal(
    filenames.buildTemplateKalenderExcelFileName(),
    "Template_Import_Kalender_Pendidikan.xlsx"
  );
  assert.equal(
    filenames.buildRekapAbsensiBulananPdfFileName({
      className: "IV-A",
      monthLabel: "Agustus 2026",
      academicYear: yr,
    }),
    "Rekap_Absensi_Bulanan_Agustus_2026_Kelas_IV-A_Smt_1_2026-2027.pdf"
  );
  assert.equal(
    filenames.buildRekapAbsensiBulananExcelFileName({
      className: "IV/A:B",
      monthLabel: "Agustus 2026",
      academicYear: yr,
    }),
    "Rekap_Absensi_Bulanan_Agustus_2026_Kelas_IV-A-B_Smt_1_2026-2027.xlsx"
  );
});

test("portalExport (M2): calendar Excel export, template export, and import parser roundtrip", async () => {
  const school = {
    id: "school-1",
    name: "SDN 01 WanDrone",
    education_level_code: "SD",
    address: "Jl. Pendidikan No. 1",
    city: "Palembang",
    province: "Sumatera Selatan",
    principal_name: "Dra. Siti Aminah",
    principal_nip: "197001011995012001",
    is_active: true,
  };
  const year = seedTables.academic_years[0];
  const cls = {
    id: "class-1",
    school_id: "school-1",
    academic_year_id: "year-open",
    name: "IV-A",
    grade_level_id: 4,
    phase_code: "B",
    homeroom_teacher_name: "Budi Santoso, S.Pd.",
    homeroom_teacher_nip: "198501012010011001",
  };
  const events = [
    {
      id: "ev-1",
      school_id: "school-1",
      academic_year_id: "year-open",
      event_date: "2026-08-17",
      end_date: null,
      title: "Hari Kemerdekaan RI (17 Agustus)",
      event_type: "LIBUR_NASIONAL" as const,
      is_effective_day: false,
      notes: "HUT RI",
    },
  ];

  // 1. Calendar Excel export (with events & empty events fallback)
  const calBuf = await portalExport.buildKalenderPendidikanExcelBuffer({
    school,
    activeYear: year,
    activeClass: cls,
    events,
    schoolDaysPerWeek: 5,
    printDate: "2026-12-19",
  });
  const wbCal = new ExcelJS.Workbook();
  await wbCal.xlsx.load(calBuf);
  assert.ok(wbCal.getWorksheet("Agenda Kalender"));
  assert.ok(wbCal.getWorksheet("Rekap Bulanan"));

  const emptyBuf = await portalExport.buildKalenderPendidikanExcelBuffer({
    school,
    activeYear: year,
    activeClass: cls,
    events: [],
  });
  const wbEmpty = new ExcelJS.Workbook();
  await wbEmpty.xlsx.load(emptyBuf);
  const wsEmpty = wbEmpty.getWorksheet("Agenda Kalender")!;
  const sheetText = wsEmpty.getSheetValues().flat().filter(Boolean).join(" ");
  assert.match(sheetText, /Belum ada agenda/i);

  // 2. Template export + roundtrip parse
  const tplBuf = await portalExport.buildKalenderTemplateExcelBuffer();
  const wbTpl = new ExcelJS.Workbook();
  await wbTpl.xlsx.load(tplBuf);
  assert.ok(wbTpl.getWorksheet("Template Kalender"));
  assert.ok(wbTpl.getWorksheet("Panduan Pengisian"));

  const tplFile = new File([tplBuf], "Template_Import_Kalender_Pendidikan.xlsx");
  const parsedTpl = await portalExport.parseKalenderImportExcel(tplFile, []);
  assert.equal(parsedTpl.rows.length, 2);
  assert.ok(parsedTpl.rows.every((r) => r.status === "new"));

  // 3. Custom Excel workbook testing UTC Date, formula { result }, richText, duplicate, and errors
  const wbCustom = new ExcelJS.Workbook();
  const wsCustom = wbCustom.addWorksheet("Template Kalender");
  wsCustom.addRow(["Header Banner"]);
  wsCustom.addRow(["Subheader"]);
  wsCustom.addRow([
    "Tanggal Mulai (YYYY-MM-DD)",
    "Tanggal Selesai (Opsional)",
    "Nama Kegiatan / Hari Libur",
    "Jenis",
    "Hari Efektif (YA/TIDAK)",
    "Keterangan",
  ]);
  // Row 4: Duplicate of existing event using UTC Date instance (must not shift day!)
  wsCustom.addRow([
    new Date(Date.UTC(2026, 7, 17, 0, 0, 0)),
    "",
    "Hari Kemerdekaan RI (17 Agustus)",
    "LIBUR_NASIONAL",
    "TIDAK",
    "Duplikat dari DB",
  ]);
  // Row 5: Formula result + richText cell -> valid "new"
  wsCustom.addRow([
    { formula: '"2026-09-01"', result: "2026-09-01" },
    "2026-09-02",
    { richText: [{ text: "Asesmen " }, { text: "Diagnostik" }] },
    "UJIAN_ASESMEN",
    "YA",
    "Valid formula + richText",
  ]);
  // Row 6: Error row (end_date earlier than start_date + unknown type)
  wsCustom.addRow([
    "2026-10-10",
    "2026-10-08",
    "Kegiatan Salah",
    "JENIS_NGACO",
    "MUNGKIN",
    "",
  ]);

  const customBuf = await wbCustom.xlsx.writeBuffer();
  const parsedCustom = await portalExport.parseKalenderImportExcel(
    new File([customBuf], "custom.xlsx"),
    events
  );
  assert.equal(parsedCustom.rows.length, 3);
  assert.equal(parsedCustom.rows[0].eventDate, "2026-08-17");
  assert.equal(parsedCustom.rows[0].status, "duplicate");

  assert.equal(parsedCustom.rows[1].eventDate, "2026-09-01");
  assert.equal(parsedCustom.rows[1].endDate, "2026-09-02");
  assert.equal(parsedCustom.rows[1].title, "Asesmen Diagnostik");
  assert.equal(parsedCustom.rows[1].status, "new");

  assert.equal(parsedCustom.rows[2].status, "error");
  assert.match(parsedCustom.rows[2].errorReason ?? "", /lebih awal|tidak dikenal|YA atau TIDAK/i);
});

test("portalExport (M2): monthly attendance Excel export produces valid 1..31 recap sheet", async () => {
  const school = {
    id: "school-1",
    name: "SDN 01 WanDrone",
    education_level_code: "SD",
    address: "Jl. Pendidikan No. 1",
    city: "Palembang",
    province: "Sumatera Selatan",
    principal_name: "Dra. Siti Aminah",
    principal_nip: "197001011995012001",
    is_active: true,
  };
  const cls = {
    id: "class-1",
    school_id: "school-1",
    academic_year_id: "year-open",
    name: "IV-A",
    grade_level_id: 4,
    phase_code: "B",
    homeroom_teacher_name: "Budi Santoso, S.Pd.",
    homeroom_teacher_nip: "198501012010011001",
  };
  const buf = await portalExport.buildRekapAbsensiBulananExcelBuffer({
    school,
    activeClass: cls,
    activeYear: seedTables.academic_years[0],
    year: 2026,
    month: 8,
    rows: [
      {
        student_enrollment_id: "enr-1",
        attendance_number: 1,
        nis: "1001",
        nisn: "001",
        student_name: "Andi Pratama",
        days: { 10: "S", 11: "T", 12: "H" },
        total_h: 1,
        total_s: 1,
        total_i: 0,
        total_a: 0,
        total_t: 1,
        effective_recorded_days: 3,
        attendance_percent: 66.7,
      },
    ],
    calendarEvents: [],
    schoolDaysPerWeek: 5,
    printDate: "2026-08-31",
  });
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const ws = wb.getWorksheet("Rekap Absensi Bulanan");
  assert.ok(ws);
  const text = ws.getSheetValues().flat().filter(Boolean).join(" ");
  assert.match(text, /Andi Pratama/);
  assert.match(text, /Agustus 2026/);
  assert.match(text, /Kepala Sekolah/);
});

test("regression: exported Agenda Kalender Excel roundtrips cleanly through parseKalenderImportExcel", async () => {
  const school = {
    id: "school-1",
    name: "SDN 01 WanDrone",
    education_level_code: "SD",
    address: "Jl. Pendidikan No. 1",
    city: "Palembang",
    province: "Sumatera Selatan",
    principal_name: "Dra. Siti Aminah",
    principal_nip: "197001011995012001",
    is_active: true,
  };
  const year = seedTables.academic_years[0];
  const cls = {
    id: "class-1",
    school_id: "school-1",
    academic_year_id: "year-open",
    name: "IV-A",
    grade_level_id: 4,
    phase_code: "B",
    homeroom_teacher_name: "Budi Santoso, S.Pd.",
    homeroom_teacher_nip: "198501012010011001",
  };
  const mixedEvents = [
    {
      id: "ev-non-eff",
      school_id: "school-1",
      academic_year_id: "year-open",
      event_date: "2026-08-17",
      end_date: null,
      title: "Hari Kemerdekaan RI (17 Agustus)",
      event_type: "LIBUR_NASIONAL" as const,
      is_effective_day: false,
      notes: "Libur Nasional",
    },
    {
      id: "ev-eff",
      school_id: "school-1",
      academic_year_id: "year-open",
      event_date: "2026-09-21",
      end_date: "2026-09-25",
      title: "Sumatif Tengah Semester (STS)",
      event_type: "UJIAN_ASESMEN" as const,
      is_effective_day: true,
      notes: "STS Ganjil",
    },
  ];

  // Exported Agenda Kalender with mixed effective & non-effective events + Mengetahui signature block
  const exportedBuf = await portalExport.buildKalenderPendidikanExcelBuffer({
    school,
    activeYear: year,
    activeClass: cls,
    events: mixedEvents,
    schoolDaysPerWeek: 5,
    printDate: "2026-12-19",
  });
  const parsedExported = await portalExport.parseKalenderImportExcel(
    new File([exportedBuf], "agenda-exported.xlsx"),
    []
  );
  assert.equal(parsedExported.rows.length, 2);
  assert.equal(parsedExported.rows[0].status, "new");
  assert.equal(parsedExported.rows[0].isEffectiveDay, false);
  assert.equal(parsedExported.rows[0].eventType, "LIBUR_NASIONAL");
  assert.equal(parsedExported.rows[1].status, "new");
  assert.equal(parsedExported.rows[1].isEffectiveDay, true);
  assert.equal(parsedExported.rows[1].endDate, "2026-09-25");

  // Empty Agenda Kalender export must skip placeholder & stop at Mengetahui signature footer (0 rows)
  const emptyExportedBuf = await portalExport.buildKalenderPendidikanExcelBuffer({
    school,
    activeYear: year,
    activeClass: cls,
    events: [],
  });
  const parsedEmpty = await portalExport.parseKalenderImportExcel(
    new File([emptyExportedBuf], "agenda-empty.xlsx"),
    []
  );
  assert.equal(parsedEmpty.rows.length, 0);
});

test("regression: calendar title > 160 chars is rejected in parseKalenderImportExcel and learningPortalApi", async () => {
  const title160 = "A".repeat(160);
  const title161 = "B".repeat(161);

  // 1. Excel import preview boundary (160 ok, 161 error)
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template Kalender");
  ws.addRow([
    "Tanggal Mulai (YYYY-MM-DD)",
    "Tanggal Selesai (Opsional)",
    "Nama Kegiatan / Hari Libur",
    "Jenis",
    "Hari Efektif (YA/TIDAK)",
    "Keterangan",
  ]);
  ws.addRow(["2026-10-01", "", title160, "KEGIATAN_SEKOLAH", "YA", "Batas aman"]);
  ws.addRow(["2026-10-02", "", title161, "KEGIATAN_SEKOLAH", "YA", "Melebihi batas"]);

  const buf = await wb.xlsx.writeBuffer();
  const parsed = await portalExport.parseKalenderImportExcel(
    new File([buf], "title-limit.xlsx"),
    []
  );
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.rows[0].status, "new");
  assert.equal(parsed.rows[1].status, "error");
  assert.match(parsed.rows[1].errorReason ?? "", /160 karakter/i);

  // 2. API write boundary on unlocked semester
  await assert.rejects(
    () =>
      portalApi.upsertAcademicCalendarEvent({
        academic_year_id: "year-open",
        event_date: "2026-10-02",
        title: title161,
        event_type: "KEGIATAN_SEKOLAH",
        is_effective_day: true,
      }),
    /160 karakter/i
  );

  await assert.rejects(
    () =>
      portalApi.bulkImportAcademicCalendarEvents("year-open", [
        {
          academic_year_id: "year-open",
          event_date: "2026-10-02",
          title: title161,
          event_type: "KEGIATAN_SEKOLAH",
          is_effective_day: true,
        },
      ]),
    /160 karakter/i
  );
});


