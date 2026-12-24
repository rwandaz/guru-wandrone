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
      ? `S:${att.S} · I:${att.I} · A:${att.A}${att.T > 0 ? ` · T:${att.T}` : ""}`
      : "Catat hadir, sakit, izin, alpa & telat";

  const groups: Array<{
    title: string;
    subtitle: string;
    accentClass: string;
    items: PortalTileItem[];
  }> = [
    {
      title: "DATA",
      subtitle: "Fondasi kelas & sekolah",
      accentClass: "bg-[#0A0E16]",
      items: [
        {
          key: "school",
          label: "Profil Guru & Kelas",
          icon: SchoolIcon,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: activeClass ? `Pola ${schoolDaysPerWeek} Hari` : "Belum diatur",
          note: "Kop sekolah, wali kelas & hari belajar",
          onClick: () => onNavigate("school", "portal"),
        },
        {
          key: "academic_years",
          label: "Tahun Ajaran",
          icon: Calendar,
          iconBg: "bg-[#161F2E] text-[#2DD4BF]",
          stat: activeYear?.is_final_locked ? "Terkunci" : "Periode Aktif",
          note: "Atur semester & status kunci",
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
          note: "Hari libur, ujian & impor Excel",
          onClick: () => onNavigate("calendar", "portal"),
        },
        {
          key: "students",
          label: "Data Siswa",
          icon: Users,
          iconBg: "bg-[#0F766E] text-white",
          stat: `${studentCount} Terdaftar`,
          note: "Terhubung ke seluruh modul",
          onClick: () => onNavigate("students", "portal"),
        },
        {
          key: "subjects",
          label: "Mata Pelajaran",
          icon: BookOpen,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: `${subjectCount} Mapel`,
          note: "Kode Dapodik terpadu",
          onClick: () => onNavigate("subjects", "portal"),
        },
        {
          key: "schedule",
          label: "Jadwal Pelajaran",
          icon: Clock,
          iconBg: "bg-slate-100 text-[#0A0E16]",
          stat: formatSchoolDaysRangeLabel(schoolDaysPerWeek),
          note: "Matriks mingguan & cetak A4/F4",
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
          note: "BSKAP 046/2025 & mandiri",
          onClick: () => onNavigate("cp_tp", "portal"),
        },
        {
          key: "atp",
          label: "ATP (Alur Tujuan)",
          icon: ListChecks,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: "Urutan, JP & KKTP",
          note: "Generator otomatis & rubrik",
          onClick: () => onNavigate("atp", "portal"),
        },
        {
          key: "prota_promes",
          label: "Prota & Promes",
          icon: CalendarDays,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: "Sinkron otomatis",
          note: "Matriks bulanan & cetak A4/F4",
          onClick: () => onNavigate("prota_promes", "portal"),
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
          note: "Rekap harian & progres materi",
          onClick: () => onNavigate("teaching_journal", "portal"),
        },
        {
          key: "student_notes",
          label: "Catatan Siswa",
          icon: MessageSquare,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: "Anekdot & Perilaku",
          note: "Referensi wali kelas",
          onClick: () => onNavigate("student_notes", "portal"),
        },
      ],
    },
    {
      title: "PENILAIAN",
      subtitle: "Rekap asesmen peserta didik",
      accentClass: "bg-amber-500",
      items: [
        {
          key: "input_nilai",
          label: "Input & Olah Nilai",
          icon: ClipboardCheck,
          iconBg: "bg-amber-600 text-white",
          stat: `${summary?.gradingProgress.intrakurikulerPercent ?? 0}% Terisi`,
          note: "SLM per TP · STS · SAS",
          onClick: () => onNavigate("input_nilai", "portal"),
        },
        {
          key: "kokurikuler",
          label: "Kokurikuler SD",
          icon: Layers,
          iconBg: "bg-[#0F766E] text-white",
          stat: `${summary?.gradingProgress.kokurikulerPercent ?? 0}% Terisi`,
          note: "8 Dimensi Profil Lulusan",
          onClick: () => onNavigate("kokurikuler", "portal"),
        },
        {
          key: "ekstrakurikuler",
          label: "Ekstrakurikuler",
          icon: Award,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: `${summary?.gradingProgress.ekstrakurikulerPercent ?? 0}% Terisi`,
          note: "Predikat & deskripsi kegiatan",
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
          note: "Termasuk inventaris ruang",
          onClick: () => onNavigate("class_admin", "portal"),
        },
        {
          key: "readiness_check",
          label: "Cek Kesiapan",
          icon: CheckSquare,
          iconBg: "bg-[#0F766E] text-white",
          stat: "Audit Pra-Rapor",
          note: "Periksa kelengkapan sebelum cetak",
          onClick: () => setReadinessOpen(true),
        },
        {
          key: "supervision_pack",
          label: "Arsip Supervisi",
          icon: Download,
          iconBg: "bg-[#CCFBF1] text-[#0F766E]",
          stat: "Bundel ZIP Semester",
          note: "Unduh di Pusat Download",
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
          stat: `${summary?.gradingProgress.kehadiranPercent ?? 0}% Terisi`,
          note: "Sumber dari Absensi Harian",
          onClick: () => onNavigate("kehadiran", "erapor"),
        },
        {
          key: "pusat_download",
          label: "Pusat Download",
          icon: Download,
          iconBg: "bg-[#0A0E16] text-[#2DD4BF]",
          stat: "PDF A4/F4 & Excel",
          note: "Semua arsip satu pintu",
          onClick: () => onNavigate("pusat_download", "erapor"),
        },
        {
          key: "dapodik_sync",
          label: canLiveSync ? "Sinkronisasi Dapodik" : "Export E-Raport",
          icon: canLiveSync ? RefreshCw : Upload,
          iconBg: "bg-[#132229] text-[#2DD4BF]",
          stat: canLiveSync ? "Chrome Bridge" : "Format Excel",
          note: canLiveSync ? "Kirim nilai langsung" : "Siap unggah manual",
          onClick: () =>
            onNavigate(canLiveSync ? "erapor_live_sync" : "erapor_export", "erapor"),
        },
      ],
    },
  ];

  return (
    <div className="w-full space-y-5 pb-6">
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

      {/* 5 Category Tile Sections — Uniform Balanced 3-Column Grid */}
      <div className="space-y-6">
        {groups.map((group) => {
          const featuredTiles = group.items.filter((t) => t.featured);
          const regularTiles = group.items.filter((t) => !t.featured);
          const isEvenSix = regularTiles.length === 6 && featuredTiles.length === 0;

          return (
            <section key={group.title} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b-2 border-[#D6DCE5] pb-1.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className={`w-1.5 h-6 rounded-full shrink-0 ${group.accentClass}`} />
                  <h3 className="font-display font-bold text-lg sm:text-xl uppercase tracking-wide text-[#0A0E16] leading-none">
                    {group.title}
                  </h3>
                </div>
                <span className="text-xs text-slate-500 font-medium">{group.subtitle}</span>
              </div>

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
                      className={`text-left rounded-lg border border-[#D6DCE5] bg-white hover:border-[#0F766E] p-3.5 text-[#0A0E16] transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#2DD4BF] flex justify-between ${
                        isEvenSix
                          ? "flex-col min-h-[126px]"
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
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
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
