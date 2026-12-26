export type PageId =
  | "portal_home"
  | "calendar"
  | "daily_attendance"
  | "atp"
  | "prota_promes"
  | "perangkat_ajar"
  | "schedule"
  | "teaching_journal"
  | "student_notes"
  | "class_admin"
  | "dashboard"
  | "school"
  | "academic_years"
  | "students"
  | "subjects"
  | "cp_tp"
  | "input_nilai"
  | "kokurikuler"
  | "ekstrakurikuler"
  | "kehadiran"
  | "rapor_semester"
  | "buku_induk"
  | "rekap_nilai"
  | "pusat_download"
  | "erapor_live_sync"
  | "erapor_export"
  | "account_settings"
  | "admin_stats"
  | "admin_users"
  | "admin_features"
  | "admin_maintenance"
  | "admin_backup";

export type AppShellMode = "portal" | "erapor";

export type PeriodType = "AKHIR_SEMESTER";

export type FeatureKey = "erapor_live_sync";

export type AccountRole = "super_admin" | "admin" | "user";

export interface UserSession {
  user_id: string;
  username?: string | null;
  email: string;
  full_name: string;
  nip?: string | null;
  role: AccountRole | string;
  school_id: string;
  school_name: string;
  education_level_code: string;
  enabled_features?: Record<string, boolean>;
}

export interface SelfAccountProfile {
  id: string;
  username?: string | null;
  email: string;
  display_email: string;
  is_synthetic_email: boolean;
  phone?: string | null;
  full_name: string;
  role: AccountRole | string;
  is_active: boolean;
  is_protected: boolean;
  last_login_at?: string | null;
  created_at: string;
}

export type ReportPlaceMode = "village" | "district" | "city";

export interface School {
  id: string;
  npsn?: string | null;
  nss?: string | null;
  name: string;
  education_level_code: string;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  address: string;
  village?: string | null;
  district?: string | null;
  city: string;
  province: string;
  postal_code?: string | null;
  logo_url?: string | null;
  principal_name?: string | null;
  principal_nip?: string | null;
  report_place_mode?: ReportPlaceMode | null;
  school_days_per_week?: 5 | 6 | null;
  /** Override tempat khusus untuk arsip/snapshot rapor yang sudah dibekukan (in-memory). */
  report_place_override?: string | null;
  is_active: boolean;
}

export interface AcademicYear {
  id: string;
  school_id: string;
  year_label: string;
  semester: number;
  start_date?: string | null;
  end_date?: string | null;
  midterm_report_date?: string | null;
  final_report_date?: string | null;
  is_active: boolean;
  is_midterm_locked: boolean;
  is_final_locked: boolean;
}

export interface EducationLevel {
  code: string;
  name: string;
  min_grade: number;
  max_grade: number;
  ministry: string;
}

export interface GradeLevel {
  id: number;
  education_level_code: string;
  phase_code: string;
  grade_number: number;
  label: string;
}

export interface Subject {
  id: string;
  school_id: string;
  code: string;
  dapodik_code?: string | null;
  name: string;
  short_name?: string | null;
  subject_group: string;
  education_level_code: string;
  sort_order: number;
  is_active: boolean;
}

export interface CapaianPembelajaran {
  id: string;
  regulation_version_id: string;
  regulation_code?: string | null;
  regulation_title?: string | null;
  education_level_code: string;
  phase_code: string;
  subject_code: string;
  subject_name: string;
  element_name: string;
  cp_code: string;
  description: string;
  sort_order: number;
  school_id?: string | null;
  is_custom?: boolean;
}

export interface TujuanPembelajaran {
  id: string;
  school_id: string;
  academic_year_id: string;
  subject_id: string;
  subject_name?: string | null;
  grade_level_id: number;
  grade_label?: string | null;
  cp_id?: string | null;
  cp_code?: string | null;
  cp_element?: string | null;
  cp_description?: string | null;
  tp_code: string;
  description: string;
  target_semester: number;
  is_active: boolean;
  atp_order?: number | null;
  material_scope?: string | null;
  jp_allocation?: number | null;
  planned_month?: number | null;
  planned_week?: number | null;
  taxonomy_level?: string | null;
  kktp_criteria?: string | null;
  status?: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | null;
}

export interface GeneratedTpItem {
  tp_code: string;
  grade_level_id: number;
  grade_label: string;
  target_semester: number;
  competency: string;
  taxonomy_level: string;
  material_scope: string;
  description: string;
  char_count: number;
}

