import { useCallback, useEffect, useState } from "react";
import {
  fetchSchoolDaysPerWeekRemote,
  saveSchoolDaysPerWeekRemote,
} from "../api/completeAdminApi";

export type SchoolDaysPerWeek = 5 | 6;

const STORAGE_PREFIX = "guru-wandrone:school-days:";
const CHANGE_EVENT = "wandrone:school-days-change";

function getStorageKey(schoolId?: string | null): string {
  const clean = (schoolId ?? "").trim();
  return `${STORAGE_PREFIX}${clean || "default"}`;
}

export function getSchoolDaysPerWeek(schoolId?: string | null): SchoolDaysPerWeek {
  try {
    if (typeof window === "undefined" || !window.localStorage) return 5;
    const raw = window.localStorage.getItem(getStorageKey(schoolId));
    return raw === "6" ? 6 : 5;
  } catch {
    return 5;
  }
}

export function setSchoolDaysPerWeekPref(
  schoolId: string | null | undefined,
  days: SchoolDaysPerWeek,
  opts?: { persistRemote?: boolean }
): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(getStorageKey(schoolId), String(days));
      window.dispatchEvent(
        new CustomEvent(CHANGE_EVENT, { detail: { schoolId: schoolId ?? "", days } })
      );
    }
  } catch {
    // Abaikan jika penyimpanan browser dibatasi
  }
  if (opts?.persistRemote !== false && schoolId) {
    void saveSchoolDaysPerWeekRemote(schoolId, days);
  }
}

export function getActiveDaysArray(days: SchoolDaysPerWeek): number[] {
  return days === 6 ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
}

export function formatSchoolDaysRangeLabel(days: SchoolDaysPerWeek): string {
  return days === 6 ? "Senin–Sabtu" : "Senin–Jumat";
}

export function useSchoolDaysPerWeek(
  schoolId?: string | null
): [SchoolDaysPerWeek, (next: SchoolDaysPerWeek) => void] {
  const [days, setDaysState] = useState<SchoolDaysPerWeek>(() => getSchoolDaysPerWeek(schoolId));

  useEffect(() => {
    setDaysState(getSchoolDaysPerWeek(schoolId));
    if (!schoolId) return;
    let cancelled = false;
    void fetchSchoolDaysPerWeekRemote(schoolId).then((remote) => {
      if (!cancelled && (remote === 5 || remote === 6)) {
        setDaysState(remote);
        setSchoolDaysPerWeekPref(schoolId, remote, { persistRemote: false });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ schoolId?: string; days?: SchoolDaysPerWeek }>).detail;
      if (!detail || (detail.schoolId ?? "") === (schoolId ?? "")) {
        setDaysState(detail?.days === 6 ? 6 : 5);
      } else {
        setDaysState(getSchoolDaysPerWeek(schoolId));
      }
    };
    const onStorage = (ev: StorageEvent) => {
      if (ev.key === getStorageKey(schoolId)) {
        setDaysState(ev.newValue === "6" ? 6 : 5);
      }
    };
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, [schoolId]);

  const setDays = useCallback(
    (next: SchoolDaysPerWeek) => {
      setDaysState(next);
      setSchoolDaysPerWeekPref(schoolId, next, { persistRemote: true });
    },
    [schoolId]
  );

  return [days, setDays];
}
