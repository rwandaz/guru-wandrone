import type {
  AcademicYear,
  AtpSourceType,
  AtpStatus,
  AtpTpItem,
  AtpUpdateInput,
  PortalSchemaStatus,
  ProtaPromesSummary,
} from "../types";
import { getDefaultSemesterDateRange } from "../utils/academicCalendar";
import { isMissingPortalSchemaError } from "./learningPortalApi";
import { getSupabase } from "./supabaseClient";
import { webApi } from "./webApi";

const ATP_COLUMNS_MISSING_WARNING =
  "Kolom ATP pada tabel tujuan_pembelajaran (migrasi 026) belum diterapkan di database live. Daftar TP tetap bisa dilihat, namun penyimpanan urutan/JP/Prota/Promes memerlukan migrasi 026.";

const ATP_WRITE_MISSING_ERROR =
  "Kolom ATP pada tabel tujuan_pembelajaran belum tersedia di database (migrasi 026 belum diterapkan). Perubahan belum dapat disimpan ke server.";

const VALID_STATUSES = new Set<AtpStatus>(["PLANNED", "IN_PROGRESS", "COMPLETED"]);

export function normalizeAtpStatus(raw: unknown): AtpStatus {
  const upper = String(raw ?? "").trim().toUpperCase();
  if (upper === "IN_PROGRESS" || upper === "BERJALAN" || upper === "PROSES") {
    return "IN_PROGRESS";
  }
  if (upper === "COMPLETED" || upper === "SELESAI" || upper === "TUNTAS") {
    return "COMPLETED";
  }
  if (VALID_STATUSES.has(upper as AtpStatus)) {
    return upper as AtpStatus;
  }
  return "PLANNED";
}

export function formatAtpStatusLabel(status: AtpStatus): string {
  switch (status) {
    case "COMPLETED":
      return "Selesai";
    case "IN_PROGRESS":
      return "Berjalan";
    default:
      return "Terjadwal";
  }
}

export function getSemesterMonthsList(semester: number): {
  yearOffset: 0 | 1;
  month: number;
  shortLabel: string;
  label: string;
}[] {
  if (semester === 2) {
    return [
      { yearOffset: 1, month: 1, shortLabel: "Jan", label: "Januari" },
      { yearOffset: 1, month: 2, shortLabel: "Feb", label: "Februari" },
      { yearOffset: 1, month: 3, shortLabel: "Mar", label: "Maret" },
      { yearOffset: 1, month: 4, shortLabel: "Apr", label: "April" },
      { yearOffset: 1, month: 5, shortLabel: "Mei", label: "Mei" },
      { yearOffset: 1, month: 6, shortLabel: "Jun", label: "Juni" },
    ];
  }
  return [
    { yearOffset: 0, month: 7, shortLabel: "Jul", label: "Juli" },
    { yearOffset: 0, month: 8, shortLabel: "Agu", label: "Agustus" },
    { yearOffset: 0, month: 9, shortLabel: "Sep", label: "September" },
    { yearOffset: 0, month: 10, shortLabel: "Okt", label: "Oktober" },
    { yearOffset: 0, month: 11, shortLabel: "Nov", label: "November" },
    { yearOffset: 0, month: 12, shortLabel: "Des", label: "Desember" },
  ];
}

