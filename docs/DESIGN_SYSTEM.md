# Design System & Kontrak UI — Guru WanDrone

Panduan visual dan tata letak agar seluruh halaman lama maupun modul **Portal Pembelajaran Terpadu** terasa sebagai satu aplikasi yang utuh, tegas, dan stabil di **Desktop** maupun **HP**.

## 1. Palet Warna Resmi — Tema Kemendikdasmen SiMenulis (`tailwind.config.js` & `src/index.css`)

| Peran | Token / Hex | Pemakaian |
|---|---|---|
| Biru Kemendikdasmen (Utama) | `wan-teal` / `km-blue` / `#0E3F82` | Sidebar gradasi, tombol aksi utama, tab aktif, ikon badge header, banner E-Rapor |
| Biru Royal & Navy | `km-royal` `#0F4593` / `km-navy` `#0A2F66` | Gradasi sidebar (`#0F4593 → #0E3F82 → #0A2F66`), hover tombol utama, border gelap |
| Biru Terang | `km-bright` / `#1D4ED8` | Gradasi banner unggulan & highlight interaktif |
| Aksen Amber | `km-amber` / `#F59E0B` | Garis aksen item sidebar aktif (`border-l-4 border-[#F59E0B]`), sublabel merek, badge peringatan |
| Soft Blue | `wan-tutwuriLight` / `#EFF6FF` | Latar badge kelas/fase aktif, tombol sekunder lunak (`bg-blue-50 border-blue-200`) |
| Canvas (Dot-Grid) | `wan-mist` / `#F8FAFC` + `.bg-dot-pattern` | Latar area `<main>` bertekstur titik halus (`#CBD5E1`) & baris sekunder |
| Border Garis | `wan-line` / `#E2E8F0` (`#CBD5E1` untuk input) | Border kartu putih, header, input standar |
| Ink & Teks Utama | `wan-ink` `#0F172A` / `wan-slate` `#475569` | Judul tegas & teks isi di latar terang |
| Status | `emerald-600`, `amber-100/400/900`, `rose-100/300/900`, `blue-50/800` | Selesai/Aktif/Hadir, Peringatan/Kunci/Sakit, Error/Alpa, Info |

## 2. Tipografi & Geometri
- **Display / Judul / KPI:** `font-display` (`Plus Jakarta Sans`), bersih, modern & tegas.
- **Body / Label / Tombol:** `font-sans` (`Inter`), ukuran minimum `12px` (`text-xs`) untuk konten utama; `text-[11px]`/`text-[10px]` hanya untuk badge kompak & caption sekunder.
- **Kode / NIP / NIS / Tanggal / Angka Kolom:** `font-mono` (`JetBrains Mono`) + `tabular-nums`.
- **Radius & Kepadatan:**
  - Kartu utama memakai **`rounded-2xl`** / **`rounded-3xl`** dengan bayangan lembut (`shadow-[0_4px_24px_rgb(0,0,0,0.04)]`); tombol & kontrol memakai **`rounded-xl`**.
  - Padding area kerja: dikelola terpusat di `src/components/Layout.tsx` agar sejajar dengan header dan tidak dempet kiri/kanan — Mode Portal: **`max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8`** (`py-4 sm:py-5`); Mode E-Rapor: **`max-w-[1520px] mx-auto px-3.5 sm:px-5 lg:px-7`** (`py-3.5 sm:py-5`); jarak antar blok: **`space-y-3.5`**.
  - Tinggi kontrol standar: **`h-9`** di desktop, **`h-10`** untuk kontrol sentuh utama di mobile (`h-10 sm:h-9`).
  - **Kontrak Tombol Aksi Seragam (WAJIB via `ActionButton` / `ActionDropdown`):**
    - Bentuk & ukuran tunggal: **`rounded-xl`**, **`h-10 sm:h-9 px-3.5 text-xs font-bold`**, **`whitespace-nowrap shrink-0`** (tidak boleh turun baris / "ter-enter").
    - Urutan wajib kiri → kanan: **(1) Aksi Sekunder / Kelola / Template** → **(2) Utilitas File (`Cetak / Excel` dengan `variant="secondary-white"` & ikon `Printer` biru `#0E3F82`)** → **(3) Tombol Aksi Utama / Primary (`#0E3F82` teks putih) SELALU di posisi paling kanan**.
    - Label tombol polos, ringkas, dan **tanpa singkatan kasual** (mis. `Pilihan Ganda`, `Semester 1`, `Minggu`, `Jumlah`, `Tidak`, `Kelas`; hindari angka dinamis seperti `(3 JP/minggu)` di dalam teks tombol).

## 3. Dua Mode Shell Aplikasi
Aplikasi memiliki **2 mode shell yang jelas** dan satu sumber data bersama:

1. **Mode Portal (Beranda Tile & seluruh modul harian/kurikulum):**
   - **Tanpa bilah samping (sidebar)** baik di Desktop maupun HP.
   - Header atas putih (`min-h-[60px]`) dengan garis aksen gradasi biru–amber, **tombol `Home` / `Dashboard`** untuk kembali ke Beranda Tile, judul halaman, info sekolah/kelas/fase, dan selector Tahun Ajaran/Semester.
