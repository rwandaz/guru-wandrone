import { useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Clock, Sparkles, Target, Users } from "lucide-react";
import { seedDefaultAcademicCalendar } from "../api/learningPortalApi";
import type { AcademicYear, ClassGroup, PageId } from "../types";
import { AlertBanner } from "./AlertBanner";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

interface QuickSemesterSetupModalProps {
  open: boolean;
  onClose: () => void;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  studentCount: number;
  effectiveWeeks: number;
  scheduleCount: number;
  tpCount: number;
  atpCount: number;
  onSeeded: () => void;
  onNavigate: (page: PageId, shell: "portal" | "erapor") => void;
}

export function QuickSemesterSetupModal({
  open,
  onClose,
  activeYear,
  activeClass,
  studentCount,
  effectiveWeeks,
  scheduleCount,
  tpCount,
  atpCount,
  onSeeded,
  onNavigate,
}: QuickSemesterSetupModalProps) {
  const [seeding, setSeeding] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const isLocked = Boolean(activeYear?.is_final_locked);

  async function handleFillCalendar() {
    if (!activeYear || isLocked) return;
    setSeeding(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await seedDefaultAcademicCalendar(activeYear);
      setMsg(
        res.addedCount > 0
          ? `Kalender terisi ${res.addedCount} agenda standar (termasuk Libur Nasional, Awal Ramadhan & Idul Fitri).`
          : "Seluruh agenda kalender standar sudah lengkap sebelumnya."
      );
      onSeeded();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengisi kalender otomatis.");
    } finally {
      setSeeding(false);
    }
  }

  const steps = [
    {
      key: "students",
      label: "Data Peserta Didik",
      desc: studentCount > 0 ? `${studentCount} siswa siap dipakai` : "Impor Excel / E-Raport Dapodik",
      done: studentCount > 0,
      icon: Users,
      action: () => {
        onClose();
        onNavigate("students", "portal");
      },
    },
    {
      key: "calendar",
      label: "Kalender Pendidikan Lengkap",
      desc:
        effectiveWeeks > 0
          ? `${effectiveWeeks} minggu efektif tercatat`
          : "Isi 1-klik termasuk Ramadhan & Idul Fitri",
      done: effectiveWeeks > 0,
      icon: CalendarDays,
      inlineSeed: true,
      action: () => {
        onClose();
        onNavigate("calendar", "portal");
      },
    },
    {
      key: "schedule",
      label: "Jadwal Pelajaran Mingguan",
      desc: scheduleCount > 0 ? `${scheduleCount} slot jadwal aktif` : "Wajib agar Jurnal otomatis jalan",
      done: scheduleCount > 0,
      icon: Clock,
      action: () => {
        onClose();
        onNavigate("schedule", "portal");
      },
    },
    {
      key: "tp",
      label: "CP, TP & ATP",
      desc:
        tpCount > 0
          ? `${tpCount} TP · ${atpCount} unit ATP`
          : "Tarik cepat dari Panduan Resmi Kemendikdasmen",
      done: tpCount > 0 && atpCount > 0,
      icon: Target,
      action: () => {
        onClose();
        onNavigate(tpCount === 0 ? "cp_tp" : "atp", "portal");
      },
    },
  ];

  return (
    <ModalDialog
      open={open}
      onClose={() => !seeding && onClose()}
      busy={seeding}
      maxWidthClass="max-w-lg"
      title="Siapkan Semester Baru"
      subtitle={
        activeYear
          ? `${activeClass?.name ? `Kelas ${activeClass.name} · ` : ""}TA ${activeYear.year_label} Semester ${activeYear.semester}`
          : "Lengkapi 4 langkah awal agar seluruh menu otomatis siap pakai"
      }
    >
      <div className="space-y-3 text-xs">
        {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
        {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

        <div className="space-y-2">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.key}
                className={`rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  s.done ? "border-emerald-200 bg-emerald-50/50" : "border-wan-line bg-white"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      s.done ? "bg-emerald-100 text-emerald-700" : "bg-blue-50 text-[#0E3F82]"
                    }`}
                  >
                    {s.done ? <CheckCircle2 className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-wan-ink leading-tight">{s.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{s.desc}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {s.inlineSeed && activeYear && !isLocked && (
                    <LoadingButton
                      loading={seeding}
                      disabled={seeding}
                      icon={<Sparkles className="w-3.5 h-3.5" />}
                      onClick={() => void handleFillCalendar()}
                      className="h-9 px-2.5 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-[11px] font-bold"
                    >
                      Isi Otomatis
                    </LoadingButton>
                  )}
                  <button
                    type="button"
                    onClick={s.action}
                    className="h-9 px-2.5 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-[11px] font-semibold text-wan-ink inline-flex items-center gap-1"
                  >
                    <span>Buka</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-2 border-t border-wan-line">
          <button
            type="button"
            disabled={seeding}
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold text-wan-ink"
          >
            Selesai
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