export interface GeneratedTpPreview {
  source_cp_code?: string | null;
  source_element?: string | null;
  source_text: string;
  items: GeneratedTpItem[];
}

export interface ClassGroup {
  id: string;
  school_id: string;
  academic_year_id: string;
  grade_level_id: number;
  grade_label?: string | null;
  phase_code?: string | null;
  name: string;
  homeroom_teacher_id?: string | null;
  homeroom_teacher_name?: string | null;
  homeroom_teacher_nip?: string | null;
  capacity: number;
  student_count: number;
}

export interface Student {
  id: string;
  school_id: string;
  nis?: string | null;
  nisn?: string | null;
  nik?: string | null;
  full_name: string;
  gender: "L" | "P";
  birth_place?: string | null;
  birth_date?: string | null;
  religion?: string | null;
  address?: string | null;
  father_name?: string | null;
  mother_name?: string | null;
  guardian_phone?: string | null;
  status: string;
  enrollment_id?: string | null;
  class_group_id?: string | null;
  class_name?: string | null;
  attendance_number?: number | null;
}

export interface ProgressMetric {
  filled: number;
  total: number;
  percent: number;
}

export interface WorkflowStepStatus {
  key: string;
  title: string;
  description: string;
  completed: boolean;
  target_page: PageId;
}

export interface DashboardStats {
  intrakurikuler: ProgressMetric;
  kokurikuler: ProgressMetric;
  ekstrakurikuler: ProgressMetric;
  kehadiran: ProgressMetric;
  student_count: number;
  class_count: number;
  subject_count: number;
  tp_count: number;
  workflow_steps: WorkflowStepStatus[];
}

export interface SubjectGradeRow {
  student_enrollment_id: string;
  attendance_number?: number | null;
  nis?: string | null;
  nisn?: string | null;
  student_name: string;
  summary_id?: string | null;
  final_score?: number | null;
  predicate?: string | null;
  highest_tp_id?: string | null;
  lowest_tp_id?: string | null;
  optimal_tp_ids: string[];
  improvement_tp_ids: string[];
  highest_description?: string | null;
  lowest_description?: string | null;
  auto_description?: string | null;
  final_description?: string | null;
  is_manual_override: boolean;
}

export interface P5Dimension {
  id: string;
  code: string;
  dimension_name: string;
  element_name: string;
  sub_element_name: string;
  phase_code: string;
  target_description: string;
}

export interface P5Project {
  id: string;
  school_id: string;
  academic_year_id: string;
  grade_level_id: number;
  grade_label?: string | null;
  activity_form?: string | null;
  theme_name: string;
  project_title: string;
  description?: string | null;
  target_dimension_ids: string[];
}

export interface P5AssessmentRow {
  student_enrollment_id: string;
  student_name: string;
  nis?: string | null;
  p5_project_id: string;
  p5_dimension_id: string;
  dimension_name: string;
  achievement_level: "Berkembang" | "Cakap" | "Mahir" | "MB" | "SB" | "BSH" | "SAB";
  process_note?: string | null;
  has_saved_record?: boolean;
}

export interface Extracurricular {
  id: string;
  school_id: string;
  name: string;
  coach_user_id?: string | null;
  is_active: boolean;
}

export interface StudentExtracurricularRow {
  id?: string | null;
  student_enrollment_id: string;
  student_name: string;
  nis?: string | null;
  nisn?: string | null;
  extracurricular_id: string;
  extracurricular_name: string;
  predicate: string;
  description?: string | null;
}

export interface AttendanceAndNoteRow {
  student_enrollment_id: string;
  attendance_number?: number | null;
  nis?: string | null;
  student_name: string;
  sick_days: number;
  permission_days: number;
  absent_days: number;
  teacher_note?: string | null;
  promotion_status?: string | null;
  next_grade_label?: string | null;
}

export interface StudentReportCard {
  school: School;
  academic_year: AcademicYear;
  class_name: string;
  grade_label: string;
  phase_code: string;
  homeroom_teacher_name?: string | null;
  homeroom_teacher_nip?: string | null;
  student: Student;
  student_enrollment_id: string;
  period_type: PeriodType;
  subjects: {
    subject_code: string;
    subject_name: string;
    subject_group: string;
    final_score?: number | null;
    predicate?: string | null;
    final_description?: string | null;
  }[];
  p5_assessments: {
    activity_form?: string | null;
    project_title: string;
    theme_name: string;
    dimension_name: string;
    sub_element_name: string;
    achievement_level: string;
    process_note?: string | null;
  }[];
  extracurriculars: {
    name: string;
    predicate: string;
    description?: string | null;
  }[];
  sick_days: number;
  permission_days: number;
  absent_days: number;
  teacher_note?: string | null;
  promotion_status?: string | null;
  next_grade_label?: string | null;
  is_finalized: boolean;
  finalized_at?: string | null;
}