export function getMonthShortLabel(month?: number | null): string {
  const names = [
    "",
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  if (!month || month < 1 || month > 12) return "-";
  return names[month];
}

export function getMonthFullLabel(month?: number | null): string {
  const names = [
    "",
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  if (!month || month < 1 || month > 12) return "-";
  return names[month];
}

export function computeProtaPromesSummary(items: AtpTpItem[]): ProtaPromesSummary {
  const monthlyJp: Record<number, number> = {};
  let mappedTp = 0;
  let totalJp = 0;
  let completedJp = 0;
  let inProgressJp = 0;
  let plannedJp = 0;

  for (const item of items) {
    const jp = item.jp_allocation && item.jp_allocation > 0 ? item.jp_allocation : 0;
    totalJp += jp;
    if (item.planned_month && item.planned_month >= 1 && item.planned_month <= 12) {
      mappedTp += 1;
      monthlyJp[item.planned_month] = (monthlyJp[item.planned_month] ?? 0) + jp;
    }
    if (item.status === "COMPLETED") completedJp += jp;
    else if (item.status === "IN_PROGRESS") inProgressJp += jp;
    else plannedJp += jp;
  }

  return {
    totalTp: items.length,
    mappedTp,
    totalJp,
    completedJp,
    inProgressJp,
    plannedJp,
    monthlyJp,
  };
}

function unwrapOne<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

async function getSessionSchoolId(): Promise<{ schoolId: string; userId: string }> {
  const session = await webApi.getCurrentSession();
  if (!session?.school_id) {
    throw new Error("Sesi sekolah tidak ditemukan. Silakan masuk kembali.");
  }
  return { schoolId: session.school_id, userId: session.user_id };
}

async function assertSemesterUnlocked(academicYearId: string, schoolId: string): Promise<void> {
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
      "Semester ini sedang terkunci. Buka kunci di menu Tahun Ajaran untuk mengubah ATP atau Prota/Promes."
    );
  }
}

export function sortAtpItems(items: AtpTpItem[]): AtpTpItem[] {
  return [...items].sort((a, b) => {
    const oa = a.atp_order > 0 ? a.atp_order : Number.MAX_SAFE_INTEGER;
    const ob = b.atp_order > 0 ? b.atp_order : Number.MAX_SAFE_INTEGER;
    if (oa !== ob) return oa - ob;
    if (a.target_semester !== b.target_semester) return a.target_semester - b.target_semester;
    return (a.tp_code || "").localeCompare(b.tp_code || "", "id", { numeric: true });
  });
}

function mapRawTpToAtp(raw: Record<string, unknown>, idx: number): AtpTpItem {
  const subjectObj = unwrapOne(raw.subjects as { name?: string } | { name?: string }[] | null);
  const gradeObj = unwrapOne(raw.grade_levels as { label?: string } | { label?: string }[] | null);
  const cpObj = unwrapOne(
    raw.capaian_pembelajaran as
      | { cp_code?: string; element_name?: string; description?: string }
      | { cp_code?: string; element_name?: string; description?: string }[]
      | null
  );
  const rawOrder = Number(raw.atp_order ?? 0);
  const rawJp = raw.jp_allocation == null ? null : Number(raw.jp_allocation);
  const rawMonth = raw.planned_month == null ? null : Number(raw.planned_month);
  const rawWeek = raw.planned_week == null ? null : Number(raw.planned_week);

  return {
    id: String(raw.id),
    school_id: String(raw.school_id),
    academic_year_id: String(raw.academic_year_id),
    subject_id: String(raw.subject_id),
    subject_name: subjectObj?.name ?? null,
    grade_level_id: Number(raw.grade_level_id),
    grade_label: gradeObj?.label ?? null,
    cp_id: raw.cp_id ? String(raw.cp_id) : null,
    cp_code: cpObj?.cp_code ?? null,
    cp_element: cpObj?.element_name ?? null,
    cp_description: cpObj?.description ?? null,
    tp_code: String(raw.tp_code ?? ""),
    description: String(raw.description ?? ""),
    target_semester: Number(raw.target_semester ?? 1),
    is_active: raw.is_active !== false,
    atp_order: Number.isFinite(rawOrder) && rawOrder > 0 ? rawOrder : idx + 1,
    material_scope: raw.material_scope ? String(raw.material_scope) : null,
    jp_allocation: rawJp != null && Number.isFinite(rawJp) && rawJp > 0 ? rawJp : null,
    planned_month:
      rawMonth != null && Number.isFinite(rawMonth) && rawMonth >= 1 && rawMonth <= 12
        ? rawMonth
        : null,
    planned_week:
      rawWeek != null && Number.isFinite(rawWeek) && rawWeek >= 1 && rawWeek <= 6
        ? rawWeek
        : null,
    taxonomy_level: raw.taxonomy_level ? String(raw.taxonomy_level) : null,
    kktp_criteria: raw.kktp_criteria ? String(raw.kktp_criteria) : null,
    status: normalizeAtpStatus(raw.status),
  };
}

