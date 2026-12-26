# Standar Paritas Fitur, Cetak, PDF & Export/Import

> **Aturan Utama:** Jika sebuah fitur sudah memiliki **Pratinjau, Cetak A4/F4, PDF, Export Excel, Import Template, atau Pusat Download**, maka fitur lain yang sejenis **wajib** memiliki kelengkapan yang sama. Tidak boleh ada modul "setengah jadi".

## 1. Paket Standar Dokumen & Cetak
Setiap dokumen yang dapat dicetak atau diunduh WAJIB memakai utilitas terpusat berikut (jangan membuat mekanisme cetak/nama file ad-hoc sendiri):

1. **Pratinjau & Cetak:**
   - Kerangka lembar: `A4PreviewCanvas` + `DocumentSchoolKop` dari `src/components/A4DocumentShell.tsx`.
   - Modal pratinjau: `DocumentPreviewModal` dari `src/components/DocumentPreviewModal.tsx`.
   - Pemicu cetak browser: `triggerA4Print(printTitle)`.
2. **Export PDF (`A4` & `F4`):**
   - Gunakan `exportA4SheetsToPdf` / `generateA4SheetsPdfBlob` dari `src/utils/pdfExport.ts`.
   - Dukung `PaperSize = "A4" | "F4"` (baik portrait maupun landscape sesuai jenis dokumen).
   - Sertakan kop sekolah, tahun ajaran/semester, tanggal, dan blok tanda tangan wali kelas/kepala sekolah bila dokumen resmi.
3. **Export Excel (`.xlsx`):**
   - Gunakan `exceljs` dengan header tegas, lebar kolom rapi, dan kolom angka/tanggal terformat.
4. **Import Excel (`.xlsx`) *(untuk modul data massal/kurikulum)*:**
   - Sediakan **Unduh Template Kosong** dan **Modal Pratinjau Impor** sebelum menulis ke database (mengikuti pola `StudentImportPreviewModal`, `TpImportPreviewModal`, `GradeImportPreviewModal`).
5. **Standar Penamaan File:**
   - Wajib menambahkan builder khusus di `src/utils/downloadFilename.ts` (gunakan `sanitizeFileSegment`, `formatYearSegment`, `formatSemesterSegment`, `ensureFileExtension`).
   - Dilarang menyusun nama file dengan string mentah di komponen halaman.
6. **Pendaftaran di Pusat Download:**
   - Setiap dokumen cetak/export baru wajib didaftarkan ke `src/pages/PusatDownloadPage.tsx` pada kategori yang sesuai agar guru bisa mengunduh seluruh arsip kelas dari satu pintu.
7. **Pola UX Seragam:**
   - Aksi jamak (Impor / Ekspor / Cetak / Template) dikelompokkan dalam `ActionDropdown` atau tombol kanan pada `PageHeaderCard`.
   - Seluruh halaman menghormati `LockBanner` (semester terkunci), `EmptyStateBanner`, `AlertBanner`, dan `HelpGuideModal`.

## 1b. Standar Cetak Resmi Kemendikdasmen & UX Intuitif
Setiap dokumen resmi, rekap, dan administrasi kelas yang dicetak atau diekspor ke PDF (`A4` & `F4`, portrait maupun landscape) WAJIB memenuhi struktur administrasi sekolah resmi Kemendikdasmen:

