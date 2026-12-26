import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  BookOpenText,
  Calendar,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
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
  X,
} from "lucide-react";
import { getPortalHomeSummary } from "../api/learningPortalApi";
import { AlertBanner } from "../components/AlertBanner";
import { ReportReadinessModal } from "../components/ReportReadinessModal";
import { QuickSemesterSetupModal } from "../components/QuickSemesterSetupModal";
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
import {
  getDefaultSemesterDateRange,
  getTodayIsoLocal,
} from "../utils/academicCalendar";
import { hasFeatureAccess } from "../utils/featureFlags";
import { formatSchoolDaysRangeLabel, useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";

interface PortalHomePageProps {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate: (page: PageId, targetShell?: AppShellMode) => void;
}

type TileStatus = "todo" | "normal";

interface BentoAppItem {
  key: string;
  label: string;
  stat: string;
  status: TileStatus;
  icon: typeof SchoolIcon;
  iconStyle: string;
  onClick: () => void;
}

const TILE_STATUS_STYLE: Record<TileStatus, string> = {
  todo: "border-amber-300 bg-amber-50/80 hover:bg-amber-50 hover:border-amber-400 active:bg-amber-100/70",
  normal:
    "border-slate-100 bg-slate-50/70 hover:bg-blue-50/70 hover:border-blue-200 active:bg-blue-50",
};

const UTIL_STATUS_STYLE: Record<TileStatus, string> = {
  todo: "border-amber-300 bg-amber-50/80 hover:bg-amber-50 hover:border-amber-400 text-amber-900",
  normal:
    "border-slate-200/80 bg-white hover:bg-blue-50/70 hover:border-blue-200 text-slate-700 hover:text-[#0E3F82]",
};

export function PortalHomePage({
  session,
  school,
  activeYear,
  activeClass,
  onNavigate,
}: PortalHomePageProps) {
  const [summary, setSummary] = useState<PortalHomeSummary | null>(null);
  const [schemaNoticeDismissed, setSchemaNoticeDismissed] = useState(false);
  const [incompleteNoticeDismissed, setIncompleteNoticeDismissed] = useState(false);
  const [readinessOpen, setReadinessOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(school?.id);

  useEffect(() => {
    let cancelled = false;
    getPortalHomeSummary({
      academicYearId: activeYear?.id ?? "",
      activeClass,
      activeYear,
      schoolDaysPerWeek,
    })
      .then((res) => {
        if (!cancelled) setSummary(res);
      })
      .catch((e) => {
        console.warn("[PortalHomePage] Gagal memuat ringkasan beranda:", e);
        if (!cancelled) setSummary(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeYear?.id, activeClass?.id, activeClass?.student_count, schoolDaysPerWeek, reloadTick]);

  const openPerangkatAjar = (tab: PerangkatAjarTab) => {
    try {
      window.localStorage.setItem(PERANGKAT_AJAR_TAB_KEY, tab);
    } catch {
      // ignore storage errors
    }
    onNavigate("perangkat_ajar", "portal");
  };

  const canLiveSync = hasFeatureAccess(session, "erapor_live_sync");
  const isLoaded = summary !== null;
  const studentCount = summary?.studentCount ?? activeClass?.student_count ?? 0;
  const subjectCount = summary?.subjectCount ?? 0;
  const tpCount = summary?.tpCount ?? 0;
  const atpCount = summary?.atpCount ?? 0;
  const scheduleCount = summary?.scheduleCount ?? 0;
  const journalCount = summary?.journalCount ?? 0;
  const anecdoteCount = summary?.anecdoteCount ?? 0;
  const effectiveWeeks = summary?.effectiveWeeksCount ?? 0;
  const intraPct = summary?.gradingProgress.intrakurikulerPercent ?? 0;
  const kokuPct = summary?.gradingProgress.kokurikulerPercent ?? 0;
  const eksPct = summary?.gradingProgress.ekstrakurikulerPercent ?? 0;
  const hadirPct = summary?.gradingProgress.kehadiranPercent ?? 0;

  const todayCal = summary?.todayCalendarStatus;
  const isTodayOff = Boolean(isLoaded && todayCal && !todayCal.isEffective);
  const todayOffLabel = todayCal?.isHoliday ? "Hari libur" : "Akhir pekan";

  const att = summary?.todayAttendanceCounts;
  const todayAttShort =
    att && att.recordedCount > 0
      ? `${att.H}/${att.totalStudents} hadir`
      : isTodayOff
      ? todayOffLabel
      : studentCount > 0
      ? "Belum diisi"
      : "Siap diisi";

  // Sorotan warna kuning HANYA untuk data WAJIB yang belum diisi / belum lengkap (100%)
  // Khusus Input Nilai: baru disorot setelah paruh semester berjalan agar tidak mengganggu di awal semester
  const isPastMidSemester = (() => {
    if (!activeYear) return false;
    const { startDate, endDate } = getDefaultSemesterDateRange(activeYear);
    const startMs = Date.parse(`${startDate}T00:00:00Z`);
    const endMs = Date.parse(`${endDate}T00:00:00Z`);
    const todayMs = Date.parse(`${getTodayIsoLocal()}T00:00:00Z`);
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return false;
    return todayMs >= startMs + (endMs - startMs) * 0.5;
  })();
  const requiredCountStatus = (count: number): TileStatus =>
    !isLoaded ? "normal" : count > 0 ? "normal" : "todo";
  const inputNilaiStatus: TileStatus =
    !isLoaded || !isPastMidSemester || intraPct >= 100 ? "normal" : "todo";

  // Satu rekomendasi aksi prioritas kontekstual dari data WAJIB yang belum lengkap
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
    : isLoaded && !activeYear
    ? {
        title: "Tahun Ajaran",
        desc: "Pilih atau aktifkan tahun ajaran dan semester berjalan terlebih dahulu.",
        page: "academic_years",
        shell: "portal",
        icon: Calendar,
      }
    : studentCount === 0
    ? {
        title: "Data Siswa",
        desc: "Tambahkan daftar peserta didik agar absensi, nilai, catatan, dan rapor dapat dipakai.",
        page: "students",
        shell: "portal",
        icon: Users,
      }
    : isLoaded && subjectCount === 0
    ? {
        title: "Mata Pelajaran",
        desc: "Tambahkan daftar mata pelajaran aktif untuk kelas ini terlebih dahulu.",
        page: "subjects",
        shell: "portal",
        icon: BookOpen,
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
    : isPastMidSemester && intraPct < 100
    ? {
        title: "Input & Olah Nilai",
        desc: "Lanjutkan pengisian asesmen intrakurikuler sebelum pemeriksaan kelengkapan rapor.",
        page: "input_nilai",
        shell: "portal",
        icon: ClipboardCheck,
      }
    : {
        title: "Rapor Semester",
        desc: "Seluruh data wajib sudah lengkap. Lanjutkan pratinjau dan cetak rapor akhir.",
        page: "rapor_semester",
        shell: "erapor",
        icon: FileText,
      };

  // 18 menu utama — hanya data WAJIB yang belum diisi/belum lengkap disorot kuning lembut
  const apps: BentoAppItem[] = [
    // Baris 1: Harian & Penilaian
    {
      key: "daily_attendance",
      label: "Absensi",
      stat: todayAttShort,
      status: "normal",
      icon: UserCheck,
      iconStyle:
        "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_8px_18px_-6px_rgba(16,185,129,0.55)]",
      onClick: () => onNavigate("daily_attendance", "portal"),
    },
    {
      key: "teaching_journal",
      label: "Jurnal",
      stat: isLoaded && journalCount > 0 ? `${journalCount} catatan` : "Agenda KBM",
      status: "normal",
      icon: NotebookPen,
      iconStyle:
        "bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-[0_8px_18px_-6px_rgba(20,184,166,0.55)]",
      onClick: () => onNavigate("teaching_journal", "portal"),
    },
    {
      key: "student_notes",
      label: "Catatan",
      stat: isLoaded && anecdoteCount > 0 ? `${anecdoteCount} catatan` : "Anekdot",
      status: "normal",
      icon: MessageSquareText,
      iconStyle:
        "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-[0_8px_18px_-6px_rgba(14,165,233,0.55)]",
      onClick: () => onNavigate("student_notes", "portal"),
    },
    {
      key: "input_nilai",
      label: "Input Nilai",
      stat: `${intraPct}% terisi`,
      status: inputNilaiStatus,
      icon: ClipboardPenLine,
      iconStyle:
        "bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-[0_8px_18px_-6px_rgba(245,158,11,0.55)]",
      onClick: () => onNavigate("input_nilai", "portal"),
    },
    {
      key: "kokurikuler",
      label: "Kokurikuler",
      stat: `${kokuPct}% terisi`,
      status: "normal",
      icon: Compass,
      iconStyle:
        "bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-[0_8px_18px_-6px_rgba(249,115,22,0.55)]",
      onClick: () => onNavigate("kokurikuler", "portal"),
    },
    {
      key: "ekstrakurikuler",
      label: "Ekskul",
      stat: `${eksPct}% terisi`,
      status: "normal",
      icon: Trophy,
      iconStyle:
        "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-[0_8px_18px_-6px_rgba(244,63,94,0.5)]",
      onClick: () => onNavigate("ekstrakurikuler", "portal"),
    },
    // Baris 2: Perencanaan & Perangkat Ajar
    {
      key: "cp_tp",
      label: "CP & TP",
      stat: tpCount > 0 ? `${tpCount} TP aktif` : "Belum diisi",
      status: requiredCountStatus(tpCount),
      icon: Target,
      iconStyle:
        "bg-gradient-to-br from-[#1D4ED8] to-[#0E3F82] text-white shadow-[0_8px_18px_-6px_rgba(14,63,130,0.55)]",
      onClick: () => onNavigate("cp_tp", "portal"),
    },
    {
      key: "atp",
      label: "ATP",
      stat: isLoaded && atpCount > 0 ? `${atpCount} baris ATP` : "Urutan & JP",
      status: "normal",
      icon: Route,
      iconStyle:
        "bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-[0_8px_18px_-6px_rgba(79,70,229,0.55)]",
      onClick: () => onNavigate("atp", "portal"),
    },
    {
      key: "prota_promes",
      label: "Prota/Promes",
      stat: "Otomatis",
      status: "normal",
      icon: CalendarRange,
      iconStyle:
        "bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-[0_8px_18px_-6px_rgba(6,182,212,0.55)]",
      onClick: () => onNavigate("prota_promes", "portal"),
    },
    {
      key: "kktp_hub",
      label: "KKTP",
      stat: "4 tingkat",
      status: "normal",
      icon: SlidersHorizontal,
      iconStyle:
        "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-[0_8px_18px_-6px_rgba(99,102,241,0.55)]",
      onClick: () => openPerangkatAjar("kktp"),
    },
    {
      key: "modul_ajar_hub",
      label: "Modul Ajar",
      stat: "Prompt AI",
      status: "normal",
      icon: BookOpenText,
      iconStyle:
        "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-[0_8px_18px_-6px_rgba(139,92,246,0.55)]",
      onClick: () => openPerangkatAjar("modul_ajar"),
    },
    {
      key: "kisi_soal_hub",
      label: "Kisi & Soal",
      stat: "Prompt AI",
      status: "normal",
      icon: Sparkles,
      iconStyle:
        "bg-gradient-to-br from-purple-500 to-fuchsia-600 text-white shadow-[0_8px_18px_-6px_rgba(168,85,247,0.55)]",
      onClick: () => openPerangkatAjar("kisi_soal"),
    },
    // Baris 3: Data & Administrasi
    {
      key: "students",
      label: "Data Siswa",
      stat: studentCount > 0 ? `${studentCount} siswa` : "Belum diisi",
      status: requiredCountStatus(studentCount),
      icon: Users,
      iconStyle:
        "bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-[0_8px_18px_-6px_rgba(51,65,85,0.45)]",
      onClick: () => onNavigate("students", "portal"),
    },
    {
      key: "calendar",
      label: "Kalender",
      stat: effectiveWeeks > 0 ? `${effectiveWeeks} minggu` : "Belum diisi",
      status: requiredCountStatus(effectiveWeeks),
      icon: CalendarDays,
      iconStyle:
        "bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-[0_8px_18px_-6px_rgba(239,68,68,0.48)]",
      onClick: () => onNavigate("calendar", "portal"),
    },
    {
      key: "schedule",
      label: "Jadwal",
      stat:
        isLoaded && scheduleCount === 0
          ? "Belum diisi"
          : formatSchoolDaysRangeLabel(schoolDaysPerWeek),
      status: "normal",
      icon: Clock,
      iconStyle:
        "bg-gradient-to-br from-sky-600 to-[#0E3F82] text-white shadow-[0_8px_18px_-6px_rgba(2,132,199,0.48)]",
      onClick: () => onNavigate("schedule", "portal"),
    },
    {
      key: "school",
      label: "Profil Kelas",
      stat: activeClass ? `Pola ${schoolDaysPerWeek} hari` : "Belum diisi",
      status: !isLoaded ? "normal" : activeClass ? "normal" : "todo",
      icon: SchoolIcon,
      iconStyle:
        "bg-gradient-to-br from-[#0F4593] to-[#0A2F66] text-white shadow-[0_8px_18px_-6px_rgba(10,47,102,0.52)]",
      onClick: () => onNavigate("school", "portal"),
    },
    {
      key: "class_admin",
      label: "Perangkat Kelas",
      stat: "Piket & Denah",
      status: "normal",
      icon: FolderKanban,
      iconStyle:
        "bg-gradient-to-br from-emerald-600 to-slate-700 text-white shadow-[0_8px_18px_-6px_rgba(5,150,105,0.45)]",
      onClick: () => onNavigate("class_admin", "portal"),
    },
    {
      key: "pusat_download",
      label: "Download",
      stat: "PDF & Excel",
      status: "normal",
      icon: FolderDown,
      iconStyle:
        "bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-[0_8px_18px_-6px_rgba(13,148,136,0.48)]",
      onClick: () => onNavigate("pusat_download", "erapor"),
    },
  ];

  // Utilitas cepat di baris kaki — grid simetris 2×2 (HP) / 4×1 (desktop) sejajar kartu atas
  const quickLinks: {
    key: string;
    label: string;
    status: TileStatus;
    icon: typeof SchoolIcon;
    iconColor: string;
    iconBg: string;
    onClick: () => void;
  }[] = [
    {
      key: "academic_years",
      label: activeYear?.is_final_locked ? "Tahun Ajaran (Terkunci)" : "Tahun Ajaran",
      status: !isLoaded ? "normal" : activeYear ? "normal" : "todo",
      icon: Calendar,
      iconColor: "text-[#0E3F82]",
      iconBg: "bg-blue-50 text-[#0E3F82]",
      onClick: () => onNavigate("academic_years", "portal"),
    },
    {
      key: "subjects",
      label: `Mata Pelajaran (${subjectCount})`,
      status: requiredCountStatus(subjectCount),
      icon: BookOpen,
      iconColor: "text-indigo-600",
      iconBg: "bg-indigo-50 text-indigo-600",
      onClick: () => onNavigate("subjects", "portal"),
    },
    {
      key: "kehadiran",
      label: `Kehadiran E-Rapor (${hadirPct}%)`,
      status: "normal",
      icon: GraduationCap,
      iconColor: "text-emerald-600",
      iconBg: "bg-emerald-50 text-emerald-600",
      onClick: () => onNavigate("kehadiran", "erapor"),
    },
    {
      key: "dapodik_sync",
      label: canLiveSync ? "Sinkronisasi Dapodik" : "Export E-Raport",
      status: "normal",
      icon: canLiveSync ? RefreshCw : Upload,
      iconColor: "text-amber-600",
      iconBg: "bg-amber-50 text-amber-600",
      onClick: () =>
        onNavigate(canLiveSync ? "erapor_live_sync" : "erapor_export", "erapor"),
    },
  ];

  // Hanya daftar DATA WAJIB di Portal yang belum diisi/belum lengkap (tanpa aksen warna pada item E-Rapor)
  const mandatoryOrder = [
    "school",
    "academic_years",
    "students",
    "subjects",
    "calendar",
    "cp_tp",
    "input_nilai",
  ];
  const statusByKey = new Map<string, { label: string; status: TileStatus; onClick: () => void }>();
  for (const a of apps) statusByKey.set(a.key, a);
  for (const q of quickLinks) statusByKey.set(q.key, q);

  const missingRequired = isLoaded
    ? mandatoryOrder
        .map((k) => {
          const item = statusByKey.get(k);
          return item ? { key: k, ...item } : null;
        })
        .filter(
          (item): item is { key: string; label: string; status: TileStatus; onClick: () => void } =>
            item !== null && item.status === "todo"
        )
    : [];

  const stageStatus = (keys: string[]): TileStatus => {
    if (!isLoaded) return "normal";
    return keys.some((k) => statusByKey.get(k)?.status === "todo") ? "todo" : "normal";
  };

  const workflowSteps: {
    num: number;
    title: string;
    desc: string;
    status: TileStatus;
    badgeClass: string;
    onClick: () => void;
  }[] = [
    {
      num: 1,
      title: "Persiapan Awal",
      desc: "Lengkapi Profil Kelas, Tahun Ajaran, Data Siswa, Kalender, dan Jadwal.",
      status: stageStatus(["school", "academic_years", "students", "subjects", "calendar"]),
      badgeClass: "bg-slate-700 text-white",
      onClick: () => onNavigate("school", "portal"),
    },
    {
      num: 2,
      title: "Rencana Pembelajaran",
      desc: "Susun CP & TP, ATP, Prota/Promes, KKTP, Modul Ajar, serta Kisi & Soal.",
      status: stageStatus(["cp_tp"]),
      badgeClass: "bg-[#0E3F82] text-white",
      onClick: () => onNavigate("cp_tp", "portal"),
    },
    {
      num: 3,
      title: "Kegiatan Harian & Nilai",
      desc: "Catat absensi, jurnal, catatan siswa, serta nilai mapel, kokurikuler, dan ekskul.",
      status: stageStatus(["input_nilai"]),
      badgeClass: "bg-emerald-600 text-white",
      onClick: () => onNavigate("daily_attendance", "portal"),
    },
    {
      num: 4,
      title: "Cetak & Arsip Rapor",
      desc: "Cek kelengkapan data, tarik absensi, pratinjau, lalu cetak rapor dan buku induk.",
      status: "normal",
      badgeClass: "bg-amber-500 text-white",
      onClick: () => onNavigate("dashboard", "erapor"),
    },
  ];

  const appGroups = [
    {
      key: "harian",
      label: "Harian & Penilaian",
      dotClass: "bg-emerald-500",
      labelClass: "text-emerald-700",
      items: apps.slice(0, 6),
    },
    {
      key: "perencanaan",
      label: "Perencanaan & Perangkat Ajar",
      dotClass: "bg-[#0E3F82]",
      labelClass: "text-[#0E3F82]",
      items: apps.slice(6, 12),
    },
    {
      key: "administrasi",
      label: "Data & Administrasi",
      dotClass: "bg-slate-500",
      labelClass: "text-slate-700",
      items: apps.slice(12, 18),
    },
  ];

  const teacherInitial = (session.full_name || "G").trim().charAt(0).toUpperCase();
  const isAllRequiredDone = isLoaded && nextPriority.page === "rapor_semester";

  return (
    <div className="w-full max-w-[1380px] mx-auto space-y-4 pb-6">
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

      {/* Slim 1-Row Combined Top Strip (Opsi A — Hemat Ruang & Rapi Saat Di-resize) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Left: Welcome & Contextual Next Step */}
        <section className="xl:col-span-6 relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-r from-white via-sky-50/40 to-emerald-50/40 shadow-[0_6px_24px_rgba(15,23,42,0.05)] px-4 py-3 flex flex-col justify-center gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F4593] to-[#0E3F82] text-white font-display font-extrabold text-sm shadow-sm flex items-center justify-center shrink-0">
                {teacherInitial}
              </div>
              <div className="min-w-0">
                <div className="text-xs text-slate-500 font-medium truncate">
                  Selamat datang,{" "}
                  <strong className="text-wan-ink">{session.full_name}</strong>
                </div>
                {isAllRequiredDone ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 leading-tight mt-0.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Data wajib sudah lengkap</span>
                  </div>
                ) : (
                  <div
                    className="font-display text-sm font-extrabold text-wan-ink truncate leading-tight mt-0.5"
                    title={nextPriority.desc}
                  >
                    <span className="text-emerald-700 font-bold text-[11px] uppercase tracking-[0.04em] mr-1.5">
                      Berikutnya:
                    </span>
                    {nextPriority.title}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto shrink-0">
              {!isAllRequiredDone ? (
                <>
                  {!(studentCount > 0 && effectiveWeeks > 0 && scheduleCount > 0 && tpCount > 0) && (
                    <button
                      type="button"
                      onClick={() => setSetupOpen(true)}
                      className="inline-flex items-center justify-center h-10 sm:h-9 px-3 rounded-xl border border-wan-line bg-slate-50 hover:bg-blue-50 text-xs font-bold text-[#0E3F82] flex-1 sm:flex-none whitespace-nowrap transition-colors"
                    >
                      Siapkan Semester
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate(nextPriority.page, nextPriority.shell)}
                    title={nextPriority.desc}
                    className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold flex-1 sm:flex-none whitespace-nowrap shadow-[0_6px_16px_-6px_rgba(14,63,130,0.45)] transition-colors"
                  >
                    <span>Isi Sekarang</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </>
              ) : isTodayOff ? (
                <button
                  type="button"
                  onClick={() => onNavigate("calendar", "portal")}
                  title={todayCal?.holidayTitle || todayOffLabel}
                  className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-xl border border-wan-line bg-slate-50 hover:bg-blue-50 text-[#0E3F82] text-xs font-bold w-full sm:w-auto shrink-0 whitespace-nowrap transition-colors"
                >
                  <span>{todayOffLabel}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate("teaching_journal", "portal")}
                  className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold w-full sm:w-auto whitespace-nowrap transition-colors"
                >
                  <span>Catat Jurnal Hari Ini</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Right: E-Rapor Entry Card */}
        <section className="xl:col-span-6 relative overflow-hidden rounded-2xl border border-blue-900/30 bg-gradient-to-r from-[#0E3F82] via-[#1D4ED8] to-[#3730A3] text-white shadow-[0_10px_28px_-12px_rgba(14,63,130,0.45)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-sky-300/20 blur-2xl" />

          <div className="relative min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#FDE68A]">
              Produk Akhir
            </div>
            <h3 className="font-display font-extrabold text-sm sm:text-base text-white leading-tight truncate">
              E-Rapor Semester
            </h3>
          </div>

          <div className="relative grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto shrink-0">
            <button
              type="button"
              onClick={() => setReadinessOpen(true)}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 h-10 sm:h-9 px-2.5 sm:px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap min-w-0"
            >
              <CheckSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Cek Kelengkapan</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("dashboard", "erapor")}
              className="inline-flex items-center justify-center gap-1 sm:gap-1.5 h-10 sm:h-9 px-2.5 sm:px-3.5 rounded-xl bg-white hover:bg-blue-50 text-[#0E3F82] text-[11px] sm:text-xs font-bold shadow-sm transition-colors whitespace-nowrap min-w-0"
            >
              <span className="truncate">Masuk E-Rapor</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </section>
      </div>

      {/* Notifikasi Data Wajib Belum Lengkap (hanya 1 warna sorotan: kuning = wajib dilengkapi) */}
      {isLoaded && missingRequired.length > 0 && !incompleteNoticeDismissed && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50/90 px-3.5 py-2.5 shadow-[0_4px_16px_rgba(245,158,11,0.08)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-bold text-amber-900 mr-0.5">
                  {missingRequired.length} data wajib belum lengkap:
                </span>
                {missingRequired.slice(0, 6).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={item.onClick}
                    className="inline-flex items-center gap-1 h-6 px-2 rounded-lg border border-amber-300 bg-white text-[11px] font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                ))}
                {missingRequired.length > 6 && (
                  <button
                    type="button"
                    onClick={() => setReadinessOpen(true)}
                    className="inline-flex items-center h-6 px-2 rounded-lg border border-amber-300 bg-amber-100 hover:bg-amber-200/80 text-[11px] font-bold text-amber-900 transition-colors whitespace-nowrap"
                  >
                    +{missingRequired.length - 6} lainnya
                  </button>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIncompleteNoticeDismissed(true)}
            aria-label="Tutup pemberitahuan"
            className="self-end sm:self-center p-1 rounded-lg text-amber-700 hover:bg-amber-200/60 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 3 Balanced Group Cards (HP: 2×3, Tablet/Split 640–1279px: 3×2, Desktop 1280px+: 3×[2×3]) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {appGroups.map((group) => (
          <section
            key={group.key}
            className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.05)] p-4 space-y-3 min-w-0"
          >
            <div className="flex items-center gap-2 px-0.5">
              <span className={`w-2 h-2 rounded-full shrink-0 ${group.dotClass}`} />
              <h3
                className={`text-[11px] font-extrabold uppercase tracking-[0.08em] truncate ${group.labelClass}`}
              >
                {group.label}
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2.5">
              {group.items.map((app) => {
                const Icon = app.icon;
                const isTodo = app.status === "todo";
                return (
                  <button
                    key={app.key}
                    type="button"
                    onClick={app.onClick}
                    title={
                      isTodo
                        ? `${app.label} — ${app.stat} (Data wajib belum lengkap)`
                        : `${app.label} — ${app.stat}`
                    }
                    className={`group relative min-h-[60px] rounded-2xl border hover:-translate-y-px hover:shadow-[0_6px_16px_-10px_rgba(14,63,130,0.22)] px-2.5 py-2.5 sm:px-3 sm:py-2.5 flex items-center gap-2.5 text-left transition-all min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E3F82] ${TILE_STATUS_STYLE[app.status]}`}
                  >
                    {isTodo && (
                      <span
                        title="Data wajib belum lengkap"
                        className="absolute top-2 right-2 w-2 h-2 rounded-full ring-2 ring-white bg-amber-500"
                      />
                    )}
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${app.iconStyle}`}
                    >
                      <Icon className="w-[18px] h-[18px]" strokeWidth={2} />
                    </div>
                    <div className={`min-w-0 flex-1 space-y-0.5 ${isTodo ? "pr-2.5" : ""}`}>
                      <div className="font-display font-bold text-[11.5px] sm:text-xs text-wan-ink leading-snug line-clamp-2 break-words">
                        {app.label}
                      </div>
                      <div
                        className={`text-[10.5px] sm:text-[11px] font-medium truncate tabular-nums ${
                          isTodo ? "text-amber-800" : "text-slate-500"
                        }`}
                      >
                        {app.stat}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Symmetrical Utility Bar (2×2 Mobile, 1×4 Tablet/Desktop — Full Width Aligned) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3 pt-0.5">
        {quickLinks.map((ql) => {
          const Icon = ql.icon;
          const isTodo = ql.status === "todo";
          return (
            <button
              key={ql.key}
              type="button"
              onClick={ql.onClick}
              title={isTodo ? `${ql.label} (Data wajib belum lengkap)` : ql.label}
              className={`group relative h-10 sm:h-11 px-2 sm:px-3.5 rounded-2xl border hover:-translate-y-px shadow-[0_4px_16px_rgba(15,23,42,0.04)] flex items-center justify-center gap-1 sm:gap-2 text-[11px] sm:text-xs font-semibold transition-all min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E3F82] ${UTIL_STATUS_STYLE[ql.status]}`}
            >
              {isTodo && (
                <span
                  title="Data wajib belum lengkap"
                  className="absolute top-1.5 right-2 w-2 h-2 rounded-full ring-2 ring-white bg-amber-500"
                />
              )}
              <span
                className={`w-6 h-6 rounded-lg hidden sm:flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${ql.iconBg}`}
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
              <Icon className={`w-3.5 h-3.5 shrink-0 sm:hidden ${ql.iconColor}`} />
              <span className="truncate whitespace-nowrap">{ql.label}</span>
            </button>
          );
        })}
      </div>

      {/* Ringkasan Alur Kerja 4 Tahap (Persiapan → Akhir) */}
      <section
        aria-label="Petunjuk alur kerja aplikasi"
        className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_6px_24px_rgba(15,23,42,0.04)] p-3.5 sm:p-4 space-y-2.5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#0E3F82] shrink-0" />
            <h3 className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#0E3F82]">
              Petunjuk Alur Penggunaan
            </h3>
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Ikuti urutan dari persiapan awal hingga cetak rapor. Klik tahap untuk mulai.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
          {workflowSteps.map((step, idx) => {
            const isTodo = step.status === "todo";
            return (
              <div key={step.num} className="relative flex items-stretch">
                <button
                  type="button"
                  onClick={step.onClick}
                  title={isTodo ? `${step.title} (Data wajib belum lengkap)` : step.title}
                  className={`group relative w-full rounded-xl border px-3 py-2.5 flex items-start gap-2.5 text-left transition-all min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E3F82] ${TILE_STATUS_STYLE[step.status]}`}
                >
                  {isTodo && (
                    <span
                      title="Data wajib belum lengkap"
                      className="absolute top-2 right-2 w-2 h-2 rounded-full ring-2 ring-white bg-amber-500"
                    />
                  )}
                  <span
                    className={`w-6 h-6 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5 tabular-nums ${step.badgeClass}`}
                  >
                    {step.num}
                  </span>
                  <div className={`min-w-0 flex-1 space-y-0.5 ${isTodo ? "pr-2.5" : ""}`}>
                    <div className="font-display font-bold text-xs text-wan-ink group-hover:text-[#0E3F82] leading-tight truncate">
                      {step.title}
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug">
                      {step.desc}
                    </p>
                  </div>
                </button>
                {idx < workflowSteps.length - 1 && (
                  <ChevronRight
                    className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-300 z-10 pointer-events-none"
                    strokeWidth={2.5}
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>

      <QuickSemesterSetupModal
        open={setupOpen}
        onClose={() => setSetupOpen(false)}
        activeYear={activeYear}
        activeClass={activeClass}
        studentCount={studentCount}
        effectiveWeeks={effectiveWeeks}
        scheduleCount={scheduleCount}
        tpCount={tpCount}
        atpCount={atpCount}
        onSeeded={() => setReloadTick((t) => t + 1)}
        onNavigate={onNavigate}
      />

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
