import type {
  AcademicCalendarEvent,
  AtpTpItem,
  LessonScheduleItem,
  PortalSchemaStatus,
} from "../types";
import { isMissingPortalSchemaError } from "./learningPortalApi";
import { getSupabase } from "./supabaseClient";
import { webApi } from "./webApi";

export type ClassroomAdminRecordType =
  | "STRUKTUR"
  | "PIKET"
  | "DENAH"
  | "INVENTARIS"
  | "ORANG_TUA";

export interface CustomRubricPayload {
  baruBerkembang: string;
  layak: string;
  cakap: string;
  mahir: string;
  dimensions?: string[];
}

export interface RemedialEnrichmentRecord {
  id?: string;
  school_id?: string;
  academic_year_id: string;
  class_group_id: string;
  subject_id: string;
  student_enrollment_id: string;
  program_type: "REMEDIAL" | "PENGAYAAN";
  original_score?: number | null;
  follow_up_score?: number | null;
  activity_note?: string | null;
  activity_date?: string | null;
}

function getLocalClassroomKey(
  schoolId: string,
  yearId: string,
  classId: string,
  recordType: ClassroomAdminRecordType
): string {
  return `gw:class_admin:${schoolId}:${yearId}:${classId}:${recordType}`;
}

function getLocalRubricKey(tpId: string): string {
  return `gw:custom_rubric:${tpId}`;
}

function getLocalRemedialKey(schoolId: string, yearId: string, subjectId: string): string {
  return `gw:remedial:${schoolId}:${yearId}:${subjectId}`;
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === "undefined" || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage limits
  }
}

/**
 * #1 Persist school_days_per_week to Supabase schools table when migration 028 is applied.
 */
export async function saveSchoolDaysPerWeekRemote(
  schoolId: string,
  days: 5 | 6
): Promise<{ syncedRemote: boolean }> {
  const supabase = getSupabase();
  if (!supabase || !schoolId) return { syncedRemote: false };
  try {
    const { error } = await supabase
      .from("schools")
      .update({ school_days_per_week: days })
      .eq("id", schoolId);
    if (error) return { syncedRemote: false };
    return { syncedRemote: true };
  } catch {
    return { syncedRemote: false };
  }
}

export async function fetchSchoolDaysPerWeekRemote(
  schoolId: string
): Promise<5 | 6 | null> {
  const supabase = getSupabase();
  if (!supabase || !schoolId) return null;
  try {
    const { data, error } = await supabase
      .from("schools")
      .select("school_days_per_week")
      .eq("id", schoolId)
      .maybeSingle();
    if (error || !data) return null;
    const val = Number((data as { school_days_per_week?: number }).school_days_per_week);
    return val === 6 ? 6 : val === 5 ? 5 : null;
  } catch {
    return null;
  }
}

/**
 * #15 Load/save custom KKTP rubric JSON per TP (Supabase first, localStorage fallback).
 */
export function getLocalCustomRubric(tpId?: string | null): CustomRubricPayload | null {
  if (!tpId) return null;
  return readLocalJson<CustomRubricPayload | null>(getLocalRubricKey(tpId), null);
}

export async function saveCustomTpRubric(
  tpId: string,
  payload: CustomRubricPayload | null
): Promise<{ syncedRemote: boolean; message?: string }> {
  writeLocalJson(getLocalRubricKey(tpId), payload);
  const supabase = getSupabase();
  if (!supabase || !tpId) return { syncedRemote: false };
  try {
    const { error } = await supabase
      .from("tujuan_pembelajaran")
      .update({ custom_rubric_json: payload })
      .eq("id", tpId);
    if (error) {
      if (isMissingPortalSchemaError(error) || String(error.message || "").includes("custom_rubric_json")) {
        return {
          syncedRemote: false,
          message: "Tersimpan di perangkat ini (kolom database 028 belum diterapkan).",
        };
      }
      return { syncedRemote: false, message: error.message };
    }
    return { syncedRemote: true };
  } catch {
    return { syncedRemote: false };
  }
}

/**
 * #8 Classroom Admin records (Struktur, Piket, Denah, Inventaris, Penghubung Ortu).
 */
