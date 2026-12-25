# AGENTS.md — Konstitusi Proyek Manajemen Guru Kelas by WanDrone APP

Dokumen ini adalah pedoman wajib bagi setiap pengembang maupun AI agent yang mengubah repositori **`rwandaz/guru-wandrone`** (**https://guru.wandrone.web.id/**).

## 1. Visi & Prinsip Inti
- **Nama resmi aplikasi:** **Manajemen Guru Kelas by WanDrone APP** (repo GitHub `rwandaz/guru-wandrone`, domain `https://guru.wandrone.web.id/`).
- **Arah produk:** Portal Pembelajaran Terpadu SD (CP → TP → ATP → Prota/Promes → Absensi Harian → Jurnal Mengajar → Catatan Siswa → Asesmen → **E-Rapor sebagai produk akhir**).
- **Zero Breaking Changes:** Jangan pernah merusak alur existing (`student_subject_summaries`, `student_attendance`, `report_card_snapshots`, Rapor Semester, Rekap Nilai, Buku Induk, Pusat Download, Export Manual, dan Live Sync E-Raport Dapodik).
- **Kompleks, stabil, terarah:** Boleh kaya fitur (multi-tab, filter, matriks, pratinjau), tetapi alur selalu berurutan, konsisten, dan tidak membingungkan guru.

## 2. Aturan Emas Konsistensi (Wajib)
0. **Catat Setiap Aturan Baku:** Setiap kali pemilik proyek menetapkan aturan baku baru di percakapan, agen WAJIB langsung mencatatnya ke `AGENTS.md` ini (dan dokumen `docs/*.md` terkait bila perlu) agar selalu diingat dan dipatuhi di sesi berikutnya — jangan hanya dipegang dalam chat sementara.
0b. **Arsitektur Dashboard Tile Menarik & Ruang E-Rapor Murni:**
    - Halaman utama setelah login adalah **Beranda Portal (Tile Hub)** dengan **judul kategori besar** (`DATA`, `PERENCANAAN KURIKULUM`, `PROSES PEMBELAJARAN`, `PENILAIAN`, `PRODUK AKHIR · E-RAPOR`).
    - Tile menu utama bergaya **kartu menarik multi-baris** (ikon tegas di dalam kotak `rounded-lg`, badge ringkas opsional, judul jelas, angka/status live, dan keterangan singkat — **bukan** daftar satu baris polos).
    - **Tanpa bilah samping (sidebar)** di Beranda Portal maupun di seluruh halaman modul Portal (Kalender, Jadwal, ATP, Prota/Promes, Absensi Harian, Jurnal, Catatan Siswa): cukup sediakan tombol **Home / Dashboard** di header atas untuk kembali ke Beranda Tile.
    - **Bilah samping (sidebar) E-Rapor DILARANG diubah** — jangan menambah, mengurangi, atau mengganti urutan/nama item `TEACHER_MENU_GROUPS` di `src/components/Layout.tsx`.
    - Integrasi ke dalam **Ruang E-Rapor** cukup memakai satu sumber data bersama dan menyediakan **tombol `Tarik`** (mis. *Tarik dari Absensi Harian*, *Tarik Referensi Anekdot*, dengan pratinjau selisih dan menghormati `is_final_locked`) — plus tombol **Home / Dashboard** di **header atas** (bukan di dalam daftar sidebar E-Rapor).
1. **Paritas Fitur & Cetak:** Setiap modul serupa WAJIB memiliki kapabilitas setara. Jika modul sejenis memiliki **Preview, Cetak A4/F4, Export PDF, Export Excel, Template Import + Preview Modal, dan entri di Pusat Download**, maka modul baru sejenis juga wajib memilikinya. Lihat matriks lengkap di [docs/STANDAR_FITUR_DAN_CETAK.md](./docs/STANDAR_FITUR_DAN_CETAK.md).
1b. **Standar Cetak Resmi Kemendikdasmen & UX Intuitif:** Seluruh dokumen cetak dan PDF (`A4` & `F4`) wajib mengikuti format administrasi sekolah resmi Kemendikdasmen: kop sekolah resmi (`DocumentSchoolKop`), judul dokumen jelas, Tahun Ajaran/Semester, Kelas/Fase, tabel terstruktur dengan legenda/rekap total, tanggal cetak yang dapat disesuaikan (menghormati `report_place_mode`), serta blok tanda tangan resmi **Kepala Sekolah (NIP)** & **Wali Kelas (NIP)** dari profil sekolah/kelas aktif, dengan margin rapi dan pemecahan halaman bersih (`.print-avoid-break`). Setiap modul baru wajib menyertakan default cerdas dan alur cepat yang intuitif (mis. template kalender standar SD, *Tandai Semua Hadir*, dan pratinjau selisih sebelum menimpa data).
1c. **Rekomendasi JP Sesuai Struktur Kurikulum Resmi & Ruang Tepi Proporsional:**
    - Nilai default distribusi JP otomatis pada modul ATP/Prota/Promes WAJIB mengikuti alokasi intrakurikuler resmi Kemendikbud/Kemendikdasmen (**Permendikbudristek No. 12/2024 jo. Permendikdasmen No. 13/2025**) per mata pelajaran dan tingkat kelas (`src/utils/kurikulumJp.ts`) — tidak boleh di-hardcode seragam `4 JP`.
    - Seluruh halaman Portal dan E-Rapor WAJIB memiliki margin kiri/kanan proporsional dan sejajar dengan header melalui container terpusat di `src/components/Layout.tsx` (`max-w-[1440px]` + `px-4 sm:px-6 lg:px-8` pada Mode Portal; `max-w-[1520px]` + `px-3.5 sm:px-5 lg:px-7` pada Mode E-Rapor) agar tidak terlihat dempet kiri maupun kanan.
1d. **Label Tombol Polos & Ringkas:** Setiap tombol aksi WAJIB berlabel polos — **dilarang** mencantumkan angka rekomendasi/dinamis atau keterangan teknis di dalam teks tombol (mis. gunakan `Distribusi JP`, `Generate ATP Otomatis`, `Pakai Rekomendasi`, **bukan** `Distribusi JP (3 JP/mgg)` atau `Pakai Rekomendasi (3 JP)`). Rincian rekomendasi, angka JP, dan acuan regulasi ditampilkan di dalam modal, kartu info, atau banner pendamping.
1e. **Tanpa Tag `BARU` & Grid Beranda Seimbang:** Tile pada Beranda Portal **dilarang** memakai tag/badge `BARU`. Seluruh kategori menggunakan grid 3 kolom seragam pada layar `sm+` (`DATA` 2×3, kategori isi 3 tile 1×3, dan `PRODUK AKHIR · E-RAPOR` berupa banner `Buka E-Rapor` lebar penuh + 3 tile sejajar 1×3) agar simetris tanpa ruang kosong atau tile yatim di desktop maupun HP.
1f. **Pemecahan Halaman & Larangan Sambungan Setelah Tanda Tangan:** Jika isi dokumen cetak (mis. ATP beserta lampiran rubrik, atau tabel panjang lainnya) tidak cukup rapi dalam 1 halaman, **WAJIB** tampilkan menjadi **2+ halaman terpisah yang bersih** — **dilarang** menyambung konten atau lampiran baru di halaman yang sama setelah blok tanda tangan Kepala Sekolah & Wali Kelas. Di pratinjau layar maupun hasil ekspor PDF (`generateA4SheetsPdfBlob`), setiap bagian/lampiran lanjutan setelah tanda tangan **WAJIB** menjadi lembar PDF terpisah (`[data-a4-sheet="true"]`) agar menjadi halaman PDF nyata (`Halaman 1`, `Halaman 2`, dst.).
1g. **Satu Toolbar Terpadu untuk Pratinjau 1 File Multi-Halaman:** Jika pratinjau masih merupakan **1 file dokumen** meskipun terdiri dari 2+ halaman, **dilarang** menampilkan toolbar UI berulang di setiap halaman (`A4 | F4 | Pas Layar | 75% | 100%`). Gunakan **satu** `<A4PreviewCanvas multiPage={true}>` yang membungkus seluruh lembar `.print-a4-paper[data-a4-sheet="true"]` agar hanya ada 1 toolbar ukuran kertas & zoom terpadu.
1h. **Pilihan 5 Hari vs 6 Hari Sekolah Tunggal (Sekali Atur):** Pola **5 Hari Sekolah (Senin–Jumat)** atau **6 Hari Sekolah (Senin–Sabtu)** HANYA diatur **satu kali** di halaman **Profil Guru & Sekolah** (`src/pages/MasterPages.tsx`, tersimpan per sekolah via `src/utils/schoolWeekPreference.ts`). **Dilarang** menggandakan tombol pilih 5/6 hari di halaman modul lain — halaman Kalender Pendidikan, Jadwal Pelajaran (UI, cetak PDF, & Excel), Absensi Harian (UI, PDF, & Excel), Generator ATP Otomatis, dan Beranda Portal otomatis membaca pengaturan tunggal tersebut (cukup tampilkan label info baca-saja / tautan *Ubah di Profil*).
1i. **Tanpa Judul, Indikator, atau Kata-Kata Berulang:** Setiap informasi utama (**judul aplikasi**, **nama sekolah/kelas/TA**, **angka indikator/KPI**, dan **label aksi**) cukup ditampilkan **satu kali** di layar yang sama. **Dilarang** mengulang judul header di dalam hero banner, mengulang info sekolah/kelas/TA yang sudah ada di header, menampilkan kartu ringkasan KPI yang nilainya sama persis dengan tile di bawahnya, atau mengulang kata yang sama pada judul, stat, keterangan, dan tombol dalam satu kartu/banner.
1j. **Prompt AI Berformat Spesifikasi Markdown / PRD Lintas AI:** Seluruh Prompt AI yang dihasilkan aplikasi (`src/utils/aiPromptBuilder.ts`, `src/components/AiPromptModal.tsx`) **WAJIB** berbentuk dokumen **Markdown (`.md`) berstruktur PRD** lengkap dengan: (1) Peran & Konteks Resmi (termasuk acuan JP `Permendikdasmen 13/2025` & materi esensial `PEDOMAN/`), (2) Tujuan & Ruang Lingkup, (3) Batasan Wajib (*guardrails* anti-halusinasi & privasi tanpa nama/NISN siswa), (4) **Kontrak Format Output Persis** (heading, kolom tabel, atau label baris baku), dan (5) Daftar Cek Verifikasi Mandiri — sehingga hasilnya konsisten di AI mana pun (ChatGPT, Gemini, Claude, DeepSeek, dll.) dan tersedia opsi **`Unduh .md`** selain **`Salin Prompt`**.
2. **Keseragaman UI & Komponen:** Gunakan komponen bersama yang sudah ada (`PageHeaderCard`, `EmptyStateBanner`, `AlertBanner`, `LockBanner`, `ModalDialog`, `ConfirmDialog`, `LoadingButton`, `ActionDropdown`, `HelpGuideModal`, `A4DocumentShell`, `DocumentPreviewModal`). Ikuti [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md).
3. **Desktop & HP Sejak Awal:** Setiap halaman baru wajib nyaman di desktop (`lg:+`) sekaligus ponsel (`< 640px`):
   - Gunakan `h-10` untuk tombol utama di mobile (`h-9` di desktop).
   - Tabel input/daftar harian wajib memiliki tampilan **kartu vertikal mobile (`md:hidden`)** — jangan paksa scroll horizontal 30+ kolom untuk input di HP.
   - Tab & bar aksi boleh `overflow-x-auto whitespace-nowrap`; filter bar menumpuk bersih (`w-full sm:w-auto`).
4. **Panduan & Kunci Semester Wajib:**
   - Setiap `PageId` baru wajib punya entri di `PAGE_HELP_GUIDES` (`src/components/HelpGuideModal.tsx`), `PAGE_TITLES` (`src/components/Layout.tsx`), dan lazy route (`src/App.tsx`).
   - Setiap mutasi data pada semester berjalan wajib menghormati status kunci (`is_final_locked`) dan menampilkan `LockBanner` saat terkunci.
5. **Modularisasi File (Jangan Menumpuk):**
   - File lama sudah besar (`EraporLiveSyncPage.tsx`, `webApi.ts`, `MasterPages.tsx`, `GradingPages.tsx`).
   - Fitur portal baru WAJIB dibuat di file terpisah (mis. `src/pages/DailyAttendancePage.tsx`, `src/pages/AtpPage.tsx`, `src/api/learningPortalApi.ts`, `src/utils/academicCalendar.ts`, `src/utils/atpExport.ts`).
6. **Database Multi-Tenant & Keamanan:**
   - Semua migrasi bersifat **additive** & idempoten (`supabase/migrations/026_...` dst.).
   - Setiap tabel baru wajib memiliki kolom `school_id`, RLS `private.user_has_school_access(school_id)`, `GRANT` sesuai pola `013_grade_processing_assessments.sql`, dan indeks komposit pada kolom filter utama.
   - `app_backup_manifest` (Migration 022) memindai `information_schema.tables` otomatis; evaluasi juga `src/api/offlineSupabaseShim.ts` jika tabel baru dibutuhkan di mode offline.
7. **Identitas Sensitif & Kompatibilitas:**
   - Jangan mengubah email login Supabase (`@eraport.wandrone.web.id` / `@phone.eraport.local`) saat melakukan rebrand UI atau domain.
   - Saat mengubah `extension/`, pastikan `scripts/pack-extension.mjs` dijalankan dan `manifest.json` tetap sinkron dengan `REQUIRED_EXTENSION_VERSION` di `src/utils/eraporExtensionBridge.ts`.
   - Jaga `eraport.wandrone.web.id` tetap diizinkan di ekstensi selama masa transisi bila diperlukan.

## 3. Checklist Sebelum Mengubah / Merilis
- [ ] Pastikan backup kode (tag git) & database terbaru sudah tersedia sebelum migrasi baru.
- [ ] Kerjakan fitur besar di branch terpisah (mis. `feat/portal-fase-1`), bukan langsung di `main`.
- [ ] Jalankan pengecekan TypeScript (`tsc --noEmit`) dan build (lokal atau CI GitHub Actions).
- [ ] Cek kesesuaian tabel matriks di [docs/STANDAR_FITUR_DAN_CETAK.md](./docs/STANDAR_FITUR_DAN_CETAK.md).
- [ ] Uji tampilan **Desktop** dan **HP (~390px)** serta mode **semester terkunci**.
- [ ] Jangan commit file `.env*`, `*.db`, `backup-server/config.json`, atau `backup-server/state.json`.
- [ ] Push ke remote hanya atas persetujuan pengguna.
