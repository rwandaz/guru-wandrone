import type {
  AcademicCalendarEvent,
  AcademicCalendarEventInput,
  AcademicYear,
  AttendanceSyncDiffRow,
  ClassGroup,
  DailyAttendanceStatus,
  DailyAttendanceStudentRow,
  MonthlyAttendanceStudentRecap,
  PortalHomeSummary,
  PortalSchemaStatus,
} from "../types";
import {
  computeCalendarDaySummary,
  computeMonthlyCalendarBreakdown,
  formatIsoDate,
  generateSensibleDefaultCalendarEvents,
  getDaysInMonth,
  getDefaultSemesterDateRange,
  getTodayIsoLocal,
  parseIsoDateParts,
  resolveCalendarDateStatus,
} from "../utils/academicCalendar";
import { getSupabase } from "./supabaseClient";
import { webApi } from "./webApi";

const PORTAL_MISSING_SCHEMA_WARNING =
  "Fitur kalender dan absensi harian sedang dalam mode baca terbatas sementara. Hubungi administrator sekolah bila kendala berlanjut.";

const PORTAL_WRITE_MISSING_SCHEMA_ERROR =
  "Penyimpanan kalender dan absensi harian sedang belum aktif di server. Silakan coba beberapa saat lagi atau hubungi administrator sekolah.";

function buildMissingSchemaStatus(missingTables: string[]): PortalSchemaStatus {
  return {
    ready: false,
    missingTables,
    warningMessage: PORTAL_MISSING_SCHEMA_WARNING,
  };
}

const READY_SCHEMA_STATUS: PortalSchemaStatus = {
  ready: true,
  missingTables: [],
  warningMessage: null,
};

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export function isMissingPortalSchemaError(err: unknown): boolean {
  if (!err || typeof err !== "object") {
    if (typeof err === "string") {
      const lower = err.toLowerCase();
      return (
        lower.includes("pgrst205") ||
        lower.includes("pgrst204") ||
        lower.includes("42p01") ||
        lower.includes("42703") ||
        lower.includes("could not find the table") ||
        (lower.includes("relation") && lower.includes("does not exist")) ||
        (lower.includes("column") && lower.includes("does not exist"))
      );
    }
    return false;
  }

  const obj = err as {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
    details?: unknown;
    hint?: unknown;
  };

  const code = String(obj.code ?? "").toUpperCase();
  if (code === "PGRST205" || code === "PGRST204" || code === "42P01" || code === "42703") {
    return true;
  }

  if (obj.status === 404 || obj.statusCode === 404) {
    return true;
  }

  const combined = `${String(obj.message ?? "")} ${String(obj.details ?? "")} ${String(obj.hint ?? "")}`.toLowerCase();
  return (
    combined.includes("pgrst205") ||
    combined.includes("pgrst204") ||
    combined.includes("42p01") ||
    combined.includes("42703") ||
    combined.includes("could not find the table") ||
    (combined.includes("could not find the") && combined.includes("schema cache")) ||
    (combined.includes("relation") && combined.includes("does not exist")) ||
    (combined.includes("column") && combined.includes("does not exist"))
  );
}

async function requirePortalSession() {
  const session = await webApi.getCurrentSession();
  if (!session) throw new Error("Silakan login terlebih dahulu");
  return session;
}