export function formatAtpSourceLabel(source?: AtpSourceType | null): string {
  switch (source) {
    case "developer":
      return "Rekomendasi Pengembang";
    case "manual":
      return "Mandiri";
    default:
      return "Panduan Resmi";
  }
}

export async function listAtpItems(params: {
  academicYearId: string;
  subjectId?: string | null;
  gradeLevelId?: number | null;
  targetSemester?: 1 | 2 | null;
}): Promise<{
  items: AtpTpItem[];
  atpRows?: AtpTpItem[];
  createdAtpIds?: string[];
  schemaStatus: PortalSchemaStatus;
}> {
  if (!params.academicYearId) {
    return {
      items: [],
      schemaStatus: { ready: true, missingTables: [], warningMessage: null },
    };
  }
  const { schoolId } = await getSessionSchoolId();
  const sb = getSupabase();

  const buildQuery = (withAtpCols: boolean) => {
    const baseCols =
      "id, school_id, academic_year_id, subject_id, grade_level_id, cp_id, tp_code, description, target_semester, is_active, subjects(name), grade_levels(label), capaian_pembelajaran(cp_code, element_name, description)";
    const atpCols =
      ", atp_order, material_scope, jp_allocation, planned_month, planned_week, taxonomy_level, kktp_criteria, status";
    let q = sb
      .from("tujuan_pembelajaran")
      .select(withAtpCols ? `${baseCols}${atpCols}` : baseCols)
      .eq("school_id", schoolId)
      .eq("academic_year_id", params.academicYearId)
      .eq("is_active", true);

    if (params.subjectId) q = q.eq("subject_id", params.subjectId);
    if (params.gradeLevelId) q = q.eq("grade_level_id", params.gradeLevelId);
    if (params.targetSemester) q = q.eq("target_semester", params.targetSemester);
    return q;
  };

  const { data, error } = await buildQuery(true);
  if (!error) {
    const rawRows = (data ?? []) as unknown as Record<string, unknown>[];
    let mapped = rawRows.map((r, i) => mapRawTpToAtp(r, i));

    // Load dedicated alur_tujuan_pembelajaran rows (supports 1 TP -> N ATP after migration 030).
    // Old raw ATP columns on tujuan_pembelajaran are intentionally ignored once 029+ exists.
    const tpIds = mapped.map((m) => m.id).filter(Boolean);
    if (tpIds.length > 0) {
      const atpRes = await sb
        .from("alur_tujuan_pembelajaran")
        .select(
          "id, tp_id, atp_code, source_type, atp_order, material_scope, jp_allocation, planned_month, planned_week, taxonomy_level, kktp_criteria, custom_rubric_json, status"
        )
        .eq("school_id", schoolId)
        .eq("academic_year_id", params.academicYearId)
        .in("tp_id", tpIds);

      if (!atpRes.error) {
        const tpById = new Map<string, AtpTpItem>();
        for (const tp of mapped) tpById.set(tp.id, tp);

        const firstAtpByTp = new Map<string, Record<string, unknown>>();
        const atpRows: AtpTpItem[] = [];

        for (const row of (atpRes.data ?? []) as Record<string, unknown>[]) {
          const tpId = String(row.tp_id);
          const parent = tpById.get(tpId);
          if (!parent) continue;
          if (!firstAtpByTp.has(tpId)) firstAtpByTp.set(tpId, row);
          atpRows.push({
            ...parent,
            atp_id: row.id ? String(row.id) : null,
            atp_code: row.atp_code ? String(row.atp_code) : null,
            source_type: (row.source_type as AtpSourceType) || "pedoman",
            atp_order: Number(row.atp_order ?? 0),
            material_scope: row.material_scope ? String(row.material_scope) : null,
            jp_allocation: row.jp_allocation == null ? null : Number(row.jp_allocation),
            planned_month: row.planned_month == null ? null : Number(row.planned_month),
            planned_week: row.planned_week == null ? null : Number(row.planned_week),
            taxonomy_level: row.taxonomy_level ? String(row.taxonomy_level) : null,
            kktp_criteria: row.kktp_criteria ? String(row.kktp_criteria) : null,
            custom_rubric_json:
              (row.custom_rubric_json as AtpTpItem["custom_rubric_json"]) ??
              parent.custom_rubric_json,
            status: normalizeAtpStatus(row.status),
          });
        }

        const overlaidTps = mapped.map((item, idx) => {
          const a = firstAtpByTp.get(item.id);
          if (!a) {
            return {
              ...item,
              atp_id: null,
              atp_code: null,
              source_type: null,
              atp_order: idx + 1,
              material_scope: null,
              jp_allocation: null,
              planned_month: null,
              planned_week: null,
              taxonomy_level: null,
              kktp_criteria: null,
              status: "PLANNED" as AtpStatus,
            };
          }
          return {
            ...item,
            atp_id: a.id ? String(a.id) : null,
            atp_code: a.atp_code ? String(a.atp_code) : null,
            source_type: (a.source_type as AtpSourceType) || "pedoman",
            atp_order: Number(a.atp_order ?? idx + 1),
            material_scope: a.material_scope ? String(a.material_scope) : null,
            jp_allocation: a.jp_allocation == null ? null : Number(a.jp_allocation),
            planned_month: a.planned_month == null ? null : Number(a.planned_month),
            planned_week: a.planned_week == null ? null : Number(a.planned_week),
            taxonomy_level: a.taxonomy_level ? String(a.taxonomy_level) : null,
            kktp_criteria: a.kktp_criteria ? String(a.kktp_criteria) : null,
            custom_rubric_json:
              (a.custom_rubric_json as AtpTpItem["custom_rubric_json"]) ??
              item.custom_rubric_json,
            status: normalizeAtpStatus(a.status),
          };
        });

        return {
          items: sortAtpItems(overlaidTps),
          atpRows: sortAtpItems(atpRows),
          createdAtpIds: Array.from(firstAtpByTp.keys()),
          schemaStatus: { ready: true, missingTables: [], warningMessage: null },
        };
      }
    }

    return {
      items: sortAtpItems(mapped),
      schemaStatus: { ready: true, missingTables: [], warningMessage: null },
    };
  }

  if (isMissingPortalSchemaError(error)) {
    const fallback = await buildQuery(false);
    if (fallback.error) throw new Error(fallback.error.message);
    const mapped = ((fallback.data ?? []) as unknown as Record<string, unknown>[]).map((r, i) =>
      mapRawTpToAtp(r, i)
    );
    return {
      items: sortAtpItems(mapped),
      schemaStatus: {
        ready: false,
        missingTables: ["tujuan_pembelajaran.atp_columns"],
        warningMessage: ATP_COLUMNS_MISSING_WARNING,
      },
    };
  }

  throw new Error(error.message);
}

