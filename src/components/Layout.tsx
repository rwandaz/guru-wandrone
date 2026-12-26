import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeftRight,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  DatabaseBackup,
  FileSpreadsheet,
  FileText,
  FileUp,
  FolderArchive,
  FolderDown,
  GraduationCap,
  HelpCircle,
  Home,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  School,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wrench,
  X,
} from "lucide-react";
import type { AcademicYear, AppShellMode, ClassGroup, PageId, UserSession } from "../types";
import {
  onExtensionReady,
  pingExtension,
  REQUIRED_EXTENSION_VERSION,
  type ExtensionStatus,
} from "../utils/eraporExtensionBridge";
import { isExtensionVersionMismatch } from "../utils/eraporSyncProtections";
import { hasFeatureAccess, isAdminPanelRole, isSuperAdminRole } from "../utils/featureFlags";
import { isOfflineMode } from "../api/supabaseClient";
import { getOfflineActiveMeta } from "../api/offlineSupabaseShim";
import { APP_VERSION } from "../version";
import { HelpGuideModal } from "./HelpGuideModal";

interface LayoutProps {
  session: UserSession;
  adminMode: "teacher" | "admin";
  onSwitchMode?: (mode: "teacher" | "admin") => void;
  shellMode?: AppShellMode;
  onGoHome?: () => void;
  activePage: PageId;
  onNavigate: (page: PageId, targetShell?: AppShellMode) => void;
  academicYears: AcademicYear[];
  activeYearId: string;
  onYearChange: (yearId: string) => void;
  activeClass: ClassGroup | null;
  onRequestLogout: () => void;
  children: ReactNode;
}

const TEACHER_MENU_GROUPS: {
  group: string;
  special?: boolean;
  tone: {
    label: string;
    activeBtn: string;
    hoverBtn: string;
    iconIdle: string;
    badgeIdle: string;
  };
  items: { id: PageId; label: string; icon: typeof LayoutDashboard; badge?: string }[];
}[] = [
  {
    group: "UTAMA",
    tone: {
      label: "text-[#9FB0C4]",
      activeBtn: "bg-[#2DD4BF] text-[#0A0E16] font-bold shadow-sm",
      hoverBtn: "font-medium text-[#E8EEF4] hover:bg-[#161F2E] hover:text-[#2DD4BF]",
      iconIdle: "text-[#9FB0C4]",
      badgeIdle: "bg-[#161F2E] text-[#2DD4BF] border border-[#232B38]",
    },
    items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    group: "PROFIL & MASTER",
    tone: {
      label: "text-[#9FB0C4]",
      activeBtn: "bg-[#2DD4BF] text-[#0A0E16] font-bold shadow-sm",
      hoverBtn: "font-medium text-[#E8EEF4] hover:bg-[#161F2E] hover:text-[#2DD4BF]",
      iconIdle: "text-[#9FB0C4]",
      badgeIdle: "bg-[#161F2E] text-[#2DD4BF] border border-[#232B38]",
    },
    items: [
      { id: "school", label: "Profil Guru & Kelas", icon: School },
      { id: "academic_years", label: "Tahun Ajaran", icon: Calendar },
      { id: "students", label: "Data Siswa", icon: Users },
      { id: "subjects", label: "Mata Pelajaran", icon: BookOpen },
      { id: "cp_tp", label: "CP & TP", icon: Sparkles },
    ],
  },
  {
    group: "PENILAIAN",
    tone: {
      label: "text-[#9FB0C4]",
      activeBtn: "bg-[#2DD4BF] text-[#0A0E16] font-bold shadow-sm",
      hoverBtn: "font-medium text-[#E8EEF4] hover:bg-[#161F2E] hover:text-[#2DD4BF]",
      iconIdle: "text-[#9FB0C4]",
      badgeIdle: "bg-[#161F2E] text-[#2DD4BF] border border-[#232B38]",
    },
    items: [
      { id: "input_nilai", label: "Input Nilai", icon: ClipboardCheck },
      { id: "kokurikuler", label: "Kokurikuler SD", icon: Layers },
      { id: "ekstrakurikuler", label: "Ekstrakurikuler", icon: Award },
      { id: "kehadiran", label: "Kehadiran & Catatan", icon: GraduationCap },
    ],
  },
  {
    group: "RAPOR & ARSIP",
    tone: {
      label: "text-[#9FB0C4]",
      activeBtn: "bg-[#2DD4BF] text-[#0A0E16] font-bold shadow-sm",
      hoverBtn: "font-medium text-[#E8EEF4] hover:bg-[#161F2E] hover:text-[#2DD4BF]",
      iconIdle: "text-[#9FB0C4]",
      badgeIdle: "bg-[#161F2E] text-[#2DD4BF] border border-[#232B38]",
    },
    items: [
      { id: "rapor_semester", label: "Rapor Semester", icon: FileText },
      { id: "rekap_nilai", label: "Rekap Nilai Kelas", icon: FileSpreadsheet },
      { id: "buku_induk", label: "Buku Induk", icon: FolderArchive },
      { id: "pusat_download", label: "Pusat Download", icon: FolderDown },
    ],
  },
  {
    group: "INTEGRASI E-RAPORT DAPODIK",
    special: true,
    tone: {
      label: "text-[#2DD4BF]",
      activeBtn: "bg-[#2DD4BF] text-[#0A0E16] font-bold shadow-sm",
      hoverBtn: "bg-[#132229] border border-[#0F766E] text-[#E8EEF4] hover:bg-[#0F766E] hover:text-white font-semibold",
      iconIdle: "text-[#2DD4BF]",
      badgeIdle: "bg-[#0F766E] text-white border border-[#2DD4BF]",
    },
    items: [
      {
        id: "erapor_live_sync",
        label: "Sinkronisasi Live",
        icon: RefreshCw,
        badge: "2-TAB",
      },
      {
        id: "erapor_export",
        label: "Export Manual",
        icon: FileUp,
      },
    ],
  },
];