export async function loadClassroomAdminRecord<T>(params: {
  schoolId: string;
  academicYearId: string;
  classGroupId: string;
  recordType: ClassroomAdminRecordType;
  fallback: T;
}): Promise<{ data: T; schemaStatus: PortalSchemaStatus }> {
  const localKey = getLocalClassroomKey(
    params.schoolId,
    params.academicYearId,
    params.classGroupId,
    params.recordType
  );
  const supabase = getSupabase();
  if (!supabase || !params.schoolId || !params.academicYearId || !params.classGroupId) {
    return {
      data: readLocalJson(localKey, params.fallback),
      schemaStatus: { ready: true, missingTables: [], warningMessage: null },
    };
  }
  try {
    const { data, error } = await supabase
      .from("classroom_admin_records")
      .select("payload_json")
      .eq("school_id", params.schoolId)
      .eq("academic_year_id", params.academicYearId)
      .eq("class_group_id", params.classGroupId)
      .eq("record_type", params.recordType)
      .maybeSingle();

    if (error) {
      if (isMissingPortalSchemaError(error)) {
        return {
          data: readLocalJson(localKey, params.fallback),
          schemaStatus: {
            ready: false,
            missingTables: ["classroom_admin_records"],
            warningMessage:
              "Tabel Administrasi Kelas (migrasi 028) belum diterapkan di database — data sementara disimpan lokal di perangkat ini.",
          },
        };
      }
      throw error;
    }

    if (data && (data as { payload_json?: unknown }).payload_json) {
      const payload = (data as { payload_json: T }).payload_json;
      writeLocalJson(localKey, payload);
      return {
        data: payload,
        schemaStatus: { ready: true, missingTables: [], warningMessage: null },
      };
    }

    return {
      data: readLocalJson(localKey, params.fallback),
      schemaStatus: { ready: true, missingTables: [], warningMessage: null },
    };
  } catch {
    return {
      data: readLocalJson(localKey, params.fallback),
      schemaStatus: { ready: true, missingTables: [], warningMessage: null },
    };
  }
}

export async function saveClassroomAdminRecord<T>(params: {
  schoolId: string;
  academicYearId: string;
  classGroupId: string;
  recordType: ClassroomAdminRecordType;
  payload: T;
}): Promise<{ syncedRemote: boolean; message?: string }> {
  const localKey = getLocalClassroomKey(
    params.schoolId,
    params.academicYearId,
    params.classGroupId,
    params.recordType
  );
  writeLocalJson(localKey, params.payload);
  const supabase = getSupabase();
  if (!supabase || !params.schoolId || !params.academicYearId || !params.classGroupId) {
    return { syncedRemote: false };
  }
  try {
    const session = await webApi.getCurrentSession();
    const { error } = await supabase.from("classroom_admin_records").upsert(
      {
        school_id: params.schoolId,
        academic_year_id: params.academicYearId,
        class_group_id: params.classGroupId,
        record_type: params.recordType,
        payload_json: params.payload,
        updated_by_user_id: session?.user_id ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "school_id,academic_year_id,class_group_id,record_type" }
    );
    if (error) {
      return {
        syncedRemote: false,
        message: "Disimpan lokal (migrasi 028 belum diterapkan di database).",
      };
    }
    return { syncedRemote: true };
  } catch {
    return { syncedRemote: false };
  }
}

/**
 * #5 Remedial & Enrichment records.
 */
export async function loadRemedialRecords(params: {
  schoolId: string;
  academicYearId: string;
  classGroupId: string;
  subjectId: string;
}): Promise<RemedialEnrichmentRecord[]> {
  const localKey = getLocalRemedialKey(params.schoolId, params.academicYearId, params.subjectId);
  const supabase = getSupabase();
  if (!supabase || !params.schoolId || !params.academicYearId || !params.subjectId) {
    return readLocalJson<RemedialEnrichmentRecord[]>(localKey, []);
  }
  try {
    const { data, error } = await supabase
      .from("remedial_enrichment_records")
      .select("*")
      .eq("school_id", params.schoolId)
      .eq("academic_year_id", params.academicYearId)
      .eq("class_group_id", params.classGroupId)
      .eq("subject_id", params.subjectId);
    if (error) return readLocalJson<RemedialEnrichmentRecord[]>(localKey, []);
    const list = (data ?? []) as RemedialEnrichmentRecord[];
    writeLocalJson(localKey, list);
    return list;
  } catch {
    return readLocalJson<RemedialEnrichmentRecord[]>(localKey, []);
  }
}

export async function saveRemedialRecord(
  record: RemedialEnrichmentRecord
): Promise<{ syncedRemote: boolean }> {
  const schoolId = record.school_id ?? "";
  const localKey = getLocalRemedialKey(schoolId, record.academic_year_id, record.subject_id);
  const existing = readLocalJson<RemedialEnrichmentRecord[]>(localKey, []);
  const next = [
    ...existing.filter((r) => r.student_enrollment_id !== record.student_enrollment_id),
    record,
  ];
  writeLocalJson(localKey, next);

  const supabase = getSupabase();
  if (!supabase || !schoolId) return { syncedRemote: false };
  try {
    const session = await webApi.getCurrentSession();
    const { error } = await supabase.from("remedial_enrichment_records").upsert(
      {
        school_id: schoolId,
        academic_year_id: record.academic_year_id,
        class_group_id: record.class_group_id,
        subject_id: record.subject_id,
        student_enrollment_id: record.student_enrollment_id,
        program_type: record.program_type,
        original_score: record.original_score ?? null,
        follow_up_score: record.follow_up_score ?? null,
        activity_note: record.activity_note ?? null,
        activity_date: record.activity_date ?? null,
        updated_by_user_id: session?.user_id ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "school_id,academic_year_id,subject_id,student_enrollment_id" }
    );
    return { syncedRemote: !error };
  } catch {
    return { syncedRemote: false };
  }
}

