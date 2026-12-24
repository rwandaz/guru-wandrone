# Design System & Kontrak UI — Guru WanDrone

Panduan visual dan tata letak agar seluruh halaman lama maupun modul **Portal Pembelajaran Terpadu** terasa sebagai satu aplikasi yang utuh, tegas, dan stabil di **Desktop** maupun **HP**.

## 1. Palet Warna Resmi (`tailwind.config.js` & `src/index.css`)

| Peran | Token / Hex | Pemakaian |
|---|---|---|
| Ink (Gelap Utama) | `wan-ink` / `#0A0E16` | Sidebar, header tabel, ikon badge header, kartu KPI utama, header modal |
| Surface Gelap 2 | `#161F2E` / `#132229` | Panel hover sidebar, box status gelap, tombol sekunder gelap |
| Border Gelap | `#232B38` | Pemisah di dalam sidebar & kartu gelap |
| Teal Primer (Bright) | `wan-teal` / `#2DD4BF` | Garis aksen atas 4px, item sidebar aktif, tombol aksi utama, highlight teks gelap |
| Teal Deep | `wan-tealDeep` / `#0F766E` | Aksi di latar terang, teks penekanan, border hover aktif, badge fase |
| Teal Soft | `wan-tutwuriLight` / `#CCFBF1` | Latar badge aktif, alert sukses, tombol sekunder utama (`bg-[#CCFBF1] border-[#0F766E]`) |
| Canvas (Mist) | `wan-mist` / `#F3F5F8` | Latar area `<main>` dan baris sekunder |
| Border Garis | `wan-line` / `#D6DCE5` | Border kartu putih, header, input standar |
| Teks Utama | `wan-slate` / `#3A4657` | Teks isi & subjudul di latar terang |
| Teks Gelap Muted | `#9FB0C4` / `#E8EEF4` | Subjudul / teks utama di atas `#0A0E16` |
| Status | `emerald-600`, `amber-100/400/900`, `rose-100/300/900`, `blue-100/800` | Selesai/Hadir, Peringatan/Kunci/Sakit, Error/Alpa, Izin/Info |

## 2. Tipografi & Geometri
- **Display / Judul / KPI:** `font-display` (`Barlow Semi Condensed`), tegas & hemat ruang.
- **Body / Label / Tombol:** `font-sans` (`IBM Plex Sans`), ukuran minimum `12px` (`text-xs`) untuk konten utama; `text-[11px]`/`text-[10px]` hanya untuk badge kompak & caption sekunder.
- **Kode / NIP / NIS / Tanggal / Angka Kolom:** `font-mono` (`JetBrains Mono`) + `tabular-nums`.
- **Radius & Kepadatan:**
  - Kartu & kontrol standar memakai **`rounded-lg`** (bukan `rounded-2xl` yang terlalu longgar).
  - Padding area kerja: dikelola terpusat di `src/components/Layout.tsx` agar sejajar dengan header dan tidak dempet kiri/kanan — Mode Portal: **`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8`** (`py-4 sm:py-5`); Mode E-Rapor: **`max-w-[1520px] mx-auto px-3.5 sm:px-5 lg:px-7`** (`py-3.5 sm:py-5`); jarak antar blok: **`space-y-3.5`**.
  - Tinggi kontrol standar: **`h-9`** di desktop, **`h-10`** untuk kontrol sentuh utama di mobile.
  - Label tombol aksi wajib **polos & ringkas** (tanpa menyisipkan angka rekomendasi/dinamis seperti `(3 JP/mgg)` di dalam teks tombol — taruh detailnya di modal/info card).
  - Bayangan tipis & rapi: `shadow-sm` untuk kartu utama/header, border tajam `#D6DCE5`.

## 3. Dua Mode Shell Aplikasi
Aplikasi memiliki **2 mode shell yang jelas** dan satu sumber data bersama:

1. **Mode Portal (Beranda Tile & seluruh modul harian/kurikulum):**
   - **Tanpa bilah samping (sidebar)** baik di Desktop maupun HP.
   - Header atas putih (`min-h-[60px]`) dengan garis aksen `h-1 bg-[#2DD4BF]`, **tombol `Home` / `Dashboard`** untuk kembali ke Beranda Tile, judul halaman, info sekolah/kelas/fase, dan selector Tahun Ajaran/Semester.
2. **Mode Ruang E-Rapor (`src/components/Layout.tsx` existing):**
   - **Bilah samping (sidebar) E-Rapor `TEACHER_MENU_GROUPS` TIDAK BOLEH diubah** (tidak ditambah, tidak dikurangi, tidak diganti urutan/nama itemnya).
   - Tetap memakai garis aksen `h-1 bg-[#2DD4BF]`, sidebar `#0A0E16` (`w-60`, collapsible di desktop / drawer di HP), tombol bantuan kuning (`HelpCircle` → `HelpGuideModal`), banner offline bila aktif, dan `<main>` berlatar `#F3F5F8`.
   - Tambahkan hanya **tombol `Home` / `Dashboard`** di **header atas** untuk kembali ke Beranda Tile.

## 4. Arsitektur Beranda Tile Menarik & Integrasi E-Rapor

