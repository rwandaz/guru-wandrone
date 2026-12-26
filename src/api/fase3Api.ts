import type {
  AnecdoteCategory,
  AnecdoteSentiment,
  JournalAttendanceSnapshot,
  LessonScheduleInput,
  LessonScheduleItem,
  PortalSchemaStatus,
  StudentAnecdoteInput,
  StudentAnecdoteNote,
  TeachingJournalInput,
  TeachingJournalItem,
} from "../types";
import { isMissingPortalSchemaError } from "./learningPortalApi";
import { getSupabase } from "./supabaseClient";
import { webApi } from "./webApi";

const FASE3_MISSING_WARNING =
  "Fitur jadwal, jurnal, dan catatan siswa sedang dalam mode baca terbatas sementara. Hubungi administrator sekolah bila kendala berlanjut.";

const FASE3_WRITE_MISSING_ERROR =
  "Penyimpanan jadwal, jurnal, dan catatan siswa sedang belum aktif di server. Silakan coba beberapa saat lagi atau hubungi administrator sekolah.";

export const DAY_LABELS: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
};

export const ANECDOTE_CATEGORY_META: Record<
  AnecdoteCategory,
  { label: string; badgeClass: string }
> = {
  PRESTASI: { label: "Prestasi", badgeClass: "bg-[#CCFBF1] text-[#0F766E] border-[#2DD4BF]" },
  SIKAP: { label: "Sikap", badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  AKADEMIK: { label: "Akademik", badgeClass: "bg-blue-50 text-blue-800 border-blue-300" },
  PEMBINAAN: { label: "Pembinaan", badgeClass: "bg-amber-50 text-amber-900 border-amber-300" },
  KESEHATAN: { label: "Kesehatan", badgeClass: "bg-rose-50 text-rose-800 border-rose-300" },
  KOMUNIKASI_ORTU: {
    label: "Komunikasi Ortu",
    badgeClass: "bg-violet-50 text-violet-800 border-violet-300",
  },
};

export const ANECDOTE_SENTIMENT_LABELS: Record<AnecdoteSentiment, string> = {
  POSITIF: "Positif",
  NETRAL: "Netral",
  PERLU_PENDAMPINGAN: "Perlu Pendampingan",
};

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

async function requireCtx(): Promise<{ schoolId: string; userId: string }> {
  const session = await webApi.getCurrentSession();
  if (!session?.school_id) {
    throw new Error("Sesi sekolah tidak ditemukan. Silakan masuk kembali.");
  }
  return { schoolId: session.school_id, userId: session.user_id };
}

async function assertUnlocked(academicYearId: string, schoolId: string): Promise<void> {
  const sb = getSupabase();
  const { data, error } = await sb
    .from("academic_years")
    .select("is_final_locked")
    .eq("id", academicYearId)
    .eq("school_id", schoolId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data?.is_final_locked) {
    throw new Error(
      "Semester ini sedang terkunci. Buka kunci di menu Tahun Ajaran untuk mengubah data."
    );
  }
}

function readyStatus(): PortalSchemaStatus {
  return { ready: true, missingTables: [], warningMessage: null };
}

function missingStatus(tableName: string): PortalSchemaStatus {
  return { ready: false, missingTables: [tableName], warningMessage: FASE3_MISSING_WARNING };
}

// ============================================================================
// 1. Jadwal Pelajaran
// ============================================================================

export async function listLessonSchedules(
  academicYearId: string,
  classGroupId: string
): Promise<{ items: LessonScheduleItem[]; schemaStatus: PortalSchemaStatus }> {
  if (!academicYearId || !classGroupId) {
    return { items: [], schemaStatus: readyStatus() };
  }
  const { schoolId } = await requireCtx();
  const sb = getSupabase();
  const { data, error } = await sb
    .from("lesson_schedules")
    .select(
      "id, school_id, academic_year_id, class_group_id, subject_id, day_of_week, lesson_slot, start_time, end_time, jp_count, slot_kind, notes, subjects(name)"
    )
    .eq("school_id", schoolId)
    .eq("academic_year_id", academicYearId)
    .eq("class_group_id", classGroupId)
    .order("day_of_week", { ascending: true })
    .order("lesson_slot", { ascending: true });

  if (error) {
    if (isMissingPortalSchemaError(error)) {
      return { items: [], schemaStatus: missingStatus("lesson_schedules") };
    }
    throw new Error(error.message);
  }

  const items: LessonScheduleItem[] = (data ?? []).map((r: Record<string, unknown>) => {
    const sub = unwrapOne(r.subjects as { name?: string } | { name?: string }[] | null);
    return {
      id: String(r.id),
      school_id: String(r.school_id),
      academic_year_id: String(r.academic_year_id),
      class_group_id: String(r.class_group_id),
      subject_id: String(r.subject_id),
      subject_name: sub?.name ?? null,
      day_of_week: Number(r.day_of_week),
      lesson_slot: Number(r.lesson_slot),
      start_time: r.start_time ? String(r.start_time) : null,
      end_time: r.end_time ? String(r.end_time) : null,
      jp_count: Number(r.jp_count ?? 1),
      slot_kind: (r.slot_kind as LessonScheduleItem["slot_kind"]) || "PELAJARAN",
      notes: r.notes ? String(r.notes) : null,
    };
  });

  return { items, schemaStatus: readyStatus() };
}

export async function upsertLessonSchedule(input: LessonScheduleInput): Promise<void> {
  const { schoolId, userId } = await requireCtx();
  await assertUnlocked(input.academic_year_id, schoolId);
  const sb = getSupabase();

  const payload = {
    school_id: schoolId,
    academic_year_id: input.academic_year_id,
    class_group_id: input.class_group_id,
    subject_id: input.subject_id,
    day_of_week: Math.max(1, Math.min(6, Math.round(input.day_of_week))),
    lesson_slot: Math.max(1, Math.min(12, Math.round(input.lesson_slot))),
    start_time: input.start_time?.trim() || null,
    end_time: input.end_time?.trim() || null,
    jp_count: Math.max(1, Math.min(8, Math.round(input.jp_count || 1))),
    slot_kind: input.slot_kind ?? "PELAJARAN",
    notes: input.notes?.trim() || null,
    created_by_user_id: userId,
    updated_at: new Date().toISOString(),
  };

  const { error } = input.id
    ? await sb
        .from("lesson_schedules")
        .update(payload)
        .eq("id", input.id)
        .eq("school_id", schoolId)
    : await sb.from("lesson_schedules").upsert(payload, {
        onConflict: "class_group_id,day_of_week,lesson_slot",
      });

  if (error) {
    if (isMissingPortalSchemaError(error)) throw new Error(FASE3_WRITE_MISSING_ERROR);
    throw new Error(error.message);
  }
}

export async function deleteLessonSchedule(
  academicYearId: string,
  id: string,
  classGroupId?: string | null
): Promise<void> {
  const { schoolId } = await requireCtx();
  await assertUnlocked(academicYearId, schoolId);
  const sb = getSupabase();
  let q = sb
    .from("lesson_schedules")
    .delete()
    .eq("id", id)
    .eq("school_id", schoolId);
  if (classGroupId) q = q.eq("class_group_id", classGroupId);
  const { error } = await q;
  if (error) {
    if (isMissingPortalSchemaError(error)) throw new Error(FASE3_WRITE_MISSING_ERROR);
    throw new Error(error.message);
  }
}

// ============================================================================
// 2. Jurnal Mengajar Harian
// ============================================================================

export async function listTeachingJournals(
  academicYearId: string,
  classGroupId: string
): Promise<{ items: TeachingJournalItem[]; schemaStatus: PortalSchemaStatus }> {
  if (!academicYearId || !classGroupId) {
    return { items: [], schemaStatus: readyStatus() };
  }
  const { schoolId } = await requireCtx();
  const sb = getSupabase();
  const { data, error } = await sb
    .from("teaching_journals")
    .select(
      "id, school_id, academic_year_id, class_group_id, subject_id, tp_id, journal_date, lesson_hours, topic, activities_summary, learning_media, reflection, follow_up, attendance_snapshot, created_at, subjects(name), tujuan_pembelajaran(tp_code)"
    )
    .eq("school_id", schoolId)
    .eq("academic_year_id", academicYearId)
    .eq("class_group_id", classGroupId)
    .order("journal_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingPortalSchemaError(error)) {
      return { items: [], schemaStatus: missingStatus("teaching_journals") };
    }
    throw new Error(error.message);
  }

  const items: TeachingJournalItem[] = (data ?? []).map((r: Record<string, unknown>) => {
    const sub = unwrapOne(r.subjects as { name?: string } | { name?: string }[] | null);
    const tp = unwrapOne(
      r.tujuan_pembelajaran as { tp_code?: string } | { tp_code?: string }[] | null
    );
    return {
      id: String(r.id),
      school_id: String(r.school_id),
      academic_year_id: String(r.academic_year_id),
      class_group_id: String(r.class_group_id),
      subject_id: String(r.subject_id),
      subject_name: sub?.name ?? null,
      tp_id: r.tp_id ? String(r.tp_id) : null,
      tp_code: tp?.tp_code ?? null,
      journal_date: String(r.journal_date),
      lesson_hours: r.lesson_hours ? String(r.lesson_hours) : null,
      topic: String(r.topic ?? ""),
      activities_summary: r.activities_summary ? String(r.activities_summary) : null,
      learning_media: r.learning_media ? String(r.learning_media) : null,
      reflection: r.reflection ? String(r.reflection) : null,
      follow_up: r.follow_up ? String(r.follow_up) : null,
      attendance_snapshot: (r.attendance_snapshot as JournalAttendanceSnapshot | null) ?? null,
      created_at: r.created_at ? String(r.created_at) : undefined,
    };
  });

  return { items, schemaStatus: readyStatus() };
}

