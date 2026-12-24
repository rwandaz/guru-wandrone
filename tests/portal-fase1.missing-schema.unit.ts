import test from "node:test";
import assert from "node:assert/strict";

const b64u = (obj: unknown) =>
  Buffer.from(JSON.stringify(obj)).toString("base64url");
const MOCK_JWT = `${b64u({ alg: "HS256", typ: "JWT" })}.${b64u({
  sub: "user-1",
  role: "authenticated",
  exp: Math.floor(Date.now() / 1000) + 3600,
})}.sig`;

// Mock browser globals with online Supabase mode (VITE_SUPABASE_URL/ANON_KEY injected at esbuild time)
const localMap = new Map<string, string>();
localMap.set(
  "sb-mockproject-auth-token",
  JSON.stringify({
    access_token: MOCK_JWT,
    refresh_token: "mock-refresh",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: "bearer",
    user: { id: "user-1", email: "guru@eraport.wandrone.web.id" },
  })
);

const mockStorage = {
  getItem: (k: string) => localMap.get(k) ?? null,
  setItem: (k: string, v: string) => {
    localMap.set(k, String(v));
  },
  removeItem: (k: string) => {
    localMap.delete(k);
  },
};

(globalThis as Record<string, unknown>).localStorage = mockStorage;
(globalThis as Record<string, unknown>).window = {
  __ERAPORT_OFFLINE__: false,
  location: { pathname: "/", search: "", hash: "" },
  history: { replaceState: () => {} },
  localStorage: mockStorage,
};

(globalThis as Record<string, unknown>).fetch = async (input: string | URL | Request) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;

  if (url.includes("/auth/v1/user")) {
    return new Response(
      JSON.stringify({ id: "user-1", email: "guru@eraport.wandrone.web.id" }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }
  if (url.includes("/rest/v1/users")) {
    return new Response(
      JSON.stringify({
        id: "user-1",
        email: "guru@eraport.wandrone.web.id",
        username: "guru01",
        phone: null,
        full_name: "Budi Santoso",
        nip: "19850101",
        role: "user",
        is_active: true,
        enabled_features: {},
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }
  if (url.includes("/rest/v1/school_memberships")) {
    return new Response(
      JSON.stringify({
        school_id: "school-1",
        role: "user",
        schools: { id: "school-1", name: "SDN 01", education_level_code: "SD" },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }
  if (url.includes("/rest/v1/academic_years")) {
    return new Response(
      JSON.stringify({
        year_label: "2026/2027",
        semester: 1,
        is_final_locked: false,
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }
  if (url.includes("/rest/v1/student_enrollments")) {
    return new Response(
      JSON.stringify([
        {
          id: "enr-1",
          attendance_number: 1,
          students: { nis: "1001", nisn: "001", full_name: "Andi", status: "AKTIF" },
        },
      ]),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }
  if (url.includes("/rest/v1/student_attendance")) {
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }
  if (url.includes("/rest/v1/academic_calendar_events")) {
    return new Response(
      JSON.stringify({
        code: "PGRST205",
        message: "Could not find the table 'public.academic_calendar_events' in the schema cache",
        details: null,
        hint: null,
      }),
      { status: 404, headers: { "content-type": "application/json" } }
    );
  }
  if (url.includes("/rest/v1/daily_attendance_entries")) {
    return new Response(
      JSON.stringify({
        code: "PGRST205",
        message: "Could not find the table 'public.daily_attendance_entries' in the schema cache",
        details: null,
        hint: null,
      }),
      { status: 404, headers: { "content-type": "application/json" } }
    );
  }

  return new Response(JSON.stringify([]), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};

const { getSupabase } = await import("../src/api/supabaseClient");
const portalApi = await import("../src/api/learningPortalApi");

test("learningPortalApi: graceful PGRST205 fallback when migration 026 is not yet applied", async () => {
  const { error: sessErr } = await getSupabase().auth.setSession({
    access_token: MOCK_JWT,
    refresh_token: "mock-refresh",
  });
  assert.equal(sessErr, null);
  const status = await portalApi.getPortalSchemaStatus();
  assert.equal(status.ready, false);
  assert.deepEqual(status.missingTables.sort(), [
    "academic_calendar_events",
    "daily_attendance_entries",
  ]);
  assert.match(status.warningMessage ?? "", /migrasi 026/i);

  const calRes = await portalApi.listAcademicCalendarEvents("year-1");
  assert.deepEqual(calRes.events, []);
  assert.equal(calRes.schemaStatus.ready, false);

  const attRes = await portalApi.listDailyAttendanceByDate({
    academicYearId: "year-1",
    classGroupId: "class-1",
    date: "2026-08-10",
  });
  assert.equal(attRes.rows.length, 1); // still returns students with default "H"
  assert.equal(attRes.schemaStatus.ready, false);

  const recapRes = await portalApi.getMonthlyAttendanceRecap({
    academicYearId: "year-1",
    classGroupId: "class-1",
    year: 2026,
    month: 8,
  });
  assert.equal(recapRes.rows.length, 1);
  assert.equal(recapRes.schemaStatus.ready, false);

  const diffRes = await portalApi.computeAttendanceSyncDiff({
    academicYearId: "year-1",
    classGroupId: "class-1",
  });
  assert.equal(diffRes.totalDailyEntries, 0);
  assert.equal(diffRes.schemaStatus.ready, false);

  const homeSummary = await portalApi.getPortalHomeSummary({
    academicYearId: "year-1",
    activeClass: null,
    activeYear: {
      id: "year-1",
      school_id: "school-1",
      year_label: "2026/2027",
      semester: 1,
      is_active: true,
      is_midterm_locked: false,
      is_final_locked: false,
    },
  });
  assert.equal(homeSummary.schemaStatus.ready, false);

  // Writes must fail with a friendly Indonesian migration-026 message
  await assert.rejects(
    () =>
      portalApi.upsertAcademicCalendarEvent({
        academic_year_id: "year-1",
        event_date: "2026-08-17",
        title: "HUT RI",
        event_type: "LIBUR_NASIONAL",
        is_effective_day: false,
      }),
    /migrasi 026 belum diterapkan/i
  );

  await assert.rejects(
    () =>
      portalApi.saveDailyAttendanceBatch({
        academicYearId: "year-1",
        classGroupId: "class-1",
        date: "2026-08-10",
        entries: [{ student_enrollment_id: "enr-1", status: "H" }],
      }),
    /migrasi 026 belum diterapkan/i
  );
});
