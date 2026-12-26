import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckSquare,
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
        title: "Cek Kesiapan Rapor",
        desc: "Seluruh data inti kelas sudah terisi. Periksa kelengkapan sebelum cetak atau sinkronisasi.",
        page: "dashboard",
        shell: "erapor",
        icon: FileText,
      };

  // 18 menu utama = simetris 6×3 di desktop dan 3×6 di HP (tanpa tile yatim)
  const apps: BentoAppItem[] = [
    // Baris 1: Harian & Penilaian
    {
      key: "daily_attendance",
      label: "Absensi",
      stat: todayAttShort,
      icon: CheckSquare,
      iconStyle: "bg-[#CCFBF1] text-[#0F766E]",
      onClick: () => onNavigate("daily_attendance", "portal"),
    },
    {
      key: "teaching_journal",
      label: "Jurnal",
      stat: "Agenda KBM",
      icon: NotebookPen,
      iconStyle: "bg-[#CCFBF1] text-[#0F766E]",
      onClick: () => onNavigate("teaching_journal", "portal"),
    },
    {
      key: "student_notes",
      label: "Catatan",
      stat: "Anekdot",
      icon: MessageSquare,
      iconStyle: "bg-[#CCFBF1] text-[#0F766E]",
      onClick: () => onNavigate("student_notes", "portal"),
    },
    {
      key: "input_nilai",
      label: "Input Nilai",
      stat: `${intraPct}% terisi`,
      icon: ClipboardCheck,
      iconStyle: "bg-amber-100 text-amber-800",
      onClick: () => onNavigate("input_nilai", "portal"),
    },
    {
      key: "kokurikuler",
      label: "Kokurikuler",
      stat: `${kokuPct}% terisi`,
      icon: Layers,
      iconStyle: "bg-amber-100 text-amber-800",
      onClick: () => onNavigate("kokurikuler", "portal"),
    },
    {
      key: "ekstrakurikuler",
      label: "Ekskul",
      stat: `${eksPct}% terisi`,
      icon: Award,
      iconStyle: "bg-amber-100 text-amber-800",
      onClick: () => onNavigate("ekstrakurikuler", "portal"),
    },
    // Baris 2: Perencanaan & Perangkat Ajar
    {
      key: "cp_tp",
      label: "CP & TP",
      stat: `${tpCount} TP aktif`,
      icon: Sparkles,
      iconStyle: "bg-teal-50 text-[#0F766E] border border-[#2DD4BF]/50",
      onClick: () => onNavigate("cp_tp", "portal"),
    },
    {
      key: "atp",
      label: "ATP",
      stat: "Urutan & JP",
      icon: ListChecks,
      iconStyle: "bg-teal-50 text-[#0F766E] border border-[#2DD4BF]/50",
      onClick: () => onNavigate("atp", "portal"),
    },
    {
      key: "prota_promes",
      label: "Prota/Promes",
      stat: "Otomatis",
      icon: CalendarDays,
      iconStyle: "bg-teal-50 text-[#0F766E] border border-[#2DD4BF]/50",
      onClick: () => onNavigate("prota_promes", "portal"),
    },
    {
      key: "kktp_hub",
      label: "KKTP",
      stat: "4 tingkat",
      icon: CheckSquare,
      iconStyle: "bg-sky-50 text-sky-700 border border-sky-200",
      onClick: () => openPerangkatAjar("kktp"),
    },
    {
      key: "modul_ajar_hub",
      label: "Modul Ajar",
      stat: "Prompt AI",
      icon: FileText,
      iconStyle: "bg-sky-50 text-sky-700 border border-sky-200",
      onClick: () => openPerangkatAjar("modul_ajar"),
    },
    {
      key: "kisi_soal_hub",
      label: "Kisi & Soal",
      stat: "Prompt AI",
      icon: Sparkles,
      iconStyle: "bg-sky-50 text-sky-700 border border-sky-200",
      onClick: () => openPerangkatAjar("kisi_soal"),
    },
    // Baris 3: Data & Administrasi
    {
      key: "students",
      label: "Data Siswa",
      stat: `${studentCount} siswa`,
      icon: Users,
      iconStyle: "bg-slate-100 text-[#0A0E16]",
      onClick: () => onNavigate("students", "portal"),
    },
    {
      key: "calendar",
      label: "Kalender",
      stat: effectiveWeeks > 0 ? `${effectiveWeeks} mgg` : "Atur libur",
      icon: CalendarDays,
      iconStyle: "bg-slate-100 text-[#0A0E16]",
      onClick: () => onNavigate("calendar", "portal"),
    },
    {
      key: "schedule",
      label: "Jadwal",
      stat: formatSchoolDaysRangeLabel(schoolDaysPerWeek),
      icon: Clock,
      iconStyle: "bg-slate-100 text-[#0A0E16]",
      onClick: () => onNavigate("schedule", "portal"),
    },
    {
      key: "school",
      label: "Profil Kelas",
      stat: activeClass ? `Pola ${schoolDaysPerWeek} hari` : "Lengkapi",
      icon: SchoolIcon,
      iconStyle: "bg-slate-100 text-[#0A0E16]",
      onClick: () => onNavigate("school", "portal"),
    },
    {
      key: "class_admin",
      label: "Perangkat Kls",
      stat: "Piket & Denah",
      icon: ClipboardCheck,
      iconStyle: "bg-slate-100 text-[#0A0E16]",
      onClick: () => onNavigate("class_admin", "portal"),
    },
    {
      key: "pusat_download",
      label: "Download",
      stat: "PDF & Excel",
      icon: Download,
      iconStyle: "bg-slate-100 text-[#0A0E16]",
      onClick: () => onNavigate("pusat_download", "erapor"),
    },
  ];

  // Utilitas cepat di baris kaki agar seluruh fitur lama tetap 1 klik tanpa merusak grid 6×3
  const quickLinks = [
    {
      key: "academic_years",
      label: activeYear?.is_final_locked ? "Tahun Ajaran (Terkunci)" : "Tahun Ajaran",
      icon: Calendar,
      onClick: () => onNavigate("academic_years", "portal"),
    },
    {
      key: "subjects",
      label: `Mata Pelajaran (${subjectCount})`,
      icon: BookOpen,
      onClick: () => onNavigate("subjects", "portal"),
    },
    {
      key: "kehadiran",
      label: `Kehadiran E-Rapor (${hadirPct}%)`,
      icon: GraduationCap,
      onClick: () => onNavigate("kehadiran", "erapor"),
    },
    {
      key: "readiness_check",
      label: "Cek Kesiapan",
      icon: CheckSquare,
      onClick: () => setReadinessOpen(true),
    },
    {
      key: "dapodik_sync",
      label: canLiveSync ? "Sinkronisasi Dapodik" : "Export E-Raport",
      icon: canLiveSync ? RefreshCw : Upload,
      onClick: () =>
        onNavigate(canLiveSync ? "erapor_live_sync" : "erapor_export", "erapor"),
    },
  ];

  const PriorityIcon = nextPriority.icon;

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

      {/* 2 Balanced Hero Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left: Contextual Next Step */}
        <section className="rounded-2xl border border-[#0F766E]/30 bg-[#F0FDFA] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
              <PriorityIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#0F766E]">
                Halo, {session.full_name} · Langkah Berikutnya
              </div>
              <h3 className="font-display font-bold text-lg sm:text-xl text-[#0A0E16] leading-tight truncate">
                {nextPriority.title}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {nextPriority.desc}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate(nextPriority.page, nextPriority.shell)}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold self-start transition-colors"
          >
            <span>Buka Sekarang</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>

        {/* Right: E-Rapor Entry Card */}
        <section className="rounded-2xl border border-[#232B38] bg-[#0A0E16] text-white p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#2DD4BF] text-[#0A0E16] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#2DD4BF]">
                Produk Akhir
              </div>
              <h3 className="font-display font-bold text-lg sm:text-xl text-white leading-tight truncate">
                E-Rapor Semester
              </h3>
              <p className="text-xs text-[#9FB0C4] leading-relaxed">
                Olah nilai akhir, tarik rekap absensi, cetak rapor PDF A4/F4, buku induk, dan sinkronisasi Dapodik.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("dashboard", "erapor")}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold self-start transition-colors"
          >
            <span>Masuk E-Rapor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </section>
      </div>

      {/* Clean Bento App Grid (6×3 Desktop, 3×6 Mobile — Zero Nested Boxes) */}
      <section className="rounded-2xl border border-[#D6DCE5] bg-white p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
          {apps.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.key}
                type="button"
                onClick={app.onClick}
                className="group rounded-2xl p-2.5 sm:p-3.5 hover:bg-slate-50 active:bg-slate-100 flex flex-col items-center text-center gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2DD4BF]"
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:-translate-y-0.5 ${app.iconStyle}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 w-full space-y-0.5">
                  <div className="font-display font-bold text-xs sm:text-[13px] text-[#0A0E16] leading-tight truncate">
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

        {/* Subtle Utility Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center sm:justify-start gap-2">
          {quickLinks.map((ql) => {
            const Icon = ql.icon;
            return (
              <button
                key={ql.key}
                type="button"
                onClick={ql.onClick}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full border border-[#D6DCE5] bg-slate-50/70 hover:bg-white hover:border-[#0F766E] text-[11px] font-semibold text-slate-700 hover:text-[#0F766E] transition-colors"
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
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
