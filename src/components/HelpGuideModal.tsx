import { useEffect, useId } from "react";
import { ExternalLink, HelpCircle, X } from "lucide-react";
import type { PageId } from "../types";
import { FALLBACK_PEDOMAN_REFERENCES } from "../utils/pedomanData";

export const PAGE_HELP_GUIDES: Record<
  PageId,
  {
    title: string;
    summary: string;
    steps: string[];
    tip?: string;
  }
> = {
  portal_home: {
    title: "Panduan Beranda Manajemen Guru Kelas by WanDrone APP",
    summary:
      "Pusat navigasi utama Portal Pembelajaran Terpadu SD yang menghubungkan data kelas, perencanaan kurikulum, absensi harian, penilaian, hingga Ruang E-Rapor dalam satu sumber data.",
    steps: [
      "Pastikan Tahun Ajaran dan Semester aktif di kanan atas sudah sesuai dengan semester berjalan.",
      "Gunakan kartu di kategori DATA, PERENCANAAN KURIKULUM, PROSES PEMBELAJARAN, dan PENILAIAN untuk mengelola kegiatan kelas sehari-hari.",
      "Klik kartu unggulan Buka E-Rapor (atau Kehadiran & Catatan / Pusat Download / Sinkronisasi Dapodik) di bagian PRODUK AKHIR · E-RAPOR untuk masuk ke Ruang E-Rapor lengkap dengan bilah sampingnya.",
    ],
    tip: "Setiap halaman modul Portal menyediakan tombol Home di pojok kiri atas header untuk kembali cepat ke Beranda Portal.",
  },
  calendar: {
    title: "Panduan Kalender Pendidikan & Hari Efektif",
    summary:
      "Atur agenda semester, hari libur nasional, libur semester, ujian/asesmen, dan hitung otomatis Hari Efektif serta Minggu Efektif sesuai standar Kemendikdasmen.",
    steps: [
      "Jika kalender semester masih kosong, klik tombol Isi Kalender Standar SD untuk mengisi otomatis hari libur nasional dan agenda umum semester SD.",
      "Pola 5 Hari Sekolah (Senin–Jumat) atau 6 Hari Sekolah (Senin–Sabtu) mengikuti pengaturan tunggal di Profil Guru & Kelas untuk seluruh modul dan format cetak.",
      "Klik Tambah Agenda untuk menambah/mengubah acara atau gunakan menu Excel & Cetak untuk mengunduh Template Impor, mengimpor file .xlsx (dengan pratinjau), mengekspor Excel, atau mencetak PDF resmi A4/F4.",
    ],
    tip: "Tanggal libur yang Anda tandai sebagai Non-Efektif otomatis ditandai sebagai hari libur pada Absensi Harian dan Rekap Bulanan.",
  },
  daily_attendance: {
    title: "Panduan Absensi Harian & Rekap Bulanan",
    summary:
      "Catat kehadiran siswa harian (Hadir, Sakit, Izin, Alpa, Terlambat), pantau matriks rekap bulanan tanggal 1–31, cetak format Kemendikdasmen, dan sinkronkan ke Kehadiran E-Rapor.",
    steps: [
      "Tab Input Harian: Pilih tanggal absen, klik Tandai Semua Hadir untuk pengisian cepat, sesuaikan siswa yang Sakit (S), Izin (I), Alpa (A), atau Terlambat (T), lalu klik Simpan Absensi.",
      "Tab Rekap Bulanan: Pilih bulan berjalan untuk melihat matriks tanggal 1–31 beserta persentase hadir, lalu cetak/PDF (A4/F4) atau ekspor ke Excel.",
      "Tab Sinkron ke E-Rapor: Periksa tabel selisih (diff) jumlah S/I/A harian terhadap angka di E-Rapor sebelum menekan Terapkan ke Kehadiran E-Rapor.",
    ],
    tip: "Status Terlambat (T) tetap dihitung hadir pada rekap ketidakhadiran E-Rapor sehingga tidak menambah jumlah Sakit, Izin, atau Alpa.",
  },
  dashboard: {
    title: "Panduan Dashboard Rapor Guru SD",
    summary: "Pantau progres kelengkapan data kelas, nilai, kokurikuler, ekstrakurikuler, hingga arsip rapor semester dalam satu layar.",
    steps: [
      "Pastikan kartu ringkasan Kelas Aktif, Peserta Didik, Mata Pelajaran, dan Tujuan Pembelajaran sudah terisi.",
      "Ikuti daftar Panduan Alur Penyusunan Rapor dari nomor 1 sampai 5 secara berurutan.",
      "Klik tombol Kerjakan pada langkah mana pun untuk langsung menuju menu terkait.",
    ],
  },
  school: {
    title: "Panduan Profil Guru, Sekolah & Kelas Aktif",
    summary: "Atur identitas Anda sebagai wali kelas dan kop sekolah dasar untuk cetakan rapor.",
    steps: [
      "Isi Nama Wali Kelas / Guru, NIP (jika ada), lalu pilih Tingkat Kelas SD (1–6) dan Nama Kelas / Rombongan Belajar (misal: 6B).",
      "Lengkapi Nama Sekolah, NPSN, Alamat, dan Nama/NIP Kepala Sekolah untuk tanda tangan rapor.",
      "Klik Simpan Profil Guru & Sekolah; Fase A/B/C akan terdeteksi otomatis di menu CP & TP serta Input Nilai.",
    ],
  },
  academic_years: {
    title: "Panduan Tahun Ajaran & Kunci Rapor",
    summary: "Kelola paket tahun ajaran (Semester 1 & 2), semester aktif, tanggal pembagian rapor, dan penguncian nilai.",
    steps: [
      "Klik tombol Buat Paket untuk menambah Paket 1 Tahun Ajaran (otomatis membuat Semester 1 & Semester 2) lalu aktifkan semester berjalan.",
      "Klik tombol Terbuka/Terkunci pada kolom Kunci Nilai Semester jika seluruh nilai sudah final agar tidak berubah saat cetak (bisa dibuka kembali kapan saja).",
      "Tahun ajaran atau semester non-aktif dapat dihapus menggunakan tombol Hapus jika sudah tidak dipakai.",
    ],
  },
  students: {
    title: "Panduan Daftar Peserta Didik",
    summary: "Kelola daftar siswa di kelas aktif Anda secara manual, Template Excel, atau langsung dari file E-Raport Dapodik.",
    steps: [
      "Klik '+ Tambah Siswa' untuk mengisi biodata siswa satu per satu.",
      "Untuk impor atau ekspor massal, buka menu 'Impor / Ekspor' di kanan atas untuk memilih 'Impor dari E-Raport Dapodik (.xlsx)', 'Impor Excel Template (.xlsx)', 'Ekspor Data Siswa', atau 'Unduh Template Kosong'.",
      "Pastikan NISN terisi akurat agar pencocokan nilai saat ekspor ke E-Raport Dapodik berjalan otomatis.",
    ],
  },
  subjects: {
    title: "Panduan Mata Pelajaran",
    summary: "Atur daftar mata pelajaran yang diajarkan di kelas Anda lengkap dengan kode Dapodik.",
    steps: [
      "Klik tombol Template untuk menambahkan mata pelajaran SD umum dalam 1 klik (tombol otomatis hilang bila seluruh template sudah ditambahkan).",
      "Atau klik Tambah Mapel untuk mengisi Kode, Kode Dapodik (opsional), Nama Mata Pelajaran, dan Kelompok, serta gunakan toggle status Aktif/Non-aktif pada tabel.",
    ],
  },
  cp_tp: {
    title: "Panduan CP & TP",
    summary: "Susun Tujuan Pembelajaran (TP) dari Capaian Pembelajaran resmi maupun CP mandiri, maksimal 100 karakter agar kompatibel dengan E-Raport Dapodik.",
    steps: [
      "Pilih Mata Pelajaran melalui dropdown di atas. Pantau indikator mapel mana yang belum memiliki TP.",
      "Buka tab Susun TP (atau jelajahi terlebih dahulu di Katalog CP), pilih/buat CP lalu klik Buat Draf TP & Lanjut ke Tahap 2, kemudian Simpan TP ke Daftar.",
      "Klik baris TP di Daftar TP untuk melihat rumusan TP beserta CP asalnya, atau ubah dan hapus langsung dari tabel.",
    ],
    tip: "Jika Anda memilih CP dari Fase yang berbeda dengan kelas aktif Anda, aplikasi akan memberi peringatan konfirmasi terlebih dahulu.",
  },
  input_nilai: {
    title: "Panduan Input & Pengolahan Nilai Intrakurikuler",
    summary: "Masukkan nilai rapor siswa secara langsung di tab Nilai Akhir, atau olah terlebih dahulu dari nilai harian/sumatif di tab Olah Sumatif (opsional).",
    steps: [
      "Tab Nilai Akhir (Default): Pilih mata pelajaran, isi nilai 0–100, centang TP Optimal (T) dan TP Perlu Peningkatan (R) (nilai 100 cukup T tanpa R), lalu klik Simpan.",
      "Tab Olah Sumatif (Opsional): Klik Penilaian (atau Buat Kolom Otomatis dari TP di menu Excel & Cetak) untuk mengisi nilai SLM (per TP), STS, SAS, maupun Formatif (hanya pantauan, tidak masuk angka rapor).",
      "Atur rumus (Rata-rata Sumatif atau Pembobotan) dan acuan interval KKTP, lalu klik Terapkan ke Nilai Akhir dan tekan Simpan. Anda juga dapat mencetak Daftar Nilai A4 atau mengunduh Excel Buku Nilai.",
    ],
    tip: "Keterangan singkatan: TP = Tujuan Pembelajaran, SLM = Sumatif Lingkup Materi, STS = Sumatif Tengah Semester, SAS = Sumatif Akhir Semester, KKTP = Kriteria Ketercapaian TP, T = Tercapai Optimal, R = Perlu Peningkatan.",
  },
  kokurikuler: {
    title: "Panduan Kokurikuler SD (8 Dimensi)",
    summary: "Catat kegiatan kokurikuler berdasarkan 8 Dimensi Profil Lulusan Panduan Kemendikdasmen 2025/2026.",
    steps: [
      "Buat kegiatan kokurikuler baru dengan memilih Bentuk Kegiatan, Tema, Nama Kegiatan, serta Dimensi fokusnya.",
      "Isi capaian rubrik setiap siswa sesuai skala e-Rapor SD Dapodik: SB = 1 (Berkembang), BSH = 2 (Cakap), SAB = 3 (Mahir), dan MB diisi manual jika belum tercapai.",
      "Jangan lupa klik Simpan Asesmen Kokurikuler setelah mengisi tabel.",
    ],
  },
  ekstrakurikuler: {
    title: "Panduan Nilai Ekstrakurikuler",
    summary: "Kelola master kegiatan ekstrakurikuler sekolah dan catat predikat keaktifan siswa secara massal.",
    steps: [
      "Jika jenis ekstrakurikuler belum ada, buka menu Ekskul lalu pilih Tambah Jenis Ekskul.",
      "Pilih jenis ekstrakurikuler, isi Predikat dan Keterangan tiap siswa pada tabel (atau gunakan isi massal di bagian atas tabel), lalu klik Simpan.",
    ],
  },
  kehadiran: {
    title: "Panduan Kehadiran & Catatan Wali Kelas",
    summary: "Catat jumlah hari Sakit, Izin, Alpa, Catatan Wali Kelas, serta Status Kenaikan/Kelulusan.",
    steps: [
      "Isi angka ketidakhadiran (0 atau lebih) dan catatan perkembangan siswa pada masing-masing baris.",
      "Pada Semester 2 (Genap), pilih Status Kenaikan Kelas atau Kelulusan (Kelas 6).",
      "Klik Simpan Kehadiran & Catatan untuk memperbarui cetakan rapor.",
    ],
  },
  rapor_semester: {
    title: "Panduan Rapor Akhir Semester",
    summary: "Pratinjau, finalisasi arsip, dan cetak rapor PDF siap tanda tangan 3 pihak.",
    steps: [
      "Pilih nama siswa pada dropdown untuk meninjau Rapor Nilai maupun Sampul & Biodata.",
      "Buka menu 'Finalisasi & Massal' untuk memfinalisasi arsip siswa aktif, memfinalisasi seluruh siswa, mencetak semua rapor, serta memperbarui atau membatalkan arsip finalisasi (selama Kunci Semester dalam keadaan terbuka).",
      "Klik 'Cetak / PDF' untuk mencetak atau menyimpan rapor siswa yang sedang tampil sebagai PDF A4.",
    ],
  },
  rekap_nilai: {
    title: "Panduan Rekapitulasi Nilai Kelas (Leger)",
    summary: "Lihat perbandingan nilai seluruh mata pelajaran, rata-rata kelas, dan peringkat otomatis siswa.",
    steps: [
      "Siswa yang belum memiliki nilai sama sekali ditandai '-' dan belum masuk peringkat.",
      "Klik Unduh Excel untuk menyimpan rekap bergaris rapi, atau Cetak A4 untuk mencetak leger.",
    ],
  },
  buku_induk: {
    title: "Panduan Buku Induk Peserta Didik",
    summary: "Lacak riwayat nilai rata-rata, kehadiran, dan status finalisasi rapor siswa lintas semester.",
    steps: [
      "Pilih nama siswa pada dropdown di atas untuk melihat rekam jejak akademik per semester.",
    ],
  },
  pusat_download: {
    title: "Panduan Pusat Download Dokumen",
    summary: "Buka pratinjau penuh (layar penuh di tab baru) untuk setiap berkas Excel (.xlsx) dan PDF (.pdf) dengan nama file otomatis sesuai dokumen, siswa, mata pelajaran, kelas, dan semester.",
    steps: [
      "Pilih nama siswa langsung di bagian atas kelompok Dokumen Rapor & Kesiswaan (untuk Rapor, Sampul & Biodata, dan Buku Induk individu), atau pilih mata pelajaran di kelompok Dokumen Per Mata Pelajaran.",
      "Gunakan kotak pencarian atau filter format (Semua / PDF / Excel / Pedoman & Arsip) untuk menemukan berkas dengan cepat.",
      "Klik Buka Pratinjau untuk membuka pratinjau layar penuh di tab baru; Anda juga dapat mengganti siswa, mata pelajaran, atau tahun ajaran langsung dari dropdown di tab pratinjau sebelum mengunduh.",
    ],
    tip: "File PDF yang ditampilkan di tab pratinjau adalah berkas persis yang akan tersimpan ke perangkat Anda, dan pratinjau Excel menyesuaikan lebar kolom & tinggi baris aslinya.",
  },
  erapor_live_sync: {
    title: "Panduan Sinkronisasi Live 2-Tab",
    summary: "Tarik dan kirim data langsung antara E-Raport WanDrone dan Tab E-Raport Dapodik (localhost, LAN, Radmin VPN, atau HTTPS) di latar belakang dengan proteksi konflik & riwayat 20 langkah.",
    steps: [
      "Pasang Ekstensi WanDrone Bridge (.zip) 1 kali melalui tombol Lihat Panduan Pasang lalu klik Refresh Halaman Ini.",
      "Login 1 kali di Tab E-Raport Dapodik sebelah (boleh tetap di dashboard tanpa bolak-balik pindah menu).",
      "Di E-Raport WanDrone, pilih tab Ambil Data, Kirim Data, atau Cek Kesesuaian Data, pilih jenis data (dan mapel jika TP/Nilai), lalu periksa pratinjau sebelum Simpan/Kirim.",
    ],
    tip: "Semua prasyarat seperti kunci semester, sesi tab, kecocokan mapel, dan kelengkapan siswa saling mengunci otomatis agar data aman dari salah kirim.",
  },
  erapor_export: {
    title: "Panduan E-Raport Dapodik (Export Manual & Salin Terpandu)",
    summary: "Ikuti alur terpandu 5 langkah untuk mengunduh file Excel resmi (TP, Nilai, Ekstrakurikuler) dan menyalin cepat Absensi, Catatan Wali Kelas, serta Kokurikuler ke E-Raport Dapodik.",
    steps: [
      "Langkah 1 (TP): Unduh langsung file f_tp__*.xlsx lalu unggah ke menu /tujuan_pembelajaran di E-Raport Dapodik terlebih dahulu sebelum Nilai.",
      "Langkah 2 (Nilai): Setelah TP masuk Dapodik, unduh template kosong f_nilai_*.xlsx dari /import_nil_rapor Dapodik, muat sekali di sini (tersimpan otomatis di browser), pastikan seluruh baris Valid, lalu unduh & unggah kembali ke Dapodik.",
      "Langkah 3 (Ekstrakurikuler): Pastikan peserta ekskul sudah ada di Dapodik, muat f_nilai_ekskulwalas_*.xlsx sekali di sini, lalu unduh & import ke /input_nilai_ekskulwalas.",
      "Langkah 4–5 (Absensi, Catatan & Kokurikuler SD): Tidak memakai import Excel di Dapodik — gunakan tombol Salin (Copas) 1-klik lalu simpan di E-Raport Dapodik.",
    ],
  },
  account_settings: {
    title: "Panduan Pengaturan Akun",
    summary: "Kelola identitas login (Username, Email, No. HP), kata sandi, sesi perangkat lain, dan status akun Anda.",
    steps: [
      "Pada tab Identitas Login, ubah Username, Email, atau Nomor HP lalu klik Simpan Identitas Akun (minimal Email atau Nomor HP harus terisi).",
      "Pada tab Keamanan & Sesi, ganti kata sandi secara berkala atau keluarkan sesi login di perangkat/browser lain.",
      "Pada tab Status & Hapus Akun, Anda dapat mengunduh cadangan data sekolah (.json), menonaktifkan akun sementara, atau menghapus akun secara permanen.",
    ],
  },
  admin_stats: {
    title: "Panduan Statistik Pengunjung & Pengguna Aplikasi",
    summary: "Pantau trafik pengunjung web (halaman login hingga menu aktif), pengguna online, pertumbuhan pendaftaran, serta adopsi data sekolah khusus Admin.",
    steps: [
      "Pilih rentang waktu (7H, 14H, 30H, atau 90H) di kanan atas untuk melihat tren harian pengunjung, sesi login vs tamu, dan pendaftaran akun baru.",
      "Periksa daftar Menu Paling Sering Dikunjungi, perangkat/browser pengunjung, serta tabel Aktivitas Pengguna Terbaru dan Pendaftaran Akun Terbaru.",
    ],
  },
  admin_users: {
    title: "Panduan Manajemen Akun Pengguna",
    summary: "Kelola akun pengguna web E-Raport WanDrone (Admin mengelola akun Guru; Super Admin mengelola Guru, Admin, dan Super Admin).",
    steps: [
      "Gunakan filter Peran dan Status (Aktif / Non-aktif) untuk menyaring daftar akun.",
      "Admin dapat mereset sandi, menonaktifkan/mengaktifkan, atau menghapus akun Guru. Super Admin juga dapat mengubah peran akun antara Guru, Admin, atau Super Admin (kecuali Super Admin utama dan akun sendiri).",
    ],
  },
  admin_features: {
    title: "Panduan Manajemen Rilis Fitur (Super Admin)",
    summary: "Atur fitur uji coba (seperti Sinkronisasi Live) agar dirilis atau disembunyikan untuk Super Admin, Admin, maupun Pengguna (Guru).",
    steps: [
      "Semua fitur uji coba otomatis disembunyikan untuk seluruh akun (termasuk Super Admin dan Admin) hingga Anda aktifkan di halaman ini.",
      "Pilih fitur yang dikelola, lalu tambahkan/sembunyikan sekaligus berdasarkan kelompok peran (Super Admin, Admin, Pengguna/Guru, atau Semua Akun) maupun per individu di daftar bawah.",
    ],
  },
  admin_maintenance: {
    title: "Panduan Pemeliharaan & Diagnostik Sistem (Super Admin)",
    summary: "Alat khusus Super Admin untuk memetakan struktur menu, form, input, dan endpoint E-Raport Dapodik.",
    steps: [
      "Pastikan Tab E-Raport Dapodik terbuka dan login di browser yang sama.",
      "Klik Jalankan Diagnosa E-Raport Dapodik untuk mengumpulkan struktur menu & form teknis (tanpa mengambil password atau nilai sensitif siswa), lalu salin hasilnya untuk penyesuaian integrasi.",
    ],
  },
  admin_backup: {
    title: "Panduan Backup & Restore Database (Akun Utama)",
    summary: "Buat salinan database lengkap (.db) yang dapat dipakai di Backup Server maupun E-Raport Offline, atau pulihkan data dengan konfirmasi berlapis.",
    steps: [
      "Klik Backup & Download Database (.db) lalu ikuti konfirmasi berlapis dan masukkan PIN keamanan.",
      "Untuk Restore Manual, pilih file .db, tentukan cakupan (1 Sekolah saja atau Seluruh Database), setujui pembuatan cadangan darurat otomatis, lalu masukkan PIN dan ketik PULIHKAN.",
    ],
  },
  atp: {
    title: "Panduan Alur Tujuan Pembelajaran (ATP)",
    summary: "Turunkan Tujuan Pembelajaran (TP) menjadi urutan unit ATP (1 TP dapat menghasilkan beberapa unit ATP), lingkup materi, level kognitif, dan alokasi JP lintas semester.",
    steps: [
      "Pilih mata pelajaran dan gunakan filter Semua (Semester 1 & 2), Semester 1, atau Semester 2 sesuai kebutuhan.",
      "Klik 'Susun ATP dari TP' untuk memilih TP asal, melihat kecocokan contoh resmi PDF Kemendikdasmen, meninjau hasil, dan menyimpan unit ATP ke tabel terpisah.",
      "Gunakan panah Naik/Turun untuk mengatur urutan, klik 'Atur' untuk edit materi/JP, atau 'Hapus ATP' (TP induk di CP & TP tetap aman).",
      "Untuk mengatur jadwal Bulan & Minggu, lanjutkan ke menu Prota & Promes. Untuk Rubrik KKTP 4 tingkat, Modul Ajar, & Ujian, gunakan menu Perangkat Ajar.",
    ],
  },
  prota_promes: {
    title: "Panduan Prota & Promes Interaktif",
    summary: "Atur langsung pemetaan Bulan Target & Minggu Ke- pada Promes (berdasarkan Kalender Pendidikan) serta alokasi JP lintas semester pada Prota.",
    steps: [
      "Pada tab '1. Program Semester (Promes)', klik langsung sel bulan pada matriks (atau dropdown di HP) untuk menjadwalkan unit ATP, atau klik 'Petakan Otomatis' bila Kalender Pendidikan sudah diisi.",
      "Pada tab '2. Program Tahunan (Prota)', tampil lintas semester (Semester 1 & 2) dengan filter 1 semester dan edit langsung JP maupun status.",
      "Gunakan menu 'Cetak / Excel' untuk Pratinjau & Cetak PDF resmi Kemendikdasmen (A4/F4) atau Ekspor Excel.",
    ],
  },
  perangkat_ajar: {
    title: "Panduan Perangkat Ajar (KKTP, Modul Ajar, Soal & Ujian)",
    summary: "Satu rumah untuk rubrik KKTP 4 tingkat (dari TP), Prompt AI Modul Ajar (dari unit ATP), serta Kisi-kisi, Prompt Soal & Administrasi Ujian.",
    steps: [
      "Pilih mata pelajaran dan filter semester (default lintas semester Semester 1 & 2).",
      "Tab KKTP: tinjau & ubah kriteria 4 tingkat per TP (Baru Berkembang, Layak, Cakap, Mahir).",
      "Tab Modul Ajar / RPP: buat Prompt AI lengkap (per 1 unit ATP atau 1 mata pelajaran penuh) lengkap pengaturan pertemuan, model belajar, LKPD, & target file Word (.docx).",
      "Tab Kisi-kisi, Soal & Ujian: centang multi-TP untuk membuat Prompt AI Soal atau klik 'Administrasi Ujian' (Excel Kisi-kisi, Daftar Hadir Ujian, Berita Acara).",
    ],
  },
  class_admin: {
    title: "Panduan Administrasi Wali Kelas SD",
    summary: "Kelola struktur organisasi kelas, jadwal piket otomatis sesuai pola 5/6 hari sekolah, denah tempat duduk seimbang L/P, dan inventaris kelas.",
    steps: [
      "Pilih tab Struktur, Piket, Denah, atau Inventaris.",
      "Gunakan tombol 'Bagi Otomatis' pada tab Piket dan 'Acak Seimbang' pada tab Denah untuk menyusun cepat dari daftar siswa aktif.",
      "Klik 'Simpan' untuk menyimpan data ke database sekolah (atau lokal bila migrasi 028 belum diterapkan).",
    ],
  },
  schedule: {
    title: "Panduan Jadwal Pelajaran Mingguan",
    summary: "Susun jadwal belajar mingguan kelas aktif per hari dan jam pelajaran, lengkap dengan cetak resmi A4/F4 dan ekspor Excel.",
    steps: [
      "Klik '+ Tambah Sesi' atau klik langsung kotak hari/jam kosong pada tabel untuk mengisi mata pelajaran dan waktu belajar.",
      "Di layar ponsel, jadwal ditampilkan per kartu hari agar mudah dibaca dan diedit.",
      "Gunakan menu 'Cetak / Excel' untuk Pratinjau & Cetak PDF (A4/F4) atau Ekspor Excel.",
    ],
  },
  teaching_journal: {
    title: "Panduan Jurnal Mengajar Harian",
    summary: "Dokumentasikan materi, kegiatan, refleksi, dan tindak lanjut setiap pertemuan. Ringkasan presensi harian ditarik otomatis.",
    steps: [
      "Pilih tanggal, jam pelajaran, mata pelajaran, serta tautkan TP dari ATP bila relevan.",
      "Jika Absensi Harian pada tanggal tersebut sudah diisi, snapshot H/S/I/A otomatis tersimpan bersama jurnal.",
      "Gunakan menu 'Cetak / Excel' untuk Pratinjau & Cetak PDF (A4/F4) maupun Ekspor Excel.",
    ],
  },
  student_notes: {
    title: "Panduan Catatan Perkembangan & Anekdot Siswa",
    summary: "Catat sikap, prestasi, pembinaan, atau komunikasi orang tua siswa sepanjang semester sebagai referensi catatan wali kelas di E-Rapor.",
    steps: [
      "Pilih peserta didik, kategori, sifat catatan, lalu isi observasi objektif dan tindak lanjutnya.",
      "Gunakan filter Siswa atau Kategori untuk meninjau riwayat perkembangan dengan cepat.",
      "Gunakan menu 'Cetak / Excel' untuk Pratinjau & Cetak PDF (A4/F4) atau Ekspor Excel.",
    ],
  },
};

