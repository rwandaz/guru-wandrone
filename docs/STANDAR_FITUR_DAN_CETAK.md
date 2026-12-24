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
| Data Siswa | Existing | ➖ | ➖ | ➖ | ✅ | ✅ | ✅ | 🟡 | ✅ | ✅ |
| Mata Pelajaran | Existing | ➖ | ➖ | ➖ | ➖ | ➖ (Template 1-klik) | ➖ | 🟡 | ✅ | ✅ |
| **CP & TP** | Existing → Perluas | 🟡 | 🟡 | 🟡 | ✅ (E-Rapor TP) | ✅ | ✅ | 🟡 | ✅ | ✅ |
| **ATP (Alur Tujuan)** | Rencana Fase 2 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 |
| **Prota & Promes** | Rencana Fase 2 | 🟡 | 🟡 | 🟡 | 🟡 | ➖ (otomatis dari ATP) | 🟡 | ➖ (scroll matriks) | 🟡 | 🟡 |
| **Kalender Pendidikan** | Rencana Fase 1 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 |
| **Jadwal Pelajaran** | Rencana Fase 3 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 |
| **Absensi Harian & Rekap Bulanan** | Rencana Fase 1 | 🟡 | 🟡 | 🟡 | 🟡 | ➖ | 🟡 | 🟡 (wajib) | 🟡 | 🟡 |
| **Jurnal Mengajar** | Rencana Fase 3 | 🟡 | 🟡 | 🟡 | 🟡 | ➖ | 🟡 | 🟡 (wajib) | 🟡 | 🟡 |
| **Catatan Siswa (Anekdot)** | Rencana Fase 3 | 🟡 | 🟡 | 🟡 | 🟡 | ➖ | 🟡 | 🟡 (wajib) | 🟡 | 🟡 |
| **Modul Ajar / RPP Ringkas** | Rencana Fase 4 | 🟡 | 🟡 | 🟡 | ➖ | ➖ | 🟡 | 🟡 | 🟡 | 🟡 |
| Input & Olah Nilai | Existing | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 | ✅ | ✅ |
| Kokurikuler SD | Existing | 🟡 | 🟡 | 🟡 | ✅ | ➖ | ✅ | 🟡 | ✅ | ✅ |
| Ekstrakurikuler | Existing | 🟡 | 🟡 | 🟡 | ✅ | ➖ | ✅ | 🟡 | ✅ | ✅ |
| Kehadiran & Catatan | Existing → Integrasi | 🟡 | 🟡 | 🟡 | ✅ | ➖ | ✅ | 🟡 | ✅ | ✅ |
| Rapor Semester & Sampul | Existing | ✅ | ✅ | ✅ | ➖ | ➖ | ✅ | ➖ (viewer A4) | ✅ | ✅ |
| Rekap Nilai Kelas (Leger) | Existing | ✅ | ✅ | ✅ | ✅ | ➖ | ✅ | ➖ (scroll matriks) | ✅ | ✅ |
| Buku Induk | Existing | ✅ | ✅ | ✅ | ➖ | ➖ | ✅ | ➖ (viewer A4) | ✅ | ✅ |

> **Catatan Konsistensi:** Saat mengembangkan modul baru di kolom `🟡`, cek kembali modul serupa yang sudah `✅` (contoh: sebelum membuat cetak **ATP / Jurnal / Rekap Absensi**, rujuk `GradebookPrintView.tsx`, `DocumentPreviewModal.tsx`, dan `pdfExport.ts`). Modul existing yang masih `🟡` (mis. cetak PDF Kokurikuler/Ekskul/Kehadiran) dijadwalkan untuk disamakan pada Fase 5 atau saat modul terkait disentuh.

## 4. Checklist Definition of Done (Per Fitur Baru)
- [ ] Menggunakan `PageHeaderCard`, `EmptyStateBanner`, `AlertBanner`, `LockBanner`, dan `HelpGuideModal`.
- [ ] Jika punya cetak: tersedia **Preview Modal + Cetak + PDF (A4 & F4)** + builder nama file di `src/utils/downloadFilename.ts` + terdaftar di `PusatDownloadPage.tsx`.
- [ ] Jika punya Excel export/import: gunakan `exceljs` + modal pratinjau sebelum simpan impor.
- [ ] Teruji di lebar layar **Desktop (1280px+)** dan **HP (~390px)** tanpa tombol terpotong atau overflow liar.
- [ ] Mematuhi RLS multi-tenant & kunci semester `is_final_locked`.