const PORTAL_WORKFLOW_STEPS: {
  id: PageId;
  label: string;
  category: string;
  shell?: AppShellMode;
}[] = [
  { id: "school", label: "Profil Guru & Kelas", category: "Data", shell: "portal" },
  { id: "academic_years", label: "Tahun Ajaran", category: "Data", shell: "portal" },
  { id: "calendar", label: "Kalender Pendidikan", category: "Data", shell: "portal" },
  { id: "students", label: "Data Siswa", category: "Data", shell: "portal" },
  { id: "subjects", label: "Mata Pelajaran", category: "Data", shell: "portal" },
  { id: "schedule", label: "Jadwal Pelajaran", category: "Data", shell: "portal" },
  { id: "cp_tp", label: "CP & TP", category: "Perencanaan", shell: "portal" },
  { id: "atp", label: "ATP (Alur Tujuan)", category: "Perencanaan", shell: "portal" },
  { id: "prota_promes", label: "Prota & Promes", category: "Perencanaan", shell: "portal" },
  { id: "perangkat_ajar", label: "Perangkat Ajar", category: "Perangkat Ajar", shell: "portal" },
  { id: "daily_attendance", label: "Absensi Harian", category: "Pembelajaran", shell: "portal" },
  { id: "teaching_journal", label: "Jurnal Mengajar", category: "Pembelajaran", shell: "portal" },
  { id: "student_notes", label: "Catatan Siswa", category: "Pembelajaran", shell: "portal" },
  { id: "input_nilai", label: "Input & Olah Nilai", category: "Penilaian", shell: "portal" },
  { id: "kokurikuler", label: "Kokurikuler SD", category: "Penilaian", shell: "portal" },
  { id: "ekstrakurikuler", label: "Ekstrakurikuler", category: "Penilaian", shell: "portal" },
  { id: "class_admin", label: "Perangkat Kelas", category: "Administrasi", shell: "portal" },
  { id: "dashboard", label: "E-Rapor", category: "Produk Akhir", shell: "erapor" },
];