1. **Kop Sekolah Resmi (`DocumentSchoolKop`):** Memuat logo sekolah (jika ada), nama satuan pendidikan, NPSN, alamat, kontak, serta judul dan subjudul dokumen yang tegas.
2. **Identitas Administrasi:** Menampilkan Satuan Pendidikan, Tahun Ajaran & Semester (Ganjil/Genap), Kelas & Fase (bila relevan), periode/bulan, dan nama Wali Kelas.
3. **Tabel Terstruktur & Ringkasan/Legenda:** Menggunakan border tegas (`border-slate-800`), pengulangan header tabel (`thead`) saat multi-halaman, baris kosong informatif bila data belum tersedia, total/rekap kelas di bagian bawah, serta legenda kode status (mis. `H=Hadir, S=Sakit, I=Izin, A=Alpa, T=Terlambat`).
4. **Penanggalan Fleksibel & Blok Tanda Tangan 2 Pihak (`.print-avoid-break.print-signature-block`):**
   - Tempat cetak diambil via `resolveSchoolReportPlace(school)` sesuai pengaturan `report_place_mode` sekolah.
   - Tanggal cetak bersifat **dapat disesuaikan (adjustable)** pada modal pratinjau dokumen (`PortalPdfPreviewModal` / `DocumentPreviewModal`, default ke `final_report_date` atau tanggal hari ini).
   - Blok tanda tangan di bawah dokumen selalu memuat **Kepala Sekolah** (kiri: `school.principal_name` & `NIP. school.principal_nip`) dan **Wali Kelas** (kanan: `activeClass.homeroom_teacher_name` / `session.full_name` & `NIP`), dibungkus `.print-avoid-break.print-signature-block` (`break-before: avoid; break-inside: avoid`) agar **tidak pernah berdiri sendirian di halaman 2/terakhir (*orphan signature*)**.
5. **Pemecahan Halaman & Larangan Sambungan Setelah Tanda Tangan:** Apabila isi dokumen (mis. ATP beserta Lampiran Rubrik KKTP, atau Kalender + Lampiran RME) tidak cukup rapi dalam 1 halaman, pecah menjadi **2+ halaman terpisah** (masing-masing sebagai lembar `.print-a4-paper[data-a4-sheet="true"]` tersendiri). **Dilarang** melanjutkan tabel atau lampiran baru pada halaman yang sama di bawah blok tanda tangan resmi Kepala Sekolah & Wali Kelas.
6. **Satu Toolbar Terpadu (Tanpa UI Berulang):** Untuk pratinjau 1 file dokumen multi-halaman, WAJIB membungkus seluruh lembar `.print-a4-paper[data-a4-sheet="true"]` di dalam **satu** `<A4PreviewCanvas multiPage={true}>` sehingga kontrol `A4 / F4 / Pas Layar / 75% / 100%` hanya tampil satu kali di atas dokumen.
7. **Default Cerdas, Bahasa Utuh & Standar MS Word (`.docx`):**
   - Setiap modul harian maupun perencanaan wajib langsung siap pakai — misalnya **Isi Kalender Standar SD** (termasuk libur nasional, Cuti Bersama, Awal Ramadhan, & Idul Fitri 2025–2028), **Isi Template Jadwal** (5/6 hari, JP resmi), **Tandai Semua Hadir** + **Hadir Minggu Ini**, **Generate Otomatis Jurnal**, serta **pratinjau selisih** sebelum menimpa data saat menarik ke E-Rapor.
   - **Tanpa Singkatan Kasual:** seluruh UI, cetak/PDF, Excel, dan Prompt AI wajib menulis kata utuh (**`Pilihan Ganda`**, **`Semester`**, **`Minggu`**, **`Jumlah`**, **`Tidak`**, **`Kelas`**, **`Bulan`**, **`Tahun`**).
   - **Standar Prompt Word (`.docx`) untuk Modul Ajar, Kisi-Kisi/Soal & Rubrik KKTP (`aiPromptBuilder.ts`):** 1 font global sinkron pilihan guru (`resolveWordMetrics`), 4 margin eksak & lebar area cetak bersih, `tblLayout=fixed`, `autofit=False`, `tblGrid`, `w:numPr` + *hanging indent* `0,55 cm`, header kosong, footer seragam garis tipis atas `0.5 pt #888888` + **`PAGE` / `NUMPAGES`**, `page_break_before=True`, gambar **`In Line with Text`** rasio seragam **`16:9` (`12,0 cm × 6,75 cm`)** siap *drag & drop* (`EXACTLY` + `0 dxa` + `<w:picture/>`) + caption `Gambar 1..N` (bebas 100% dari teks `"Prompt Gambar AI"` di dalam `.docx`; daftar prompt bernomor **1-ke-1** dikirim terpisah di pesan chat), blok TTD **4 kolom simetris rata kiri (`10% | 36% | 18% | 36%`)**, **anti-tanda-tangan-yatim (`keep_with_next=True`)**, **urutan halaman baku terkunci**, serta penghematan halaman lampiran yang tetap aman difotokopi.

