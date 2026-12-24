import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import ExcelJS from "exceljs";

const require = createRequire(import.meta.url);
const { chromium } = require(
  "/home/rwanda/.local/lib/nodejs/node-v24.22.1-linux-x64/lib/node_modules/playwright"
);

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHROMIUM_PATH = "/snap/bin/chromium";

function createFixtureBundle({ includePortalTables = true } = {}) {
  const bundle = {
    meta: {
      file_name: "gate1-fixture.db",
      exported_at: "2026-12-24T00:00:00Z",
      app_version: "0.2.5",
      schema_version: includePortalTables ? 26 : 25,
    },
    tables: {
      schools: [
        {
          id: "school-1",
          npsn: "10600001",
          name: "SDN 01 WanDrone",
          education_level_code: "SD",
          address: "Jl. Pendidikan No. 1",
          village: "Kemuning",
          district: "Kemuning",
          city: "Palembang",
          province: "Sumatera Selatan",
          principal_name: "Dra. Siti Aminah, M.Pd.",
          principal_nip: "197001011995012001",
          report_place_mode: "city",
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
          enabled_features: { erapor_live_sync: true },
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
          start_date: "2026-07-01",
          end_date: "2026-12-31",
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
      grade_levels: [
        {
          id: 4,
          education_level_code: "SD",
          phase_code: "B",
          grade_number: 4,
          label: "Kelas 4",
        },
      ],
      class_groups: [
        {
          id: "class-1",
          school_id: "school-1",
          academic_year_id: "year-open",
          grade_level_id: 4,
          name: "IV-A",
          homeroom_teacher_name: "Budi Santoso, S.Pd.",
          homeroom_teacher_nip: "198501012010011001",
          is_active: true,
        },
        {
          id: "class-locked",
          school_id: "school-1",
          academic_year_id: "year-locked",
          grade_level_id: 4,
          name: "IV-A",
          homeroom_teacher_name: "Budi Santoso, S.Pd.",
          homeroom_teacher_nip: "198501012010011001",
          is_active: true,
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
        {
          id: "enr-locked-1",
          school_id: "school-1",
          academic_year_id: "year-locked",
          class_group_id: "class-locked",
          student_id: "stu-1",
          attendance_number: 1,
        },
      ],
      subjects: [
        {
          id: "sub-1",
          school_id: "school-1",
          name: "Matematika",
          code: "MTK",
          is_active: true,
          sort_order: 1,
        },
      ],
      tujuan_pembelajaran: [
        {
          id: "tp-1",
          school_id: "school-1",
          academic_year_id: "year-open",
          subject_id: "sub-1",
          grade_level_id: 4,
          code: "TP.1",
          description: "Memahami bilangan cacah sampai 10.000",
        },
      ],
      student_attendance: [
        {
          id: "sa-1",
          school_id: "school-1",
          student_enrollment_id: "enr-1",
          period_type: "AKHIR_SEMESTER",
          sick_days: 5,
          permission_days: 1,
          absent_days: 0,
        },
        {
          id: "sa-3",
          school_id: "school-1",
          student_enrollment_id: "enr-3",
          period_type: "AKHIR_SEMESTER",
          sick_days: 4,
          permission_days: 2,
          absent_days: 1,
        },
      ],
      homeroom_notes: [
        {
          id: "hn-1",
          school_id: "school-1",
          student_enrollment_id: "enr-1",
          period_type: "AKHIR_SEMESTER",
          teacher_note: "Pertahankan prestasi belajarmu.",
          promotion_status: "",
        },
      ],
      extracurriculars: [],
      p5_projects: [],
      p5_dimensions: [],
      student_subject_summaries: [],
      report_card_snapshots: [],
    },
  };

  if (includePortalTables) {
    bundle.tables.academic_calendar_events = [];
    // Seed daily entries only for Andi (S) and Bunga (I), leaving Cahyo with 0 recorded days
    bundle.tables.daily_attendance_entries = [
      {
        id: "dae-1",
        school_id: "school-1",
        academic_year_id: "year-open",
        class_group_id: "class-1",
        student_enrollment_id: "enr-1",
        attendance_date: "2026-12-10",
        status: "S",
        note: "Demam",
      },
      {
        id: "dae-2",
        school_id: "school-1",
        academic_year_id: "year-open",
        class_group_id: "class-1",
        student_enrollment_id: "enr-2",
        attendance_date: "2026-12-10",
        status: "I",
        note: "Acara keluarga",
      },
    ];
  }
  return bundle;
}

const OFFLINE_ACCOUNT = {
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

async function startVitePreview() {
  const proc = spawn(
    process.execPath,
    [
      path.join(process.cwd(), "node_modules/vite/bin/vite.js"),
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      String(PORT),
      "--strictPort",
    ],
    {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
    }
  );

  let logs = "";
  proc.stdout.on("data", (d) => (logs += d.toString()));
  proc.stderr.on("data", (d) => (logs += d.toString()));

  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/offline`);
      if (res.ok) return proc;
    } catch {
      // Wait for preview server
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  proc.kill("SIGTERM");
  throw new Error(`Vite preview failed to start on ${BASE_URL}:\n${logs}`);
}

async function attachOfflineRoutes(page, bundle) {
  await page.route("**/api/offline/status", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        available: true,
        file_name: bundle.meta.file_name,
        exported_at: bundle.meta.exported_at,
        app_version: bundle.meta.app_version,
        schema_version: bundle.meta.schema_version,
        accounts: [OFFLINE_ACCOUNT],
      }),
    });
  });

  await page.route("**/api/offline/bundle**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(bundle),
    });
  });
}

async function assertNoHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  assert.ok(
    metrics.scrollWidth <= metrics.innerWidth + 1,
    `Horizontal overflow detected at ${label}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`
  );
}

async function buildSampleImportWorkbookBuffer() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Template Kalender");
  ws.addRow(["TEMPLATE IMPOR KALENDER"]);
  ws.addRow(["Panduan"]);
  ws.addRow([
    "Tanggal Mulai (YYYY-MM-DD)",
    "Tanggal Selesai (Opsional)",
    "Nama Kegiatan / Hari Libur",
    "Jenis",
    "Hari Efektif (YA/TIDAK)",
    "Keterangan",
  ]);
  ws.addRow([
    "2026-10-28",
    "",
    "Peringatan Sumpah Pemuda",
    "KEGIATAN_SEKOLAH",
    "YA",
    "Upacara di sekolah",
  ]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

async function main() {
  const server = await startVitePreview();
  const browser = await chromium.launch({
    executablePath: CHROMIUM_PATH,
    headless: true,
  });

  try {
    // =========================================================================
    // 1. DESKTOP (1280x800) FULL PORTAL + E-RAPOR FLOW
    // =========================================================================
    const desktopCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      acceptDownloads: true,
    });
    const page = await desktopCtx.newPage();
    const desktopErrors = [];
    page.on("pageerror", (e) => desktopErrors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") desktopErrors.push(`console.error: ${m.text()}`);
    });

    await attachOfflineRoutes(page, createFixtureBundle({ includePortalTables: true }));
    await page.goto(`${BASE_URL}/offline`, { waitUntil: "networkidle" });

    // Wait for Portal Home
    await page.getByText("Portal Pembelajaran Terpadu Guru WanDrone").waitFor({ timeout: 15000 });
    await assertNoHorizontalOverflow(page, "Desktop PortalHome");

    // Verify 5 exact category headings & NO sidebar
    assert.equal(await page.locator("aside").count(), 0, "Portal Home must not render <aside> sidebar");
    for (const heading of [
      "DATA",
      "PERENCANAAN KURIKULUM",
      "PROSES PEMBELAJARAN",
      "PENILAIAN",
      "PRODUK AKHIR · E-RAPOR",
    ]) {
      await page.getByRole("heading", { name: heading, exact: true }).waitFor();
    }

    // Open Kalender Pendidikan -> stays in Portal shell (no sidebar + Home header button)
    await page.getByRole("button", { name: /Kalender Pendidikan/i }).click();
    await page.getByRole("heading", { name: /Kalender Pendidikan & Hari Efektif/i }).waitFor();
    assert.equal(await page.locator("aside").count(), 0, "Calendar page must not render <aside>");
    await page.getByRole("button", { name: /^Home$/i }).waitFor();
    await assertNoHorizontalOverflow(page, "Desktop Calendar");

    // Click "Isi Kalender Standar SD"
    await page.getByRole("button", { name: /Isi Kalender Standar SD/i }).first().click();
    await page.locator("table").getByText(/Hari Kemerdekaan RI \(17 Agustus\)/i).waitFor({ timeout: 10000 });

    // Open Cetak & Excel -> Pratinjau & Cetak PDF (A4), verify Kemendikdasmen kop, printDate, A4/F4, NIP signatures
    await page.getByRole("button", { name: /Cetak & Excel/i }).click();
    await page.getByRole("menuitem", { name: /Pratinjau & Cetak PDF \(A4\)/i }).click();

    const pdfGroup = page.getByRole("group", { name: /Pilih ukuran kertas PDF/i });
    await pdfGroup.waitFor({ timeout: 20000 });
    await page.locator('input[type="date"]').first().waitFor();
    const previewSheet = page.locator('[data-a4-sheet="true"]').first();
    await previewSheet.waitFor({ state: "visible", timeout: 10000 });
    const previewBodyText = await previewSheet.innerText();
    assert.match(previewBodyText, /SDN 01 WANDRONE/i);
    assert.match(previewBodyText, /Kepala Sekolah/);
    assert.match(previewBodyText, /Wali Kelas IV-A/);
    assert.match(previewBodyText, /NIP\./);

    // Toggle F4 and verify it regenerates cleanly
    await pdfGroup.getByRole("button", { name: "F4", exact: true }).click();
    await page.getByRole("button", { name: /Cetak \(F4\)/i }).waitFor({ timeout: 20000 });
    await page.getByRole("button", { name: "Tutup", exact: true }).click();

    // Test Template Download & Excel Import Preview Modal
    await page.getByRole("button", { name: /Cetak & Excel/i }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("menuitem", { name: /Unduh Template Impor Excel/i }).click(),
    ]);
    assert.equal(download.suggestedFilename(), "Template_Import_Kalender_Pendidikan.xlsx");

    const sampleXlsx = await buildSampleImportWorkbookBuffer();
    await page.locator('input[type="file"][accept*=".xlsx"]').setInputFiles({
      name: "kalender_import.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: sampleXlsx,
    });
    await page.getByText(/Peringatan Sumpah Pemuda/i).first().waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: /Batal/i }).click();

    // Switch to Locked Year -> verify LockBanner & disabled mutation buttons
    const yearSelect = page.getByRole("combobox", { name: /Pilih Tahun Ajaran/i });
    await yearSelect.selectOption("year-locked");
    await page.getByText(/TERKUNCI/i).first().waitFor();
    assert.equal(
      await page.getByRole("button", { name: /Isi Kalender Standar SD/i }).first().isDisabled(),
      true,
      "Isi Kalender Standar SD must be disabled when locked"
    );
    await yearSelect.selectOption("year-open");

    // Go Home -> Open Absensi Harian -> Monthly Recap & Sync Tab
    await page.getByRole("button", { name: /^Home$/i }).click();
    await page.getByRole("button", { name: /^BARU Absensi Harian/i }).click();
    await page.getByRole("heading", { name: /Absensi Harian & Rekap Bulanan/i }).waitFor();
    assert.equal(await page.locator("aside").count(), 0, "Daily Attendance must not render <aside>");

    await page.getByRole("button", { name: /Tandai Semua Hadir/i }).click();
    await page.getByRole("button", { name: /Simpan Absensi/i }).first().click();
    await page.getByText(/berhasil disimpan|tersimpan/i).first().waitFor({ timeout: 10000 });

    // Tab 2: Rekap Bulanan + PDF Preview A4/F4
    await page.getByRole("button", { name: /2\. Rekap Bulanan/i }).click();
    await page.locator("table").getByText("Andi Pratama").first().waitFor();
    await page.getByRole("button", { name: /Pratinjau & Cetak \(A4\/F4\)/i }).click();
    const attPdfGroup = page.getByRole("group", { name: /Pilih ukuran kertas PDF/i });
    await attPdfGroup.waitFor({ timeout: 20000 });
    await attPdfGroup.getByRole("button", { name: "F4", exact: true }).click();
    await page.getByRole("button", { name: /Cetak \(F4\)/i }).waitFor({ timeout: 20000 });
    await page.getByRole("button", { name: "Tutup", exact: true }).click();

    // Tab 3: Sinkron ke E-Rapor
    await page.getByRole("button", { name: /3\. Sinkron ke E-Rapor/i }).click();
    await page.locator("table").getByText("Cahyo Nugroho").first().waitFor();

    // Go Home -> Buka E-Rapor -> verify sidebar & Home header button
    await page.getByRole("button", { name: /^Home$/i }).click();
    await page.getByRole("button", { name: /Buka E-Rapor/i }).click();
    await page.locator("aside").waitFor({ state: "visible" });
    await page.getByRole("button", { name: /^Home$/i }).waitFor();
    await assertNoHorizontalOverflow(page, "Desktop E-Rapor");

    // Navigate to Kehadiran & Catatan -> verify Tarik dari Absensi Harian
    await page.locator("aside").getByRole("button", { name: /Kehadiran & Catatan/i }).click();
    const pullBtn = page.getByRole("button", { name: /Tarik dari Absensi Harian/i });
    await pullBtn.waitFor();
    await pullBtn.click();
    await page.getByText(/Tarik Ketidakhadiran dari Absensi Harian/i).waitFor({ timeout: 10000 });
    await page.getByText(/Hasil Absensi Harian \(S\/I\/A\)/i).waitFor();
    await page.getByRole("button", { name: /Terapkan Perubahan/i }).waitFor();
    await page.getByRole("button", { name: /Batal/i }).click();

    // Locked check on KehadiranNotesPage
    await yearSelect.selectOption("year-locked");
    await page.getByText(/TERKUNCI/i).first().waitFor();
    assert.equal(await pullBtn.isDisabled(), true, "Tarik dari Absensi Harian must be disabled when locked");
    await yearSelect.selectOption("year-open");

    // Navigate to Pusat Download -> verify 5 new Portal Fase 1 entries
    await page.locator("aside").getByRole("button", { name: /Pusat Download/i }).click();
    await page.getByText("Kalender Pendidikan & Hari Efektif").waitFor();
    await page.getByText("Kalender Pendidikan Semester").waitFor();
    await page.getByText("Template Impor Kalender Pendidikan").waitFor();
    assert.equal(
      await page.getByText("Rekap Absensi Harian Bulanan (1–31)").count(),
      2,
      "Expected both PDF and XLSX entries for Rekap Absensi Harian Bulanan (1–31)"
    );

    assert.deepEqual(desktopErrors, [], `Unexpected desktop console/page errors:\n${desktopErrors.join("\n")}`);
    await desktopCtx.close();

    // =========================================================================
    // 2. MOBILE (390x844) RESPONSIVENESS & DAILY ATTENDANCE CARDS CHECK
    // =========================================================================
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const mPage = await mobileCtx.newPage();
    const mobileErrors = [];
    mPage.on("pageerror", (e) => mobileErrors.push(`pageerror: ${e.message}`));
    mPage.on("console", (m) => {
      if (m.type() === "error") mobileErrors.push(`console.error: ${m.text()}`);
    });

    await attachOfflineRoutes(mPage, createFixtureBundle({ includePortalTables: true }));
    await mPage.goto(`${BASE_URL}/offline`, { waitUntil: "networkidle" });
    await mPage.getByText("Portal Pembelajaran Terpadu Guru WanDrone").waitFor({ timeout: 15000 });
    await assertNoHorizontalOverflow(mPage, "Mobile PortalHome (390px)");

    // Open Absensi Harian on Mobile
    await mPage.getByRole("button", { name: /^BARU Absensi Harian/i }).click();
    await mPage.getByRole("heading", { name: /Absensi Harian & Rekap Bulanan/i }).waitFor();
    await assertNoHorizontalOverflow(mPage, "Mobile DailyAttendance (390px)");

    // Verify md:hidden vertical mobile cards and sticky mobile action bar
    const mobileCards = mPage.locator(".md\\:hidden").first();
    await mobileCards.waitFor({ state: "visible" });
    const homeBtnBox = await mPage.getByRole("button", { name: /^Home$/i }).boundingBox();
    assert.ok(homeBtnBox && homeBtnBox.height >= 38, `Mobile Home button height expected ~40px, got ${homeBtnBox?.height}`);

    const stickySaveBtn = mPage.locator(".sticky").getByRole("button", { name: /Simpan Absensi/i });
    await stickySaveBtn.waitFor({ state: "visible" });
    const stickyBox = await stickySaveBtn.boundingBox();
    assert.ok(stickyBox && stickyBox.height >= 38, `Sticky mobile Simpan button height expected ~40px, got ${stickyBox?.height}`);

    // Open Calendar on Mobile and verify zero overflow
    await mPage.getByRole("button", { name: /^Home$/i }).click();
    await mPage.getByRole("button", { name: /Kalender Pendidikan/i }).click();
    await mPage.getByRole("heading", { name: /Kalender Pendidikan & Hari Efektif/i }).waitFor();
    await assertNoHorizontalOverflow(mPage, "Mobile Calendar (390px)");

    assert.deepEqual(mobileErrors, [], `Unexpected mobile console/page errors:\n${mobileErrors.join("\n")}`);
    await mobileCtx.close();

    // =========================================================================
    // 3. LEGACY OFFLINE BACKUP WITHOUT 026 TABLES (NO CRASH CHECK)
    // =========================================================================
    const legacyCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const lPage = await legacyCtx.newPage();
    const legacyErrors = [];
    lPage.on("pageerror", (e) => legacyErrors.push(`pageerror: ${e.message}`));
    lPage.on("console", (m) => {
      if (m.type() === "error") legacyErrors.push(`console.error: ${m.text()}`);
    });
    await attachOfflineRoutes(lPage, createFixtureBundle({ includePortalTables: false }));
    await lPage.goto(`${BASE_URL}/offline`, { waitUntil: "networkidle" });
    await lPage.getByText("Portal Pembelajaran Terpadu Guru WanDrone").waitFor({ timeout: 15000 });
    await lPage.getByRole("button", { name: /Kalender Pendidikan/i }).click();
    await lPage.getByRole("heading", { name: /Kalender Pendidikan & Hari Efektif/i }).waitFor();
    await lPage.getByRole("button", { name: /^Home$/i }).click();
    await lPage.getByRole("button", { name: /^BARU Absensi Harian/i }).click();
    await lPage.getByRole("heading", { name: /Absensi Harian & Rekap Bulanan/i }).waitFor();
    assert.deepEqual(legacyErrors, [], `Unexpected legacy-backup errors:\n${legacyErrors.join("\n")}`);
    await legacyCtx.close();

    console.log("E2E PASS: Desktop (1280x800), Mobile (390x844), PDF A4/F4, Excel Template/Import, Lock, E-Rapor Pull, Pusat Download, & Legacy Backup checks all succeeded.");
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
}

main().catch((err) => {
  console.error("E2E FAIL:", err);
  process.exit(1);
});
