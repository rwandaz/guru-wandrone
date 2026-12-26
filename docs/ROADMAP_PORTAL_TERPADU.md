# Roadmap Portal Pembelajaran Terpadu — Guru WanDrone

- **Baseline Repo:** `rwandaz/guru-wandrone` (`v0.2.5`, domain `https://guru.wandrone.web.id/`)
- **Titik Rollback Web:** tag git `backup-pre-portal-v0.2.5-2026-12-24` (`cd70036`) & arsip lokal di `ERAPORT-BACKUP-DATA/rollback_2026-12-24_v0.2.5/`
- **Snapshot DB sebelum migrasi:** ⚠️ Perlu **Backup Manual terbaru** melalui `http://127.0.0.1:4820` (snapshot terakhir bertanggal `2026-12-13`) sebelum menjalankan migrasi `026+`.

## Arsitektur Alur Data

```mermaid
flowchart LR
    A["Setup & Kalender\n(Sekolah, TA, Kalender,\nSiswa, Mapel, Jadwal)"]
    B["Perencanaan Kurikulum\n(CP → TP → ATP →\nProta/Promes → KKTP)"]
    C["Proses Harian\n(Absensi Harian, Jurnal,\nCatatan Siswa)"]
    D["Penilaian\n(Formatif, SLM per TP,\nSTS, SAS, Kokurikuler, Ekskul)"]
    E["Produk Akhir E-Rapor\n(Rapor, Rekap, Buku Induk,\nPusat Download, Sync Dapodik)"]

    A --> B --> C --> D --> E
    C -.->|"Sinkron dgn pratinjau selisih"| E
    B -.->|"Mirror TP → SLM (Mig. 017)"| D
```

## Skema Database Additive (`026+`)
Semua tabel baru wajib `school_id`, RLS `private.user_has_school_access(school_id)`, `GRANT` mengikuti `013_grade_processing_assessments.sql`, dan indeks komposit.

- **Perluasan `public.tujuan_pembelajaran`:** `atp_order`, `material_scope`, `jp_allocation`, `planned_month`, `planned_week`, `taxonomy_level`, `kktp_criteria`, `status`.
- **Migrasi `026`:** `academic_calendar_events`, `daily_attendance_entries` (`UNIQUE (student_enrollment_id, attendance_date)` + helper sinkron ke `student_attendance`).
- **Migrasi `027`:** `lesson_schedules`, `teaching_journals`, `student_anecdote_notes`.
- **Migrasi `028` *(opsional)*:** `teaching_modules` (Modul Ajar / RPP Ringkas).

## Rencana File Modular Baru
- Halaman: `src/pages/CalendarSettingsPage.tsx`, `src/pages/AtpPage.tsx`, `src/pages/ProtaPromesPage.tsx`, `src/pages/SchedulePage.tsx`, `src/pages/DailyAttendancePage.tsx`, `src/pages/TeachingJournalPage.tsx`, `src/pages/StudentNotesPage.tsx`, `src/pages/TeachingModulesPage.tsx` *(opsional)*.
- API & Helper: `src/api/learningPortalApi.ts`, `src/utils/academicCalendar.ts`, `src/utils/atpExport.ts`.
- Sentuhan minimal file existing: `src/types.ts`, `src/App.tsx`, `src/components/Layout.tsx`, `src/components/HelpGuideModal.tsx`, `src/utils/downloadFilename.ts`, `src/pages/PusatDownloadPage.tsx`, `src/pages/DashboardPage.tsx`, `src/pages/GradingPages.tsx` *(integrasi tarik absensi & referensi anekdot di `KehadiranNotesPage`)*.

## Status Tahapan

### Fase 0 — Pengamanan & Fondasi Proyek
- [x] Backup web lokal (`git tag`, `git bundle`, `tar.gz`, `SHA256SUMS.txt`).
- [x] Rename repo ke `rwandaz/guru-wandrone` & aktifkan domain `https://guru.wandrone.web.id/` (SSL aktif).
- [x] Dokumentasi standar proyek (`README.md`, `AGENTS.md`, `DESIGN_SYSTEM.md`, `STANDAR_FITUR_DAN_CETAK.md`, `ROADMAP_PORTAL_TERPADU.md`).
- [ ] Backup Manual database *live* terbaru dari `http://127.0.0.1:4820`.
- [ ] Tambah `https://guru.wandrone.web.id` di Supabase Auth URL Configuration (bila belum).