/**
 * #14 Copy setup (Calendar / Schedule / TP) from a source academic year to target academic year.
 */
export async function copyPortalYearSetup(params: {
  schoolId: string;
  sourceYearId: string;
  targetYearId: string;
  classGroupId: string;
  gradeLevelId?: number | null;
  includeCalendar: boolean;
  includeSchedule: boolean;
  includeTp: boolean;
}): Promise<{ calendarCopied: number; scheduleCopied: number; tpCopied: number; warnings: string[] }> {
  const supabase = getSupabase();
  const warnings: string[] = [];
  let calendarCopied = 0;
  let scheduleCopied = 0;
  let tpCopied = 0;

  if (!supabase || !params.sourceYearId || !params.targetYearId || params.sourceYearId === params.targetYearId) {
    return { calendarCopied, scheduleCopied, tpCopied, warnings: ["Pilih tahun ajaran sumber dan tujuan yang berbeda."] };
  }

  if (params.includeCalendar) {
    try {
      const { data: srcCal } = await supabase
        .from("academic_calendar_events")
        .select("event_date, end_date, title, event_type, is_effective_day, notes")
        .eq("school_id", params.schoolId)
        .eq("academic_year_id", params.sourceYearId);
      const rows = (srcCal ?? []) as Partial<AcademicCalendarEvent>[];
      if (rows.length > 0) {
        const inserts = rows.map((r) => ({
          school_id: params.schoolId,
          academic_year_id: params.targetYearId,
          event_date: r.event_date,
          end_date: r.end_date ?? null,
          title: r.title,
          event_type: r.event_type,
          is_effective_day: r.is_effective_day,
          notes: r.notes ?? null,
        }));
        const { error } = await supabase.from("academic_calendar_events").insert(inserts);
        if (error) warnings.push(`Kalender: ${error.message}`);
        else calendarCopied = inserts.length;
      }
    } catch (e) {
      warnings.push(`Kalender: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (params.includeSchedule && params.classGroupId) {
    try {
      const { data: srcSched } = await supabase
        .from("lesson_schedules")
        .select("day_of_week, lesson_slot, subject_id, start_time, end_time, jp_count, slot_kind, notes")
        .eq("school_id", params.schoolId)
        .eq("academic_year_id", params.sourceYearId)
        .eq("class_group_id", params.classGroupId);
      const rows = (srcSched ?? []) as Partial<LessonScheduleItem>[];
      if (rows.length > 0) {
        const inserts = rows.map((r) => ({
          school_id: params.schoolId,
          academic_year_id: params.targetYearId,
          class_group_id: params.classGroupId,
          day_of_week: r.day_of_week,
          lesson_slot: r.lesson_slot,
          subject_id: r.subject_id,
          start_time: r.start_time ?? null,
          end_time: r.end_time ?? null,
          jp_count: r.jp_count ?? 1,
          slot_kind: r.slot_kind ?? "PELAJARAN",
          notes: r.notes ?? null,
        }));
        const { error } = await supabase.from("lesson_schedules").insert(inserts);
        if (error) warnings.push(`Jadwal: ${error.message}`);
        else scheduleCopied = inserts.length;
      }
    } catch (e) {
      warnings.push(`Jadwal: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  if (params.includeTp) {
    try {
      let tpQuery = supabase
        .from("tujuan_pembelajaran")
        .select("subject_id, grade_level_id, cp_id, tp_code, description, target_semester, atp_order, jp_allocation, material_scope, taxonomy_level, kktp_criteria")
        .eq("school_id", params.schoolId)
        .eq("academic_year_id", params.sourceYearId)
        .eq("is_active", true);
      if (params.gradeLevelId) {
        tpQuery = tpQuery.eq("grade_level_id", params.gradeLevelId);
      }
      const { data: srcTp } = await tpQuery;
      const rows = (srcTp ?? []) as Partial<AtpTpItem>[];
      if (rows.length > 0) {
        const inserts = rows.map((r) => ({
          school_id: params.schoolId,
          academic_year_id: params.targetYearId,
          subject_id: r.subject_id,
          grade_level_id: r.grade_level_id,
          cp_id: r.cp_id ?? null,
          tp_code: r.tp_code,
          description: r.description,
          target_semester: r.target_semester ?? 1,
          is_active: true,
          atp_order: r.atp_order ?? 1,
          jp_allocation: r.jp_allocation ?? null,
          material_scope: r.material_scope ?? null,
          taxonomy_level: r.taxonomy_level ?? null,
          kktp_criteria: r.kktp_criteria ?? null,
          status: "PLANNED",
        }));
        const { error } = await supabase.from("tujuan_pembelajaran").insert(inserts);
        if (error) warnings.push(`TP/ATP: ${error.message}`);
        else tpCopied = inserts.length;
      }
    } catch (e) {
      warnings.push(`TP/ATP: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return { calendarCopied, scheduleCopied, tpCopied, warnings };
}
