const STORAGE_PREFIX = "wandrone_active_subject_id";

function getStorageKey(scopeId?: string | null): string {
  const clean = (scopeId || "").trim();
  return clean ? `${STORAGE_PREFIX}_${clean}` : STORAGE_PREFIX;
}

export function readStoredActiveSubjectId(scopeId?: string | null): string {
  try {
    return window.localStorage.getItem(getStorageKey(scopeId)) ?? "";
  } catch {
    return "";
  }
}

export function writeStoredActiveSubjectId(subjectId: string, scopeId?: string | null): void {
  try {
    if (subjectId) {
      window.localStorage.setItem(getStorageKey(scopeId), subjectId);
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Memilih subjectId awal yang sinkron lintas halaman kurikulum (CP/TP → ATP → Prota/Promes → Perangkat Ajar → Olah Nilai).
 */
export function resolveSyncedSubjectId<T extends { id: string }>(
  list: T[],
  currentId: string,
  scopeId?: string | null
): string {
  if (list.length === 0) return "";
  if (currentId && list.some((s) => s.id === currentId)) return currentId;
  const stored = readStoredActiveSubjectId(scopeId);
  if (stored && list.some((s) => s.id === stored)) return stored;
  return list[0].id;
}
