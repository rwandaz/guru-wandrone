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
      iconStyle: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
      onClick: () => onNavigate("daily_attendance", "portal"),
    },
    {
      key: "teaching_journal",
      label: "Jurnal",
      stat: "Agenda KBM",
      icon: NotebookPen,
      iconStyle: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
      onClick: () => onNavigate("teaching_journal", "portal"),
    },
    {
      key: "student_notes",
      label: "Catatan",
      stat: "Anekdot",
      icon: MessageSquare,
      iconStyle: "bg-emerald-50 text-emerald-700 border border-emerald-200/80",
      onClick: () => onNavigate("student_notes", "portal"),
    },
    {
      key: "input_nilai",
      label: "Input Nilai",
      stat: `${intraPct}% terisi`,
      icon: ClipboardCheck,
      iconStyle: "bg-amber-50 text-amber-700 border border-amber-200/80",
      onClick: () => onNavigate("input_nilai", "portal"),
    },
    {
      key: "kokurikuler",
      label: "Kokurikuler",
      stat: `${kokuPct}% terisi`,
      icon: Layers,
      iconStyle: "bg-amber-50 text-amber-700 border border-amber-200/80",
      onClick: () => onNavigate("kokurikuler", "portal"),
    },
    {
      key: "ekstrakurikuler",
      label: "Ekskul",
      stat: `${eksPct}% terisi`,
      icon: Award,
      iconStyle: "bg-amber-50 text-amber-700 border border-amber-200/80",
      onClick: () => onNavigate("ekstrakurikuler", "portal"),
    },
    // Baris 2: Perencanaan & Perangkat Ajar
    {
      key: "cp_tp",
      label: "CP & TP",
      stat: `${tpCount} TP aktif`,
      icon: Sparkles,
      iconStyle: "bg-blue-50 text-[#0E3F82] border border-blue-200/80",
      onClick: () => onNavigate("cp_tp", "portal"),
    },
    {
      key: "atp",
      label: "ATP",
      stat: "Urutan & JP",
      icon: ListChecks,
      iconStyle: "bg-blue-50 text-[#0E3F82] border border-blue-200/80",
      onClick: () => onNavigate("atp", "portal"),
    },
    {
      key: "prota_promes",
      label: "Prota/Promes",
      stat: "Otomatis",
      icon: CalendarDays,
      iconStyle: "bg-blue-50 text-[#0E3F82] border border-blue-200/80",
      onClick: () => onNavigate("prota_promes", "portal"),
    },
    {
      key: "kktp_hub",
      label: "KKTP",
      stat: "4 tingkat",
      icon: CheckSquare,
      iconStyle: "bg-indigo-50 text-indigo-700 border border-indigo-200/80",
      onClick: () => openPerangkatAjar("kktp"),
    },
    {
      key: "modul_ajar_hub",
      label: "Modul Ajar",
      stat: "Prompt AI",
      icon: FileText,
      iconStyle: "bg-indigo-50 text-indigo-700 border border-indigo-200/80",
      onClick: () => openPerangkatAjar("modul_ajar"),
    },
    {
      key: "kisi_soal_hub",
      label: "Kisi & Soal",
      stat: "Prompt AI",
      icon: Sparkles,
      iconStyle: "bg-indigo-50 text-indigo-700 border border-indigo-200/80",
      onClick: () => openPerangkatAjar("kisi_soal"),
    },
    // Baris 3: Data & Administrasi
    {
      key: "students",
      label: "Data Siswa",
      stat: `${studentCount} siswa`,
      icon: Users,
      iconStyle: "bg-slate-100 text-slate-700 border border-slate-200/80",
      onClick: () => onNavigate("students", "portal"),
    },
    {
      key: "calendar",
      label: "Kalender",
      stat: effectiveWeeks > 0 ? `${effectiveWeeks} mgg` : "Atur libur",
      icon: CalendarDays,
      iconStyle: "bg-slate-100 text-slate-700 border border-slate-200/80",
      onClick: () => onNavigate("calendar", "portal"),
    },
    {
      key: "schedule",
      label: "Jadwal",
      stat: formatSchoolDaysRangeLabel(schoolDaysPerWeek),
      icon: Clock,
      iconStyle: "bg-slate-100 text-slate-700 border border-slate-200/80",
      onClick: () => onNavigate("schedule", "portal"),
    },
    {
      key: "school",
      label: "Profil Kelas",
      stat: activeClass ? `Pola ${schoolDaysPerWeek} hari` : "Lengkapi",
      icon: SchoolIcon,
      iconStyle: "bg-slate-100 text-slate-700 border border-slate-200/80",
      onClick: () => onNavigate("school", "portal"),
    },
    {
      key: "class_admin",
      label: "Perangkat Kls",
      stat: "Piket & Denah",
      icon: ClipboardCheck,
      iconStyle: "bg-slate-100 text-slate-700 border border-slate-200/80",
      onClick: () => onNavigate("class_admin", "portal"),
    },
    {
      key: "pusat_download",
      label: "Download",
      stat: "PDF & Excel",
      icon: Download,
      iconStyle: "bg-slate-100 text-slate-700 border border-slate-200/80",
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
  const teacherInitial = (session.full_name || "G").trim().charAt(0).toUpperCase();
  const isSetupReady = Boolean(activeClass && studentCount > 0 && effectiveWeeks > 0 && tpCount > 0);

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
        <section className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-sky-50/45 to-indigo-50/55 shadow-[0_8px_40px_rgb(0,0,0,0.05)] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-sky-200/35 blur-2xl" />

          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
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

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.06em] shrink-0 ${
                isSetupReady
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-amber-50 border-amber-200 text-amber-800"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  isSetupReady ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
              {isSetupReady ? "Data Inti Siap" : "Perlu Dilengkapi"}
            </span>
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
        <section className="relative overflow-hidden rounded-3xl border border-blue-900/30 bg-gradient-to-br from-[#0E3F82] via-[#1D4ED8] to-[#3730A3] text-white shadow-[0_12px_40px_-12px_rgba(14,63,130,0.55)] p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-sky-300/20 blur-2xl" />
          <div className="pointer-events-none absolute -left-8 -bottom-10 h-32 w-32 rounded-full bg-indigo-400/20 blur-2xl" />

          <div className="relative flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0 flex-1">
              <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/25 text-[#FBBF24] flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="min-w-0 space-y-1.5">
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

            <button
              type="button"
              onClick={() => onNavigate("dashboard", "erapor")}
              className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-white hover:bg-blue-50 text-[#0E3F82] text-xs font-bold shrink-0 self-start shadow-sm transition-colors"
            >
              <span>Masuk E-Rapor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="relative grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-2 text-center sm:text-left">
              <div className="text-[11px] font-bold text-white truncate">Rapor A4/F4</div>
              <div className="text-[10px] text-blue-100/90 truncate">Siap cetak resmi</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-2 text-center sm:text-left">
              <div className="text-[11px] font-bold text-white truncate">Buku Induk</div>
              <div className="text-[10px] text-blue-100/90 truncate">Rekap &amp; arsip</div>
            </div>
            <div className="rounded-2xl bg-white/10 border border-white/15 px-3 py-2 text-center sm:text-left">
              <div className="text-[11px] font-bold text-white truncate">Dapodik</div>
              <div className="text-[10px] text-blue-100/90 truncate">
                {canLiveSync ? "Live Sync & Excel" : "Export Excel"}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Clean Bento App Grid (6×3 Desktop, 3×6 Mobile — Zero Nested Boxes) */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-[0_4px_24px_rgb(0,0,0,0.04)] p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-1">
          <div className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-400">
            Menu Utama
          </div>
          <span className="h-px flex-1 bg-slate-100" />
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 sm:gap-3">
          {apps.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.key}
                type="button"
                onClick={app.onClick}
                className="group rounded-2xl border border-transparent p-2.5 sm:p-3.5 hover:bg-blue-50/45 hover:border-blue-100 hover:shadow-[0_6px_18px_-10px_rgba(14,63,130,0.22)] active:bg-blue-50 flex flex-col items-center text-center gap-2 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0E3F82]"
              >
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:-translate-y-0.5 ${app.iconStyle}`}
                >
                  <Icon className="w-5 h-5" />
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

        {/* Subtle Utility Strip */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center sm:justify-start gap-2">
          {quickLinks.map((ql) => {
            const Icon = ql.icon;
            return (
              <button
                key={ql.key}
                type="button"
                onClick={ql.onClick}
                className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-slate-200 bg-slate-50/80 hover:bg-blue-50 hover:border-[#0E3F82] text-[11px] font-semibold text-slate-700 hover:text-[#0E3F82] transition-colors"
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
