// Dihasilkan otomatis dari PEDOMAN/Panduan_Kokurikuler_SD_2026_2027.docx
// Sumber acuan: Panduan Kokurikuler Kemendikdasmen 2025 (TP 2026/2027)

export interface KokurikulerSampleProgram {
  theme: string;
  title: string;
  dimensions: string[];
}

export interface KokurikulerSampleRubricRow {
  criterion: string;
  mulaiBerkembang: string;
  berkembangSesuaiHarapan: string;
  sangatBerkembang: string;
}

export interface KokurikulerWeeklyHabitRow {
  day: string;
  activity: string;
}

export const KOKURIKULER_SOURCE_LABEL =
  "Panduan Kokurikuler SD TP 2026/2027 (acuan BSKAP Kemendikdasmen 2025)";

export const KOKURIKULER_SAMPLE_PROGRAMS: KokurikulerSampleProgram[] = [
  {
    "theme": "Lingkungan",
    "title": "Kebun sekolah",
    "dimensions": [
      "Kemandirian",
      "kolaborasi"
    ]
  },
  {
    "theme": "Kesehatan",
    "title": "Hidup bersih",
    "dimensions": [
      "Kesehatan"
    ]
  },
  {
    "theme": "Energi",
    "title": "Hemat listrik",
    "dimensions": [
      "Penalaran kritis"
    ]
  },
  {
    "theme": "Sosial",
    "title": "Gotong royong",
    "dimensions": [
      "Kewargaan"
    ]
  },
  {
    "theme": "Budaya",
    "title": "Seni dan budaya lokal",
    "dimensions": [
      "Kreativitas",
      "komunikasi"
    ]
  },
  {
    "theme": "7 Kebiasaan Anak Indonesia Hebat",
    "title": "Pembiasaan 7 Kebiasaan Anak Indonesia Hebat",
    "dimensions": [
      "Keimanan dan Ketakwaan",
      "Kesehatan",
      "Kemandirian"
    ]
  }
];

export const KOKURIKULER_THEME_FOCUS: { theme: string; focus: string }[] = [
  {
    "theme": "Lingkungan Bersih dan Sehat",
    "focus": "Kebersihan dan pengelolaan sampah."
  },
  {
    "theme": "Sekolah Hijau",
    "focus": "Penghijauan dan perawatan tanaman."
  },
  {
    "theme": "Pangan Sehat",
    "focus": "Kebun sayur dan pengenalan pangan."
  },
  {
    "theme": "Budaya Daerah",
    "focus": "Mengenal budaya dan kearifan lokal."
  },
  {
    "theme": "Hidup Hemat",
    "focus": "Penghematan air dan listrik."
  },
  {
    "theme": "Aku Anak Mandiri",
    "focus": "Pembiasaan tanggung jawab."
  }
];

export const KOKURIKULER_SEVEN_HABITS_WEEKLY: KokurikulerWeeklyHabitRow[] = [
  {
    "day": "Senin",
    "activity": "Pengenalan tema dan diskusi."
  },
  {
    "day": "Selasa",
    "activity": "Persiapan alat dan bahan."
  },
  {
    "day": "Rabu",
    "activity": "Pelaksanaan kegiatan."
  },
  {
    "day": "Kamis",
    "activity": "Pengamatan dan perawatan."
  },
  {
    "day": "Jumat",
    "activity": "Refleksi dan evaluasi."
  }
];