export async function saveTeachingJournal(input: TeachingJournalInput): Promise<void> {
  const { schoolId, userId } = await requireCtx();
  await assertUnlocked(input.academic_year_id, schoolId);
  const topic = input.topic.trim();
  if (!topic) throw new Error("Topik / materi pembelajaran wajib diisi.");

  const sb = getSupabase();
  const payload = {
    school_id: schoolId,
    academic_year_id: input.academic_year_id,
    class_group_id: input.class_group_id,
    subject_id: input.subject_id,
    tp_id: input.tp_id || null,
    journal_date: input.journal_date,
    lesson_hours: input.lesson_hours?.trim() || null,
    topic: topic.slice(0, 250),
    activities_summary: input.activities_summary?.trim() || null,
    learning_media: input.learning_media?.trim() || null,
    reflection: input.reflection?.trim() || null,
    follow_up: input.follow_up?.trim() || null,
    attendance_snapshot: input.attendance_snapshot ?? null,
    teacher_user_id: userId,
    updated_at: new Date().toISOString(),
  };

  const { error } = input.id
    ? await sb
        .from("teaching_journals")
        .update(payload)
        .eq("id", input.id)
        .eq("school_id", schoolId)
    : await sb.from("teaching_journals").insert(payload);

  if (error) {
    if (isMissingPortalSchemaError(error)) throw new Error(FASE3_WRITE_MISSING_ERROR);
    throw new Error(error.message);
  }

  // Bonus integrasi halus: jika TP masih PLANNED, naikkan ke IN_PROGRESS (abaikan jika kolom 026 belum ada)
  if (input.tp_id) {
    await sb
      .from("tujuan_pembelajaran")
      .update({ status: "IN_PROGRESS", updated_at: new Date().toISOString() })
      .eq("id", input.tp_id)
      .eq("school_id", schoolId)
      .eq("status", "PLANNED");
  }
}