2. **Mode Ruang E-Rapor (`src/components/Layout.tsx` existing):**
   - **Bilah samping (sidebar) E-Rapor `TEACHER_MENU_GROUPS` TIDAK BOLEH diubah** (tidak ditambah, tidak dikurangi, tidak diganti urutan/nama itemnya).
   - Menggunakan gaya visual Kemendikdasmen SiMenulis: sidebar gradasi biru (`#0F4593 → #0E3F82 → #0A2F66`), header logo putih membulat, item aktif putih dengan garis kiri amber `#F59E0B`, tombol bantuan kuning (`HelpCircle` → `HelpGuideModal`), banner offline bila aktif, dan `<main>` berlatar `#F8FAFC` dot-grid.
   - Tambahkan hanya **tombol `Home` / `Dashboard`** di **header atas** untuk kembali ke Beranda Tile.

## 4. Arsitektur Beranda Tile Menarik & Integrasi E-Rapor

### A. Beranda Portal Utama (Bento Launcher Kompak)
Halaman pertama setelah login (`PortalHomePage.tsx`, `max-w-[1280px]`) menggunakan tema terang **SiMenulis Kemendikdasmen**:
- **1 baris strip atas 50/50 (`xl:grid-cols-12`):** kiri sambutan + **`Berikutnya:`** kontekstual (tombol `Isi Sekarang` / `Catat Jurnal Hari Ini` — otomatis berganti menjadi **`Hari libur`** / **`Akhir pekan`** pada hari non-efektif), kanan kartu biru **`E-Rapor Semester`** (`#0E3F82 → #1D4ED8 → #3730A3`) dengan tombol **`Cek Kelengkapan`** (mengenali hari libur & menandai ATP sebagai **Opsional E-Rapor**) & **`Masuk E-Rapor`**.
- **Filter Semester Seragam:** modul tahunan (`Kalender Pendidikan` tab Agenda, `CP & TP`, `ATP`, `Prota`, `KKTP`, `Kisi & Soal`) memakai pill **`Semua (Semester 1 & 2) | Semester 1 | Semester 2`**; modul khusus per semester (`Promes`, `Modul Ajar`, `RME & Jam Efektif`) memakai **`Semester 1 | Semester 2`** — seluruhnya `rounded-xl border border-wan-line bg-slate-50 p-0.5`, aktif `bg-[#0E3F82] text-white`, `whitespace-nowrap`.
- **Notifikasi data wajib (1 warna sorotan saja):** hanya **data wajib Portal** yang belum lengkap yang disorot **kuning lembut (`amber-50` / `amber-300`)** — item opsional, alat, data yang sudah lengkap, serta item E-Rapor tampil putih/abu netral. (`Input Nilai` mulai disorot kuning setelah paruh semester berjalan.)
- **3 kartu kelompok sejajar di desktop (`xl:grid-cols-3`, `640–1279px` `sm:grid-cols-3`, HP `grid-cols-2`):**
  1. **Harian & Penilaian:** Absensi, Jurnal, Catatan, Input Nilai, Kokurikuler, Ekskul
  2. **Perencanaan & Perangkat Ajar:** CP & TP, ATP, Prota/Promes, KKTP, Modul Ajar, Kisi & Soal
  3. **Data & Administrasi:** Data Siswa, Kalender, Jadwal, Profil Kelas, Perangkat Kelas, Download
- **1 baris pintasan utilitas simetris (`grid-cols-2 md:grid-cols-4`):** Tahun Ajaran, Mata Pelajaran, Kehadiran E-Rapor, Sinkronisasi Dapodik / Export E-Raport.
- **Panel ringkas `Petunjuk Alur Penggunaan` 4 tahap** di bagian bawah (`Persiapan Awal` → `Rencana Pembelajaran` → `Kegiatan Harian & Nilai` → `Cetak & Arsip Rapor`).

Spesifikasi setiap tile:
- Layout **kartu horizontal kompak (`rounded-2xl border min-h-[60px] px-2.5 py-2.5 sm:px-3 flex items-center gap-2.5`)**: kotak ikon gradasi (`w-9 h-9 sm:w-10 sm:h-10 rounded-xl`), judul tegas (`line-clamp-2 break-words`), dan status/angka live ringkas 1 baris.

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
- **Grid Beranda Portal & Badge:** Jangan menampilkan tag/badge `BARU` pada tile Beranda Portal. Gunakan tata letak **kompak `max-w-[1280px]`**: 1 baris strip atas 50/50 ramping (`Berikutnya:` kontekstual + `E-Rapor Semester` dengan tombol `Cek Kelengkapan` & `Masuk E-Rapor`), diikuti **3 kartu kelompok sejajar di desktop (`lg:grid-cols-3`, masing-masing `grid-cols-2` kartu horizontal ikon kiri + teks kanan)** agar muat 1 layar laptop tanpa ruang kosong lebar. Di mobile (`< lg`), 3 kartu kelompok menumpuk vertikal dengan `grid-cols-2` di dalam tiap kelompok. Hindari singkatan yang sulit dipahami orang awam (`Cek Kelengkapan`, bukan `Cek Siap`).
- **Anti Duplikasi Teks & Indikator:** Dilarang mengulang judul header di hero banner, mengulang info sekolah/kelas/TA yang sudah tampil di header, menampilkan kotak KPI yang angkanya sudah ada di tile, atau mengulang kata yang sama pada judul/stat/note/tombol dalam satu kartu.
