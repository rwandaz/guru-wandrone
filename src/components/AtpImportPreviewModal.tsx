import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { AtpImportPreviewData } from "../types";
import { formatAtpStatusLabel, getMonthShortLabel } from "../api/atpApi";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

export function AtpImportPreviewModal({
  data,
  busy,
  onConfirm,
  onCancel,
}: {
  data: AtpImportPreviewData | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!data) return null;

  const validRows = data.rows.filter((r) => r.matchStatus === "update" && r.targetTpId);
  const missingRows = data.rows.filter((r) => r.matchStatus === "missing_tp");
  const errorRows = data.rows.filter((r) => r.matchStatus === "error");

  return (
    <ModalDialog
      open={Boolean(data)}
      onClose={onCancel}
      busy={busy}
      maxWidthClass="max-w-4xl"
      title={`Pratinjau Impor Excel ATP — ${data.subjectName}`}
      subtitle={`File: ${data.fileName}`}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-[#2DD4BF] bg-[#CCFBF1] px-3 py-2 text-center">
            <div className="font-display font-bold text-lg text-[#0A0E16]">{validRows.length}</div>
            <div className="text-[11px] font-semibold text-[#0F766E]">Siap Perbarui</div>
          </div>
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-center">
            <div className="font-display font-bold text-lg text-amber-900">
              {missingRows.length}
            </div>
            <div className="text-[11px] font-semibold text-amber-800">TP Tidak Ditemukan</div>
          </div>
          <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-center">
            <div className="font-display font-bold text-lg text-rose-900">{errorRows.length}</div>
            <div className="text-[11px] font-semibold text-rose-800">Baris Error</div>
          </div>
        </div>

        <div className="text-[11px] text-wan-slate">
          File: <span className="font-mono font-semibold text-wan-ink">{data.fileName}</span>
        </div>

        <div className="overflow-x-auto border border-wan-line rounded-lg max-h-[380px]">
          <table className="w-full text-xs border-collapse min-w-[640px]">
            <thead className="bg-[#0A0E16] text-white sticky top-0">
              <tr>
                <th className="px-2.5 py-2 text-center w-12">Baris</th>
                <th className="px-2.5 py-2 text-center w-20">Kode TP</th>
                <th className="px-2.5 py-2 text-left">Lingkup Materi / KKTP</th>
                <th className="px-2.5 py-2 text-center w-12">JP</th>
                <th className="px-2.5 py-2 text-center w-20">Jadwal</th>
                <th className="px-2.5 py-2 text-center w-20">Status</th>
                <th className="px-2.5 py-2 text-left w-44">Validasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.rows.map((r) => (
                <tr
                  key={r.rowKey}
                  className={
                    r.matchStatus === "error"
                      ? "bg-rose-50"
                      : r.matchStatus === "missing_tp"
                      ? "bg-amber-50"
                      : "bg-white"
                  }
                >
                  <td className="px-2.5 py-2 text-center font-mono">{r.rowNumber}</td>
                  <td className="px-2.5 py-2 text-center font-mono font-bold">{r.tpCode}</td>
                  <td className="px-2.5 py-2">
                    <div className="font-semibold text-wan-ink">
                      {r.materialScope || r.tpDescription || "-"}
                    </div>
                    {r.kktpCriteria && (
                      <div className="text-[11px] text-slate-600 truncate max-w-xs">
                        KKTP: {r.kktpCriteria}
                      </div>
                    )}
                  </td>
                  <td className="px-2.5 py-2 text-center font-mono">{r.jpAllocation ?? "-"}</td>
                  <td className="px-2.5 py-2 text-center">
                    {r.plannedMonth
                      ? `${getMonthShortLabel(r.plannedMonth)}${
                          r.plannedWeek ? ` M${r.plannedWeek}` : ""
                        }`
                      : "-"}
                  </td>
                  <td className="px-2.5 py-2 text-center">{formatAtpStatusLabel(r.status)}</td>
                  <td className="px-2.5 py-2">
                    {r.matchStatus === "update" ? (
                      <span className="inline-flex items-center gap-1 text-[#0F766E] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Siap Perbarui
                      </span>
                    ) : r.matchStatus === "missing_tp" ? (
                      <span className="inline-flex items-center gap-1 text-amber-800 font-semibold text-[11px]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> Dilewati (TP tdk ada)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-800 font-semibold text-[11px]">
                        <XCircle className="w-3.5 h-3.5 shrink-0" /> {r.errorReason}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-3 border-t border-wan-line flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-[11px] text-slate-600">
            Hanya baris berstatus <strong>Siap Perbarui</strong> ({validRows.length}) yang akan
            disimpan.
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="h-9 px-3.5 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold text-wan-ink disabled:opacity-50"
            >
              Batal
            </button>
            <LoadingButton
              loading={busy}
              disabled={validRows.length === 0}
              onClick={onConfirm}
              className="h-9 px-4 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold disabled:bg-slate-200 disabled:text-slate-500"
            >
              Terapkan {validRows.length} Baris ATP
            </LoadingButton>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