export interface ClassRecapRow {
  student_enrollment_id: string;
  attendance_number?: number | null;
  nis?: string | null;
  nisn?: string | null;
  student_name: string;
  gender?: "L" | "P" | null;
  birth_place?: string | null;
  birth_date?: string | null;
  father_name?: string | null;
  mother_name?: string | null;
  scores: Record<string, number>;
  average_score: number;
  rank: number;
}

export interface BukuIndukSubjectScore {
  subject_code: string;
  subject_name: string;
  final_score?: number | null;
}

export interface BukuIndukRecord {
  school?: School | null;
  student: Student;
  history: {
    year_label: string;
    semester: number;
    grade_label: string;
    class_name: string;
    enrollment_status: string;
    is_finalized: boolean;
    finalized_at?: string | null;
    average_score?: number | null;
    sick_days: number;
    permission_days: number;
    absent_days: number;
    promotion_status?: string | null;
    next_grade_label?: string | null;
    subjects?: BukuIndukSubjectScore[];
  }[];
}

export interface ExcelImportUpdateDetail {
  student_name: string;
  nisn?: string | null;
  action: "added" | "updated" | "enrolled";
  changes: string[];
}

export interface ExcelImportResult {
  total_rows: number;
  success_rows: number;
  failed_rows: number;
  errors: string[];
  added_count?: number;
  updated_count?: number;
  skipped_count?: number;
  updated_details?: ExcelImportUpdateDetail[];
}

export interface AdminUserRecord {
  id: string;
  email: string;
  username?: string | null;
  phone?: string | null;
  full_name: string;
  role: AccountRole;
  is_active: boolean;
  school_name: string;
  education_level_code: string;
  enabled_features: Record<string, boolean>;
  last_login_at?: string | null;
  created_at: string;
}

export interface AdminTrafficDay {
  date: string;
  visits: number;
  unique_visitors: number;
  page_views: number;
  active_users: number;
  auth_visits: number;
  guest_visits: number;
  new_signups: number;
}

export interface AdminBreakdownItem {
  label: string;
  count: number;
}

export interface AdminTopPageItem {
  page_id: string;
  views: number;
  auth_views: number;
  anon_views: number;
}

export interface AdminActiveUserItem {
  id: string;
  full_name: string;
  username?: string | null;
  email: string;
  role: AccountRole | string;
  is_active: boolean;
  school_name: string;
  last_login_at?: string | null;
  last_seen_at?: string | null;
  last_activity_at?: string | null;
  period_visits: number;
  period_page_views: number;
}

export interface AdminRecentSignupItem {
  id: string;
  full_name: string;
  username?: string | null;
  email: string;
  role: AccountRole | string;
  is_active: boolean;
  school_name: string;
  created_at: string;
}

export interface AdminUsageStats {
  generated_at: string;
  visitor_tracking_ready: boolean;
  visitor_tracking_error?: string | null;
  edge_function_outdated?: boolean;
  period_days: number;
  visitors: {
    online_visitors_15m: number;
    online_users_15m: number;
    today_visits: number;
    today_unique_visitors: number;
    today_page_views: number;
    period_visits: number;
    period_unique_visitors: number;
    period_new_visitors: number;
    period_returning_visitors: number;
    period_page_views: number;
    period_auth_sessions: number;
    period_guest_sessions: number;
    total_visits_all_time: number;
    total_unique_visitors_all_time: number;
    total_page_views_all_time: number;
    daily_traffic: AdminTrafficDay[];
    device_breakdown: AdminBreakdownItem[];
    browser_breakdown: AdminBreakdownItem[];
    os_breakdown: AdminBreakdownItem[];
    referrer_breakdown: AdminBreakdownItem[];
    top_pages: AdminTopPageItem[];
  };
  users_summary: {
    total_accounts: number;
    active_accounts: number;
    inactive_accounts: number;
    guru_count: number;
    admin_count: number;
    super_admin_count: number;
    new_today: number;
    new_7d: number;
    new_30d: number;
    logged_in_today: number;
    logged_in_7d: number;
    logged_in_30d: number;
    never_logged_in: number;
    live_sync_enabled_count: number;
  };
  platform_usage: {
    total_schools: number;
    total_students: number;
    total_enrollments: number;
    total_assessments: number;
    total_summaries: number;
    total_snapshots: number;
    finalized_snapshots: number;
  };
  recent_active_users: AdminActiveUserItem[];
  recent_signups: AdminRecentSignupItem[];
}

