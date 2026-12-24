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
  - Padding area kerja: **`p-2.5 sm:p-4`**, jarak antar blok: **`space-y-3.5`**.
  - Tinggi kontrol standar: **`h-9`** di desktop, **`h-10`** untuk kontrol sentuh utama di mobile.
  - Bayangan tipis & rapi: `shadow-sm` untuk kartu utama/header, border tajam `#D6DCE5`.

## 3. Shell Aplikasi (`src/components/Layout.tsx`)
Semua halaman guru dirender di dalam shell yang sama:
1. **Sidebar kiri (`w-60`)**: latar `#0A0E16`, scroll independen, bisa di-collapse di desktop (`PanelLeftClose`/`PanelLeftOpen`), berubah menjadi **drawer overlay** di `< lg` (tombol hamburger `h-10 w-10`).
2. **Garis aksen atas**: `h-1 w-full bg-[#2DD4BF]`.
3. **Header putih (`min-h-[60px]`)**: Judul halaman (`PAGE_TITLES[activePage]`), tombol bantuan kuning (`HelpCircle` → `HelpGuideModal`), nama sekolah + jenjang + badge kelas/fase, dan selector Tahun Ajaran/Semester (full-width di HP).
4. **Banner Offline** (otomatis jika `isOfflineMode()` aktif).
5. **Konten `<main>`**: scroll independen, `overflow-x-hidden`, latar `#F3F5F8`.

## 4. Urutan Grup Navigasi Sidebar (Target Portal Terpadu)
1. **UTAMA:** Dashboard
2. **DATA & SETUP:** Profil Guru & Kelas, Tahun Ajaran & Kalender, Data Siswa, Mata Pelajaran, Jadwal Pelajaran *(baru)*
3. **KURIKULUM & PERENCANAAN:** CP & TP, ATP & Prota/Promes *(baru)*, Modul Ajar *(opsional Fase 4)*
4. **PROSES HARIAN:** Absensi Harian *(baru)*, Jurnal Mengajar *(baru)*, Catatan Siswa *(baru)*
5. **PENILAIAN:** Input & Olah Nilai, Kokurikuler SD, Ekstrakurikuler, Kehadiran & Catatan
6. **RAPOR & ARSIP (PRODUK AKHIR):** Rapor Semester, Rekap Nilai Kelas, Buku Induk, Pusat Download
7. **INTEGRASI E-RAPORT DAPODIK:** Sinkronisasi Live (`2-TAB`), Export Manual *(grup khusus `#132229` + `#2DD4BF`)*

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
