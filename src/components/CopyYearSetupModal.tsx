import { useState } from "react";
import { Copy } from "lucide-react";
import { copyPortalYearSetup } from "../api/completeAdminApi";
import type { AcademicYear, ClassGroup } from "../types";
import { AlertBanner } from "./AlertBanner";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

export function CopyYearSetupModal({
  open,
  onClose,
  schoolId,
  years,
  targetYear,
  activeClass,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  schoolId: string;
  years: AcademicYear[];
  targetYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onDone?: () => void;
}) {
  const candidates = years.filter((y) => y.id !== targetYear?.id);
  const [sourceYearId, setSourceYearId] = useState(candidates[0]?.id ?? "");
  const [includeCalendar, setIncludeCalendar] = useState(true);
  const [includeSchedule, setIncludeSchedule] = useState(true);
  const [includeTp, setIncludeTp] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function handleCopy() {
    if (!targetYear || !sourceYearId) return;
    setBusy(true);
    setErr(null);
    setResultMsg(null);
    try {
      const res = await copyPortalYearSetup({
        schoolId,
        sourceYearId,
        targetYearId: targetYear.id,
        classGroupId: activeClass?.id ?? "",
        gradeLevelId: activeClass?.grade_level_id ?? null,
        includeCalendar,
        includeSchedule,
        includeTp,
      });
      if (res.warnings.length > 0) setErr(res.warnings.join(" | "));
      setResultMsg(
        `Berhasil menyalin: ${res.calendarCopied} agenda kalender, ${res.scheduleCopied} sesi jadwal, ${res.tpCopied} TP/ATP.`
      );
      onDone?.();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyalin perangkat ajar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Salin Perangkat Ajar dari TA Lalu"
      subtitle={`Tujuan: ${targetYear?.year_label ?? "-"} Semester ${targetYear?.semester ?? "-"}`}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-3 text-xs">
        {resultMsg && <AlertBanner tone="success" message={resultMsg} onClose={() => setResultMsg(null)} />}
        {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

        <div>
          <label className="block font-semibold text-wan-ink mb-1">Tahun Ajaran Sumber</label>
          <select
            value={sourceYearId}
            onChange={(e) => setSourceYearId(e.target.value)}
            className="h-9 w-full rounded-lg border border-wan-line px-2.5 bg-white font-semibold"
          >
            {candidates.length === 0 ? (
              <option value="">-- Tidak ada TA lain --</option>
            ) : (
              candidates.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.year_label} - Semester {y.semester}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-2 rounded-lg bg-wan-mist border border-wan-line p-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={includeCalendar} onChange={(e) => setIncludeCalendar(e.target.checked)} className="accent-[#0F766E]" />
            <span>Agenda Kalender Pendidikan</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={includeSchedule} onChange={(e) => setIncludeSchedule(e.target.checked)} className="accent-[#0F766E]" />
            <span>Jadwal Pelajaran Mingguan</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={includeTp} onChange={(e) => setIncludeTp(e.target.checked)} className="accent-[#0F766E]" />
            <span>TP &amp; ATP (diatur ulang ke status Terjadwal)</span>
          </label>
        </div>

        <div className="pt-2 border-t border-wan-line flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-9 px-3.5 rounded-lg border border-wan-line bg-white font-semibold">
            Tutup
          </button>
          <LoadingButton
            loading={busy}
            disabled={!sourceYearId || (!includeCalendar && !includeSchedule && !includeTp)}
            onClick={handleCopy}
            className="h-9 px-4 rounded-lg bg-[#2DD4BF] text-[#0A0E16] font-bold inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Salin Sekarang</span>
          </LoadingButton>
        </div>
      </div>
    </ModalDialog>
  );
}
