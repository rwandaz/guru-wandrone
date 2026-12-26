import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ClipboardCheck } from "lucide-react";
import { listAtpItems } from "../api/atpApi";
import {
  listAcademicCalendarEvents,
  listDailyAttendanceByDate,
} from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import type { AcademicYear, ClassGroup, PageId } from "../types";
import {
  getTodayIsoLocal,
  resolveCalendarDateStatus,
} from "../utils/academicCalendar";
import { getSchoolDaysPerWeek } from "../utils/schoolWeekPreference";
import { ModalDialog } from "./ModalDialog";

interface ReadinessCheck {
  label: string;
  ok: boolean;
  detail: string;
  targetPage?: PageId;
}

export function ReportReadinessModal({
  open,
  onClose,
  activeYear,
  activeClass,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate?: (page: PageId) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [checks, setChecks] = useState<ReadinessCheck[]>([]);

  useEffect(() => {
    if (!open || !activeYear || !activeClass) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const result: ReadinessCheck[] = [];
      try {
        const todayIso = getTodayIsoLocal();
        const schoolDaysPerWeek = getSchoolDaysPerWeek(activeClass.school_id);
        const [students, subjects, daily, calRes] = await Promise.all([
          webApi.listStudents(activeYear.id, activeClass.id),
          webApi.listSubjects(),
          listDailyAttendanceByDate({
            academicYearId: activeYear.id,
            classGroupId: activeClass.id,
            date: todayIso,
          }).catch(() => ({ rows: [] })),
          listAcademicCalendarEvents(activeYear.id).catch(() => ({ events: [] })),
        ]);
        const todayStatus = resolveCalendarDateStatus(
          todayIso,
          calRes.events ?? [],
          schoolDaysPerWeek
        );
        const holidayName =
          todayStatus.coveringEvents.find((ev) => !ev.is_effective_day)?.title ?? null;
        const activeSubs = subjects.filter((s) => s.is_active);
        result.push({
          label: "Peserta Didik Aktif",
          ok: students.length > 0,
          detail: students.length > 0 ? `${students.length} siswa terdaftar` : "Belum ada siswa di kelas aktif",
          targetPage: "students",
        });
        result.push({
          label: "Mata Pelajaran Aktif",
          ok: activeSubs.length > 0,
          detail: activeSubs.length > 0 ? `${activeSubs.length} mapel aktif` : "Belum ada mata pelajaran",
          targetPage: "subjects",
        });
        let missingTpSubs = 0;
        let missingAtpSubs = 0;
        for (const sub of activeSubs.slice(0, 10)) {
          try {
            const res = await listAtpItems({
              academicYearId: activeYear.id,
              subjectId: sub.id,
              gradeLevelId: activeClass.grade_level_id,
            });
            if (res.items.length === 0) missingTpSubs += 1;
            if ((res.atpRows ?? []).length === 0) missingAtpSubs += 1;
          } catch {
            // skip
          }
        }
        result.push({
          label: "Kelengkapan TP per Mapel",
          ok: missingTpSubs === 0 && activeSubs.length > 0,
          detail:
            missingTpSubs === 0
              ? "Seluruh mapel yang dicek memiliki TP"
              : `${missingTpSubs} mapel belum memiliki TP`,
          targetPage: "cp_tp",
        });
        result.push({
          label: "Kelengkapan ATP (Opsional E-Rapor)",
          ok: true,
          detail:
            missingAtpSubs === 0
              ? "Seluruh mapel yang dicek memiliki ATP tersusun"
              : `${missingAtpSubs} mapel belum punya ATP — hanya diperlukan untuk Prota/Promes, Modul Ajar & Jurnal (bukan syarat cetak E-Rapor)`,
          targetPage: "atp",
        });
        const recordedToday = daily.rows.filter((r) => Boolean(r.has_saved_record)).length;
        if (!todayStatus.isEffective) {
          result.push({
            label: "Absensi Hari Ini",
            ok: true,
            detail: holidayName
              ? `Hari libur (${holidayName}) — absensi tidak wajib diisi`
              : "Akhir pekan / hari non-efektif — absensi tidak wajib diisi",
            targetPage: "daily_attendance",
          });
        } else {
          result.push({
            label: "Absensi Hari Ini",
            ok: recordedToday > 0,
            detail:
              recordedToday > 0
                ? `${recordedToday} entri tersimpan hari ini`
                : "Absensi hari ini belum disimpan",
            targetPage: "daily_attendance",
          });
        }
      } catch {
        result.push({
          label: "Pemeriksaan Kesiapan",
          ok: false,
          detail: "Gagal memeriksa sebagian data. Pastikan koneksi aktif.",
        });
      }
      if (!cancelled) {
        setChecks(result);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, activeYear?.id, activeClass?.id]);

  const okCount = checks.filter((c) => c.ok).length;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Cek Kesiapan Rapor"
      subtitle="Audit cepat kelengkapan data sebelum cetak rapor atau sinkronisasi Dapodik"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3 text-xs">
        {loading ? (
          <div className="py-8 text-center text-wan-slate">Memeriksa kelengkapan data kelas...</div>
        ) : (
          <>
            <div className="rounded-xl bg-gradient-to-r from-[#0F4593] to-[#0E3F82] text-white px-4 py-2.5 flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2 font-bold">
                <ClipboardCheck className="w-4 h-4 text-[#FBBF24]" />
                <span>Skor Kesiapan</span>
              </div>
              <span className="font-mono font-bold text-[#FBBF24]">
                {okCount}/{checks.length} Siap
              </span>
            </div>

            <div className="space-y-2">
              {checks.map((c) => (
                <div
                  key={c.label}
                  className={`rounded-lg border px-3 py-2.5 flex items-start justify-between gap-2 ${
                    c.ok ? "border-emerald-200 bg-emerald-50/70" : "border-amber-200 bg-amber-50/70"
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {c.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-bold text-slate-900">{c.label}</div>
                      <div className="text-[11px] text-slate-700">{c.detail}</div>
                    </div>
                  </div>
                  {!c.ok && c.targetPage && onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(c.targetPage!);
                      }}
                      className="px-2.5 py-1 rounded bg-white border border-amber-300 text-[11px] font-bold text-amber-900 shrink-0"
                    >
                      Buka
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        <div className="pt-2 border-t border-wan-line flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold"
          >
            Tutup
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
