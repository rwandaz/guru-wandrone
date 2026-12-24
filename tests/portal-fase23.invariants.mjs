import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const ROOT = process.cwd();
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

test("Invariant (Fase 2 & 3): TEACHER_MENU_GROUPS remains 100% unchanged vs baseline", () => {
  const baseline = execFileSync("git", ["show", "a1469b1:src/components/Layout.tsx"], {
    encoding: "utf8",
  });
  const current = read("src/components/Layout.tsx");
  const pat = /const TEACHER_MENU_GROUPS[\s\S]*?\n\];/;
  const oldMatch = baseline.match(pat);
  const newMatch = current.match(pat);
  assert.ok(oldMatch && newMatch, "TEACHER_MENU_GROUPS block must exist");
  assert.equal(newMatch[0], oldMatch[0]);
});

test("Invariant (Fase 2 & 3): extension/ remains untouched", () => {
  const diff = execFileSync("git", ["diff", "--stat", "a1469b1", "--", "extension/"], {
    encoding: "utf8",
  }).trim();
  assert.equal(diff, "");
});

test("Invariant (Fase 2 & 3): Migration 027 is additive, idempotent, multi-tenant RLS, and reloads PostgREST", () => {
  const sql = read("supabase/migrations/027_portal_fase3_schedule_journal_notes.sql");
  for (const tbl of ["lesson_schedules", "teaching_journals", "student_anecdote_notes"]) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${tbl}`));
  }
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /private\.user_has_school_access\(school_id\)/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE, DELETE ON/);
  assert.match(sql, /NOTIFY pgrst, 'reload schema'/);
});

test("Invariant (Fase 2 & 3): PusatDownloadPage and StandalonePreviewPage register all 12 new Fase 2/3 docs", () => {
  const dl = read("src/pages/PusatDownloadPage.tsx");
  const pv = read("src/pages/StandalonePreviewPage.tsx");
  const docIds = [
    "pdf_atp",
    "xlsx_atp",
    "xlsx_template_atp",
    "pdf_promes",
    "pdf_prota",
    "xlsx_prota_promes",
    "pdf_jadwal_pelajaran",
    "xlsx_jadwal_pelajaran",
    "pdf_jurnal_mengajar",
    "xlsx_jurnal_mengajar",
    "pdf_catatan_siswa",
    "xlsx_catatan_siswa",
  ];
  for (const id of docIds) {
    assert.match(dl, new RegExp(`id:\\s*"${id}"`), `PusatDownloadPage missing ${id}`);
    assert.match(pv, new RegExp(`case "${id}":`), `StandalonePreviewPage missing ${id}`);
  }
});

test("Invariant (Fase 2 & 3): HelpGuideModal covers all new PageIds", () => {
  const hg = read("src/components/HelpGuideModal.tsx");
  for (const id of ["atp", "prota_promes", "schedule", "teaching_journal", "student_notes"]) {
    assert.match(hg, new RegExp(`\\b${id}:\\s*\\{`), `HelpGuideModal missing ${id}`);
  }
});

test("Invariant (Fase 2 & 3): Kemendikdasmen print sheets include DocumentSchoolKop and NIP signatures", () => {
  for (const fp of [
    "src/components/AtpDocumentSheets.tsx",
    "src/components/Fase3DocumentSheets.tsx",
  ]) {
    const src = read(fp);
    assert.match(src, /<DocumentSchoolKop/);
    assert.match(src, /documentTitle=/);
    assert.match(src, /Kepala Sekolah/);
    assert.match(src, /NIP\./);
  }
});

test("Invariant (Fase 3): KehadiranNotesPage includes both Tarik Absensi & Tarik Catatan", () => {
  const gr = read("src/pages/GradingPages.tsx");
  assert.match(gr, /Tarik dari Absensi Harian/);
  assert.match(gr, /Tarik Catatan/);
  assert.match(gr, /listStudentAnecdotes/);
});