function sanitizeAtpPatch(input: AtpUpdateInput): Record<string, unknown> {
  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (input.atp_order !== undefined) {
    const ord = Math.max(0, Math.round(Number(input.atp_order) || 0));
    patch.atp_order = ord;
  }
  if (input.material_scope !== undefined) {
    const txt = (input.material_scope ?? "").trim();
    patch.material_scope = txt ? txt.slice(0, 500) : null;
  }
  if (input.jp_allocation !== undefined) {
    if (input.jp_allocation == null || Number(input.jp_allocation) <= 0) {
      patch.jp_allocation = null;
    } else {
      patch.jp_allocation = Math.max(1, Math.min(200, Math.round(Number(input.jp_allocation))));
    }
  }
  if (input.planned_month !== undefined) {
    if (input.planned_month == null || input.planned_month === 0) {
      patch.planned_month = null;
    } else {
      const m = Math.round(Number(input.planned_month));
      if (m < 1 || m > 12) throw new Error("Bulan target harus antara 1 s.d. 12.");
      patch.planned_month = m;
    }
  }
  if (input.planned_week !== undefined) {
    if (input.planned_week == null || input.planned_week === 0) {
      patch.planned_week = null;
    } else {
      const w = Math.round(Number(input.planned_week));
      if (w < 1 || w > 6) throw new Error("Minggu ke- harus antara 1 s.d. 6.");
      patch.planned_week = w;
    }
  }
  if (input.taxonomy_level !== undefined) {
    const txt = (input.taxonomy_level ?? "").trim();
    patch.taxonomy_level = txt ? txt.slice(0, 40) : null;
  }
  if (input.kktp_criteria !== undefined) {
    const txt = (input.kktp_criteria ?? "").trim();
    patch.kktp_criteria = txt ? txt.slice(0, 1000) : null;
  }
  if (input.status !== undefined) {
    patch.status = normalizeAtpStatus(input.status);
  }
  return patch;
}