export type CalculationMode = "AVERAGE_SUMATIF" | "WEIGHTED_COMPONENTS";

export type GradeRoundingMode = "ROUND" | "CEIL" | "FLOOR";

export type AssessmentCategory = "FORMATIF" | "SUMATIF_TP" | "STS" | "SAS";

export interface GradeWeightConfig {
  id?: string | null;
  school_id?: string;
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  calculation_mode: CalculationMode;
  weight_slm: number;
  weight_sts: number;
  weight_sas: number;
  kktp_threshold: number;
  kktp_high_threshold: number;
  require_min_one_r: boolean;
  rounding_mode: GradeRoundingMode;
}

export interface AssessmentColumn {
  id: string;
  school_id: string;
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  tp_id?: string | null;
  tp_code?: string | null;
  tp_description?: string | null;
  category: AssessmentCategory;
  title: string;
  assessment_date?: string | null;
  sort_order: number;
}

export interface GradebookStudentRow {
  student_enrollment_id: string;
  attendance_number?: number | null;
  nis?: string | null;
  nisn?: string | null;
  student_name: string;
  scores: Record<string, number | null>;
}

export interface GradebookData {
  config: GradeWeightConfig;
  assessments: AssessmentColumn[];
  rows: GradebookStudentRow[];
  tps: TujuanPembelajaran[];
}

export interface ComputedGradeSummary {
  finalScore: number | null;
  predicate: string | null;
  optimalTpIds: string[];
  neutralTpIds: string[];
  improvementTpIds: string[];
  missingSumatifCount: number;
  slmAverage: number | null;
  stsAverage: number | null;
  sasAverage: number | null;
}

export interface TpImportPreviewRow {
  rowKey: string;
  tingkat?: number;
  fase?: string;
  semester: 1 | 2;
  description: string;
  isDuplicate: boolean;
  tpCode: string;
}

export interface TpImportPreviewData {
  fileName: string;
  rows: TpImportPreviewRow[];
  existingCount: number;
}

export interface GradeImportPreviewRow {
  rowKey: string;
  rowIndex: number;
  attendanceNumber?: number | null;
  studentEnrollmentId: string | null;
  studentName: string;
  nis?: string | null;
  nisn?: string | null;
  currentScore: number | null;
  incomingScore: number | null;
  currentDescription: string | null;
  incomingDescription: string | null;
  highestTpId?: string | null;
  lowestTpId?: string | null;
  optimalTpIds: string[];
  improvementTpIds: string[];
  highestDescription?: string | null;
  lowestDescription?: string | null;
  isManualOverride: boolean;
  tpSummaryLabel?: string;
  status: "new" | "changed" | "same" | "error";
  errorReason?: string;
}

export interface GradeImportPreviewData {
  fileName: string;
  sourceFormat: "erapor_nilai" | "template_wandrone";
  subjectName: string;
  rows: GradeImportPreviewRow[];
}

export interface GradebookImportScoreDiff {
  assessmentId: string;
  title: string;
  oldScore: number | null;
  newScore: number | null;
  changed: boolean;
}

export interface GradebookImportPreviewRow {
  rowKey: string;
  rowIndex: number;
  attendanceNumber?: number | null;
  studentEnrollmentId: string | null;
  studentName: string;
  nisn?: string | null;
  scores: GradebookImportScoreDiff[];
  changedCount: number;
  status: "new" | "changed" | "same" | "error";
  errorReason?: string;
}

export interface GradebookImportPreviewData {
  fileName: string;
  matchedColumns: { id: string; title: string; category: AssessmentCategory }[];
  rows: GradebookImportPreviewRow[];
}

// ============================================================================
// Portal Pembelajaran Terpadu SD — Fase 1 (Kalender Pendidikan & Absensi Harian)
// ============================================================================

export type CalendarEventType =
  | "LIBUR_NASIONAL"
  | "LIBUR_SEMESTER"
  | "CUTI_BERSAMA"
  | "UJIAN_ASESMEN"
  | "PEMBAGIAN_RAPOR"
  | "KEGIATAN_SEKOLAH"
  | "HARI_EFEKTIF_KHUSUS";