const PAGE_TITLES: Record<PageId, string> = {
  portal_home: "Beranda Manajemen Guru Kelas by WanDrone APP",
  calendar: "Kalender Pendidikan",
  daily_attendance: "Absensi Harian",
  atp: "ATP (Alur Tujuan)",
  prota_promes: "Prota & Promes",
  perangkat_ajar: "Perangkat Ajar",
  schedule: "Jadwal Pelajaran",
  teaching_journal: "Jurnal Mengajar",
  student_notes: "Catatan Siswa",
  class_admin: "Administrasi Kelas",
  dashboard: "Dashboard Rapor Guru SD",
  school: "Profil Guru & Kelas",
  academic_years: "Tahun Ajaran & Kunci Rapor",
  students: "Daftar Peserta Didik Kelas",
  subjects: "Mata Pelajaran SD",
  cp_tp: "CP & TP",
  input_nilai: "Input Nilai Intrakurikuler",
  kokurikuler: "Kokurikuler SD",
  ekstrakurikuler: "Nilai Ekstrakurikuler",
  kehadiran: "Kehadiran & Catatan Wali Kelas",
  rapor_semester: "Rapor Akhir Semester",
  rekap_nilai: "Rekapitulasi & Peringkat Nilai Kelas",
  buku_induk: "Buku Induk Peserta Didik",
  pusat_download: "Pusat Download",
  erapor_live_sync: "Sinkronisasi Live E-Raport Dapodik (2-Tab)",
  erapor_export: "E-Raport Dapodik (Export Manual)",
  account_settings: "Pengaturan Akun",
  admin_stats: "Statistik Pengunjung & Pengguna Aplikasi",
  admin_users: "Manajemen Akun Pengguna Web",
  admin_features: "Manajemen Rilis Fitur Aplikasi",
  admin_maintenance: "Pemeliharaan & Diagnostik Sistem",
  admin_backup: "Backup & Restore Database",
};

