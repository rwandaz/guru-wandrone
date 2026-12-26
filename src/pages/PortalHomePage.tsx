import { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  BookOpenText,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  ClipboardCheck,
  ClipboardPenLine,
  Clock,
  Compass,
  FileText,
  FolderDown,
  FolderKanban,
  GraduationCap,
  MessageSquareText,
  NotebookPen,
  RefreshCw,
  Route,
  School as SchoolIcon,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  Upload,
  UserCheck,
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

interface BentoAppItem {
  key: string;
  label: string;
  stat: string;
  icon: typeof SchoolIcon;
  iconStyle: string;
  onClick: () => void;
}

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

  const openPerangkatAjar = (tab: PerangkatAjarTab) => {
    try {
      window.localStorage.setItem(PERANGKAT_AJAR_TAB_KEY, tab);
    } catch {
      // ignore storage errors
    }
    onNavigate("perangkat_ajar", "portal");
  };

  const canLiveSync = hasFeatureAccess(session, "erapor_live_sync");
  const studentCount = summary?.studentCount ?? activeClass?.student_count ?? 0;
  const subjectCount = summary?.subjectCount ?? 0;
  const tpCount = summary?.tpCount ?? 0;
  const effectiveWeeks = summary?.effectiveWeeksCount ?? 0;
  const intraPct = summary?.gradingProgress.intrakurikulerPercent ?? 0;
  const kokuPct = summary?.gradingProgress.kokurikulerPercent ?? 0;
  const eksPct = summary?.gradingProgress.ekstrakurikulerPercent ?? 0;
  const hadirPct = summary?.gradingProgress.kehadiranPercent ?? 0;

  const att = summary?.todayAttendanceCounts;
  const todayAttShort =
    att && att.recordedCount > 0
      ? `${att.H}/${att.totalStudents} hadir`
      : studentCount > 0
      ? "Belum diisi"
      : "Siap diisi";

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
        title: "Rapor Semester",
        desc: "Seluruh data inti dan nilai sudah lengkap. Lanjutkan pratinjau dan cetak rapor akhir.",
        page: "rapor_semester",
        shell: "erapor",
        icon: FileText,
      };

  // 18 menu utama = simetris 6×3 di desktop dan 3×6 di HP (18 ikon unik + gradient halus)
  const apps: BentoAppItem[] = [
    // Baris 1: Harian & Penilaian
    {
      key: "daily_attendance",
      label: "Absensi",
      stat: todayAttShort,
      icon: UserCheck,
      iconStyle:
        "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)]",
      onClick: () => onNavigate("daily_attendance", "portal"),
    },
    {
      key: "teaching_journal",
      label: "Jurnal",
      stat: "Agenda KBM",
      icon: NotebookPen,
      iconStyle:
        "bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-[0_8px_18px_-6px_rgba(20,184,166,0.55)]",
      onClick: () => onNavigate("teaching_journal", "portal"),
    },
    {
      key: "student_notes",
      label: "Catatan",
      stat: "Anekdot",
      icon: MessageSquareText,
      iconStyle:
        "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-[0_8px_18px_-6px_rgba(14,165,233,0.55)]",
      onClick: () => onNavigate("student_notes", "portal"),
    },
    {
      key: "input_nilai",
      label: "Input Nilai",
      stat: `${intraPct}% terisi`,
      icon: ClipboardPenLine,
      iconStyle:
        "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_8px_18px_-6px_rgba(245,158,11,0.55)]",
      onClick: () => onNavigate("input_nilai", "portal"),
    },
    {
      key: "kokurikuler",
      label: "Kokurikuler",
      stat: `${kokuPct}% terisi`,
      icon: Compass,
      iconStyle:
        "bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-[0_8px_18px_-6px_rgba(249,115,22,0.55)]",
      onClick: () => onNavigate("kokurikuler", "portal"),
    },
    {
      key: "ekstrakurikuler",
      label: "Ekskul",
      stat: `${eksPct}% terisi`,
      icon: Trophy,
      iconStyle:
        "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-[0_8px_18px_-6px_rgba(244,63,94,0.5)]",
      onClick: () => onNavigate("ekstrakurikuler", "portal"),
    },
    // Baris 2: Perencanaan & Perangkat Ajar
    {
      key: "cp_tp",
      label: "CP & TP",
      stat: `${tpCount} TP aktif`,
      icon: Target,
      iconStyle:
        "bg-gradient-to-br from-[#1D4ED8] to-[#0E3F82] text-white shadow-[0_8px_18px_-6px_rgba(14,63,130,0.55)]",
      onClick: () => onNavigate("cp_tp", "portal"),
    },
    {
      key: "atp",
      label: "ATP",
      stat: "Urutan & JP",
      icon: Route,
      iconStyle:
        "bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.55)]",
      onClick: () => onNavigate("atp", "portal"),
    },
    {
      key: "prota_promes",
      label: "Prota/Promes",
      stat: "Otomatis",
      icon: CalendarRange,
      iconStyle:
        "bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-[0_8px_18px_-6px_rgba(6,182,212,0.55)]",
      onClick: () => onNavigate("prota_promes", "portal"),
    },
    {
      key: "kktp_hub",
      label: "KKTP",
      stat: "4 tingkat",
      icon: SlidersHorizontal,
      iconStyle:
        "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_8px_18px_-6px_rgba(99,102,241,0.55)]",
      onClick: () => openPerangkatAjar("kktp"),
    },
    {
      key: "modul_ajar_hub",
      label: "Modul Ajar",
      stat: "Prompt AI",
      icon: BookOpenText,
      iconStyle:
        "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)]",
      onClick: () => openPerangkatAjar("modul_ajar"),
    },
    {
      key: "kisi_soal_hub",
      label: "Kisi & Soal",
      stat: "Prompt AI",
      icon: Sparkles,
      iconStyle:
        "bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-[0_8px_18px_-6px_rgba(168,85,247,0.55)]",
      onClick: () => openPerangkatAjar("kisi_soal"),
    },
    // Baris 3: Data & Administrasi
    {
      key: "students",
      label: "Data Siswa",
      stat: `${studentCount} siswa`,
      icon: Users,
      iconStyle:
        "bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-[0_8px_18px_-6px_rgba(51,65,85,0.45)]",
      onClick: () => onNavigate("students", "portal"),
    },
    {
      key: "calendar",
      label: "Kalender",
      stat: effectiveWeeks > 0 ? `${effectiveWeeks} mgg` : "Atur libur",
      icon: CalendarDays,
      iconStyle:
        "bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-[0_8px_18px_-6px_rgba(239,68,68,0.48)]",
      onClick: () => onNavigate("calendar", "portal"),
    },
    {
      key: "schedule",
      label: "Jadwal",
      stat: formatSchoolDaysRangeLabel(schoolDaysPerWeek),
      icon: Clock,
      iconStyle:
        "bg-gradient-to-br from-sky-600 to-[#0E3F82] text-white shadow-[0_8px_18px_-6px_rgba(2,132,199,0.48)]",
      onClick: () => onNavigate("schedule", "portal"),
    },
    {
      key: "school",
      label: "Profil Kelas",
      stat: activeClass ? `Pola ${schoolDaysPerWeek} hari` : "Lengkapi",
      icon: SchoolIcon,
      iconStyle:
        "bg-gradient-to-br from-[#0F4593] to-[#0A2F66] text-white shadow-[0_8px_18px_-6px_rgba(10,47,102,0.52)]",
      onClick: () => onNavigate("school", "portal"),
    },
    {
      key: "class_admin",
      label: "Perangkat Kls",
      stat: "Piket & Denah",
      icon: FolderKanban,
      iconStyle:
        "bg-gradient-to-br from-emerald-600 to-slate-700 text-white shadow-[0_8px_18px_-6px_rgba(5,150,105,0.45)]",
      onClick: () => onNavigate("class_admin", "portal"),
    },
    {
      key: "pusat_download",
      label: "Download",
      stat: "PDF & Excel",
      icon: FolderDown,
      iconStyle:
        "bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-[0_8px_18px_-6px_rgba(13,148,136,0.48)]",
      onClick: () => onNavigate("pusat_download", "erapor"),
    },
  ];

  // Utilitas cepat di baris kaki agar seluruh fitur lama tetap 1 klik tanpa merusak grid 6×3
  const quickLinks = [
    {
      key: "academic_years",
      label: activeYear?.is_final_locked ? "Tahun Ajaran (Terkunci)" : "Tahun Ajaran",
      icon: Calendar,
      iconColor: "text-[#0E3F82]",
      onClick: () => onNavigate("academic_years", "portal"),
    },
    {
      key: "subjects",
      label: `Mata Pelajaran (${subjectCount})`,
      icon: BookOpen,
      iconColor: "text-indigo-600",
      onClick: () => onNavigate("subjects", "portal"),
    },
    {
      key: "kehadiran",
      label: `Kehadiran E-Rapor (${hadirPct}%)`,
      icon: GraduationCap,
      iconColor: "text-emerald-600",
      onClick: () => onNavigate("kehadiran", "erapor"),
    },
    {
      key: "dapodik_sync",
      label: canLiveSync ? "Sinkronisasi Dapodik" : "Export E-Raport",
      icon: canLiveSync ? RefreshCw : Upload,
      iconColor: "text-amber-600",
      onClick: () =>
        onNavigate(canLiveSync ? "erapor_live_sync" : "erapor_export", "erapor"),
    },
  ];

  const appGroups = [
    { key: "harian", label: "Harian & Penilaian", items: apps.slice(0, 6) },
    { key: "perencanaan", label: "Perencanaan & Perangkat Ajar", items: apps.slice(6, 12) },
    { key: "administrasi", label: "Data & Administrasi", items: apps.slice(12, 18) },
  ];

  const PriorityIcon = nextPriority.icon;
  const teacherInitial = (session.full_name || "G").trim().charAt(0).toUpperCase();
  const coreReadyCount = [
    Boolean(activeClass),
    studentCount > 0,
    effectiveWeeks > 0,
    tpCount > 0,
  ].filter(Boolean).length;
  const coreReadyPercent = Math.round((coreReadyCount / 4) * 100);
  const isSetupReady = coreReadyCount === 4;

  return (
    <div className="w-full space-y-5 pb-6">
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

      {/* 2 Balanced Hero Bento Cards (SiMenulis Welcome + Featured Banner Style) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: Welcome & Contextual Next Step */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-sky-50/45 to-indigo-50/55 shadow-[0_8px_40px_rgb(0,0,0,0.05)] p-4 sm:p-6 flex flex-col justify-between gap-3.5 sm:gap-4">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-200/35 blur-2xl" />

          <div className="relative flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0F4593] to-[#0E3F82] text-white font-display font-extrabold text-base shadow-sm flex items-center justify-center shrink-0">
              {teacherInitial}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-400">
                Selamat Datang
              </div>
              <h3 className="font-display font-extrabold text-base sm:text-lg text-wan-ink leading-tight truncate">
                {session.full_name}
              </h3>
            </div>
          </div>

          <div className="relative space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="text-slate-600">Kesiapan Data Inti</span>
              <span
                className={`inline-flex items-center gap-1.5 font-bold tabular-nums ${
                  isSetupReady ? "text-emerald-700" : "text-[#0E3F82]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isSetupReady ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                {coreReadyCount} / 4 Siap
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isSetupReady
                    ? "bg-emerald-500"
                    : "bg-gradient-to-r from-[#0E3F82] to-emerald-500"
                }`}
                style={{ width: `${coreReadyPercent}%` }}
              />
            </div>
          </div>

          <div className="relative rounded-2xl border border-emerald-200/80 bg-white/90 p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
                <PriorityIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-[10.5px] font-extrabold uppercase tracking-[0.08em] text-emerald-700">
                  Langkah Berikutnya
                </div>
                <div className="font-display font-extrabold text-sm sm:text-base text-wan-ink leading-tight truncate">
                  {nextPriority.title}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                  {nextPriority.desc}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate(nextPriority.page, nextPriority.shell)}
              className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold shrink-0 self-start sm:self-center shadow-[0_6px_16px_-6px_rgba(14,63,130,0.45)] transition-colors"
            >
              <span>Buka</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Right: E-Rapor Entry Card (SiMenulis Deep Blue Banner Style) */}
        <section className="relative overflow-hidden rounded-3xl border border-blue-900/30 bg-gradient-to-br from-[#0E3F82] via-[#1D4ED8] to-[#3730A3] text-white shadow-[0_12px_40px_-12px_rgba(14,63,130,0.55)] p-4 sm:p-6 flex flex-col justify-between gap-3.5 sm:gap-4">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-sky-300/20 blur-2xl" />
          <div className="pointer-events-none absolute -left-8 -bottom-10 h-32 w-32 rounded-full bg-indigo-400/20 blur-2xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white/15 border border-white/25 text-[#FBBF24] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <span className="inline-flex items-center rounded-full bg-amber-400/20 border border-amber-300/35 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#FDE68A]">
                  Produk Akhir
                </span>
                <h3 className="font-display font-extrabold text-lg sm:text-xl text-white leading-tight truncate">
                  E-Rapor Semester
                </h3>
                <p className="text-xs text-blue-100 leading-relaxed">
                  Olah nilai akhir, tarik rekap kehadiran, cetak dokumen resmi, dan sinkronisasi ke Dapodik.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
              <button
                type="button"
                onClick={() => setReadinessOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Cek Kesiapan</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("dashboard", "erapor")}
                className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-white hover:bg-blue-50 text-[#0E3F82] text-xs font-bold shadow-sm transition-colors"
              >
                <span>Masuk E-Rapor</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative hidden sm:grid sm:grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-2 text-left">
              <div className="text-[11px] font-bold text-white truncate">Rapor A4/F4</div>
              <div className="text-[10px] text-blue-100/90 truncate">Siap cetak resmi</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-2 text-left">
              <div className="text-[11px] font-bold text-white truncate">Buku Induk</div>
              <div className="text-[10px] text-blue-100/90 truncate">Rekap &amp; arsip</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-2 text-left">
              <div className="text-[11px] font-bold text-white truncate">Dapodik</div>
              <div className="text-[10px] text-blue-100/90 truncate">
                {canLiveSync ? "Live Sync & Excel" : "Export Excel"}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Grouped Bento App Grid (3×6 Mobile, 6×3 Desktop — Zero Nested Boxes) */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_4px_24px_rgb(0,0,0,0.04)] p-4 sm:p-6 space-y-4">
        {appGroups.map((group, gIdx) => (
          <div
            key={group.key}
            className={gIdx > 0 ? "pt-4 border-t border-slate-100 space-y-2.5" : "space-y-2.5"}
          >
            <div className="flex items-center gap-2.5 px-1">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-400 shrink-0">
                {group.label}
              </span>
              <span className="h-px flex-1 bg-slate-100" />
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
              {group.items.map((app) => {
                const Icon = app.icon;
                return (
                  <button
                    key={app.key}
                    type="button"
                    onClick={app.onClick}
                    className="group rounded-2xl border border-transparent p-2.5 sm:p-3.5 hover:bg-blue-50/45 hover:border-blue-100 hover:shadow-[0_6px_18px_-10px_rgba(14,63,130,0.22)] active:bg-blue-50 flex flex-col items-center text-center gap-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E3F82]"
                  >
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105 ${app.iconStyle}`}
                    >
                      <Icon className="w-[22px] h-[22px]" strokeWidth={2} />
                    </div>
                    <div className="min-w-0 w-full space-y-0.5">
                      <div className="font-display font-bold text-xs sm:text-[13px] text-wan-ink leading-tight truncate">
                        {app.label}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500 truncate tabular-nums">
                        {app.stat}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Centered Utility Strip */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-2">
          {quickLinks.map((ql) => {
            const Icon = ql.icon;
            return (
              <button
                key={ql.key}
                type="button"
                onClick={ql.onClick}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-slate-200 bg-slate-50/80 hover:bg-blue-50 hover:border-[#0E3F82] text-[11px] font-semibold text-slate-700 hover:text-[#0E3F82] transition-colors"
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${ql.iconColor}`} />
                <span>{ql.label}</span>
              </button>
            );
          })}
        </div>
      </section>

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