async function assertPortalYearUnlocked(
  academicYearId: string,
  schoolId: string
): Promise<void> {
  if (!academicYearId) {
    throw new Error("Tahun ajaran aktif belum dipilih.");
  }
  const sb = getSupabase();
  const { data, error } = await sb
    .from("academic_years")
    .select("year_label, semester, is_final_locked")
    .eq("id", academicYearId)
    .eq("school_id", schoolId)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal memeriksa status kunci semester: ${error.message}`);
  }
  if (!data) {
    throw new Error("Tahun ajaran tidak ditemukan atau tidak memiliki akses.");
  }
  if (data.is_final_locked) {
    throw new Error(
      `Tahun Ajaran ${data.year_label} Semester ${data.semester} berstatus TERKUNCI. Buka kunci nilai di menu Tahun Ajaran terlebih dahulu.`
    );
  }
}

interface ActiveEnrollmentStudent {
  enrollmentId: string;
  attendanceNumber: number | null;
  nis: string | null;
  nisn: string | null;
  studentName: string;
}

async function fetchActiveClassEnrollments(
  schoolId: string,
  academicYearId: string,
  classGroupId: string
): Promise<ActiveEnrollmentStudent[]> {
  if (!schoolId || !academicYearId || !classGroupId) return [];
  const sb = getSupabase();
  const { data, error } = await sb
    .from("student_enrollments")
    .select("id, attendance_number, students(nis, nisn, full_name, status)")
    .eq("school_id", schoolId)
    .eq("academic_year_id", academicYearId)
    .eq("class_group_id", classGroupId)
    .order("attendance_number", { ascending: true });

  if (error) throw new Error(error.message);

  const rows: ActiveEnrollmentStudent[] = [];
  for (const e of data ?? []) {
    const st = unwrapOne(
      e.students as unknown as {
        nis?: string | null;
        nisn?: string | null;
        full_name?: string;
        status?: string | null;
      } | null
    );
    if (st?.status && st.status !== "AKTIF") continue;
    rows.push({
      enrollmentId: e.id,
      attendanceNumber: e.attendance_number ?? null,
      nis: st?.nis ?? null,
      nisn: st?.nisn ?? null,
      studentName: st?.full_name ?? "-",
    });
  }

  rows.sort((a, b) => {
    const na = a.attendanceNumber ?? Number.MAX_SAFE_INTEGER;
    const nb = b.attendanceNumber ?? Number.MAX_SAFE_INTEGER;
    if (na !== nb) return na - nb;
    return a.studentName.localeCompare(b.studentName, "id");
  });

  return rows;
}

export async function getPortalSchemaStatus(): Promise<PortalSchemaStatus> {
  const sb = getSupabase();
  const probeTables = ["academic_calendar_events", "daily_attendance_entries"] as const;
  const results = await Promise.all(
    probeTables.map(async (table) => {
      const { error } = await sb
        .from(table)
        .select("id", { count: "exact", head: true })
        .limit(1);
      return { table, error };
    })
  );

  const missingTables = results
    .filter((r) => r.error && isMissingPortalSchemaError(r.error))
    .map((r) => r.table);

  if (missingTables.length > 0) {
    return buildMissingSchemaStatus(missingTables);
  }
  return READY_SCHEMA_STATUS;
}

export async function getPortalHomeSummary(params: {
  academicYearId: string;
  activeClass: ClassGroup | null;
  activeYear: AcademicYear | null;
  schoolDaysPerWeek?: 5 | 6;
}): Promise<PortalHomeSummary> {
  const { academicYearId, activeClass, activeYear, schoolDaysPerWeek = 5 } = params;
  const schemaStatus = await getPortalSchemaStatus();

  const emptySummary: PortalHomeSummary = {
    schemaStatus,
    studentCount: 0,
    subjectCount: 0,
    tpCount: 0,
    atpCount: 0,
    scheduleCount: 0,
    journalCount: 0,
    anecdoteCount: 0,
    effectiveDaysCount: 0,
    effectiveWeeksCount: 0,
    calendarEventsCount: 0,
    todayAttendanceCounts: {
      H: 0,
      S: 0,
      I: 0,
      A: 0,
      T: 0,
      totalStudents: 0,
      recordedCount: 0,
      percent: null,
    },
    gradingProgress: {
      intrakurikulerPercent: 0,
      kokurikulerPercent: 0,
      ekstrakurikulerPercent: 0,
      kehadiranPercent: 0,
    },
  };

  if (!academicYearId) {
    return emptySummary;
  }

  const session = await requirePortalSession();
  const sb = getSupabase();
  const todayIso = getTodayIsoLocal();

  const safeCount = async (
    table: string,
    build: () => PromiseLike<{ count: number | null; error: { message: string } | null }>
  ): Promise<number> => {
    try {
      const { count, error } = await build();
      if (error) {
        if (isMissingPortalSchemaError(error)) return 0;
        return 0;
      }
      return count ?? 0;
    } catch {
      return 0;
    }
    void table;
  };

  const [
    statsResult,
    calendarResult,
    todayAttResult,
    atpCount,
    scheduleCount,
    journalCount,
    anecdoteCount,
  ] = await Promise.all([
    webApi
      .getDashboardStats(academicYearId, "AKHIR_SEMESTER", activeClass?.id ?? null)
      .catch(() => null),
    listAcademicCalendarEvents(academicYearId),
    activeClass?.id
      ? sb
          .from("daily_attendance_entries")
          .select("student_enrollment_id, status")
          .eq("school_id", session.school_id)
          .eq("academic_year_id", academicYearId)
          .eq("class_group_id", activeClass.id)
          .eq("attendance_date", todayIso)
      : Promise.resolve({ data: [], error: null }),
    activeClass?.grade_level_id
      ? safeCount("alur_tujuan_pembelajaran", () =>
          sb
            .from("alur_tujuan_pembelajaran")
            .select("id", { count: "exact", head: true })
            .eq("school_id", session.school_id)
            .eq("academic_year_id", academicYearId)
            .eq("grade_level_id", activeClass.grade_level_id)
        )
      : Promise.resolve(0),
    activeClass?.id
      ? safeCount("lesson_schedules", () =>
          sb
            .from("lesson_schedules")
            .select("id", { count: "exact", head: true })
            .eq("school_id", session.school_id)
            .eq("academic_year_id", academicYearId)
            .eq("class_group_id", activeClass.id)
        )
      : Promise.resolve(0),
    activeClass?.id
      ? safeCount("teaching_journals", () =>
          sb
            .from("teaching_journals")
            .select("id", { count: "exact", head: true })
            .eq("school_id", session.school_id)
            .eq("academic_year_id", academicYearId)
            .eq("class_group_id", activeClass.id)
        )
      : Promise.resolve(0),
    activeClass?.id
      ? safeCount("student_anecdote_notes", () =>
          sb
            .from("student_anecdote_notes")
            .select("id", { count: "exact", head: true })
            .eq("school_id", session.school_id)
            .eq("academic_year_id", academicYearId)
            .eq("class_group_id", activeClass.id)
        )
      : Promise.resolve(0),
  ]);

  const missingSet = new Set<string>(schemaStatus.missingTables);
  if (!calendarResult.schemaStatus.ready) {
    for (const t of calendarResult.schemaStatus.missingTables) missingSet.add(t);
  }
  if (todayAttResult.error && isMissingPortalSchemaError(todayAttResult.error)) {
    missingSet.add("daily_attendance_entries");
  } else if (todayAttResult.error) {
    throw new Error(todayAttResult.error.message);
  }

  const mergedSchemaStatus =
    missingSet.size > 0
      ? buildMissingSchemaStatus(Array.from(missingSet))
      : READY_SCHEMA_STATUS;

  const events = calendarResult.events;
  let effectiveDaysCount = 0;
  let effectiveWeeksCount = 0;
  if (activeYear) {
    const range = getDefaultSemesterDateRange(activeYear);
    const calSummary = computeCalendarDaySummary({
      startDate: range.startDate,
      endDate: range.endDate,
      events,
      schoolDaysPerWeek,
    });
    effectiveDaysCount = calSummary.effectiveDays;
    effectiveWeeksCount = calSummary.effectiveWeeks;
  }

  const todayResolved = resolveCalendarDateStatus(todayIso, events, schoolDaysPerWeek);
  const todayHolidayTitle =
    todayResolved.coveringEvents.find((ev) => !ev.is_effective_day)?.title ?? null;

  const todayRows = (todayAttResult.data ?? []) as Array<{
    student_enrollment_id: string;
    status: DailyAttendanceStatus;
  }>;
  let countH = 0;
  let countS = 0;
  let countI = 0;
  let countA = 0;
  let countT = 0;
  for (const r of todayRows) {
    if (r.status === "H") countH += 1;
    else if (r.status === "S") countS += 1;
    else if (r.status === "I") countI += 1;
    else if (r.status === "A") countA += 1;
    else if (r.status === "T") countT += 1;
  }

  const totalStudents = statsResult?.student_count ?? activeClass?.student_count ?? 0;
  const recordedCount = todayRows.length;
  const todayPercent =
    totalStudents > 0 && recordedCount > 0
      ? Math.round(((countH + countT) / totalStudents) * 1000) / 10
      : null;

  return {
    schemaStatus: mergedSchemaStatus,
    studentCount: totalStudents,
    subjectCount: statsResult?.subject_count ?? 0,
    tpCount: statsResult?.tp_count ?? 0,
    atpCount,
    scheduleCount,
    journalCount,
    anecdoteCount,
    effectiveDaysCount,
    effectiveWeeksCount,
    calendarEventsCount: events.length,
    todayCalendarStatus: {
      isEffective: todayResolved.isEffective,
      isHoliday: todayResolved.isHoliday,
      isWeekend: todayResolved.isWeekend,
      holidayTitle: todayHolidayTitle,
    },
    todayAttendanceCounts: {
      H: countH,
      S: countS,
      I: countI,
      A: countA,
      T: countT,
      totalStudents,
      recordedCount,
      percent: todayPercent,
    },
    gradingProgress: {
      intrakurikulerPercent: statsResult?.intrakurikuler.percent ?? 0,
      kokurikulerPercent: statsResult?.kokurikuler.percent ?? 0,
      ekstrakurikulerPercent: statsResult?.ekstrakurikuler.percent ?? 0,
      kehadiranPercent: statsResult?.kehadiran.percent ?? 0,
    },
  };
}

export async function listAcademicCalendarEvents(
  academicYearId: string
): Promise<{ events: AcademicCalendarEvent[]; schemaStatus: PortalSchemaStatus }> {
  if (!academicYearId) {
    return { events: [], schemaStatus: READY_SCHEMA_STATUS };
  }
  const session = await requirePortalSession();
  const sb = getSupabase();
  const { data, error } = await sb
    .from("academic_calendar_events")
    .select("*")
    .eq("school_id", session.school_id)
    .eq("academic_year_id", academicYearId)
    .order("event_date", { ascending: true })
    .order("title", { ascending: true });

  if (error) {
    if (isMissingPortalSchemaError(error)) {
      return {
        events: [],
        schemaStatus: buildMissingSchemaStatus(["academic_calendar_events"]),
      };
    }
    throw new Error(error.message);
  }

  return {
    events: (data ?? []) as AcademicCalendarEvent[],
    schemaStatus: READY_SCHEMA_STATUS,
  };
}

export async function upsertAcademicCalendarEvent(
  input: AcademicCalendarEventInput
): Promise<AcademicCalendarEvent> {
  const session = await requirePortalSession();
  if (!input.academic_year_id) {
    throw new Error("Tahun ajaran aktif belum dipilih.");
  }
  const title = input.title.trim();
  if (!title) {
    throw new Error("Nama kegiatan / hari libur wajib diisi.");
  }
  if (title.length > 160) {
    throw new Error("Nama kegiatan maksimal 160 karakter.");
  }
  if (!parseIsoDateParts(input.event_date)) {
    throw new Error("Tanggal mulai tidak valid.");
  }
  const endDate = input.end_date?.trim() || null;
  if (endDate) {
    if (!parseIsoDateParts(endDate)) {
      throw new Error("Tanggal selesai tidak valid.");
    }
    if (endDate < input.event_date) {
      throw new Error("Tanggal selesai tidak boleh lebih awal dari tanggal mulai.");
    }
  }

  await assertPortalYearUnlocked(input.academic_year_id, session.school_id);

  const sb = getSupabase();
  const now = new Date().toISOString();
  const payload = {
    school_id: session.school_id,
    academic_year_id: input.academic_year_id,
    event_date: input.event_date,
    end_date: endDate,
    title,
    event_type: input.event_type,
    is_effective_day: Boolean(input.is_effective_day),
    notes: input.notes?.trim() || null,
    created_by_user_id: session.user_id,
    updated_at: now,
  };

  const query = input.id
    ? sb
        .from("academic_calendar_events")
        .update(payload)
        .eq("id", input.id)
        .eq("school_id", session.school_id)
        .select("*")
        .single()
    : sb
        .from("academic_calendar_events")
        .upsert(payload, {
          onConflict: "school_id,academic_year_id,event_date,title",
        })
        .select("*")
        .single();

  const { data, error } = await query;
  if (error) {
    if (isMissingPortalSchemaError(error)) {
      throw new Error(PORTAL_WRITE_MISSING_SCHEMA_ERROR);
    }
    throw new Error(error.message);
  }

  return data as AcademicCalendarEvent;
}

export async function bulkImportAcademicCalendarEvents(
  academicYearId: string,
  inputs: AcademicCalendarEventInput[]
): Promise<{ inserted: number; updated: number; skipped: number }> {
  const session = await requirePortalSession();
  if (!academicYearId) {
    throw new Error("Tahun ajaran aktif belum dipilih.");
  }

  await assertPortalYearUnlocked(academicYearId, session.school_id);

  if (inputs.length === 0) {
    return { inserted: 0, updated: 0, skipped: 0 };
  }

  for (const item of inputs) {
    if (item.title.trim().length > 160) {
      throw new Error("Nama kegiatan maksimal 160 karakter.");
    }
  }

  const sb = getSupabase();
  const { data: existingRows, error: exErr } = await sb
    .from("academic_calendar_events")
    .select("event_date, title")
    .eq("school_id", session.school_id)
    .eq("academic_year_id", academicYearId);

  if (exErr) {
    if (isMissingPortalSchemaError(exErr)) {
      throw new Error(PORTAL_WRITE_MISSING_SCHEMA_ERROR);
    }
    throw new Error(exErr.message);
  }

  const existingKeys = new Set(
    (existingRows ?? []).map((r) => `${r.event_date}::${String(r.title ?? "").trim().toLowerCase()}`)
  );

  const deduped = new Map<
    string,
    {
      school_id: string;
      academic_year_id: string;
      event_date: string;
      end_date: string | null;
      title: string;
      event_type: AcademicCalendarEventInput["event_type"];
      is_effective_day: boolean;
      notes: string | null;
      created_by_user_id: string;
      updated_at: string;
    }
  >();

  let skipped = 0;
  const now = new Date().toISOString();

  for (const item of inputs) {
    const title = item.title.trim();
    if (!title || !parseIsoDateParts(item.event_date)) {
      skipped += 1;
      continue;
    }
    let endDate = item.end_date?.trim() || null;
    if (endDate && (!parseIsoDateParts(endDate) || endDate < item.event_date)) {
      endDate = null;
    }
    const key = `${item.event_date}::${title.toLowerCase()}`;
    if (deduped.has(key)) {
      skipped += 1;
    }
    deduped.set(key, {
      school_id: session.school_id,
      academic_year_id: academicYearId,
      event_date: item.event_date,
      end_date: endDate,
      title,
      event_type: item.event_type,
      is_effective_day: Boolean(item.is_effective_day),
      notes: item.notes?.trim() || null,
      created_by_user_id: session.user_id,
      updated_at: now,
    });
  }

  const payload = Array.from(deduped.values());
  if (payload.length === 0) {
    return { inserted: 0, updated: 0, skipped };
  }

  let inserted = 0;
  let updated = 0;
  for (const row of payload) {
    const key = `${row.event_date}::${row.title.toLowerCase()}`;
    if (existingKeys.has(key)) updated += 1;
    else inserted += 1;
  }

  const chunkSize = 200;
  for (let i = 0; i < payload.length; i += chunkSize) {
    const chunk = payload.slice(i, i + chunkSize);
    const { error } = await sb
      .from("academic_calendar_events")
      .upsert(chunk, {
        onConflict: "school_id,academic_year_id,event_date,title",
      });
    if (error) {
      if (isMissingPortalSchemaError(error)) {
        throw new Error(PORTAL_WRITE_MISSING_SCHEMA_ERROR);
      }
      throw new Error(error.message);
    }
  }

  return { inserted, updated, skipped };
}

export async function deleteAcademicCalendarEvent(
  eventId: string,
  academicYearId: string
): Promise<void> {
  if (!eventId || !academicYearId) return;
  const session = await requirePortalSession();
  await assertPortalYearUnlocked(academicYearId, session.school_id);

  const sb = getSupabase();
  const { error } = await sb
    .from("academic_calendar_events")
    .delete()
    .eq("id", eventId)
    .eq("school_id", session.school_id)
    .eq("academic_year_id", academicYearId);

  if (error) {
    if (isMissingPortalSchemaError(error)) {
      throw new Error(PORTAL_WRITE_MISSING_SCHEMA_ERROR);
    }
    throw new Error(error.message);
  }
}

export async function seedDefaultAcademicCalendar(
  academicYear: AcademicYear
): Promise<{ addedCount: number }> {
  const session = await requirePortalSession();
  if (!academicYear?.id) {
    throw new Error("Tahun ajaran aktif belum dipilih.");
  }

  await assertPortalYearUnlocked(academicYear.id, session.school_id);

  const sb = getSupabase();
  const { data: existingRows, error: exErr } = await sb
    .from("academic_calendar_events")
    .select("event_date, title")
    .eq("school_id", session.school_id)
    .eq("academic_year_id", academicYear.id);

  if (exErr) {
    if (isMissingPortalSchemaError(exErr)) {
      throw new Error(PORTAL_WRITE_MISSING_SCHEMA_ERROR);
    }
    throw new Error(exErr.message);
  }

  const existingKeys = new Set(
    (existingRows ?? []).map((r) => `${r.event_date}::${String(r.title ?? "").trim().toLowerCase()}`)
  );

  const generated = generateSensibleDefaultCalendarEvents(academicYear);
  const now = new Date().toISOString();
  const toInsert = generated
    .filter((ev) => {
      const key = `${ev.event_date}::${ev.title.trim().toLowerCase()}`;
      return !existingKeys.has(key);
    })
    .map((ev) => ({
      school_id: session.school_id,
      academic_year_id: academicYear.id,
      event_date: ev.event_date,
      end_date: ev.end_date ?? null,
      title: ev.title.trim(),
      event_type: ev.event_type,
      is_effective_day: ev.is_effective_day,
      notes: ev.notes ?? null,
      created_by_user_id: session.user_id,
      updated_at: now,
    }));

  if (toInsert.length === 0) {
    return { addedCount: 0 };
  }

  const { error } = await sb
    .from("academic_calendar_events")
    .upsert(toInsert, {
      onConflict: "school_id,academic_year_id,event_date,title",
      ignoreDuplicates: true,
    });

  if (error) {
    if (isMissingPortalSchemaError(error)) {
      throw new Error(PORTAL_WRITE_MISSING_SCHEMA_ERROR);
    }
    throw new Error(error.message);
  }

  return { addedCount: toInsert.length };
}

export async function listDailyAttendanceRangeSummary(params: {
  academicYearId: string;
  classGroupId: string;
  startDate: string;
  endDate: string;
}): Promise<Map<string, { H: number; S: number; I: number; A: number; T: number }>> {
  const map = new Map<string, { H: number; S: number; I: number; A: number; T: number }>();
  if (
    !params.academicYearId ||
    !params.classGroupId ||
    !params.startDate ||
    !params.endDate
  ) {
    return map;
  }

  const session = await requirePortalSession();
  const sb = getSupabase();
  const { data, error } = await sb
    .from("daily_attendance_entries")
    .select("attendance_date, status")
    .eq("school_id", session.school_id)
    .eq("academic_year_id", params.academicYearId)
    .eq("class_group_id", params.classGroupId)
    .gte("attendance_date", params.startDate)
    .lte("attendance_date", params.endDate);

  if (error) {
    if (isMissingPortalSchemaError(error)) return map;
    throw new Error(error.message);
  }

  for (const row of data ?? []) {
    const dt = String(row.attendance_date ?? "");
    const st = String(row.status ?? "") as "H" | "S" | "I" | "A" | "T";
    if (!dt || !["H", "S", "I", "A", "T"].includes(st)) continue;
    let bucket = map.get(dt);
    if (!bucket) {
      bucket = { H: 0, S: 0, I: 0, A: 0, T: 0 };
      map.set(dt, bucket);
    }
    bucket[st] += 1;
  }
  return map;
}

export async function listDailyAttendanceByDate(params: {
  academicYearId: string;
  classGroupId: string;
  date: string;
}): Promise<{ rows: DailyAttendanceStudentRow[]; schemaStatus: PortalSchemaStatus }> {
  if (!params.academicYearId || !params.classGroupId || !params.date) {
    return { rows: [], schemaStatus: READY_SCHEMA_STATUS };
  }

  const session = await requirePortalSession();
  const sb = getSupabase();

  const [students, attRes] = await Promise.all([
    fetchActiveClassEnrollments(session.school_id, params.academicYearId, params.classGroupId),
    sb
      .from("daily_attendance_entries")
      .select("student_enrollment_id, status, note")
      .eq("school_id", session.school_id)
      .eq("academic_year_id", params.academicYearId)
      .eq("class_group_id", params.classGroupId)
      .eq("attendance_date", params.date),
  ]);

  let schemaStatus: PortalSchemaStatus = READY_SCHEMA_STATUS;
  const entryMap = new Map<string, { status: DailyAttendanceStatus; note: string }>();

  if (attRes.error) {
    if (isMissingPortalSchemaError(attRes.error)) {
      schemaStatus = buildMissingSchemaStatus(["daily_attendance_entries"]);
    } else {
      throw new Error(attRes.error.message);
    }
  } else {
    for (const entry of attRes.data ?? []) {
      entryMap.set(entry.student_enrollment_id, {
        status: (entry.status as DailyAttendanceStatus) || "H",
        note: entry.note ?? "",
      });
    }
  }

  const rows: DailyAttendanceStudentRow[] = students.map((st) => {
    const saved = entryMap.get(st.enrollmentId);
    return {
      student_enrollment_id: st.enrollmentId,
      attendance_number: st.attendanceNumber,
      nis: st.nis,
      nisn: st.nisn,
      student_name: st.studentName,
      status: saved ? saved.status : "H",
      note: saved ? saved.note : "",
      has_saved_record: Boolean(saved),
    };
  });

  return { rows, schemaStatus };
}

export async function saveDailyAttendanceBatch(params: {
  academicYearId: string;
  classGroupId: string;
  date: string;
  entries: Array<{
    student_enrollment_id: string;
    status: DailyAttendanceStatus;
    note?: string | null;
  }>;
}): Promise<{ savedCount: number }> {
  if (!params.academicYearId || !params.classGroupId || !params.date) {
    throw new Error("Tahun ajaran, kelas, dan tanggal absensi wajib dipilih.");
  }
  if (!parseIsoDateParts(params.date)) {
    throw new Error("Format tanggal absensi tidak valid.");
  }

  const session = await requirePortalSession();
  await assertPortalYearUnlocked(params.academicYearId, session.school_id);

  const dedup = new Map<
    string,
    { student_enrollment_id: string; status: DailyAttendanceStatus; note?: string | null }
  >();
  for (const e of params.entries) {
    if (e.student_enrollment_id) {
      dedup.set(e.student_enrollment_id, e);
    }
  }
  const uniqueEntries = Array.from(dedup.values());
  if (uniqueEntries.length === 0) {
    return { savedCount: 0 };
  }

  const now = new Date().toISOString();
  const payload = uniqueEntries.map((e) => ({
    school_id: session.school_id,
    academic_year_id: params.academicYearId,
    class_group_id: params.classGroupId,
    student_enrollment_id: e.student_enrollment_id,
    attendance_date: params.date,
    status: e.status,
    note: e.note?.trim() || null,
    recorded_by_user_id: session.user_id,
    updated_at: now,
  }));

  const sb = getSupabase();
  const chunkSize = 200;
  for (let i = 0; i < payload.length; i += chunkSize) {
    const chunk = payload.slice(i, i + chunkSize);
    const { error } = await sb
      .from("daily_attendance_entries")
      .upsert(chunk, { onConflict: "student_enrollment_id,attendance_date" });
    if (error) {
      if (isMissingPortalSchemaError(error)) {
        throw new Error(PORTAL_WRITE_MISSING_SCHEMA_ERROR);
      }
      throw new Error(error.message);
    }
  }

  return { savedCount: payload.length };
}

export async function getMonthlyAttendanceRecap(params: {
  academicYearId: string;
  classGroupId: string;
  year: number;
  month: number;
}): Promise<{
  rows: MonthlyAttendanceStudentRecap[];
  effectiveDaysInMonth: number;
  schemaStatus: PortalSchemaStatus;
}> {
  if (!params.academicYearId || !params.classGroupId) {
    return { rows: [], effectiveDaysInMonth: 0, schemaStatus: READY_SCHEMA_STATUS };
  }

  const session = await requirePortalSession();
  const sb = getSupabase();
  const daysInMonth = getDaysInMonth(params.year, params.month);
  const startDate = formatIsoDate(params.year, params.month, 1);
  const endDate = formatIsoDate(params.year, params.month, daysInMonth);

  const [students, calRes] = await Promise.all([
    fetchActiveClassEnrollments(session.school_id, params.academicYearId, params.classGroupId),
    listAcademicCalendarEvents(params.academicYearId),
  ]);

  const monthBreakdown = computeMonthlyCalendarBreakdown({
    year: params.year,
    month: params.month,
    events: calRes.events,
  });

  const missingSet = new Set<string>(calRes.schemaStatus.missingTables);
  const dailyRows: Array<{
    student_enrollment_id: string;
    attendance_date: string;
    status: DailyAttendanceStatus;
  }> = [];

  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await sb
      .from("daily_attendance_entries")
      .select("student_enrollment_id, attendance_date, status")
      .eq("school_id", session.school_id)
      .eq("academic_year_id", params.academicYearId)
      .eq("class_group_id", params.classGroupId)
      .gte("attendance_date", startDate)
      .lte("attendance_date", endDate)
      .range(from, from + pageSize - 1);

    if (error) {
      if (isMissingPortalSchemaError(error)) {
        missingSet.add("daily_attendance_entries");
        break;
      }
      throw new Error(error.message);
    }

    if (!data || data.length === 0) break;
    dailyRows.push(
      ...(data as Array<{
        student_enrollment_id: string;
        attendance_date: string;
        status: DailyAttendanceStatus;
      }>)
    );
    if (data.length < pageSize) break;
  }

  const byStudent = new Map<string, Record<number, DailyAttendanceStatus | null>>();
  for (const entry of dailyRows) {
    const parts = parseIsoDateParts(entry.attendance_date);
    if (!parts || parts.year !== params.year || parts.month !== params.month) continue;
    let map = byStudent.get(entry.student_enrollment_id);
    if (!map) {
      map = {};
      byStudent.set(entry.student_enrollment_id, map);
    }
    map[parts.day] = entry.status;
  }

  const rows: MonthlyAttendanceStudentRecap[] = students.map((st) => {
    const savedDays = byStudent.get(st.enrollmentId) ?? {};
    const days: Record<number, DailyAttendanceStatus | null> = {};
    let totalH = 0;
    let totalS = 0;
    let totalI = 0;
    let totalA = 0;
    let totalT = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const val = savedDays[d] ?? null;
      days[d] = val;
      if (val === "H") totalH += 1;
      else if (val === "S") totalS += 1;
      else if (val === "I") totalI += 1;
      else if (val === "A") totalA += 1;
      else if (val === "T") totalT += 1;
    }

    const effectiveRecordedDays = totalH + totalS + totalI + totalA + totalT;
    const attendancePercent =
      effectiveRecordedDays > 0
        ? Math.round(((totalH + totalT) / effectiveRecordedDays) * 1000) / 10
        : null;

    return {
      student_enrollment_id: st.enrollmentId,
      attendance_number: st.attendanceNumber,
      nis: st.nis,
      nisn: st.nisn,
      student_name: st.studentName,
      days,
      total_h: totalH,
      total_s: totalS,
      total_i: totalI,
      total_a: totalA,
      total_t: totalT,
      effective_recorded_days: effectiveRecordedDays,
      attendance_percent: attendancePercent,
    };
  });

  const schemaStatus =
    missingSet.size > 0
      ? buildMissingSchemaStatus(Array.from(missingSet))
      : READY_SCHEMA_STATUS;

  return {
    rows,
    effectiveDaysInMonth: monthBreakdown.effectiveDays,
    schemaStatus,
  };
}

export async function computeAttendanceSyncDiff(params: {
  academicYearId: string;
  classGroupId: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<{
  diffs: AttendanceSyncDiffRow[];
  totalDailyEntries: number;
  schemaStatus: PortalSchemaStatus;
}> {
  if (!params.academicYearId || !params.classGroupId) {
    return { diffs: [], totalDailyEntries: 0, schemaStatus: READY_SCHEMA_STATUS };
  }

  const session = await requirePortalSession();
  const sb = getSupabase();
  const students = await fetchActiveClassEnrollments(
    session.school_id,
    params.academicYearId,
    params.classGroupId
  );

  if (students.length === 0) {
    const schemaStatus = await getPortalSchemaStatus();
    return { diffs: [], totalDailyEntries: 0, schemaStatus };
  }

  const enrIds = students.map((s) => s.enrollmentId);
  const { data: currentAttRows, error: curErr } = await sb
    .from("student_attendance")
    .select("student_enrollment_id, sick_days, permission_days, absent_days")
    .eq("school_id", session.school_id)
    .in("student_enrollment_id", enrIds)
    .eq("period_type", "AKHIR_SEMESTER");

  if (curErr) throw new Error(curErr.message);

  const currentMap = new Map<
    string,
    { sick_days: number; permission_days: number; absent_days: number }
  >();
  for (const r of currentAttRows ?? []) {
    currentMap.set(r.student_enrollment_id, {
      sick_days: Number(r.sick_days ?? 0),
      permission_days: Number(r.permission_days ?? 0),
      absent_days: Number(r.absent_days ?? 0),
    });
  }

  const dailyRows: Array<{
    student_enrollment_id: string;
    status: DailyAttendanceStatus;
  }> = [];
  let missingDailySchema = false;

  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    let q = sb
      .from("daily_attendance_entries")
      .select("student_enrollment_id, status")
      .eq("school_id", session.school_id)
      .eq("academic_year_id", params.academicYearId)
      .eq("class_group_id", params.classGroupId);

    if (params.dateFrom) {
      q = q.gte("attendance_date", params.dateFrom);
    }
    if (params.dateTo) {
      q = q.lte("attendance_date", params.dateTo);
    }

    const { data, error } = await q.range(from, from + pageSize - 1);
    if (error) {
      if (isMissingPortalSchemaError(error)) {
        missingDailySchema = true;
        break;
      }
      throw new Error(error.message);
    }
    if (!data || data.length === 0) break;
    dailyRows.push(
      ...(data as Array<{
        student_enrollment_id: string;
        status: DailyAttendanceStatus;
      }>)
    );
    if (data.length < pageSize) break;
  }

  if (missingDailySchema) {
    return {
      diffs: [],
      totalDailyEntries: 0,
      schemaStatus: buildMissingSchemaStatus(["daily_attendance_entries"]),
    };
  }

  const aggMap = new Map<
    string,
    { h: number; t: number; s: number; i: number; a: number; total: number }
  >();
  for (const r of dailyRows) {
    let bucket = aggMap.get(r.student_enrollment_id);
    if (!bucket) {
      bucket = { h: 0, t: 0, s: 0, i: 0, a: 0, total: 0 };
      aggMap.set(r.student_enrollment_id, bucket);
    }
    bucket.total += 1;
    if (r.status === "H") bucket.h += 1;
    else if (r.status === "T") bucket.t += 1;
    else if (r.status === "S") bucket.s += 1;
    else if (r.status === "I") bucket.i += 1;
    else if (r.status === "A") bucket.a += 1;
  }

  const diffs: AttendanceSyncDiffRow[] = students.map((st) => {
    const agg = aggMap.get(st.enrollmentId) ?? { h: 0, t: 0, s: 0, i: 0, a: 0, total: 0 };
    const cur = currentMap.get(st.enrollmentId) ?? {
      sick_days: 0,
      permission_days: 0,
      absent_days: 0,
    };
    const hasDiff =
      agg.s !== cur.sick_days ||
      agg.i !== cur.permission_days ||
      agg.a !== cur.absent_days;

    return {
      student_enrollment_id: st.enrollmentId,
      attendance_number: st.attendanceNumber,
      nis: st.nis,
      student_name: st.studentName,
      daily_h: agg.h,
      daily_t: agg.t,
      daily_s: agg.s,
      daily_i: agg.i,
      daily_a: agg.a,
      current_s: cur.sick_days,
      current_i: cur.permission_days,
      current_a: cur.absent_days,
      has_diff: hasDiff,
      recorded_days_count: agg.total,
    };
  });

  return {
    diffs,
    totalDailyEntries: dailyRows.length,
    schemaStatus: READY_SCHEMA_STATUS,
  };
}

export async function applyAttendanceSyncToErapor(params: {
  academicYearId: string;
  classGroupId: string;
  diffs: AttendanceSyncDiffRow[];
  selectedEnrollmentIds?: string[];
}): Promise<{ updatedCount: number }> {
  if (params.selectedEnrollmentIds !== undefined && params.selectedEnrollmentIds.length === 0) {
    return { updatedCount: 0 };
  }
  if (!params.academicYearId || !params.classGroupId) {
    throw new Error("Tahun ajaran dan kelas wajib dipilih.");
  }

  const session = await requirePortalSession();
  await assertPortalYearUnlocked(params.academicYearId, session.school_id);

  const selectedSet = params.selectedEnrollmentIds
    ? new Set(params.selectedEnrollmentIds)
    : null;

  const targetDiffs = params.diffs.filter((d) => {
    if (selectedSet) return selectedSet.has(d.student_enrollment_id);
    return d.recorded_days_count > 0;
  });

  if (targetDiffs.length === 0) {
    return { updatedCount: 0 };
  }

  const now = new Date().toISOString();
  const payload = targetDiffs.map((d) => ({
    school_id: session.school_id,
    student_enrollment_id: d.student_enrollment_id,
    period_type: "AKHIR_SEMESTER" as const,
    sick_days: Math.max(0, Math.floor(d.daily_s)),
    permission_days: Math.max(0, Math.floor(d.daily_i)),
    absent_days: Math.max(0, Math.floor(d.daily_a)),
    updated_at: now,
  }));

  const sb = getSupabase();
  const chunkSize = 200;
  for (let i = 0; i < payload.length; i += chunkSize) {
    const chunk = payload.slice(i, i + chunkSize);
    const { error } = await sb
      .from("student_attendance")
      .upsert(chunk, { onConflict: "student_enrollment_id,period_type" });
    if (error) {
      throw new Error(error.message);
    }
  }

  return { updatedCount: payload.length };
}