### A. Beranda Portal Utama (Kartu Tile Berikon)
Halaman pertama setelah login berupa **grid kartu tile yang menarik** di bawah **judul kategori besar** (`font-display font-bold uppercase tracking-wide`):
1. **DATA:** Profil Guru & Kelas, Tahun Ajaran & Kalender, Data Siswa, Mata Pelajaran, Jadwal Pelajaran
2. **PERENCANAAN KURIKULUM:** CP & TP, ATP, Prota & Promes, Modul Ajar *(opsional Fase 4)*
3. **PROSES PEMBELAJARAN:** Absensi Harian, Jurnal Mengajar, Catatan Siswa
4. **PENILAIAN:** Input & Olah Nilai, Kokurikuler SD, Ekstrakurikuler
5. **PRODUK AKHIR · E-RAPOR:** **Buka E-Rapor** (kartu unggulan gelap `#0A0E16` + `#2DD4BF`), Kehadiran & Catatan, Pusat Download, Sinkronisasi Dapodik

Spesifikasi setiap tile:
- Layout **kartu multi-baris (`rounded-lg border p-3.5 min-h-[124px] flex flex-col justify-between`)**: kotak ikon tegas (`w-10 h-10 rounded-lg`) + badge ringkas opsional di kanan atas, **judul tegas**, **angka/status live**, dan **keterangan singkat 1 baris**.
- Grid responsif: **`grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2.5 sm:gap-3`**.

### B. Integrasi di Dalam Ruang E-Rapor (Tanpa Mengubah Sidebar)
Menu di dalam E-Rapor tetap 100% seperti semula (`UTAMA`, `PROFIL & MASTER`, `PENILAIAN`, `RAPOR & ARSIP`, `INTEGRASI E-RAPORT DAPODIK`). Integrasi dilakukan di **dalam konten halaman** melalui satu sumber data bersama dan **tombol `Tarik`**:
- **Data Siswa / Profil / Tahun Ajaran / Mapel:** otomatis memakai tabel tunggal yang sama dengan Portal.
- **CP & TP:** otomatis berbagi data dengan ATP & mirror kolom SLM (`Migration 017`).
- **Kehadiran & Catatan (`KehadiranNotesPage`):** sediakan tombol **`Tarik dari Absensi Harian`** (dengan pratinjau selisih sebelum menimpa angka manual) dan **`Tarik Referensi Catatan`** (dari Catatan Anekdot).
- Semua tombol `Tarik` wajib menghormati status kunci semester (`is_final_locked`).

## 5. Komponen Bersama Wajib
| Kebutuhan | Komponen Existing |
|---|---|
| Header halaman seragam | `src/components/PageHeaderCard.tsx` (`tone="light" | "dark"`) |
| Keadaan belum ada data / arahan langkah pertama | `src/components/EmptyStateBanner.tsx` |
| Notifikasi sukses / error | `src/components/AlertBanner.tsx` |
| Peringatan semester terkunci (read-only) | `src/components/LockBanner.tsx` |
| Modal form / dialog umum | `src/components/ModalDialog.tsx` |
| Konfirmasi aksi berisiko (hapus / timpa sinkron) | `src/components/ConfirmDialog.tsx` |
| Tombol aksi async | `src/components/LoadingButton.tsx` |
| Menu aksi jamak (Impor / Ekspor / Cetak) | `src/components/ActionDropdown.tsx` |
| Bantuan kontekstual per menu | `src/components/HelpGuideModal.tsx` (`PAGE_HELP_GUIDES`) |
| Pratinjau cetak & PDF A4/F4 | `src/components/A4DocumentShell.tsx` & `src/components/DocumentPreviewModal.tsx` |

## 6. Kontrak Responsif Desktop & HP
- **Grid KPI:** `grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3`
- **Grid Progres:** `grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3`
- **Panel Split:** `grid-cols-1 lg:grid-cols-3` atau `lg:grid-cols-5`
- **Tab strip:** `flex gap-1.5 overflow-x-auto whitespace-nowrap` (tidak boleh membungkus berantakan di layar 360–400px).
- **Pola Tabel ↔ Kartu Mobile:**
  - Data untuk **input harian** (Absensi Harian, Jurnal, Catatan Siswa): tampilkan **tabel pada `md:block`** dan **kartu vertikal pada `md:hidden`**.
  - Data **matriks luas** (Rekap Absensi 1–31, Prota/Promes, Leger Nilai): gunakan `overflow-x-auto` dengan kolom nama kiri tetap terbaca (`min-w-[...]`) + petunjuk singkat scroll bila perlu.
- **Sticky Action Bar Mobile** *(untuk halaman input cepat seperti Absensi Harian)*: bilah bawah `sticky bottom-0 md:hidden` berisi maksimal 2 tombol utama (`Semua Hadir` / `Simpan` / `Sync Rapor`) dengan `pb-20 sm:pb-4` pada `<main>`.
- **Aturan Input Kosong:** patuhi class global `data-empty="true"` dari `src/index.css` bila relevan (highlight lembut `#FFF1F2` / `#FDA4AF`).
- **Grid Beranda Portal & Badge:** Jangan menampilkan tag/badge `BARU` pada tile Beranda Portal. Gunakan grid **3 kolom seragam** pada `sm+` (`DATA` 2×3, kategori isi 3 tile 1×3, dan `PRODUK AKHIR · E-RAPOR` berupa banner `E-Rapor` lebar penuh + 3 tile sejajar 1×3). Di mobile (`< 640px`), kategori 6 tile memakai `grid-cols-2`, sedangkan kategori 3 tile memakai `grid-cols-1` kartu horizontal ringkas agar tidak ada tile yatim.
- **Anti Duplikasi Teks & Indikator:** Dilarang mengulang judul header di hero banner, mengulang info sekolah/kelas/TA yang sudah tampil di header, menampilkan kotak KPI yang angkanya sudah ada di tile, atau mengulang kata yang sama pada judul/stat/note/tombol dalam satu kartu.