async function saveDedicatedAtpRow(
  sb: ReturnType<typeof getSupabase>,
  schoolId: string,
  academicYearId: string,
  input: AtpUpdateInput,
  patch: Record<string, unknown>,
  mode: "insert" | "update"
): Promise<"ok" | "missing_table"> {
  const { data: tpRow, error: tpErr } = await sb
    .from("tujuan_pembelajaran")
    .select("subject_id, grade_level_id, target_semester, tp_code")
    .eq("id", input.id)
    .eq("school_id", schoolId)
    .eq("academic_year_id", academicYearId)
    .maybeSingle();

  if (tpErr) throw new Error(tpErr.message);
  if (!tpRow) throw new Error("TP induk tidak ditemukan.");

  const extraFields: Record<string, unknown> = {};
  if (input.atp_code !== undefined) extraFields.atp_code = input.atp_code;
  if (input.source_type !== undefined && input.source_type !== null) {
    extraFields.source_type = input.source_type;
  }

  // Update existing row by atp_id when provided
  if (mode === "update" && input.atp_id) {
    const { error } = await sb
      .from("alur_tujuan_pembelajaran")
      .update({ ...patch, ...extraFields })
      .eq("id", input.atp_id)
      .eq("school_id", schoolId)
      .eq("academic_year_id", academicYearId);
    if (!error) return "ok";
    if (isMissingPortalSchemaError(error)) return "missing_table";
    throw new Error(error.message);
  }

  // Insert a brand-new ATP row derived from tp_id (1 TP -> N ATP)
  const { error } = await sb.from("alur_tujuan_pembelajaran").insert({
    school_id: schoolId,
    academic_year_id: academicYearId,
    subject_id: tpRow.subject_id,
    grade_level_id: tpRow.grade_level_id,
    tp_id: input.id,
    target_semester: tpRow.target_semester === 2 ? 2 : 1,
    source_type: input.source_type ?? "pedoman",
    ...patch,
    ...extraFields,
  });

  if (!error) return "ok";
  if (isMissingPortalSchemaError(error)) return "missing_table";
  throw new Error(error.message);
}

export async function updateAtpItem(
  academicYearId: string,
  input: AtpUpdateInput
): Promise<void> {
  if (!academicYearId || !input.id) return;
  const { schoolId } = await getSessionSchoolId();
  await assertSemesterUnlocked(academicYearId, schoolId);

  const patch = sanitizeAtpPatch(input);
  const sb = getSupabase();

  const dedicated = await saveDedicatedAtpRow(
    sb,
    schoolId,
    academicYearId,
    input,
    patch,
    input.atp_id ? "update" : "insert"
  );
  if (dedicated === "ok") return;

  const { error } = await sb
    .from("tujuan_pembelajaran")
    .update(patch)
    .eq("id", input.id)
    .eq("school_id", schoolId)
    .eq("academic_year_id", academicYearId);

  if (error) {
    if (isMissingPortalSchemaError(error)) {
      throw new Error(ATP_WRITE_MISSING_ERROR);
    }
    throw new Error(error.message);
  }
}