export function Layout({
  session,
  adminMode,
  onSwitchMode,
  shellMode = "erapor",
  onGoHome,
  activePage,
  onNavigate,
  academicYears,
  activeYearId,
  onYearChange,
  activeClass,
  onRequestLogout,
  children,
}: LayoutProps) {
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [extStatus, setExtStatus] = useState<ExtensionStatus>({ installed: false });

  const isSuperAdmin = isSuperAdminRole(session.role);
  const isAdminPanel = isAdminPanelRole(session.role) && adminMode === "admin";
  const effectiveShellMode: AppShellMode = isAdminPanel ? "erapor" : shellMode;
  const isPortalShell = !isAdminPanel && effectiveShellMode === "portal";
  const levelCode = session.education_level_code || "SD";
  const canUseLiveSync = hasFeatureAccess(session, "erapor_live_sync");

  useEffect(() => {
    if (isAdminPanel || !canUseLiveSync) return;
    let active = true;
    const checkExt = () => {
      pingExtension(900).then((st) => {
        if (active) setExtStatus(st);
      });
    };
    checkExt();
    const unsub = onExtensionReady((st) => {
      if (active) setExtStatus(st);
    });
    window.addEventListener("focus", checkExt);
    return () => {
      active = false;
      unsub();
      window.removeEventListener("focus", checkExt);
    };
  }, [isAdminPanel, canUseLiveSync]);

  function handleSelectPage(page: PageId) {
    onNavigate(page);
    setMobileMenuOpen(false);
  }

  const sidebarContent = (
    <div className="w-60 h-full flex flex-col bg-gradient-to-b from-[#0F4593] via-[#0E3F82] to-[#0A2F66] text-white border-r border-blue-950/60 shadow-xl relative overflow-hidden">
      <div className="px-3.5 pt-3.5 pb-3 border-b border-white/15 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0 rounded-2xl bg-white/95 px-2.5 py-2 shadow-sm flex items-center gap-2.5">
            <img
              src="/favicon.png"
              alt="Logo E-RAPORT"
              className="w-7 h-7 object-contain shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h1 className="font-display font-extrabold text-[#0E3F82] text-sm tracking-tight leading-tight truncate">
                  E-RAPORT
                </h1>
                <span className="shrink-0 rounded-full bg-blue-50 border border-blue-200 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#0E3F82]">
                  v{APP_VERSION}
                </span>
              </div>
              <p className="text-[9.5px] font-bold text-[#475569] tracking-wide truncate">
                Kemendikdasmen · SD
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 shrink-0"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="text-center text-[10px] font-extrabold tracking-[0.14em] uppercase text-[#FBBF24]">
          WanDrone APP
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto sidebar-scroll px-2.5 py-3 space-y-4">
        {isAdminPanel ? (
          <div className="space-y-1">
            <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-200/80">
              {isSuperAdmin ? "SUPER ADMINISTRATOR" : "ADMIN OPERASIONAL"}
            </div>
            {(
              [
                { id: "admin_users" as const, label: "Manajemen Akun", icon: ShieldCheck, superOnly: false },
                { id: "admin_stats" as const, label: "Statistik & Pengunjung", icon: BarChart3, superOnly: false },
                { id: "admin_features" as const, label: "Manajemen Rilis Fitur", icon: SlidersHorizontal, superOnly: true },
                { id: "admin_maintenance" as const, label: "Pemeliharaan", icon: Wrench, superOnly: true },
                { id: "admin_backup" as const, label: "Backup & Restore", icon: DatabaseBackup, superOnly: true },
              ] as const
            )
              .filter((item) => !item.superOnly || isSuperAdmin)
              .map((item) => {
              const Icon = item.icon;
              const active =
                activePage === item.id ||
                (activePage !== "account_settings" &&
                  activePage !== "admin_stats" &&
                  (!isSuperAdmin ||
                    (activePage !== "admin_features" &&
                      activePage !== "admin_maintenance" &&
                      activePage !== "admin_backup")) &&
                  item.id === "admin_users");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectPage(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-all border-l-4 ${
                    active
                      ? "bg-gradient-to-r from-white to-[#EEF4FF] text-[#0E3F82] font-bold border-[#F59E0B] rounded-r-xl shadow-[0_8px_20px_-10px_rgba(245,158,11,0.55),0_2px_6px_-2px_rgba(2,6,23,0.35)]"
                      : "border-transparent text-blue-100/90 hover:bg-white/10 hover:text-white hover:border-[#FBBF24]/60 rounded-r-xl font-medium"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${active ? "text-[#0E3F82]" : "text-blue-200"}`} />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {active && <ChevronRight className="w-3.5 h-3.5 text-[#0E3F82] shrink-0" />}
                </button>
              );
            })}
          </div>
        ) : (
          TEACHER_MENU_GROUPS.map((grp) => {
            const visibleItems = grp.items.filter(
              (item) => item.id !== "erapor_live_sync" || canUseLiveSync
            );
            if (visibleItems.length === 0) return null;
            return (
            <div
              key={grp.group}
              className={grp.special ? "pt-3 border-t border-white/15" : undefined}
            >
              <div
                className={`px-2.5 mb-1.5 text-[10px] font-bold tracking-wider ${
                  grp.special ? "text-[#FBBF24]" : "text-blue-200/80"
                }`}
              >
                {grp.group}
              </div>
              <div className="space-y-1">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activePage === item.id;
                  const isLiveSyncItem = item.id === "erapor_live_sync";
                  const liveBadge = isLiveSyncItem
                    ? !extStatus.installed
                      ? "PASANG"
                      : isExtensionVersionMismatch(extStatus.version, REQUIRED_EXTENSION_VERSION)
                      ? "UPDATE"
                      : "AKTIF"
                    : item.badge;
                  const liveBadgeTone = isLiveSyncItem
                    ? active
                      ? "bg-[#0E3F82] text-white"
                      : !extStatus.installed
                      ? "bg-rose-500/20 text-rose-100 border border-rose-300/40"
                      : isExtensionVersionMismatch(extStatus.version, REQUIRED_EXTENSION_VERSION)
                      ? "bg-amber-400/20 text-amber-100 border border-amber-300/40"
                      : "bg-emerald-400/20 text-emerald-100 border border-emerald-300/40"
                    : active
                    ? "bg-[#0E3F82] text-white"
                    : "bg-amber-400/20 text-amber-100 border border-amber-300/35";
                  const activeBtnClass =
                    "bg-gradient-to-r from-white to-[#EEF4FF] text-[#0E3F82] font-bold border-l-4 border-[#F59E0B] rounded-r-xl shadow-[0_8px_20px_-10px_rgba(245,158,11,0.55),0_2px_6px_-2px_rgba(2,6,23,0.35)]";
                  const idleBtnClass = grp.special
                    ? "bg-white/10 border border-white/15 text-white hover:bg-white hover:text-[#0E3F82] rounded-xl font-semibold"
                    : "border-l-4 border-transparent text-blue-100/90 hover:bg-white/10 hover:text-white hover:border-[#FBBF24]/60 rounded-r-xl font-medium";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 text-xs transition-all ${
                        active ? activeBtnClass : idleBtnClass
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? "text-[#0E3F82]" : grp.special ? "text-[#FBBF24]" : "text-blue-200"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {liveBadge ? (
                        <span
                          className={`ml-1.5 shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold tracking-wide ${liveBadgeTone}`}
                        >
                          {liveBadge}
                        </span>
                      ) : (
                        active && <ChevronRight className="w-3.5 h-3.5 text-[#0E3F82] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            );
          })
        )}
      </nav>

      <div className="p-3 border-t border-white/15 bg-[#082452]/85 text-xs space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => handleSelectPage("account_settings")}
            title="Buka Pengaturan Akun"
            className="min-w-0 flex-1 text-left rounded-xl px-2 py-1 -mx-1.5 -my-1 hover:bg-white/10 transition-colors"
          >
            <div className="font-semibold text-white truncate">{session.full_name}</div>
            <div className="text-[10px] text-[#FBBF24] font-mono truncate">
              {isAdminPanelRole(session.role)
                ? isAdminPanel
                  ? isSuperAdmin
                    ? "Mode: Super Admin"
                    : "Mode: Admin"
                  : "Mode: Guru Kelas"
                : `Guru SD${session.nip ? ` · ${session.nip}` : ""}`}
            </div>
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectPage("account_settings")}
              title="Pengaturan Akun"
              aria-label="Pengaturan Akun"
              className={`p-1.5 rounded-lg border transition-colors ${
                activePage === "account_settings"
                  ? "bg-white border-white text-[#0E3F82]"
                  : "bg-white/10 border-white/15 text-blue-100 hover:bg-white/20 hover:text-white"
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onRequestLogout}
              title="Keluar dari akun"
              aria-label="Keluar dari akun"
              className="p-1.5 rounded-lg bg-rose-500/15 border border-rose-400/30 text-rose-200 hover:bg-rose-500 hover:border-rose-500 hover:text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
        {isAdminPanelRole(session.role) && onSwitchMode && (
          <button
            type="button"
            onClick={() => {
              onSwitchMode(isAdminPanel ? "teacher" : "admin");
              setMobileMenuOpen(false);
            }}
            className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white text-white hover:text-[#0E3F82] px-2 text-[11px] font-semibold transition-colors"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>
              {isAdminPanel
                ? "Beralih ke Mode Guru"
                : isSuperAdmin
                ? "Beralih ke Mode Super Admin"
                : "Beralih ke Mode Admin"}
            </span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="h-screen overflow-hidden flex bg-[#F8FAFC] text-wan-ink print-root-unlock">
      {/* Desktop Collapsible Sidebar (Scroll Independen) — tidak dirender pada Portal shell */}
      {!isPortalShell && (
        <aside
          className={`no-print hidden lg:block h-full shrink-0 transition-all duration-200 overflow-hidden ${
            desktopSidebarOpen ? "w-60" : "w-0"
          }`}
        >
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Overlay Drawer — tidak dirender pada Portal shell */}
      {!isPortalShell && mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0A2F66]/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content Area (Scroll Independen) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden print-root-unlock">
        {isOfflineMode() && (
          <div className="no-print bg-amber-100 border-b border-amber-300 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 shrink-0">
            <div className="font-bold">
              MODE OFFLINE · Memakai Database Backup Terakhir{" "}
              {getOfflineActiveMeta()?.file_name ? (
                <span className="font-mono">({getOfflineActiveMeta()?.file_name})</span>
              ) : null}
            </div>
            <a
              href="/"
              className="px-2.5 py-0.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-[#0F172A] hover:bg-amber-50"
            >
              Buka Backup Server
            </a>
          </div>
        )}
        <div className="no-print h-1 w-full bg-gradient-to-r from-[#0F4593] via-[#1D4ED8] to-[#F59E0B] shrink-0" />
        <header className="no-print min-h-[60px] bg-white/95 backdrop-blur-sm border-b border-slate-200/80 shadow-sm shrink-0">
          {isPortalShell ? (
            <div className="max-w-[1440px] mx-auto w-full px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                {activePage === "portal_home" ? (
                  <img
                    src="/favicon.png"
                    alt="Logo Manajemen Guru Kelas by WanDrone APP"
                    className="w-8 h-8 object-contain shrink-0"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => (onGoHome ? onGoHome() : onNavigate("portal_home"))}
                    title="Kembali ke Beranda Portal"
                    className="inline-flex items-center gap-1.5 bg-[#0E3F82] text-white hover:bg-[#0A2F66] h-10 sm:h-9 px-3.5 rounded-xl text-xs font-bold shrink-0 shadow-sm transition-colors"
                  >
                    <Home className="w-4 h-4 shrink-0" />
                    <span>Home</span>
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                    <h2 className="font-display font-extrabold text-sm sm:text-base text-wan-ink leading-tight">
                      {activePage === "portal_home"
                        ? "Manajemen Guru Kelas"
                        : PAGE_TITLES[activePage]}
                    </h2>
                    {activePage === "portal_home" && (
                      <span className="text-[11px] font-bold text-[#0E3F82] tracking-wide shrink-0">
                        by WanDrone APP
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setHelpOpen(true)}
                      title="Petunjuk penggunaan menu ini"
                      aria-label="Petunjuk penggunaan menu ini"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-amber-300 bg-amber-100 hover:bg-amber-200 text-amber-900 shrink-0 shadow-sm"
                    >
                      <HelpCircle className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#475569] font-medium mt-0.5">
                    <span className="truncate max-w-[180px] sm:max-w-none">{session.school_name}</span>
                    <span>•</span>
                    <span className="font-bold text-[#0E3F82]">{levelCode}</span>
                    {activeClass && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold text-[#0E3F82]">
                          {activeClass.name} · Fase {activeClass.phase_code}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto sm:ml-auto min-w-0">
                <select
                  value={activeYearId}
                  onChange={(e) => onYearChange(e.target.value)}
                  disabled={academicYears.length === 0}
                  aria-label="Pilih Tahun Ajaran"
                  className="h-10 sm:h-9 min-w-0 flex-1 sm:flex-none sm:w-auto rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-wan-ink focus:outline-none focus:border-[#0E3F82] disabled:bg-slate-100 disabled:text-slate-500"
                >
                  {academicYears.length === 0 ? (
                    <option value="">-- Belum Ada Tahun Ajaran --</option>
                  ) : (
                    academicYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.year_label} - Semester {y.semester}
                        {y.is_active ? " (Aktif)" : ""}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => onNavigate("account_settings")}
                  title="Pengaturan Akun"
                  aria-label="Pengaturan Akun"
                  className={`h-10 sm:h-9 w-10 sm:w-9 inline-flex items-center justify-center rounded-xl border shrink-0 transition-colors ${
                    activePage === "account_settings"
                      ? "bg-[#0E3F82] border-[#0E3F82] text-white"
                      : "border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 text-slate-700 hover:text-[#0E3F82]"
                  }`}
                >
                  <Settings className="w-4 h-4" />
                </button>
                {isAdminPanelRole(session.role) && onSwitchMode && (
                  <button
                    type="button"
                    onClick={() => onSwitchMode("admin")}
                    title={isSuperAdmin ? "Beralih ke Mode Super Admin" : "Beralih ke Mode Admin"}
                    aria-label={isSuperAdmin ? "Beralih ke Mode Super Admin" : "Beralih ke Mode Admin"}
                    className="h-10 sm:h-9 px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[#0E3F82] text-xs font-bold shrink-0 transition-colors"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden md:inline">
                      {isSuperAdmin ? "Super Admin" : "Admin"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRequestLogout}
                  title="Keluar dari akun"
                  aria-label="Keluar dari akun"
                  className="h-10 sm:h-9 w-10 sm:w-9 inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-rose-600 hover:border-rose-600 hover:text-white shrink-0 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full px-4 sm:px-6 lg:px-7 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                {/* Desktop Toggle */}
                <button
                  type="button"
                  onClick={() => setDesktopSidebarOpen((v) => !v)}
                  title={desktopSidebarOpen ? "Sembunyikan panel samping" : "Tampilkan panel samping"}
                  className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 text-slate-600 hover:text-[#0E3F82] shrink-0 transition-colors"
                >
                  {desktopSidebarOpen ? (
                    <PanelLeftClose className="w-4 h-4" />
                  ) : (
                    <PanelLeftOpen className="w-4 h-4" />
                  )}
                </button>

                {/* Mobile Hamburger */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  title="Buka menu navigasi"
                  className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50 text-slate-800 shrink-0"
                >
                  <Menu className="w-5 h-5" />
                </button>

                {/* Home Button in E-Rapor top header */}
                {!isAdminPanel && (
                  <button
                    type="button"
                    onClick={() => (onGoHome ? onGoHome() : onNavigate("portal_home"))}
                    title="Kembali ke Beranda Portal"
                    className="inline-flex items-center gap-1.5 bg-[#0E3F82] text-white hover:bg-[#0A2F66] h-10 sm:h-9 px-3 sm:px-3.5 rounded-xl text-xs font-bold shrink-0 shadow-sm transition-colors"
                  >
                    <Home className="w-4 h-4 shrink-0" />
                    <span>Home</span>
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <h2 className="font-display font-extrabold text-sm sm:text-base text-wan-ink leading-tight truncate">
                      {PAGE_TITLES[activePage]}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setHelpOpen(true)}
                      title="Petunjuk penggunaan menu ini"
                      aria-label="Petunjuk penggunaan menu ini"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-amber-300 bg-amber-100 hover:bg-amber-200 text-amber-900 shrink-0 shadow-sm"
                    >
                      <HelpCircle className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#475569] font-medium mt-0.5">
                    <span className="truncate max-w-[180px] sm:max-w-none">{session.school_name}</span>
                    <span>•</span>
                    <span className="font-bold text-[#0E3F82]">{levelCode}</span>
                    {activeClass && !isAdminPanel && (
                      <>
                        <span>•</span>
                        <span className="inline-flex items-center rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold text-[#0E3F82]">
                          {activeClass.name} · Fase {activeClass.phase_code}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {!isAdminPanel && (
                <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto sm:ml-auto min-w-0">
                  <select
                    value={activeYearId}
                    onChange={(e) => onYearChange(e.target.value)}
                    disabled={academicYears.length === 0}
                    aria-label="Pilih Tahun Ajaran"
                    className="h-10 sm:h-9 min-w-0 flex-1 sm:flex-none sm:w-auto rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-wan-ink focus:outline-none focus:border-[#0E3F82] disabled:bg-slate-100 disabled:text-slate-500"
                  >
                    {academicYears.length === 0 ? (
                      <option value="">-- Belum Ada Tahun Ajaran --</option>
                    ) : (
                      academicYears.map((y) => (
                        <option key={y.id} value={y.id}>
                          {y.year_label} - Semester {y.semester}
                          {y.is_active ? " (Aktif)" : ""}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
            </div>
          )}
        </header>

        <main
          className={`flex-1 overflow-y-auto overflow-x-hidden main-scroll bg-[#F8FAFC] bg-dot-pattern print-root-unlock ${
            isPortalShell
              ? "px-4 py-4 sm:px-6 sm:py-5 lg:px-8"
              : "px-3.5 py-3.5 sm:px-5 sm:py-5 lg:px-7"
          }`}
        >
          <div
            className={`w-full mx-auto ${
              isPortalShell ? "max-w-[1440px]" : "max-w-[1520px]"
            }`}
          >
            {children}

            {isPortalShell && (() => {
              const stepIdx = PORTAL_WORKFLOW_STEPS.findIndex((s) => s.id === activePage);
              if (stepIdx === -1) return null;
              const prevStep = stepIdx > 0 ? PORTAL_WORKFLOW_STEPS[stepIdx - 1] : null;
              const nextStep =
                stepIdx < PORTAL_WORKFLOW_STEPS.length - 1
                  ? PORTAL_WORKFLOW_STEPS[stepIdx + 1]
                  : null;
              const currentStep = PORTAL_WORKFLOW_STEPS[stepIdx];
              const totalPortalSteps = PORTAL_WORKFLOW_STEPS.length - 1;

              return (
                <nav
                  aria-label="Navigasi alur kerja"
                  className="no-print mt-6 pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {prevStep ? (
                    <button
                      type="button"
                      onClick={() => onNavigate(prevStep.id, prevStep.shell)}
                      className="inline-flex items-center justify-center sm:justify-start gap-1.5 h-10 sm:h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:border-[#0E3F82] hover:text-[#0E3F82] text-xs font-semibold text-wan-ink shadow-sm transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
                      <span className="truncate">Sebelumnya: {prevStep.label}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => (onGoHome ? onGoHome() : onNavigate("portal_home", "portal"))}
                      className="inline-flex items-center justify-center sm:justify-start gap-1.5 h-10 sm:h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:border-[#0E3F82] hover:text-[#0E3F82] text-xs font-semibold text-wan-ink shadow-sm transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>Kembali ke Beranda</span>
                    </button>
                  )}

                  <span className="text-[11px] font-medium text-slate-500 text-center hidden md:inline">
                    Langkah {stepIdx + 1} dari {totalPortalSteps} · {currentStep.category}
                  </span>

                  {nextStep && (
                    <button
                      type="button"
                      onClick={() => onNavigate(nextStep.id, nextStep.shell)}
                      className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-semibold shadow-sm transition-colors"
                    >
                      <span className="truncate">Langkah berikutnya: {nextStep.label}</span>
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                </nav>
              );
            })()}
          </div>
        </main>
      </div>

      <HelpGuideModal open={helpOpen} pageId={activePage} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
