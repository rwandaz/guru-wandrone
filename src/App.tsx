import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { GraduationCap, LogOut, ShieldCheck } from "lucide-react";
import { getSupabase, hasSupabaseEnv } from "./api/supabaseClient";
import { api } from "./api/webApi";
import { AlertBanner } from "./components/AlertBanner";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { consumeReturnPageAfterRefresh } from "./utils/eraporExtensionBridge";
import { hasFeatureAccess, isAdminPanelRole, isSuperAdminRole } from "./utils/featureFlags";
import { trackAppVisit } from "./utils/visitorTracker";
import { Layout } from "./components/Layout";
import { LoadingScreen } from "./components/LoadingScreen";
import { LoginPage } from "./pages/LoginPage";
import type { AcademicYear, AppShellMode, ClassGroup, PageId, School, UserSession } from "./types";

const PortalHomePage = lazy(() =>
  import("./pages/PortalHomePage").then((m) => ({ default: m.PortalHomePage }))
);
const CalendarSettingsPage = lazy(() =>
  import("./pages/CalendarSettingsPage").then((m) => ({ default: m.CalendarSettingsPage }))
);
const DailyAttendancePage = lazy(() =>
  import("./pages/DailyAttendancePage").then((m) => ({ default: m.DailyAttendancePage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);

const AccountSettingsPage = lazy(() =>
  import("./pages/AccountSettingsPage").then((m) => ({ default: m.AccountSettingsPage }))
);
const AdminFeaturesPage = lazy(() =>
  import("./pages/AdminFeaturesPage").then((m) => ({ default: m.AdminFeaturesPage }))
);
const AdminMaintenancePage = lazy(() =>
  import("./pages/AdminMaintenancePage").then((m) => ({ default: m.AdminMaintenancePage }))
);
const AdminBackupPage = lazy(() =>
  import("./pages/AdminBackupPage").then((m) => ({ default: m.AdminBackupPage }))
);
const AdminUsersPage = lazy(() =>
  import("./pages/AdminUsersPage").then((m) => ({ default: m.AdminUsersPage }))
);
const AdminStatsPage = lazy(() =>
  import("./pages/AdminStatsPage").then((m) => ({ default: m.AdminStatsPage }))
);
const EraporExportPage = lazy(() =>
  import("./pages/EraporExportPage").then((m) => ({ default: m.EraporExportPage }))
);
const EraporLiveSyncPage = lazy(() =>
  import("./pages/EraporLiveSyncPage").then((m) => ({ default: m.EraporLiveSyncPage }))
);
const InputNilaiPage = lazy(() =>
  import("./pages/GradingPages").then((m) => ({ default: m.InputNilaiPage }))
);
const KokurikulerPage = lazy(() =>
  import("./pages/GradingPages").then((m) => ({ default: m.KokurikulerPage }))
);
const EkstrakurikulerPage = lazy(() =>
  import("./pages/GradingPages").then((m) => ({ default: m.EkstrakurikulerPage }))
);
const KehadiranNotesPage = lazy(() =>
  import("./pages/GradingPages").then((m) => ({ default: m.KehadiranNotesPage }))
);
const SchoolAndClassPage = lazy(() =>
  import("./pages/MasterPages").then((m) => ({ default: m.SchoolAndClassPage }))
);
const AcademicYearsPage = lazy(() =>
  import("./pages/MasterPages").then((m) => ({ default: m.AcademicYearsPage }))
);
const StudentsPage = lazy(() =>
  import("./pages/MasterPages").then((m) => ({ default: m.StudentsPage }))
);
const SubjectsPage = lazy(() =>
  import("./pages/MasterPages").then((m) => ({ default: m.SubjectsPage }))
);
const CpTpPage = lazy(() =>
  import("./pages/MasterPages").then((m) => ({ default: m.CpTpPage }))
);
const RaporViewPage = lazy(() =>
  import("./pages/ReportPages").then((m) => ({ default: m.RaporViewPage }))
);
const RekapNilaiPage = lazy(() =>
  import("./pages/ReportPages").then((m) => ({ default: m.RekapNilaiPage }))
);
const BukuIndukPage = lazy(() =>
  import("./pages/ReportPages").then((m) => ({ default: m.BukuIndukPage }))
);
const PusatDownloadPage = lazy(() =>
  import("./pages/PusatDownloadPage").then((m) => ({ default: m.PusatDownloadPage }))
);
const StandalonePreviewPage = lazy(() =>
  import("./pages/StandalonePreviewPage").then((m) => ({ default: m.StandalonePreviewPage }))
);
const AtpPage = lazy(() =>
  import("./pages/AtpPage").then((m) => ({ default: m.AtpPage }))
);
const ClassAdminPage = lazy(() =>
  import("./pages/ClassAdminPage").then((m) => ({ default: m.ClassAdminPage }))
);
const ProtaPromesPage = lazy(() =>
  import("./pages/ProtaPromesPage").then((m) => ({ default: m.ProtaPromesPage }))
);
const PerangkatAjarPage = lazy(() =>
  import("./pages/PerangkatAjarPage").then((m) => ({ default: m.PerangkatAjarPage }))
);
const SchedulePage = lazy(() =>
  import("./pages/SchedulePage").then((m) => ({ default: m.SchedulePage }))
);
const TeachingJournalPage = lazy(() =>
  import("./pages/TeachingJournalPage").then((m) => ({ default: m.TeachingJournalPage }))
);
const StudentNotesPage = lazy(() =>
  import("./pages/StudentNotesPage").then((m) => ({ default: m.StudentNotesPage }))
);

function RouteSuspenseFallback() {
  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-8 flex items-center justify-center gap-2.5 text-xs font-semibold text-wan-slate shadow-sm">
      <div className="w-4 h-4 rounded-full border-2 border-[#0E3F82] border-t-transparent animate-spin" />
      <span>Memuat halaman...</span>
    </div>
  );
}

const ADMIN_MODE_STORAGE_KEY = "wandrone_admin_mode";

const PORTAL_ONLY_PAGES = new Set<PageId>([
  "portal_home",
  "calendar",
  "daily_attendance",
  "atp",
  "prota_promes",
  "perangkat_ajar",
  "schedule",
  "teaching_journal",
  "student_notes",
  "class_admin",
]);
const ERAPOR_ONLY_PAGES = new Set<PageId>([
  "dashboard",
  "kehadiran",
  "rapor_semester",
  "rekap_nilai",
  "buku_induk",
  "pusat_download",
  "erapor_live_sync",
  "erapor_export",
]);

function resolveEffectiveShellMode(page: PageId, currentShell: AppShellMode): AppShellMode {
  if (PORTAL_ONLY_PAGES.has(page)) return "portal";
  if (ERAPOR_ONLY_PAGES.has(page)) return "erapor";
  return currentShell;
}

export function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [adminMode, setAdminMode] = useState<"teacher" | "admin" | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activePage, setActivePage] = useState<PageId>("portal_home");
  const [shellMode, setShellMode] = useState<AppShellMode>("portal");
  const [school, setSchool] = useState<School | null>(null);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [activeYearId, setActiveYearId] = useState<string>("");
  const [activeClass, setActiveClass] = useState<ClassGroup | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [workspaceErr, setWorkspaceErr] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<
    | { type: "page"; page: PageId; targetShell: AppShellMode }
    | { type: "year"; yearId: string }
    | { type: "mode"; mode: "teacher" | "admin" }
    | null
  >(null);
  const workspaceSeqRef = useRef(0);
  const autoSelectedYearRef = useRef<string | null>(null);
  const sessionUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    sessionUserIdRef.current = session?.user_id ?? null;
  }, [session?.user_id]);

  useEffect(() => {
    if (checkingSession) return;
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("preview_doc")) {
      return;
    }
    const trackedPage = !session
      ? "login"
      : isAdminPanelRole(session.role) && adminMode === null
      ? "admin_mode_select"
      : activePage;
    void trackAppVisit({
      pageId: trackedPage,
      userId: session?.user_id ?? null,
      isPageChange: true,
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void trackAppVisit({
          pageId: trackedPage,
          userId: session?.user_id ?? null,
          isPageChange: false,
          force: true,
        });
      }
    }, 240_000);
    return () => window.clearInterval(timer);
  }, [checkingSession, session?.user_id, session?.role, adminMode, activePage]);

  const clearLocalSessionState = useCallback(() => {
    sessionStorage.removeItem(ADMIN_MODE_STORAGE_KEY);
    setSession(null);
    setAdminMode(null);
    setSchool(null);
    setAcademicYears([]);
    setActiveYearId("");
    setActiveClass(null);
    setWorkspaceErr(null);
    setHasUnsavedChanges(false);
    setPendingNavAction(null);
    setActivePage("portal_home");
    setShellMode("portal");
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!session || adminMode !== "teacher") return;
    const seq = ++workspaceSeqRef.current;
    setWorkspaceErr(null);
    try {
      const years = await api.listAcademicYears();
      if (seq !== workspaceSeqRef.current) return;
      setAcademicYears(years);
      const chosenYearId =
        activeYearId && years.some((y) => y.id === activeYearId)
          ? activeYearId
          : years.find((y) => y.is_active)?.id ?? years[0]?.id ?? "";
      if (chosenYearId !== activeYearId) {
        autoSelectedYearRef.current = chosenYearId;
        setActiveYearId(chosenYearId);
      }

      const [freshSession, ensuredClass, freshSchool] = await Promise.all([
        api.getCurrentSession(true),
        chosenYearId ? api.ensureActiveClass(chosenYearId) : Promise.resolve(null),
        api.getSchoolProfile().catch(() => null),
      ]);
      if (seq !== workspaceSeqRef.current) return;
      if (!freshSession) {
        clearLocalSessionState();
        return;
      }
      setSession(freshSession);
      setActiveClass(ensuredClass);
      setSchool(freshSchool);
    } catch (e) {
      if (seq !== workspaceSeqRef.current) return;
      setWorkspaceErr(
        e instanceof Error ? e.message : "Gagal memuat data kelas & tahun ajaran aktif."
      );
    }
  }, [session?.user_id, adminMode, activeYearId, clearLocalSessionState]);

  useEffect(() => {
    api
      .getCurrentSession()
      .then((s) => {
        setSession(s);
        const returnPage = consumeReturnPageAfterRefresh();
        if (isAdminPanelRole(s?.role)) {
          const saved = sessionStorage.getItem(ADMIN_MODE_STORAGE_KEY);
          if (saved === "teacher" || saved === "admin") {
            setAdminMode(saved);
            if (
              saved === "teacher" &&
              returnPage === "erapor_live_sync" &&
              hasFeatureAccess(s, "erapor_live_sync")
            ) {
              setActivePage("erapor_live_sync");
              setShellMode("erapor");
            } else if (
              saved === "admin" &&
              returnPage === "admin_maintenance" &&
              isSuperAdminRole(s?.role)
            ) {
              setActivePage("admin_maintenance");
            } else if (saved === "admin") {
              setActivePage("admin_users");
            } else {
              setActivePage("portal_home");
              setShellMode("portal");
            }
          } else {
            setAdminMode(null);
          }
        } else if (s) {
          setAdminMode("teacher");
          if (returnPage === "erapor_live_sync" && hasFeatureAccess(s, "erapor_live_sync")) {
            setActivePage("erapor_live_sync");
            setShellMode("erapor");
          } else {
            setActivePage("portal_home");
            setShellMode("portal");
          }
        }
      })
      .catch(() => {
        setSession(null);
      })
      .finally(() => setCheckingSession(false));
  }, []);

  useEffect(() => {
    if (!hasSupabaseEnv) return;
    const sb = getSupabase();
    const { data } = sb.auth.onAuthStateChange((event, authSession) => {
      if (event === "SIGNED_OUT" || !authSession?.user) {
        if (sessionUserIdRef.current) {
          clearLocalSessionState();
        }
        return;
      }
      if (
        sessionUserIdRef.current &&
        authSession.user.id !== sessionUserIdRef.current
      ) {
        // Pengguna berganti akun di tab lain
        api
          .getCurrentSession(true)
          .then((latest) => {
            if (!latest) {
              clearLocalSessionState();
              return;
            }
            setSession(latest);
            setSchool(null);
            setAcademicYears([]);
            setActiveYearId("");
            setActiveClass(null);
            setHasUnsavedChanges(false);
            setPendingNavAction(null);
            if (isAdminPanelRole(latest.role)) {
              setAdminMode(null);
            } else {
              setAdminMode("teacher");
              setActivePage("portal_home");
              setShellMode("portal");
            }
          })
          .catch(() => {
            // Biarkan sesi diverifikasi ulang pada aksi berikutnya
          });
      }
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, [clearLocalSessionState]);

  useEffect(() => {
    if (!session || adminMode !== "teacher") return;
    if (autoSelectedYearRef.current !== null && autoSelectedYearRef.current === activeYearId) {
      autoSelectedYearRef.current = null;
      return;
    }
    loadWorkspaceData();
  }, [session?.user_id, adminMode, activeYearId, refreshTick, loadWorkspaceData]);

  function handleLoginSuccess(loggedInSession: UserSession) {
    setSession(loggedInSession);
    sessionStorage.removeItem(ADMIN_MODE_STORAGE_KEY);
    if (isAdminPanelRole(loggedInSession.role)) {
      setAdminMode(null);
    } else {
      setAdminMode("teacher");
      setActivePage("portal_home");
      setShellMode("portal");
    }
  }

  const refreshSession = useCallback(async () => {
    try {
      const latest = await api.getCurrentSession(true);
      if (!latest) {
        clearLocalSessionState();
        return;
      }
      setSession(latest);
      if (
        activePage === "erapor_live_sync" &&
        !hasFeatureAccess(latest, "erapor_live_sync")
      ) {
        setActivePage("portal_home");
        setShellMode("portal");
      }
    } catch {
      // Abaikan jika gagal memuat ulang sementara
    }
  }, [activePage, clearLocalSessionState]);

  function handleSelectAdminMode(mode: "teacher" | "admin") {
    setHasUnsavedChanges(false);
    setAdminMode(mode);
    sessionStorage.setItem(ADMIN_MODE_STORAGE_KEY, mode);
    setActivePage(mode === "admin" ? "admin_users" : "portal_home");
    if (mode === "teacher") {
      setShellMode("portal");
      void refreshSession();
    }
  }

  function requestNavigate(nextPage: PageId, targetShell?: AppShellMode) {
    if (
      nextPage === "erapor_live_sync" &&
      !hasFeatureAccess(session, "erapor_live_sync")
    ) {
      return;
    }
    if ((nextPage === "admin_users" || nextPage === "admin_stats") && !isAdminPanelRole(session?.role)) {
      return;
    }
    if (
      (nextPage === "admin_features" ||
        nextPage === "admin_maintenance" ||
        nextPage === "admin_backup") &&
      !isSuperAdminRole(session?.role)
    ) {
      return;
    }
    const resolvedShell = resolveEffectiveShellMode(nextPage, targetShell ?? shellMode);
    if (nextPage === activePage && resolvedShell === shellMode) return;
    if (hasUnsavedChanges) {
      setPendingNavAction({ type: "page", page: nextPage, targetShell: resolvedShell });
      return;
    }
    setActivePage(nextPage);
    setShellMode(resolvedShell);
  }

  function requestYearChange(yearId: string) {
    if (yearId === activeYearId) return;
    if (hasUnsavedChanges) {
      setPendingNavAction({ type: "year", yearId });
      return;
    }
    setActiveClass(null);
    setActiveYearId(yearId);
  }

  function requestSwitchMode(mode: "teacher" | "admin") {
    if (mode === adminMode) return;
    if (hasUnsavedChanges) {
      setPendingNavAction({ type: "mode", mode });
      return;
    }
    handleSelectAdminMode(mode);
  }

  function confirmPendingNavAction() {
    if (!pendingNavAction) return;
    const action = pendingNavAction;
    setPendingNavAction(null);
    setHasUnsavedChanges(false);
    if (action.type === "page") {
      setActivePage(action.page);
      setShellMode(action.targetShell);
    } else if (action.type === "year") {
      setActiveClass(null);
      setActiveYearId(action.yearId);
    } else if (action.type === "mode") {
      handleSelectAdminMode(action.mode);
    }
  }

  async function handleConfirmLogout() {
    setShowLogoutConfirm(false);
    setHasUnsavedChanges(false);
    setPendingNavAction(null);
    try {
      await api.logout();
    } catch {
      // Tetap bersihkan sesi lokal walau koneksi terputus
    } finally {
      sessionStorage.removeItem(ADMIN_MODE_STORAGE_KEY);
      setSession(null);
      setAdminMode(null);
      setSchool(null);
      setAcademicYears([]);
      setActiveYearId("");
      setActiveClass(null);
      setWorkspaceErr(null);
      setActivePage("portal_home");
      setShellMode("portal");
    }
  }

  if (checkingSession) {
    return (
      <LoadingScreen subtitle="Memeriksa sesi akun dan menyiapkan ruang kerja Manajemen Guru Kelas..." />
    );
  }

  if (!session) {
    return <LoginPage onSuccess={handleLoginSuccess} />;
  }

  const previewSearchParams = new URLSearchParams(window.location.search);
  const previewDocId = previewSearchParams.get("preview_doc");
  if (previewDocId) {
    return (
      <Suspense fallback={<LoadingScreen subtitle="Menyiapkan layar pratinjau dokumen..." />}>
        <StandalonePreviewPage
          session={session}
          initialDocId={previewDocId}
          initialYearId={previewSearchParams.get("yearId") ?? undefined}
          initialClassId={previewSearchParams.get("classId") ?? undefined}
          initialStudentId={previewSearchParams.get("studentId") ?? undefined}
          initialSubjectId={previewSearchParams.get("subjectId") ?? undefined}
          initialPaperSize={previewSearchParams.get("paperSize") === "F4" ? "F4" : "A4"}
        />
      </Suspense>
    );
  }

  // Pilihan Role Login Khusus Super Admin & Admin
  if (isAdminPanelRole(session.role) && adminMode === null) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] bg-dot-pattern flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-[0_12px_40px_rgb(15,23,42,0.08)]">
          <div className="bg-gradient-to-r from-[#0F4593] via-[#0E3F82] to-[#0A2F66] px-6 py-4 border-b border-blue-900/50 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/95 shadow-sm flex items-center justify-center shrink-0">
                <img
                  src="/favicon.png"
                  alt="Logo Manajemen Guru Kelas by WanDrone APP"
                  className="w-8 h-8 object-contain shrink-0"
                />
              </div>
              <div>
                <h1 className="font-display font-extrabold text-base sm:text-lg text-white">
                  Selamat Datang, {session.full_name}
                </h1>
                <p className="text-xs text-[#FBBF24] font-semibold">
                  Akun Anda terdeteksi sebagai Administrator &amp; Guru. Pilih mode masuk:
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-100 hover:bg-rose-500 hover:border-rose-500 hover:text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" /> Keluar
            </button>
          </div>

          <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => handleSelectAdminMode("teacher")}
              className="group text-left rounded-2xl border border-slate-200 hover:border-[#0E3F82] bg-white hover:bg-blue-50/40 p-5 transition-all space-y-2.5 shadow-sm"
            >
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0F4593] to-[#0E3F82] text-white flex items-center justify-center shadow-sm">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-sm text-wan-ink">
                  Masuk sebagai Guru
                </h2>
                <p className="text-xs text-wan-slate mt-1 leading-relaxed">
                  Kelola kelas SD Anda: daftar siswa, CP &amp; TP, nilai, dan integrasi E-Daport
                  Dapodik.
                </p>
              </div>
              <div className="text-xs font-bold text-[#0E3F82] pt-1">
                Buka Workspace Guru →
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectAdminMode("admin")}
              className="group text-left rounded-2xl border border-slate-200 hover:border-[#0E3F82] bg-white hover:bg-blue-50/40 p-5 transition-all space-y-2.5 shadow-sm"
            >
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-white flex items-center justify-center shadow-sm">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-sm text-wan-ink">
                  {isSuperAdminRole(session.role) ? "Masuk sebagai Super Admin" : "Masuk sebagai Admin"}
                </h2>
                <p className="text-xs text-wan-slate mt-1 leading-relaxed">
                  {isSuperAdminRole(session.role)
                    ? "Kendali penuh: kelola semua akun & peran, atur rilis fitur, serta Pemeliharaan sistem."
                    : "Kelola akun Guru (Pengguna biasa): cari akun, reset kata sandi, aktif/nonaktifkan, atau hapus."}
                </p>
              </div>
              <div className="text-xs font-bold text-[#0E3F82] pt-1">
                {isSuperAdminRole(session.role) ? "Buka Panel Super Admin →" : "Buka Panel Admin →"}
              </div>
            </button>
          </div>
        </div>

        <ConfirmDialog
          open={showLogoutConfirm}
          title="Keluar dari Aplikasi"
          message="Yakin ingin keluar dari akun Manajemen Guru Kelas by WanDrone APP Anda?"
          confirmLabel="Ya, Keluar"
          tone="warning"
          onConfirm={handleConfirmLogout}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      </div>
    );
  }

  const refresh = () => setRefreshTick((x) => x + 1);
  const currentMode = adminMode ?? "teacher";
  const effectiveShellMode = resolveEffectiveShellMode(activePage, shellMode);
  const activeAcademicYear =
    academicYears.find((y) => y.id === activeYearId) ?? null;
  const syncedActiveClass =
    activeClass && (!activeYearId || activeClass.academic_year_id === activeYearId)
      ? activeClass
      : null;

  return (
    <>
      <Layout
        session={session}
        adminMode={currentMode}
        onSwitchMode={isAdminPanelRole(session.role) ? requestSwitchMode : undefined}
        shellMode={effectiveShellMode}
        onGoHome={() => requestNavigate("portal_home", "portal")}
        activePage={activePage}
        onNavigate={requestNavigate}
        academicYears={academicYears}
        activeYearId={activeYearId}
        onYearChange={requestYearChange}
        activeClass={syncedActiveClass}
        onRequestLogout={() => setShowLogoutConfirm(true)}
      >
        {workspaceErr && (
          <div className="mb-3 no-print">
            <AlertBanner
              tone="error"
              message={workspaceErr}
              onClose={() => setWorkspaceErr(null)}
            />
          </div>
        )}
        <Suspense fallback={<RouteSuspenseFallback />}>
        {activePage === "account_settings" ? (
          <AccountSettingsPage
            session={session}
            onSessionRefresh={refreshSession}
            onAccountClosed={clearLocalSessionState}
            onDirtyChange={setHasUnsavedChanges}
          />
        ) : currentMode === "admin" && isAdminPanelRole(session.role) ? (
          activePage === "admin_stats" ? (
            <AdminStatsPage session={session} />
          ) : activePage === "admin_features" && isSuperAdminRole(session.role) ? (
            <AdminFeaturesPage session={session} onSessionRefresh={refreshSession} />
          ) : activePage === "admin_maintenance" && isSuperAdminRole(session.role) ? (
            <AdminMaintenancePage />
          ) : activePage === "admin_backup" && isSuperAdminRole(session.role) ? (
            <AdminBackupPage />
          ) : (
            <AdminUsersPage session={session} onSessionRefresh={refreshSession} />
          )
        ) : (
          <>
            {activePage === "portal_home" && (
              <PortalHomePage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "calendar" && (
              <CalendarSettingsPage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "daily_attendance" && (
              <DailyAttendancePage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onDirtyChange={setHasUnsavedChanges}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "atp" && (
              <AtpPage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "prota_promes" && (
              <ProtaPromesPage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "perangkat_ajar" && (
              <PerangkatAjarPage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "schedule" && (
              <SchedulePage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "teaching_journal" && (
              <TeachingJournalPage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "student_notes" && (
              <StudentNotesPage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "class_admin" && (
              <ClassAdminPage
                session={session}
                school={school}
                activeYear={activeAcademicYear}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "dashboard" && (
              <DashboardPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "school" && (
              <SchoolAndClassPage
                session={session}
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                onRefresh={refresh}
                onNavigate={requestNavigate}
                onDirtyChange={setHasUnsavedChanges}
              />
            )}
            {activePage === "academic_years" && (
              <AcademicYearsPage
                activeClass={syncedActiveClass}
                onRefresh={refresh}
                onDirtyChange={setHasUnsavedChanges}
                onActivatedYear={(id) => {
                  setActiveClass(null);
                  if (id === activeYearId) {
                    refresh();
                  } else {
                    setActiveYearId(id);
                  }
                }}
              />
            )}
            {activePage === "students" && (
              <StudentsPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                school={school}
                session={session}
                onNavigate={requestNavigate}
                onRefresh={refresh}
              />
            )}
            {activePage === "subjects" && (
              <SubjectsPage
                activeYear={activeAcademicYear}
                onRefresh={refresh}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "cp_tp" && (
              <CpTpPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                school={school}
                session={session}
                onRefresh={refresh}
                onNavigate={requestNavigate}
                onDirtyChange={setHasUnsavedChanges}
              />
            )}
            {activePage === "erapor_live_sync" &&
              hasFeatureAccess(session, "erapor_live_sync") && (
                <EraporLiveSyncPage
                  academicYearId={activeYearId}
                  activeClass={syncedActiveClass}
                  activeYear={activeAcademicYear}
                  teacherFullName={session.full_name}
                  schoolId={session.school_id}
                  userId={session.user_id}
                  onNavigate={requestNavigate}
                  onRefresh={refresh}
                  onDirtyChange={setHasUnsavedChanges}
                />
              )}
            {activePage === "erapor_export" && (
              <EraporExportPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                onNavigate={requestNavigate}
                onDirtyChange={setHasUnsavedChanges}
              />
            )}
            {activePage === "input_nilai" && (
              <InputNilaiPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                school={school}
                session={session}
                onNavigate={requestNavigate}
                onRefresh={refresh}
                onDirtyChange={setHasUnsavedChanges}
              />
            )}
            {activePage === "kokurikuler" && (
              <KokurikulerPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                school={school}
                session={session}
                onNavigate={requestNavigate}
                onRefresh={refresh}
                onDirtyChange={setHasUnsavedChanges}
              />
            )}
            {activePage === "ekstrakurikuler" && (
              <EkstrakurikulerPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                school={school}
                session={session}
                onNavigate={requestNavigate}
                onRefresh={refresh}
                onDirtyChange={setHasUnsavedChanges}
              />
            )}
            {activePage === "kehadiran" && (
              <KehadiranNotesPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                school={school}
                session={session}
                onNavigate={requestNavigate}
                onRefresh={refresh}
                onDirtyChange={setHasUnsavedChanges}
              />
            )}
            {activePage === "rapor_semester" && (
              <RaporViewPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                onNavigate={requestNavigate}
                onRefresh={refresh}
              />
            )}
            {activePage === "rekap_nilai" && (
              <RekapNilaiPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                session={session}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "buku_induk" && (
              <BukuIndukPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                onNavigate={requestNavigate}
              />
            )}
            {activePage === "pusat_download" && (
              <PusatDownloadPage
                academicYearId={activeYearId}
                activeClass={syncedActiveClass}
                activeYear={activeAcademicYear}
                session={session}
                onNavigate={requestNavigate}
              />
            )}
          </>
        )}
        </Suspense>
      </Layout>

      <ConfirmDialog
        open={pendingNavAction !== null}
        title="Perubahan Belum Disimpan"
        message="Anda memiliki perubahan pada halaman ini yang belum disimpan. Jika berpindah sekarang, perubahan yang belum disimpan akan hilang."
        confirmLabel="Buang Perubahan & Pindah"
        cancelLabel="Tetap di Halaman Ini"
        tone="warning"
        onConfirm={confirmPendingNavAction}
        onCancel={() => setPendingNavAction(null)}
      />

      <ConfirmDialog
        open={showLogoutConfirm}
        title="Keluar dari Aplikasi"
        message="Yakin ingin keluar dari akun Manajemen Guru Kelas by WanDrone APP Anda? Pastikan seluruh perubahan yang belum tersimpan telah disimpan."
        confirmLabel="Ya, Keluar"
        tone="warning"
        onConfirm={handleConfirmLogout}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </>
  );
}
export default App;