### Fase 1 — Beranda Tile Berikon, Kalender Pendidikan & Absensi Harian
- [x] Branch kerja `feat/portal-fase-1` sudah dibuat & di-merge ke `main` (`ef442ef`).
- [x] Migrasi lokal `026` (kolom ATP di `tujuan_pembelajaran` + `academic_calendar_events` + `daily_attendance_entries`) siap dijalankan ke Supabase live.
- [x] Bangun **Beranda Portal (kartu tile menarik berikon, tanpa sidebar)** dengan judul kategori besar (`DATA`, `PERENCANAAN KURIKULUM`, `PROSES PEMBELAJARAN`, `PENILAIAN`, `PRODUK AKHIR · E-RAPOR`) & tombol `Home`/`Dashboard` di header.
- [x] Pertahankan **bilah samping (sidebar) E-Rapor 100% utuh** (tidak ditambah/dikurangi/diubah); tambahkan hanya tombol **`Home`** di header dan tombol **`Tarik`** pada halaman terkait (`Kehadiran & Catatan`).
- [x] Implementasi `CalendarSettingsPage` & `DailyAttendancePage` (tanpa sidebar, cukup tombol `Home`; 3 tab: Input Harian mobile-first, Rekap Bulanan 1–31, Sinkron ke E-Rapor dgn pratinjau selisih).
- [x] Cetak/PDF A4/F4 & Excel untuk Kalender & Rekap Absensi Bulanan + daftarkan di `PusatDownloadPage` & `downloadFilename.ts`.

### Fase 2 — Kurikulum Terpadu: CP → TP → ATP → Prota/Promes
- [x] Branch kerja `feat/portal-fase-2` dibuat dari `main` (`ef442ef`).
- [x] Implementasi `src/api/atpApi.ts` & `src/pages/AtpPage.tsx` (urutkan TP naik/turun, lingkup materi, JP, bulan/minggu, level kognitif, KKTP, status, distribusi JP otomatis, mobile card view, & fallback ramah bila kolom `026` belum aktif).
- [x] Implementasi `src/pages/ProtaPromesPage.tsx` (matriks Program Semester & ringkasan Program Tahunan otomatis dari ATP).
- [x] Cetak/PDF A4/F4 resmi Kemendikdasmen (`AtpDocumentSheets.tsx`), Excel Export, Template Import + Preview Modal (`AtpImportPreviewModal.tsx`), builder nama file (`downloadFilename.ts`), dan integrasi penuh `PusatDownloadPage` + `StandalonePreviewPage`.

### Fase 3 — Jadwal, Jurnal Mengajar & Catatan Siswa
- [x] Migrasi lokal `027` (`lesson_schedules`, `teaching_journals`, `student_anecdote_notes` — belum diterapkan ke Supabase live).
- [x] Implementasi `SchedulePage`, `TeachingJournalPage` (tarik snapshot H/S/I/A & perbarui status TP/ATP), dan `StudentNotesPage` (tanpa sidebar, tombol `Home` di header, desktop + mobile).
- [x] Cetak/PDF A4/F4 resmi Kemendikdasmen & Excel rekap Jadwal, Jurnal, dan Catatan Siswa + daftarkan di `PusatDownloadPage` & `StandalonePreviewPage`.
- [x] Panel tombol `Tarik Catatan` (referensi catatan anekdot) di `KehadiranNotesPage` (`GradingPages.tsx`) lengkap dengan opsi gabung/timpa & proteksi `is_final_locked`.

### Fase 4 — Pengayaan Perangkat Ajar, Administrasi Kelas & Offline Parity
- [x] `PerangkatAjarPage.tsx` (KKTP cetak fisik `pdf_kktp`, Prompt Generator AI 1 halaman penuh Modul Ajar `PRD-SD-2.0` standar alat asli MS Word, serta Kisi-Kisi, Soal & Administrasi Ujian).
- [x] `ClassAdminPage.tsx` (Struktur, Piket, Denah, Inventaris + cetak 4 lembar `pdf_class_admin` & ekspor Excel).
- [x] Template Jadwal Pelajaran SD 1 klik (`SchedulePage.tsx`), Jurnal Mengajar Otomatis (`teachingJournalGenerator.ts`), Kalender Libur Nasional 2025–2028 + 2-mode filter semester, dan Bundel Supervisi ZIP 13 berkas (`supervisionBundleExport.ts`).
- [x] Penyesuaian dasar `offlineSupabaseShim.ts` & PWA (`public/manifest.json`, `public/sw.js`).

### Fase 5 — Paritas Cetak Penuh & Hardening Kualitas
- [x] Lengkapi paritas Preview / Cetak / PDF A4 & F4 untuk `Daftar Peserta Didik` (`pdf_daftar_siswa`), `CP/TP`, `KKTP`, `Kokurikuler`, `Ekskul`, `Kehadiran`, `Kalender 2 halaman`, dan `Perangkat Kelas` + aturan anti-tanda-tangan-yatim (`.print-signature-block`).
- [x] Aktifkan `npm test` (34 unit & invariant tests) otomatis di GitHub Actions (`.github/workflows/deploy-pages.yml`).
- [ ] Audit RLS lintas sekolah periodik, uji kunci semester (`is_final_locked`) end-to-end, dan uji regresi Dapodik Sync pada rilis besar berikutnya.