export interface AcademicCalendarEvent {
  id: string;
  school_id: string;
  academic_year_id: string;
  event_date: string; // YYYY-MM-DD
  end_date?: string | null; // YYYY-MM-DD (inclusive if range)
  title: string;
  event_type: CalendarEventType;
  is_effective_day: boolean;
  notes?: string | null;
  created_by_user_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AcademicCalendarEventInput {
  id?: string;
  academic_year_id: string;
  event_date: string;
  end_date?: string | null;
  title: string;
  event_type: CalendarEventType;
  is_effective_day: boolean;
  notes?: string | null;
}

export type DailyAttendanceStatus = "H" | "S" | "I" | "A" | "T";

export interface DailyAttendanceEntry {
  id?: string;
  school_id?: string;
  academic_year_id: string;
  class_group_id: string;
  student_enrollment_id: string;
  attendance_date: string; // YYYY-MM-DD
  status: DailyAttendanceStatus;
  note?: string | null;
  recorded_by_user_id?: string | null;
  updated_at?: string;
}

export interface DailyAttendanceStudentRow {
  student_enrollment_id: string;
  attendance_number?: number | null;
  nis?: string | null;
  nisn?: string | null;
  student_name: string;
  status: DailyAttendanceStatus;
  note: string;
  has_saved_record: boolean;
}

export interface MonthlyAttendanceStudentRecap {
  student_enrollment_id: string;
  attendance_number?: number | null;
  nis?: string | null;
  nisn?: string | null;
  student_name: string;
  days: Record<number, DailyAttendanceStatus | null>; // 1..31 -> status or null
  total_h: number;
  total_s: number;
  total_i: number;
  total_a: number;
  total_t: number;
  effective_recorded_days: number;
  attendance_percent: number | null;
}

export interface AttendanceSyncDiffRow {
  student_enrollment_id: string;
  attendance_number?: number | null;
  nis?: string | null;
  student_name: string;
  daily_h: number;
  daily_t: number;
  daily_s: number;
  daily_i: number;
  daily_a: number;
  current_s: number;
  current_i: number;
  current_a: number;
  has_diff: boolean;
  recorded_days_count: number;
}

export interface PortalSchemaStatus {
  ready: boolean;
  missingTables: string[];
  warningMessage: string | null;
}

export interface PortalHomeSummary {
  schemaStatus: PortalSchemaStatus;
  studentCount: number;
  subjectCount: number;
  tpCount: number;
  atpCount?: number;
  scheduleCount?: number;
  journalCount?: number;
  anecdoteCount?: number;
  effectiveDaysCount: number;
  effectiveWeeksCount: number;
  calendarEventsCount: number;
  todayCalendarStatus?: {
    isEffective: boolean;
    isHoliday: boolean;
    isWeekend: boolean;
    holidayTitle: string | null;
  };
  todayAttendanceCounts: {
    H: number;
    S: number;
    I: number;
    A: number;
    T: number;
    totalStudents: number;
    recordedCount: number;
    percent: number | null;
  };
  gradingProgress: {
    intrakurikulerPercent: number;
    kokurikulerPercent: number;
    ekstrakurikulerPercent: number;
    kehadiranPercent: number;
  };
}

export interface CalendarImportPreviewRow {
  rowKey: string;
  rowNumber: number;
  eventDate: string;
  endDate: string | null;
  title: string;
  eventType: CalendarEventType;
  isEffectiveDay: boolean;
  notes: string;
  status: "new" | "duplicate" | "error";
  errorReason?: string;
}

export interface CalendarImportPreviewData {
  fileName: string;
  rows: CalendarImportPreviewRow[];
}

// ============================================================================
// Portal Pembelajaran Terpadu SD — Fase 2 (ATP, Prota & Promes)
// ============================================================================

export type AtpStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED";

export type AtpSourceType = "pedoman" | "developer" | "manual";

export interface AtpTpItem extends TujuanPembelajaran {
  atp_id?: string | null;
  atp_code?: string | null;
  source_type?: AtpSourceType | null;
  atp_order: number;
  material_scope?: string | null;
  jp_allocation?: number | null;
  planned_month?: number | null;
  planned_week?: number | null;
  taxonomy_level?: string | null;
  kktp_criteria?: string | null;
  custom_rubric_json?: {
    baruBerkembang: string;
    layak: string;
    cakap: string;
    mahir: string;
    dimensions?: string[];
  } | null;
  status: AtpStatus;
}

export interface AtpUpdateInput {
  id: string;
  atp_id?: string | null;
  atp_code?: string | null;
  source_type?: AtpSourceType | null;
  atp_order?: number;
  material_scope?: string | null;
  jp_allocation?: number | null;
  planned_month?: number | null;
  planned_week?: number | null;
  taxonomy_level?: string | null;
  kktp_criteria?: string | null;
  status?: AtpStatus;
}

export interface AtpImportPreviewRow {
  rowKey: string;
  rowNumber: number;
  tpCode: string;
  targetTpId: string | null;
  tpDescription: string | null;
  atpOrder: number;
  materialScope: string | null;
  jpAllocation: number | null;
  plannedMonth: number | null;
  plannedWeek: number | null;
  taxonomyLevel: string | null;
  kktpCriteria: string | null;
  status: AtpStatus;
  matchStatus: "update" | "missing_tp" | "error";
  errorReason?: string;
}

export interface AtpImportPreviewData {
  fileName: string;
  subjectName: string;
  rows: AtpImportPreviewRow[];
}

export interface ProtaPromesSummary {
  totalTp: number;
  mappedTp: number;
  totalJp: number;
  completedJp: number;
  inProgressJp: number;
  plannedJp: number;
  monthlyJp: Record<number, number>;
}

// ============================================================================
// Portal Pembelajaran Terpadu SD — Fase 3 (Jadwal, Jurnal & Catatan Siswa)
// ============================================================================

export interface LessonScheduleItem {
  id: string;
  school_id: string;
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  subject_name?: string | null;
  day_of_week: number; // 1=Senin .. 6=Sabtu
  lesson_slot: number;
  start_time?: string | null;
  end_time?: string | null;
  jp_count: number;
  slot_kind?: "PELAJARAN" | "UPACARA" | "ISTIRAHAT" | "PEMBIASAAN" | "KOKURIKULER";
  notes?: string | null;
}

export interface LessonScheduleInput {
  id?: string;
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  day_of_week: number;
  lesson_slot: number;
  start_time?: string | null;
  end_time?: string | null;
  jp_count: number;
  slot_kind?: "PELAJARAN" | "UPACARA" | "ISTIRAHAT" | "PEMBIASAAN" | "KOKURIKULER";
  notes?: string | null;
}

export interface JournalAttendanceSnapshot {
  H: number;
  S: number;
  I: number;
  A: number;
  T: number;
}

export interface TeachingJournalItem {
  id: string;
  school_id: string;
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  subject_name?: string | null;
  tp_id?: string | null;
  tp_code?: string | null;
  journal_date: string;
  lesson_hours?: string | null;
  topic: string;
  activities_summary?: string | null;
  learning_media?: string | null;
  reflection?: string | null;
  follow_up?: string | null;
  attendance_snapshot?: JournalAttendanceSnapshot | null;
  created_at?: string;
}

export interface TeachingJournalInput {
  id?: string;
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  tp_id?: string | null;
  journal_date: string;
  lesson_hours?: string | null;
  topic: string;
  activities_summary?: string | null;
  learning_media?: string | null;
  reflection?: string | null;
  follow_up?: string | null;
  attendance_snapshot?: JournalAttendanceSnapshot | null;
}

export type AnecdoteCategory =
  | "AKADEMIK"
  | "SIKAP"
  | "PRESTASI"
  | "PEMBINAAN"
  | "KESEHATAN"
  | "KOMUNIKASI_ORTU";

export type AnecdoteSentiment = "POSITIF" | "NETRAL" | "PERLU_PENDAMPINGAN";

export interface StudentAnecdoteNote {
  id: string;
  school_id: string;
  academic_year_id: string;
  class_group_id: string;
  student_enrollment_id: string;
  student_name?: string | null;
  attendance_number?: number | null;
  note_date: string;
  category: AnecdoteCategory;
  sentiment: AnecdoteSentiment;
  content: string;
  follow_up?: string | null;
  created_at?: string;
}

export interface StudentAnecdoteInput {
  id?: string;
  academic_year_id: string;
  class_group_id: string;
  student_enrollment_id: string;
  note_date: string;
  category: AnecdoteCategory;
  sentiment: AnecdoteSentiment;
  content: string;
  follow_up?: string | null;
}