## 2. Pengelompokan Tipe Modul & Standar Wajibnya

| Tipe Modul | Contoh | Standar Wajib |
|---|---|---|
| **A. Dokumen Resmi / Arsip** | Rapor Semester, Sampul/Biodata, Leger/Rekap Nilai, Buku Induk, Daftar Nilai | Preview Modal + Cetak + PDF (`A4` & `F4`) + Pusat Download + Penamaan `downloadFilename.ts` |
| **B. Rekap & Matriks** | Rekap Kehadiran, Ekstrakurikuler, Kokurikuler, **Rekap Absensi Bulanan**, **Prota & Promes** | Preview Modal + Cetak Landscape + PDF (`A4`/`F4`) + Export Excel + Pusat Download + Penamaan `downloadFilename.ts` |
| **C. Perencanaan Kurikulum** | **CP & TP**, **ATP**, **Jadwal Pelajaran**, **Modul Ajar** | Preview Modal + Cetak + PDF (`A4`/`F4`) + Export Excel *(kecuali Modul Ajar cukup PDF/Cetak)* + Template Import *(CP/TP/ATP/Jadwal)* + Pusat Download |
| **D. Log Proses Harian** | **Absensi Harian**, **Jurnal Mengajar**, **Catatan Siswa (Anekdot)** | Mobile Card View + Tombol Cepat + Lock Semester + Cetak/PDF Rekap Periodik + Export Excel Rekap + Pusat Download |

## 3. Matriks Paritas Fitur Lintas Modul

Legenda: ✅ Sudah ada · 🟡 Wajib dilengkapi (target Portal Terpadu) · ➖ Tidak relevan untuk modul ini

