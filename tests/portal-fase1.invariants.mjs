import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function extractTeacherMenuGroups(source) {
  const start = source.indexOf("const TEACHER_MENU_GROUPS");
  assert.ok(start !== -1, "TEACHER_MENU_GROUPS declaration not found in Layout.tsx");
  const endMarker = "const PAGE_TITLES";
  const end = source.indexOf(endMarker, start);
  assert.ok(end !== -1, "PAGE_TITLES marker not found after TEACHER_MENU_GROUPS");
  return source.slice(start, end).trim();
}

test("Invariant: TEACHER_MENU_GROUPS in src/components/Layout.tsx is 100% unchanged vs baseline", () => {
  const currentLayout = readFileSync(path.join(ROOT, "src/components/Layout.tsx"), "utf8");
  const baselineLayout = execFileSync("git", ["show", "a1469b1:src/components/Layout.tsx"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  const currentBlock = extractTeacherMenuGroups(currentLayout);
  const baselineBlock = extractTeacherMenuGroups(baselineLayout);
  assert.equal(currentBlock, baselineBlock, "TEACHER_MENU_GROUPS must not be modified");
});

test("Invariant: extension/ directory is completely untouched", () => {
  const status = execFileSync("git", ["status", "--porcelain", "--", "extension/"], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();
  assert.equal(status, "", `extension/ must remain untouched, found:\n${status}`);
});

test("Invariant: Migration 026 is additive, idempotent, multi-tenant RLS, split triggers, and reloads PostgREST", () => {
  const migPath = path.join(ROOT, "supabase/migrations/026_portal_fase1_calendar_and_attendance.sql");
  assert.ok(existsSync(migPath), "Migration 026 file must exist");
  const sql = readFileSync(migPath, "utf8");

  // Additive & idempotent DDL
  assert.match(sql, /ALTER\s+TABLE\s+public\.tujuan_pembelajaran[\s\S]*ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+atp_order/i);
  assert.match(sql, /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.academic_calendar_events/i);
  assert.match(sql, /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+public\.daily_attendance_entries/i);

  // Composite indexes
  for (const idx of [
    "idx_tp_atp_order",
    "idx_cal_events_lookup",
    "idx_cal_events_type",
    "idx_daily_att_class_date",
    "idx_daily_att_enr_date",
  ]) {
    assert.match(sql, new RegExp(`CREATE\\s+INDEX\\s+IF\\s+NOT\\s+EXISTS\\s+${idx}`, "i"));
  }

  // Multi-tenant school_id + RLS + GRANTS
  assert.match(sql, /ENABLE\s+ROW\s+LEVEL\s+SECURITY/i);
  assert.match(sql, /private\.user_has_school_access\(school_id\)/i);
  for (const pol of ["tenant_select", "tenant_insert", "tenant_update", "tenant_delete"]) {
    assert.match(sql, new RegExp(`CREATE\\s+POLICY\\s+${pol}`, "i"));
  }
  assert.match(
    sql,
    /GRANT\s+SELECT,\s*INSERT,\s*UPDATE,\s*DELETE\s+ON[\s\S]*public\.academic_calendar_events[\s\S]*public\.daily_attendance_entries[\s\S]*TO\s+authenticated/i
  );
  assert.match(
    sql,
    /GRANT\s+ALL\s+PRIVILEGES\s+ON[\s\S]*public\.academic_calendar_events[\s\S]*public\.daily_attendance_entries[\s\S]*TO\s+service_role/i
  );

  // Split triggers: ownership only on BEFORE INSERT OR UPDATE (no DELETE accessing NEW)
  assert.match(
    sql,
    /CREATE\s+TRIGGER\s+trg_enforce_cal_events_ownership[\s\S]*BEFORE\s+INSERT\s+OR\s+UPDATE\s+ON\s+public\.academic_calendar_events/i
  );
  assert.match(
    sql,
    /CREATE\s+TRIGGER\s+trg_enforce_daily_att_ownership[\s\S]*BEFORE\s+INSERT\s+OR\s+UPDATE\s+ON\s+public\.daily_attendance_entries/i
  );
  assert.doesNotMatch(
    sql,
    /CREATE\s+TRIGGER\s+trg_enforce_(?:cal_events|daily_att)_ownership[^;]*DELETE\s+ON/i
  );

  // Semester lock trigger handles DELETE via OLD.academic_year_id
  assert.match(
    sql,
    /CREATE\s+TRIGGER\s+trg_enforce_semester_lock[\s\S]*BEFORE\s+INSERT\s+OR\s+UPDATE\s+OR\s+DELETE\s+ON\s+public\.academic_calendar_events/i
  );
  assert.match(
    sql,
    /CREATE\s+TRIGGER\s+trg_enforce_semester_lock[\s\S]*BEFORE\s+INSERT\s+OR\s+UPDATE\s+OR\s+DELETE\s+ON\s+public\.daily_attendance_entries/i
  );
  assert.match(sql, /CASE\s+WHEN\s+TG_OP\s*=\s*'DELETE'\s+THEN\s+OLD\.academic_year_id\s+ELSE\s+NEW\.academic_year_id\s+END/i);

  // Helper function least privilege + PostgREST reload
  assert.match(
    sql,
    /REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.sync_daily_attendance_to_student_attendance\(UUID,\s*UUID,\s*VARCHAR\)\s+FROM\s+PUBLIC/i
  );
  assert.match(
    sql,
    /GRANT\s+EXECUTE\s+ON\s+FUNCTION\s+public\.sync_daily_attendance_to_student_attendance\(UUID,\s*UUID,\s*VARCHAR\)\s+TO\s+authenticated,\s*service_role/i
  );
  assert.match(sql, /NOTIFY\s+pgrst,\s*'reload schema'/i);
});

test("Invariant (M2): PusatDownloadPage and StandalonePreviewPage register all 5 Fase 1 documents", () => {
  const pusatSrc = readFileSync(path.join(ROOT, "src/pages/PusatDownloadPage.tsx"), "utf8");
  const standaloneSrc = readFileSync(path.join(ROOT, "src/pages/StandalonePreviewPage.tsx"), "utf8");

  const allDocIds = [
    "pdf_kalender_pendidikan",
    "xlsx_kalender_pendidikan",
    "xlsx_template_kalender",
    "pdf_rekap_absensi_bulanan",
    "xlsx_rekap_absensi_bulanan",
  ];
  for (const id of allDocIds) {
    assert.ok(pusatSrc.includes(`"${id}"`), `PusatDownloadPage missing docId: ${id}`);
    assert.ok(standaloneSrc.includes(`"${id}"`), `StandalonePreviewPage missing docId: ${id}`);
  }

  // Extract YEAR_SCOPED_DOCS set and confirm the 4 year-scoped docs are present (template is year-independent)
  const yearScopedMatch = standaloneSrc.match(/const YEAR_SCOPED_DOCS\s*=\s*new Set\(\[([\s\S]*?)\]\)/);
  assert.ok(yearScopedMatch, "YEAR_SCOPED_DOCS set not found in StandalonePreviewPage.tsx");
  const yearScopedBody = yearScopedMatch[1];
  for (const id of [
    "pdf_kalender_pendidikan",
    "xlsx_kalender_pendidikan",
    "pdf_rekap_absensi_bulanan",
    "xlsx_rekap_absensi_bulanan",
  ]) {
    assert.ok(yearScopedBody.includes(`"${id}"`), `YEAR_SCOPED_DOCS missing ${id}`);
  }
  assert.ok(!yearScopedBody.includes("xlsx_template_kalender"), "xlsx_template_kalender should be year-independent");
});

test("Invariant (M2): Kemendikdasmen print components include Kop, A4/F4, adjustable printDate, and NIP signatures", () => {
  const sheetsSrc = readFileSync(path.join(ROOT, "src/components/PortalDocumentSheets.tsx"), "utf8");
  const modalSrc = readFileSync(path.join(ROOT, "src/components/PortalPdfPreviewModal.tsx"), "utf8");

  assert.ok(sheetsSrc.includes("DocumentSchoolKop"), "PortalDocumentSheets must use DocumentSchoolKop");
  assert.ok(sheetsSrc.includes("print-avoid-break"), "Signature/summary blocks must use print-avoid-break");
  assert.ok(sheetsSrc.includes("Kepala Sekolah"), "Must include Kepala Sekolah signature block");
  assert.ok(sheetsSrc.includes("Wali Kelas"), "Must include Wali Kelas signature block");
  assert.ok(sheetsSrc.includes("NIP."), "Must include NIP lines in signature blocks");
  assert.ok(sheetsSrc.includes("resolveSchoolReportPlace"), "Must respect school report_place_mode");

  assert.ok(modalSrc.includes("DocumentPreviewModal"), "PortalPdfPreviewModal must wrap DocumentPreviewModal");
  assert.ok(modalSrc.includes("A4PreviewCanvas"), "PortalPdfPreviewModal must render inside A4PreviewCanvas");
  assert.ok(modalSrc.includes("printDate"), "PortalPdfPreviewModal must support adjustable printDate");
});

test("Invariant (M4): HelpGuideModal registers portal_home, calendar, and daily_attendance", () => {
  const helpSrc = readFileSync(path.join(ROOT, "src/components/HelpGuideModal.tsx"), "utf8");
  for (const pageId of ["portal_home", "calendar", "daily_attendance"]) {
    assert.match(helpSrc, new RegExp(`\\b${pageId}:\\s*\\{`), `HelpGuideModal missing PAGE_HELP_GUIDES.${pageId}`);
  }
});

test("Invariant (M4): AGENTS.md and STANDAR_FITUR_DAN_CETAK.md document Kemendikdasmen print & UX rules and Fase 1 parity", () => {
  const agentsSrc = readFileSync(path.join(ROOT, "AGENTS.md"), "utf8");
  const standarSrc = readFileSync(path.join(ROOT, "docs/STANDAR_FITUR_DAN_CETAK.md"), "utf8");

  assert.match(agentsSrc, /Standar Cetak Resmi Kemendikdasmen/i);
  assert.match(agentsSrc, /DocumentSchoolKop/);
  assert.match(agentsSrc, /Kepala Sekolah.*Wali Kelas/i);

  assert.match(standarSrc, /Standar Cetak Resmi Kemendikdasmen/i);
  assert.match(standarSrc, /Kalender Pendidikan.*Selesai \(Fase 1\)/i);
  assert.match(standarSrc, /Absensi Harian & Rekap Bulanan.*Selesai \(Fase 1\)/i);
  assert.match(standarSrc, /Kehadiran & Catatan.*Tarik Fase 1/i);
});