export async function deleteAtpItem(
  academicYearId: string,
  tpId: string,
  atpId?: string | null
): Promise<void> {
  if (!academicYearId || (!tpId && !atpId)) return;
  const { schoolId } = await getSessionSchoolId();
  await assertSemesterUnlocked(academicYearId, schoolId);

  const sb = getSupabase();
  let query = sb
    .from("alur_tujuan_pembelajaran")
    .delete()
    .eq("school_id", schoolId)
    .eq("academic_year_id", academicYearId);

  if (atpId) {
    query = query.eq("id", atpId);
  } else {
    query = query.eq("tp_id", tpId);
  }

  const { error } = await query;

  if (!error) return;

  if (isMissingPortalSchemaError(error)) {
    const { error: resetErr } = await sb
      .from("tujuan_pembelajaran")
      .update({
        atp_order: 0,
        material_scope: null,
        jp_allocation: null,
        planned_month: null,
        planned_week: null,
        taxonomy_level: null,
        kktp_criteria: null,
        status: "PLANNED",
        updated_at: new Date().toISOString(),
      })
      .eq("id", tpId)
      .eq("school_id", schoolId)
      .eq("academic_year_id", academicYearId);

    if (resetErr) {
      throw new Error(resetErr.message);
    }
    return;
  }

  throw new Error(error.message);
}

export async function insertAtpRows(
  academicYearId: string,
  rows: AtpUpdateInput[]
): Promise<{ inserted: number }> {
  if (!academicYearId || rows.length === 0) return { inserted: 0 };
  const { schoolId } = await getSessionSchoolId();
  await assertSemesterUnlocked(academicYearId, schoolId);

  const sb = getSupabase();
  let inserted = 0;

  for (const item of rows) {
    if (!item.id) continue;
    const patch = sanitizeAtpPatch(item);
    const dedicated = await saveDedicatedAtpRow(
      sb,
      schoolId,
      academicYearId,
      item,
      patch,
      "insert"
    );
    if (dedicated === "ok") {
      inserted += 1;
      continue;
    }
    const { error } = await sb
      .from("tujuan_pembelajaran")
      .update(patch)
      .eq("id", item.id)
      .eq("school_id", schoolId)
      .eq("academic_year_id", academicYearId);
    if (error) throw new Error(error.message);
    inserted += 1;
  }
  return { inserted };
}

export async function bulkUpdateAtpItems(
  academicYearId: string,
  updates: AtpUpdateInput[]
): Promise<{ updated: number }> {
  if (!academicYearId || updates.length === 0) return { updated: 0 };
  const { schoolId } = await getSessionSchoolId();
  await assertSemesterUnlocked(academicYearId, schoolId);

  const sb = getSupabase();
  let updated = 0;

  for (const item of updates) {
    if (!item.id) continue;
    const patch = sanitizeAtpPatch(item);
    const dedicated = await saveDedicatedAtpRow(
      sb,
      schoolId,
      academicYearId,
      item,
      patch,
      item.atp_id ? "update" : "insert"
    );
    if (dedicated === "ok") {
      updated += 1;
      continue;
    }

    const { error } = await sb
      .from("tujuan_pembelajaran")
      .update(patch)
      .eq("id", item.id)
      .eq("school_id", schoolId)
      .eq("academic_year_id", academicYearId);

    if (error) {
      if (isMissingPortalSchemaError(error)) {
        throw new Error(ATP_WRITE_MISSING_ERROR);
      }
      throw new Error(error.message);
    }
    updated += 1;
  }

  return { updated };
}

export function getAcademicYearDateLabel(year?: AcademicYear | null): string {
  if (!year) return "-";
  const range = getDefaultSemesterDateRange(year);
  return `${range.startDate} s.d. ${range.endDate}`;
}

export async function clearProtaPromesSchedule(params: {
  academicYearId: string;
  subjectId: string;
  gradeLevelId?: number | null;
}): Promise<void> {
  if (!params.academicYearId || !params.subjectId) return;
  const { schoolId } = await getSessionSchoolId();
  await assertSemesterUnlocked(params.academicYearId, schoolId);

  const sb = getSupabase();
  let q = sb
    .from("alur_tujuan_pembelajaran")
    .update({
      planned_month: null,
      planned_week: null,
      updated_at: new Date().toISOString(),
    })
    .eq("school_id", schoolId)
    .eq("academic_year_id", params.academicYearId)
    .eq("subject_id", params.subjectId);

  if (params.gradeLevelId) q = q.eq("grade_level_id", params.gradeLevelId);
  const { error } = await q;
  if (!error) return;
  if (isMissingPortalSchemaError(error)) {
    throw new Error(ATP_WRITE_MISSING_ERROR);
  }
  throw new Error(error.message);
}