export async function bulkSaveTeachingJournals(
  inputs: TeachingJournalInput[]
): Promise<{ savedCount: number }> {
  if (inputs.length === 0) return { savedCount: 0 };
  const { schoolId, userId } = await requireCtx();
  const academicYearId = inputs[0].academic_year_id;
  await assertUnlocked(academicYearId, schoolId);

  const sb = getSupabase();
  const now = new Date().toISOString();
  const rows = inputs
    .map((input) => {
      const topic = input.topic.trim();
      if (!topic) return null;
      return {
        school_id: schoolId,
        academic_year_id: input.academic_year_id,
        class_group_id: input.class_group_id,
        subject_id: input.subject_id,
        tp_id: input.tp_id || null,
        journal_date: input.journal_date,
        lesson_hours: input.lesson_hours?.trim() || null,
        topic: topic.slice(0, 250),
        activities_summary: input.activities_summary?.trim() || null,
        learning_media: input.learning_media?.trim() || null,
        reflection: input.reflection?.trim() || null,
        follow_up: input.follow_up?.trim() || null,
        attendance_snapshot: input.attendance_snapshot ?? null,
        teacher_user_id: userId,
        updated_at: now,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (rows.length === 0) return { savedCount: 0 };

  const CHUNK_SIZE = 50;
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const { error } = await sb.from("teaching_journals").insert(chunk);
    if (error) {
      if (isMissingPortalSchemaError(error)) throw new Error(FASE3_WRITE_MISSING_ERROR);
      throw new Error(error.message);
    }
  }

  const tpIds = Array.from(
    new Set(rows.map((r) => r.tp_id).filter((id): id is string => Boolean(id)))
  );
  if (tpIds.length > 0) {
    await sb
      .from("tujuan_pembelajaran")
      .update({ status: "IN_PROGRESS", updated_at: now })
      .in("id", tpIds)
      .eq("school_id", schoolId)
      .eq("status", "PLANNED");
  }

  return { savedCount: rows.length };
}

export async function deleteTeachingJournal(
  academicYearId: string,
  id: string,
  classGroupId?: string | null
): Promise<void> {
  const { schoolId } = await requireCtx();
  await assertUnlocked(academicYearId, schoolId);
  const sb = getSupabase();
  let q = sb
    .from("teaching_journals")
    .delete()
    .eq("id", id)
    .eq("school_id", schoolId);
  if (classGroupId) q = q.eq("class_group_id", classGroupId);
  const { error } = await q;
  if (error) {
    if (isMissingPortalSchemaError(error)) throw new Error(FASE3_WRITE_MISSING_ERROR);
    throw new Error(error.message);
  }
}

// ============================================================================
// 3. Catatan Perkembangan / Anekdot Siswa
// ============================================================================

export async function listStudentAnecdotes(
  academicYearId: string,
  classGroupId: string
): Promise<{ items: StudentAnecdoteNote[]; schemaStatus: PortalSchemaStatus }> {
  if (!academicYearId || !classGroupId) {
    return { items: [], schemaStatus: readyStatus() };
  }
  const { schoolId } = await requireCtx();
  const sb = getSupabase();
  const { data, error } = await sb
    .from("student_anecdote_notes")
    .select(
      "id, school_id, academic_year_id, class_group_id, student_enrollment_id, note_date, category, sentiment, content, follow_up, created_at, student_enrollments(attendance_number, students(full_name))"
    )
    .eq("school_id", schoolId)
    .eq("academic_year_id", academicYearId)
    .eq("class_group_id", classGroupId)
    .order("note_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    if (isMissingPortalSchemaError(error)) {
      return { items: [], schemaStatus: missingStatus("student_anecdote_notes") };
    }
    throw new Error(error.message);
  }

  const items: StudentAnecdoteNote[] = (data ?? []).map((r: Record<string, unknown>) => {
    const enr = unwrapOne(
      r.student_enrollments as
        | { attendance_number?: number | null; students?: { full_name?: string } | { full_name?: string }[] | null }
        | null
    );
    const st = unwrapOne(enr?.students ?? null);
    return {
      id: String(r.id),
      school_id: String(r.school_id),
      academic_year_id: String(r.academic_year_id),
      class_group_id: String(r.class_group_id),
      student_enrollment_id: String(r.student_enrollment_id),
      student_name: st?.full_name ?? "-",
      attendance_number: enr?.attendance_number ?? null,
      note_date: String(r.note_date),
      category: (r.category as AnecdoteCategory) || "SIKAP",
      sentiment: (r.sentiment as AnecdoteSentiment) || "POSITIF",
      content: String(r.content ?? ""),
      follow_up: r.follow_up ? String(r.follow_up) : null,
      created_at: r.created_at ? String(r.created_at) : undefined,
    };
  });

  return { items, schemaStatus: readyStatus() };
}

export async function saveStudentAnecdote(input: StudentAnecdoteInput): Promise<void> {
  const { schoolId, userId } = await requireCtx();
  await assertUnlocked(input.academic_year_id, schoolId);
  const content = input.content.trim();
  if (!content) throw new Error("Isi catatan perkembangan siswa wajib diisi.");

  const sb = getSupabase();
  const payload = {
    school_id: schoolId,
    academic_year_id: input.academic_year_id,
    class_group_id: input.class_group_id,
    student_enrollment_id: input.student_enrollment_id,
    note_date: input.note_date,
    category: input.category,
    sentiment: input.sentiment,
    content,
    follow_up: input.follow_up?.trim() || null,
    created_by_user_id: userId,
    updated_at: new Date().toISOString(),
  };

  const { error } = input.id
    ? await sb
        .from("student_anecdote_notes")
        .update(payload)
        .eq("id", input.id)
        .eq("school_id", schoolId)
    : await sb.from("student_anecdote_notes").insert(payload);

  if (error) {
    if (isMissingPortalSchemaError(error)) throw new Error(FASE3_WRITE_MISSING_ERROR);
    throw new Error(error.message);
  }
}

export async function deleteStudentAnecdote(
  academicYearId: string,
  id: string,
  classGroupId?: string | null
): Promise<void> {
  const { schoolId } = await requireCtx();
  await assertUnlocked(academicYearId, schoolId);
  const sb = getSupabase();
  let q = sb
    .from("student_anecdote_notes")
    .delete()
    .eq("id", id)
    .eq("school_id", schoolId);
  if (classGroupId) q = q.eq("class_group_id", classGroupId);
  const { error } = await q;
  if (error) {
    if (isMissingPortalSchemaError(error)) throw new Error(FASE3_WRITE_MISSING_ERROR);
    throw new Error(error.message);
  }
}