export const KOKURIKULER_DIMENSION_INFO: { dimension: string; meaning: string; exampleActivity: string }[] = [
  {
    "dimension": "1. Keimanan dan Ketakwaan terhadap Tuhan Yang Maha Esa",
    "meaning": "Membentuk peserta didik yang beriman, berakhlak mulia, menjalankan ajaran agama, dan menghormati perbedaan.",
    "exampleActivity": "Doa bersama, pembiasaan ibadah sesuai agama, kegiatan berbagi."
  },
  {
    "dimension": "2. Penalaran Kritis",
    "meaning": "Mengembangkan kemampuan mengamati, menganalisis, bertanya, dan mengambil keputusan berdasarkan informasi.",
    "exampleActivity": "Mengamati pertumbuhan tanaman dan membandingkan hasil pengamatan."
  },
  {
    "dimension": "3. Kewargaan",
    "meaning": "Membentuk kepedulian terhadap lingkungan, masyarakat, bangsa, dan kehidupan bersama.",
    "exampleActivity": "Gotong royong, menjaga kebersihan, mengenal budaya lokal."
  },
  {
    "dimension": "4. Kolaborasi",
    "meaning": "Mengembangkan kemampuan bekerja sama, berbagi tugas, dan menghargai pendapat.",
    "exampleActivity": "Menanam dan merawat kebun sekolah secara berkelompok."
  },
  {
    "dimension": "5. Kreativitas",
    "meaning": "Mengembangkan kemampuan menghasilkan ide, karya, dan solusi.",
    "exampleActivity": "Membuat kerajinan dari barang bekas dan poster lingkungan."
  },
  {
    "dimension": "6. Kesehatan",
    "meaning": "Membiasakan pola hidup bersih, sehat, aman, dan menjaga kesehatan fisik maupun mental.",
    "exampleActivity": "Olahraga bersama, mencuci tangan, edukasi bekal sehat."
  },
  {
    "dimension": "7. Kemandirian",
    "meaning": "Membentuk kemampuan mengatur diri dan menyelesaikan tugas dengan tanggung jawab.",
    "exampleActivity": "Merawat tanaman sesuai jadwal piket."
  },
  {
    "dimension": "8. Komunikasi",
    "meaning": "Mengembangkan kemampuan menyampaikan gagasan, mendengarkan, berdiskusi, dan mempresentasikan hasil.",
    "exampleActivity": "Mempresentasikan hasil pengamatan kebun sekolah."
  }
];

export const KOKURIKULER_DIMENSION_INDICATORS: { dimension: string; indicator: string }[] = [
  {
    "dimension": "Keimanan dan Ketakwaan",
    "indicator": "Menunjukkan rasa syukur dan menjaga ciptaan Tuhan."
  },
  {
    "dimension": "Penalaran Kritis",
    "indicator": "Mampu mengamati dan menemukan masalah."
  },
  {
    "dimension": "Kewargaan",
    "indicator": "Peduli terhadap lingkungan."
  },
  {
    "dimension": "Kolaborasi",
    "indicator": "Mampu bekerja sama."
  },
  {
    "dimension": "Kreativitas",
    "indicator": "Memiliki ide dalam kegiatan."
  },
  {
    "dimension": "Kesehatan",
    "indicator": "Menjaga kebersihan dan keselamatan."
  },
  {
    "dimension": "Kemandirian",
    "indicator": "Melaksanakan tugas dengan tanggung jawab."
  },
  {
    "dimension": "Komunikasi",
    "indicator": "Mampu menyampaikan hasil kegiatan."
  }
];

export const KOKURIKULER_SAMPLE_RUBRIC: KokurikulerSampleRubricRow[] = [
  {
    "criterion": "Kolaborasi",
    "mulaiBerkembang": "Masih membutuhkan banyak arahan.",
    "berkembangSesuaiHarapan": "Dapat bekerja sama dengan baik.",
    "sangatBerkembang": "Aktif membantu kelompok."
  },
  {
    "criterion": "Kemandirian",
    "mulaiBerkembang": "Sering membutuhkan bantuan.",
    "berkembangSesuaiHarapan": "Mampu menyelesaikan tugas.",
    "sangatBerkembang": "Mampu mengambil inisiatif."
  },
  {
    "criterion": "Penalaran kritis",
    "mulaiBerkembang": "Mulai mengenali masalah.",
    "berkembangSesuaiHarapan": "Mampu menjelaskan masalah.",
    "sangatBerkembang": "Mampu memberikan solusi."
  },
  {
    "criterion": "Komunikasi",
    "mulaiBerkembang": "Belum lancar menyampaikan pendapat.",
    "berkembangSesuaiHarapan": "Mampu menyampaikan pendapat.",
    "sangatBerkembang": "Mampu menjelaskan dengan jelas."
  }
];

export const KOKURIKULER_ADMIN_FORMATS: string[] = [
  "Program Kerja Kokurikuler",
  "Pemetaan Program Kokurikuler",
  "Rencana Kegiatan Kokurikuler",
  "Jurnal Pelaksanaan Kokurikuler",
  "Rekap Asesmen Kokurikuler",
  "Laporan Akhir Kokurikuler"
];