/**
 * Muat seluruh TP & baris ATP nyata untuk 1 tahun ajaran penuh (Ganjil + Genap dengan year_label sama)
 * untuk keperluan lintas semester (ATP tahunan, Program Tahunan / Prota, & Perangkat Ajar).
 * Tidak pernah memaksa fallback ke TP mentah bila tabel alur_tujuan_pembelajaran kosong.
 */
export async function listYearAtpItemsForProta(params: {
  yearLabel: string;
  subjectId: string;
  gradeLevelId?: number | null;
  fallbackAcademicYearId?: string;
}): Promise<{
  items: AtpTpItem[];
  atpRows: AtpTpItem[];
  semestersFound: number[];
  lockedYearIds: string[];
  schemaStatus: PortalSchemaStatus;
}> {
  const cleanLabel = (params.yearLabel || "").trim();
  if (!cleanLabel || !params.subjectId) {
    return {
      items: [],
      atpRows: [],
      semestersFound: [],
      lockedYearIds: [],
      schemaStatus: { ready: true, missingTables: [], warningMessage: null },
    };
  }
  const sb = getSupabase();
  try {
    const years = await webApi.listAcademicYears();
    const matchingYears = years.filter(
      (y) => (y.year_label || "").trim().toLowerCase() === cleanLabel.toLowerCase()
    );
    if (matchingYears.length === 0 && params.fallbackAcademicYearId) {
      const single = await listAtpItems({
        academicYearId: params.fallbackAcademicYearId,
        subjectId: params.subjectId,
        gradeLevelId: params.gradeLevelId,
      });
      return {
        items: single.items,
        atpRows: single.atpRows ?? [],
        semestersFound: (single.atpRows ?? []).length > 0 ? [1] : [],
        lockedYearIds: [],
        schemaStatus: single.schemaStatus,
      };
    }

    const mergedTps: AtpTpItem[] = [];
    const mergedAtps: AtpTpItem[] = [];
    const semSet = new Set<number>();
    const lockedYearIds: string[] = [];
    let schemaStatus: PortalSchemaStatus = { ready: true, missingTables: [], warningMessage: null };

    for (const yr of matchingYears.sort((a, b) => a.semester - b.semester)) {
      if (yr.is_final_locked) lockedYearIds.push(yr.id);
      const res = await listAtpItems({
        academicYearId: yr.id,
        subjectId: params.subjectId,
        gradeLevelId: params.gradeLevelId,
      });
      if (!res.schemaStatus.ready) schemaStatus = res.schemaStatus;
      const realAtps = res.atpRows ?? [];
      if (realAtps.length > 0) semSet.add(yr.semester);
      for (const it of res.items) {
        mergedTps.push({ ...it, target_semester: yr.semester || it.target_semester });
      }
      for (const row of realAtps) {
        mergedAtps.push({ ...row, target_semester: yr.semester || row.target_semester });
      }
    }
    return {
      items: sortAtpItems(mergedTps),
      atpRows: sortAtpItems(mergedAtps),
      semestersFound: Array.from(semSet).sort((a, b) => a - b),
      lockedYearIds,
      schemaStatus,
    };
  } catch {
    if (sb && params.fallbackAcademicYearId) {
      const single = await listAtpItems({
        academicYearId: params.fallbackAcademicYearId,
        subjectId: params.subjectId,
        gradeLevelId: params.gradeLevelId,
      });
      return {
        items: single.items,
        atpRows: single.atpRows ?? [],
        semestersFound: (single.atpRows ?? []).length > 0 ? [1] : [],
        lockedYearIds: [],
        schemaStatus: single.schemaStatus,
      };
    }
    return {
      items: [],
      atpRows: [],
      semestersFound: [],
      lockedYearIds: [],
      schemaStatus: { ready: true, missingTables: [], warningMessage: null },
    };
  }
}