export function HelpGuideModal({
  open,
  pageId,
  onClose,
}: {
  open: boolean;
  pageId: PageId;
  onClose: () => void;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  const guide = PAGE_HELP_GUIDES[pageId];

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0A2F66]/60 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 border-b border-blue-900/40 bg-gradient-to-r from-[#0F4593] via-[#0E3F82] to-[#0A2F66] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#FBBF24] text-[#0A2F66] flex items-center justify-center shrink-0">
              <HelpCircle className="w-4 h-4" />
            </div>
            <h3 id={titleId} className="font-display font-bold text-sm text-white">
              {guide.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-blue-100 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Tutup panduan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5 text-xs text-wan-slate leading-relaxed overflow-y-auto flex-1">
          <p className="text-wan-ink font-medium">{guide.summary}</p>
          <ol className="space-y-2 list-decimal list-inside">
            {guide.steps.map((s, idx) => (
              <li key={idx} className="leading-relaxed">
                {s}
              </li>
            ))}
          </ol>
          {guide.tip && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
              <strong>Catatan:</strong> {guide.tip}
            </div>
          )}

          <div className="pt-2 border-t border-wan-line space-y-2">
            <div className="font-bold text-wan-ink">Referensi Resmi Kemendikdasmen</div>
            <div className="space-y-1.5">
              {FALLBACK_PEDOMAN_REFERENCES.map((ref) => (
                <a
                  key={ref.url}
                  href={ref.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 hover:border-[#0E3F82] hover:bg-blue-50/50 px-3 py-2 transition-colors"
                >
                  <div>
                    <div className="font-semibold text-wan-ink">{ref.label}</div>
                    <div className="text-[11px] text-slate-500">{ref.note}</div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[#0E3F82] shrink-0 mt-0.5" />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white px-4 text-xs font-bold transition-colors"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}
