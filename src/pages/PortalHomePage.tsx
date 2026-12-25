import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Layers,
  ListChecks,
  MessageSquare,
  NotebookPen,
  RefreshCw,
  School as SchoolIcon,
  Sparkles,
  Upload,
  Users,
} from "lucide-react";
import { getPortalHomeSummary } from "../api/learningPortalApi";
import { AlertBanner } from "../components/AlertBanner";
import { ReportReadinessModal } from "../components/ReportReadinessModal";
import { PERANGKAT_AJAR_TAB_KEY, type PerangkatAjarTab } from "./PerangkatAjarPage";
import type {
  AcademicYear,
  AppShellMode,
  ClassGroup,
  PageId,
  PortalHomeSummary,
  School,
  UserSession,
} from "../types";
import { hasFeatureAccess } from "../utils/featureFlags";
import { formatSchoolDaysRangeLabel, useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";

interface PortalHomePageProps {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate: (page: PageId, targetShell?: AppShellMode) => void;
}

interface PortalTileItem {
  key: string;
  label: string;
  icon: typeof SchoolIcon;
  iconBg: string;
  stat?: string;
  note: string;
  badge?: string;
  badgeClass?: string;
  featured?: boolean;
  onClick: () => void;
}

const PORTAL_OPEN_GROUP_KEY = "wandrone_portal_open_group";

export function PortalHomePage({
  session,
  school,
  activeYear,
  activeClass,
  onNavigate,
}: PortalHomePageProps) {
  const [summary, setSummary] = useState<PortalHomeSummary | null>(null);
  const [schemaNoticeDismissed, setSchemaNoticeDismissed] = useState(false);
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(school?.id);
  const [openGroup, setOpenGroup] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(PORTAL_OPEN_GROUP_KEY);
      if (saved !== null) return saved;
    } catch {
      // ignore storage errors
    }
    return "PROSES PEMBELAJARAN";
  });

  const handleToggleGroup = (title: string) => {
    setOpenGroup((prev) => {
      const next = prev === title ? "" : title;
      try {
        window.localStorage.setItem(PORTAL_OPEN_GROUP_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    getPortalHomeSummary({
      academicYearId: activeYear?.id ?? "",
      activeClass,
      activeYear,
    })
      .then((res) => {
        if (!cancelled) setSummary(res);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeYear?.id, activeClass?.id, activeClass?.student_count]);

  const canLiveSync = hasFeatureAccess(session, "erapor_live_sync");
  const studentCount = summary?.studentCount ?? activeClass?.student_count ?? 0;
  const subjectCount = summary?.subjectCount ?? 0;
  const tpCount = summary?.tpCount ?? 0;
  const effectiveWeeks = summary?.effectiveWeeksCount ?? 0;
  const calEventsCount = summary?.calendarEventsCount ?? 0;

  const att = summary?.todayAttendanceCounts;
  const todayAttStat =
    att && att.recordedCount > 0
      ? `${att.H}/${att.totalStudents} Hadir (${Math.round(att.percent ?? 0)}%)`
      : studentCount > 0
      ? "Belum diinput hari ini"
      : "Siap diisi";
  const todayAttNote =
    att && att.recordedCount > 0
      ? `S:${att.S} · I:${att.I} · A:${att.A}${att.T > 0 ? ` · T:${att.T}` : ""} · siap ditarik ke E-Rapor`
      : "Absen cepat sekelas; otomatis siap ditarik ke E-Rapor";

  const intraPct = summary?.gradingProgress.intrakurikulerPercent ?? 0;
  const kokuPct = summary?.gradingProgress.kokurikulerPercent ?? 0;
  const eksPct = summary?.gradingProgress.ekstrakurikulerPercent ?? 0;
  const hadirPct = summary?.gradingProgress.kehadiranPercent ?? 0;

  // Satu rekomendasi aksi prioritas kontekstual dari data nyata
  const nextPriority: {
    title: string;
    desc: string;
    page: PageId;
    shell: AppShellMode;
    icon: typeof SchoolIcon;
  } = !activeClass
    ? {
        title: "Profil Guru & Kelas",
        desc: "Lengkapi identitas sekolah, wali kelas, dan kelas aktif sebagai dasar kop & TTD semua dokumen.",
        page: "school",
        shell: "portal",
        icon: SchoolIcon,
      }
    : studentCount === 0
    ? {
        title: "Data Siswa",
        desc: "Tambahkan daftar peserta didik agar absensi, nilai, catatan, dan rapor dapat dipakai.",
        page: "students",
        shell: "portal",
        icon: Users,
      }
    : effectiveWeeks === 0
    ? {
        title: "Kalender Pendidikan",
        desc: "Atur hari libur & minggu efektif sebagai dasar otomatis Promes dan rekap absensi.",
        page: "calendar",
        shell: "portal",
        icon: CalendarDays,
      }
    : tpCount === 0
    ? {
        title: "CP & TP",
        desc: "Tetapkan tujuan pembelajaran sesuai fase aktif sebagai dasar ATP, asesmen, dan deskripsi rapor.",
        page: "cp_tp",
        shell: "portal",
        icon: Sparkles,
      }
    : att && att.recordedCount === 0
    ? {
        title: "Absensi Harian",
        desc: "Catat presensi kelas hari ini agar rekap kehadiran siap ditarik ke E-Rapor.",
        page: "daily_attendance",
        shell: "portal",
        icon: CheckSquare,
      }
    : intraPct < 100
    ? {
        title: "Input & Olah Nilai",
        desc: "Lanjutkan pengisian asesmen intrakurikuler sebelum pemeriksaan kesiapan rapor.",
        page: "input_nilai",
        shell: "portal",
        icon: ClipboardCheck,
      }
    : {
        title: "E-Rapor",
        desc: "Data inti kelas sudah siap diperiksa untuk cetak rapor A4/F4 atau sinkronisasi Dapodik.",
        page: "dashboard",
        shell: "erapor",
        icon: FileText,
      };

  const dataReadyCount =
    (activeClass ? 1 : 0) +
    (activeYear ? 1 : 0) +
    (effectiveWeeks > 0 || calEventsCount > 0 ? 1 : 0) +
    (studentCount > 0 ? 1 : 0) +
    (subjectCount > 0 ? 1 : 0);
  const penilaianReadyCount =
    (intraPct >= 100 ? 1 : 0) + (kokuPct >= 100 ? 1 : 0) + (eksPct >= 100 ? 1 : 0);

  const openPerangkatAjar = (tab: PerangkatAjarTab) => {
    try {
      window.localStorage.setItem(PERANGKAT_AJAR_TAB_KEY, tab);
    } catch {
      // ignore storage errors
    }
    onNavigate("perangkat_ajar", "portal");
  };

  const groups: Array<{
    title: string;
    subtitle: string;
    accentClass: string;
    readyInfo?: { done: number; total: number };
    items: PortalTileItem[];
  }> = [
    {
      title: "DATA",
      subtitle: "Fondasi kelas & sekolah",
      accentClass: "bg-[#0A0E16]",
      readyInfo: { done: dataReadyCount, total: 5 },
      items: [
        {
          key: "school",
          label: "Profil Guru & Kelas",
          icon: SchoolIcon,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: activeClass ? `Pola ${schoolDaysPerWeek} Hari` : "Belum diatur",
          note: "Diisi sekali; otomatis jadi kop & TTD semua dokumen",
          onClick: () => onNavigate("school", "portal"),
        },
        {
          key: "academic_years",
          label: "Tahun Ajaran",
          icon: Calendar,
          iconBg: "bg-[#161F2E] text-[#2DD4BF]",
          stat: activeYear?.is_final_locked ? "Terkunci" : "Periode Aktif",
          note: "Atur semester aktif & kunci data sebelum rilis rapor",
          onClick: () => onNavigate("academic_years", "portal"),
        },
        {
          key: "calendar",
          label: "Kalender Pendidikan",
          icon: CalendarDays,
          iconBg: "bg-[#0F766E] text-white",
          stat:
            effectiveWeeks > 0
              ? `${effectiveWeeks} Mgg Efektif · ${calEventsCount} Agenda`
              : `${calEventsCount} Agenda`,
          note: "Dasar hitung minggu efektif Promes & absensi",
          onClick: () => onNavigate("calendar", "portal"),
        },
        {
          key: "students",
          label: "Data Siswa",
          icon: Users,
          iconBg: "bg-[#0F766E] text-white",
          stat: `${studentCount} Terdaftar`,
          note: "Dipakai bersama di absensi, nilai, catatan & rapor",
          onClick: () => onNavigate("students", "portal"),
        },
        {
          key: "subjects",
          label: "Mata Pelajaran",
          icon: BookOpen,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: `${subjectCount} Mapel`,
          note: "Kode Dapodik & alokasi JP kurikulum SD",
          onClick: () => onNavigate("subjects", "portal"),
        },
        {
          key: "schedule",
          label: "Jadwal Pelajaran",
          icon: Clock,
          iconBg: "bg-slate-100 text-[#0A0E16]",
          stat: formatSchoolDaysRangeLabel(schoolDaysPerWeek),
          note: "Dasar pilihan mapel jurnal & cetak A4/F4",
          onClick: () => onNavigate("schedule", "portal"),
        },
      ],
    },
    {
      title: "PERENCANAAN KURIKULUM",
      subtitle: "Dari CP hingga distribusi semester",
      accentClass: "bg-[#0F766E]",
      items: [
        {
          key: "cp_tp",
          label: "CP & TP",
          icon: Sparkles,
          iconBg: "bg-[#0F766E] text-white",
          stat: `${tpCount} TP Aktif`,
          note: "Dasar ATP, asesmen & deskripsi rapor",
          onClick: () => onNavigate("cp_tp", "portal"),
        },
        {
          key: "atp",
          label: "ATP (Alur Tujuan)",
          icon: ListChecks,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: "Urutan, JP & KKTP",
          note: "Susun sekali; mengisi otomatis Prota & Promes",
          onClick: () => onNavigate("atp", "portal"),
        },
        {
          key: "prota_promes",
          label: "Prota & Promes",
          icon: CalendarDays,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: "Sinkron otomatis",
          note: "Otomatis dari ATP & minggu efektif kalender",
          onClick: () => onNavigate("prota_promes", "portal"),
        },
      ],
    },
    {
      title: "PERANGKAT AJAR",
      subtitle: "KKTP, modul ajar & kisi-kisi soal",
      accentClass: "bg-teal-700",
      items: [
        {
          key: "kktp_hub",
          label: "KKTP (Kriteria TP)",
          icon: CheckSquare,
          iconBg: "bg-[#0F766E] text-white",
          stat: `${tpCount} TP Siap Diatur`,
          note: "Rubrik 4 tingkat per TP dari ATP kelas aktif",
          onClick: () => openPerangkatAjar("kktp"),
        },
        {
          key: "modul_ajar_hub",
          label: "Modul Ajar / RPP",
          icon: FileText,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: "Prompt AI Lengkap",
          note: "Atur pertemuan, model belajar, LKPD & target Word",
          onClick: () => openPerangkatAjar("modul_ajar"),
        },
        {
          key: "kisi_soal_hub",
          label: "Kisi-kisi & Soal",
          icon: Sparkles,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: "Prompt Markdown",
          note: "Pilih beberapa TP untuk menyusun soal & kunci",
          onClick: () => openPerangkatAjar("kisi_soal"),
        },
      ],
    },
    {
      title: "PROSES PEMBELAJARAN",
      subtitle: "Aktivitas kelas harian",
      accentClass: "bg-[#2DD4BF]",
      items: [
        {
          key: "daily_attendance",
          label: "Absensi Harian",
          icon: CheckSquare,
          iconBg: "bg-[#0F766E] text-white",
          stat: todayAttStat,
          note: todayAttNote,
          onClick: () => onNavigate("daily_attendance", "portal"),
        },
        {
          key: "teaching_journal",
          label: "Jurnal Mengajar",
          icon: NotebookPen,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: "Agenda Kelas",
          note: "Mengikuti jadwal & TP agar siap untuk supervisi",
          onClick: () => onNavigate("teaching_journal", "portal"),
        },
        {
          key: "student_notes",
          label: "Catatan Siswa",
          icon: MessageSquare,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: "Anekdot & Perilaku",
          note: "Siap ditarik jadi referensi catatan wali kelas",
          onClick: () => onNavigate("student_notes", "portal"),
        },
      ],
    },
    {
      title: "PENILAIAN",
      subtitle: "Rekap asesmen peserta didik",
      accentClass: "bg-amber-500",
      readyInfo: { done: penilaianReadyCount, total: 3 },
      items: [
        {
          key: "input_nilai",
          label: "Input & Olah Nilai",
          icon: ClipboardCheck,
          iconBg: "bg-amber-600 text-white",
          stat: `${intraPct}% Terisi`,
          note: "Nilai akhir & deskripsi TP terhitung otomatis",
          onClick: () => onNavigate("input_nilai", "portal"),
        },
        {
          key: "kokurikuler",
          label: "Kokurikuler SD",
          icon: Layers,
          iconBg: "bg-[#0F766E] text-white",
          stat: `${kokuPct}% Terisi`,
          note: "8 Dimensi Profil Lulusan untuk lembar rapor",
          onClick: () => onNavigate("kokurikuler", "portal"),
        },
        {
          key: "ekstrakurikuler",
          label: "Ekstrakurikuler",
          icon: Award,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: `${eksPct}% Terisi`,
          note: "Opsional; predikat tampil jika siswa mengikuti",
          onClick: () => onNavigate("ekstrakurikuler", "portal"),
        },
      ],
    },
    {
      title: "ADMINISTRASI KELAS",
      subtitle: "Perangkat wali kelas & kesiapan supervisi",
      accentClass: "bg-slate-600",
      items: [
        {
          key: "class_admin",
          label: "Perangkat Kelas",
          icon: ClipboardCheck,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: "Struktur, Piket & Denah",
          note: "Siap cetak A4/F4 lengkap kop & TTD resmi",
          onClick: () => onNavigate("class_admin", "portal"),
        },
        {
          key: "readiness_check",
          label: "Cek Kesiapan",
          icon: CheckSquare,
          iconBg: "bg-[#0F766E] text-white",
          stat: "Audit Pra-Rapor",
          note: "Menandai data yang masih kosong sebelum cetak",
          onClick: () => setReadinessOpen(true),
        },
        {
          key: "supervision_pack",
          label: "Arsip Supervisi",
          icon: Download,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: "Bundel ZIP Semester",
          note: "Gabungan perangkat siap unduh di Pusat Download",
          onClick: () => onNavigate("pusat_download", "erapor"),
        },
      ],
    },
    {
      title: "PRODUK AKHIR · E-RAPOR",
      subtitle: "Pengolahan akhir & ekspor resmi",
      accentClass: "bg-emerald-600",
      items: [
        {
          key: "erapor_dashboard",
          label: "E-Rapor",
          icon: FileText,
          iconBg: "bg-[#2DD4BF] text-[#0A0E16]",
          featured: true,
          stat: "Leger, Rapor PDF & Buku Induk",
          note: "Tarik rekap absensi dan anekdot terbaru sebelum mencetak.",
          onClick: () => onNavigate("dashboard", "erapor"),
        },
        {
          key: "kehadiran",
          label: "Kehadiran & Catatan",
          icon: GraduationCap,
          iconBg: "bg-emerald-600 text-white",
          badge: "TARIK",
          badgeClass: "bg-[#CCFBF1] text-[#0F766E]",
          stat: `${hadirPct}% Terisi`,
          note: "Tarik langsung dari Absensi Harian & anekdot",
          onClick: () => onNavigate("kehadiran", "erapor"),
        },
        {
          key: "pusat_download",
          label: "Pusat Download",
          icon: Download,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: "PDF A4/F4 & Excel",
          note: "Semua dokumen cetak & arsip dalam satu pintu",
          onClick: () => onNavigate("pusat_download", "erapor"),
        },
        {
          key: "dapodik_sync",
          label: canLiveSync ? "Sinkronisasi Dapodik" : "Export E-Raport",
          icon: canLiveSync ? RefreshCw : Upload,
          iconBg: "bg-[#132229] text-[#2DD4BF]",
          stat: canLiveSync ? "Chrome Bridge" : "Format Excel",
          note: canLiveSync ? "Kirim nilai akhir langsung ke E-Raport" : "Siap unggah manual ke E-Raport",
          onClick: () =>
            onNavigate(canLiveSync ? "erapor_live_sync" : "erapor_export", "erapor"),
        },
      ],
    },
  ];

  const activeDesktopGroup =
    groups.find((g) => g.title === openGroup) ?? groups[0];

  const renderGroupContent = (
    group: (typeof groups)[number],
    desktopSpacious = false
  ) => {
    const featuredTiles = group.items.filter((t) => t.featured);
    const regularTiles = group.items.filter((t) => !t.featured);
    const isEvenSix = regularTiles.length === 6 && featuredTiles.length === 0;

    return (
      <div className="space-y-3">
        {featuredTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.key}
              type="button"
              onClick={tile.onClick}
              className="w-full text-left rounded-lg border border-[#0F766E] bg-[#0A0E16] hover:border-[#2DD4BF] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 text-white transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#2DD4BF]"
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div
                  className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${tile.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display font-bold text-base sm:text-lg leading-tight text-white">
                      {tile.label}
                    </span>
                    {tile.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 leading-tight ${
                          tile.badgeClass || "bg-[#CCFBF1] text-[#0F766E]"
                        }`}
                      >
                        {tile.badge}
                      </span>
                    )}
                  </div>
                  {tile.stat && (
                    <div className="text-xs font-semibold text-[#2DD4BF] tabular-nums">
                      {tile.stat}
                    </div>
                  )}
                  <div className="text-xs text-[#9FB0C4] leading-snug">{tile.note}</div>
                </div>
              </div>

              <div className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-lg bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold shrink-0 self-start sm:self-center">
                <span>Masuk</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          );
        })}

        <div
          className={`grid gap-3 ${
            isEvenSix ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-3"
          }`}
        >
          {regularTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.key}
                type="button"
                onClick={tile.onClick}
                className={`group text-left rounded-lg border border-[#D6DCE5] bg-white hover:border-[#0F766E] p-3.5 text-[#0A0E16] transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#2DD4BF] flex justify-between ${
                  isEvenSix
                    ? desktopSpacious
                      ? "flex-col min-h-[144px]"
                      : "flex-col min-h-[126px]"
                    : desktopSpacious
                    ? "flex-col items-stretch min-h-[148px]"
                    : "flex-row items-center gap-3 sm:flex-col sm:items-stretch sm:min-h-[126px]"
                }`}
              >
                <div className="flex items-start justify-between gap-2 shrink-0 sm:w-full">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${tile.iconBg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  {tile.badge && (
                    <span
                      className={`hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 leading-tight ${
                        tile.badgeClass || "bg-[#CCFBF1] text-[#0F766E]"
                      }`}
                    >
                      {tile.badge}
                    </span>
                  )}
                </div>

                <div
                  className={`space-y-0.5 min-w-0 flex-1 ${
                    isEvenSix ? "mt-3 w-full" : "sm:mt-3 sm:w-full"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="font-display font-bold text-sm sm:text-[15px] leading-tight truncate text-[#0A0E16]">
                      {tile.label}
                    </div>
                    {tile.badge && !isEvenSix && (
                      <span
                        className={`sm:hidden px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 leading-tight ${
                          tile.badgeClass || "bg-[#CCFBF1] text-[#0F766E]"
                        }`}
                      >
                        {tile.badge}
                      </span>
                    )}
                  </div>
                  {tile.stat && (
                    <div className="text-[11px] font-semibold tabular-nums truncate text-[#0F766E]">
                      {tile.stat}
                    </div>
                  )}
                  <div className="text-[11px] leading-snug line-clamp-2 text-slate-500">
                    {tile.note}
                  </div>
                </div>

                {desktopSpacious && (
                  <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-400 group-hover:text-[#0F766E] transition-colors">
                    <span>Buka menu</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const renderPriorityCard = () => {
    const PriorityIcon = nextPriority.icon;
    return (
      <section className="rounded-xl border border-[#0F766E]/40 bg-[#F0FDFA] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-[#0F766E] text-white flex items-center justify-center shrink-0">
            <PriorityIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#0F766E]">
              Langkah Berikutnya
            </div>
            <div className="font-display font-bold text-sm sm:text-base text-[#0A0E16] leading-tight truncate">
              {nextPriority.title}
            </div>
            <p className="text-xs text-slate-600 leading-snug mt-0.5">
              {nextPriority.desc}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate(nextPriority.page, nextPriority.shell)}
          className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold shrink-0 self-start sm:self-center transition-colors"
        >
          <span>Buka Sekarang</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </section>
    );
  };

  return (
    <div className="w-full space-y-4 pb-6">
      {/* Compact Welcome Strip — no duplicate title, school/class/TA, or KPIs */}
      <section className="rounded-lg bg-[#0A0E16] border border-[#232B38] px-4 py-3 text-white shadow-sm">
        <div className="font-display font-bold text-base sm:text-lg text-white leading-tight truncate">
          Halo, <span className="text-[#2DD4BF]">{session.full_name}</span>
        </div>
        <p className="text-xs text-[#9FB0C4] mt-0.5 leading-relaxed">
          Pilih menu sesuai alur kerja kelas — mulai dari perencanaan hingga rapor akhir.
        </p>
      </section>

      {summary && !summary.schemaStatus.ready && !schemaNoticeDismissed && (
        <AlertBanner
          tone="error"
          message={
            summary.schemaStatus.warningMessage ||
            "Skema Portal Fase 1 (migrasi 026) belum diterapkan di database. Halaman berjalan dalam mode baca terbatas."
          }
          onClose={() => setSchemaNoticeDismissed(true)}
        />
      )}

      {/* ==================== DESKTOP: Balanced 2-Column In-Page Hub ==================== */}
      <div className="hidden lg:grid lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Category Selector List */}
        <aside
          aria-label="Kategori Menu Portal"
          className="lg:col-span-4 xl:col-span-3 rounded-xl border border-[#D6DCE5] bg-white p-2.5 flex flex-col gap-1.5"
        >
          {groups.map((group) => {
            const isSelected = activeDesktopGroup.title === group.title;
            return (
              <button
                key={group.title}
                type="button"
                onClick={() => {
                  setOpenGroup(group.title);
                  try {
                    window.localStorage.setItem(PORTAL_OPEN_GROUP_KEY, group.title);
                  } catch {
                    // ignore storage errors
                  }
                }}
                className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors flex items-center justify-between gap-2 ${
                  isSelected
                    ? "bg-[#0A0E16] text-white shadow-sm"
                    : "hover:bg-slate-50 text-[#0A0E16]"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-1.5 h-7 rounded-full shrink-0 ${
                      isSelected ? "bg-[#2DD4BF]" : group.accentClass
                    } ${isSelected ? "opacity-100" : "opacity-65"}`}
                  />
                  <div className="min-w-0">
                    <div
                      className={`font-display font-bold text-xs uppercase tracking-wide truncate ${
                        isSelected ? "text-white" : "text-[#0A0E16]"
                      }`}
                    >
                      {group.title.replace("PRODUK AKHIR · ", "")}
                    </div>
                    <div
                      className={`text-[11px] truncate ${
                        isSelected ? "text-[#9FB0C4]" : "text-slate-500"
                      }`}
                    >
                      {group.subtitle}
                    </div>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 whitespace-nowrap ${
                    isSelected
                      ? "bg-[#2DD4BF]/20 text-[#2DD4BF]"
                      : group.readyInfo && group.readyInfo.done === group.readyInfo.total
                      ? "bg-[#CCFBF1] text-[#0F766E]"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {group.readyInfo
                    ? `${group.readyInfo.done}/${group.readyInfo.total}`
                    : `${group.items.length}`}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right: Priority Card + Active Category Tiles + Quick Flow Strip */}
        <div className="lg:col-span-8 xl:col-span-9 flex flex-col gap-4 min-w-0">
          {renderPriorityCard()}

          <section className="flex-1 rounded-xl border border-[#D6DCE5] bg-slate-50/70 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#D6DCE5]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`w-1.5 h-6 rounded-full shrink-0 ${activeDesktopGroup.accentClass}`} />
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-lg uppercase tracking-wide text-[#0A0E16] leading-tight truncate">
                      {activeDesktopGroup.title}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium truncate">
                      {activeDesktopGroup.subtitle}
                    </p>
                  </div>
                </div>

                {activeDesktopGroup.readyInfo ? (
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-20 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0F766E] transition-all"
                        style={{
                          width: `${Math.round(
                            (activeDesktopGroup.readyInfo.done /
                              activeDesktopGroup.readyInfo.total) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                        activeDesktopGroup.readyInfo.done ===
                        activeDesktopGroup.readyInfo.total
                          ? "bg-[#CCFBF1] text-[#0F766E]"
                          : "bg-white border border-[#D6DCE5] text-slate-600"
                      }`}
                    >
                      {activeDesktopGroup.readyInfo.done}/{activeDesktopGroup.readyInfo.total} siap
                    </span>
                  </div>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#D6DCE5] text-slate-600 text-[11px] font-semibold tabular-nums whitespace-nowrap">
                    {activeDesktopGroup.items.length} menu
                  </span>
                )}
              </div>

              {renderGroupContent(activeDesktopGroup, true)}
            </div>

            {/* Bottom Quick Flow Strip — fills vertical balance naturally */}
            <div className="pt-3 border-t border-[#D6DCE5] flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mr-1">
                Urutan:
              </span>
              {groups.map((g, idx) => {
                const active = g.title === activeDesktopGroup.title;
                const shortTitle = g.title
                  .replace("PRODUK AKHIR · ", "")
                  .replace("PERENCANAAN KURIKULUM", "Perencanaan")
                  .replace("PERANGKAT AJAR", "Perangkat Ajar")
                  .replace("PROSES PEMBELAJARAN", "Pembelajaran")
                  .replace("ADMINISTRASI KELAS", "Administrasi")
                  .replace("PENILAIAN", "Penilaian")
                  .replace("DATA", "Data");
                return (
                  <div key={g.title} className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenGroup(g.title);
                        try {
                          window.localStorage.setItem(PORTAL_OPEN_GROUP_KEY, g.title);
                        } catch {
                          // ignore storage errors
                        }
                      }}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors ${
                        active
                          ? "bg-[#0F766E] text-white"
                          : "text-slate-600 hover:bg-white hover:text-[#0F766E]"
                      }`}
                    >
                      {idx + 1}. {shortTitle}
                    </button>
                    {idx < groups.length - 1 && (
                      <span className="text-slate-300 text-xs">›</span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* ==================== MOBILE / TABLET: Single-Open Accordion ==================== */}
      <div className="lg:hidden space-y-4">
        {renderPriorityCard()}

        <div className="space-y-3">
          {groups.map((group) => {
            const isOpen = openGroup === group.title;

            return (
              <section
                key={group.title}
                className={`rounded-xl border bg-white overflow-hidden transition-colors ${
                  isOpen ? "border-[#0F766E] shadow-sm" : "border-[#D6DCE5] hover:border-[#9FB0C4]"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => handleToggleGroup(group.title)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2DD4BF]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-1.5 h-7 rounded-full shrink-0 transition-opacity ${group.accentClass} ${
                        isOpen ? "opacity-100" : "opacity-60"
                      }`}
                    />
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-base uppercase tracking-wide text-[#0A0E16] leading-tight truncate">
                        {group.title}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium truncate">
                        {group.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {group.readyInfo ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                          group.readyInfo.done === group.readyInfo.total
                            ? "bg-[#CCFBF1] text-[#0F766E]"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {group.readyInfo.done}/{group.readyInfo.total} siap
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold tabular-nums whitespace-nowrap">
                        {group.items.length} menu
                      </span>
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-[#0F766E]" : ""
                      }`}
                    />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-slate-50/50">
                    {renderGroupContent(group, false)}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      <ReportReadinessModal
        open={readinessOpen}
        onClose={() => setReadinessOpen(false)}
        activeYear={activeYear}
        activeClass={activeClass}
        onNavigate={(p) => onNavigate(p, p === "pusat_download" ? "erapor" : "portal")}
      />
    </div>
  );
}