| Modul | Status | Preview | Cetak | PDF A4/F4 | Excel Export | Import + Template | Pusat Download | Mobile Card | Lock | HelpGuide |
|---|---|---|---|---|---|---|---|---|---|---|
| Data Siswa | Selesai | ✅ (`pdf_daftar_siswa`) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Mata Pelajaran | Existing | ➖ | ➖ | ➖ | ➖ | ➖ (Template 1-klik) | ➖ | 🟡 | ✅ | ✅ |
| **CP & TP** | Selesai | ✅ | ✅ | ✅ | ✅ (E-Rapor TP) | ✅ | ✅ | ✅ | ✅ | ✅ |
| **ATP (Alur Tujuan)** | Selesai (Fase 2) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Prota & Promes** | Selesai (Fase 2) | ✅ | ✅ | ✅ | ✅ | ➖ (otomatis dari ATP) | ✅ | ✅ | ✅ | ✅ |
| **Kalender Pendidikan (+ RME)** | Selesai (Fase 1) | ✅ (2 hal.) | ✅ | ✅ | ✅ (+ RME) | ✅ | ✅ | ✅ | ✅ | ✅ |
| **Jadwal Pelajaran** | Selesai (Fase 3+) | ✅ | ✅ | ✅ | ✅ | ✅ (Template 1-klik) | ✅ | ✅ | ✅ | ✅ |
| **Absensi Harian & Rekap Bulanan** | Selesai (Fase 1) | ✅ | ✅ | ✅ | ✅ | ➖ | ✅ | ✅ (wajib) | ✅ | ✅ |
| **Jurnal Mengajar** | Selesai (Fase 3+) | ✅ | ✅ | ✅ | ✅ | ➖ (Generate Otomatis) | ✅ | ✅ (wajib) | ✅ | ✅ |
| **Catatan Siswa (Anekdot)** | Selesai (Fase 3) | ✅ | ✅ | ✅ | ✅ | ➖ | ✅ | ✅ (wajib) | ✅ | ✅ |
| **Perangkat Ajar (KKTP / Modul Ajar / Ujian)** | Selesai (Fase 4) | ✅ (KKTP PDF + Prompt Word) | ✅ | ✅ (`pdf_kktp`) | ✅ (Admin Ujian) | ➖ | ✅ (`pdf_kktp`) | ✅ | ✅ | ✅ |
| **Perangkat Kelas (Struktur/Piket/Denah/Inventaris)** | Selesai (Fase 4) | ✅ (4 lembar) | ✅ | ✅ (`pdf_class_admin`) | ✅ | ➖ | ✅ | ✅ | ✅ | ✅ |
| **Bundel Supervisi (ZIP 13 Berkas)** | Selesai | ➖ | ➖ | ➖ | ✅ (13 arsip `.xlsx`) | ➖ | ✅ | ✅ | ✅ | ✅ |
| Input & Olah Nilai | Existing | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Kokurikuler SD | Selesai | ✅ | ✅ | ✅ | ✅ | ➖ | ✅ | ✅ | ✅ | ✅ |
| Ekstrakurikuler | Selesai | ✅ | ✅ | ✅ | ✅ | ➖ | ✅ | ✅ | ✅ | ✅ |
| Kehadiran & Catatan | Selesai + Tarik Fase 1 | ✅ | ✅ | ✅ | ✅ | ➖ | ✅ | ✅ | ✅ | ✅ |
| Rapor Semester & Sampul | Existing | ✅ | ✅ | ✅ | ➖ | ➖ | ✅ | ➖ (viewer A4) | ✅ | ✅ |
| Rekap Nilai Kelas (Leger) | Existing | ✅ | ✅ | ✅ | ✅ | ➖ | ✅ | ➖ (scroll matriks) | ✅ | ✅ |
| Buku Induk | Existing | ✅ | ✅ | ✅ | ➖ | ➖ | ✅ | ➖ (viewer A4) | ✅ | ✅ |

> **Catatan Konsistensi:** Saat mengembangkan modul baru di kolom `🟡`, cek kembali modul serupa yang sudah `✅` (contoh: sebelum membuat cetak **ATP / Jurnal / Rekap Absensi**, rujuk `GradebookPrintView.tsx`, `DocumentPreviewModal.tsx`, dan `pdfExport.ts`). Modul existing yang masih `🟡` (mis. cetak PDF Kokurikuler/Ekskul/Kehadiran) dijadwalkan untuk disamakan pada Fase 5 atau saat modul terkait disentuh.

## 4. Checklist Definition of Done (Per Fitur Baru)
- [ ] Menggunakan `PageHeaderCard`, `EmptyStateBanner`, `AlertBanner`, `LockBanner`, dan `HelpGuideModal`.
- [ ] Tombol aksi memakai `ActionButton` / `ActionDropdown` (`rounded-xl`, `h-10 sm:h-9 px-3.5 text-xs font-bold whitespace-nowrap shrink-0`) dengan urutan konsisten kiri → kanan: **Sekunder → `Cetak / Excel` → Primary (paling kanan)**, tanpa singkatan kasual.
- [ ] Jika punya cetak: tersedia **Preview Modal + Cetak + PDF (A4 & F4)** dengan `.print-signature-block` (anti-tanda-tangan-yatim) + builder nama file di `src/utils/downloadFilename.ts` + terdaftar di `PusatDownloadPage.tsx`.
- [ ] Jika punya Excel export/import: gunakan `exceljs` + modal pratinjau sebelum simpan impor.
- [ ] Teruji di lebar layar **Desktop (1280px+)** dan **HP (~390px)** tanpa tombol terpotong atau overflow liar, serta lulus `npm test` & `vite build`.
- [ ] Mematuhi RLS multi-tenant & kunci semester `is_final_locked`.
