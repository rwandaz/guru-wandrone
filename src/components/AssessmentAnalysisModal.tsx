import { useMemo, useState } from "react";
import { BarChart3, CheckCircle2, FileSpreadsheet } from "lucide-react";
import ExcelJS from "exceljs";
import {
  analyzeAssessmentScores,
  type StudentAssessmentRow,
} from "../utils/assessmentAnalysis";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { ModalDialog } from "./ModalDialog";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function AssessmentAnalysisModal({
  open,
  onClose,
  subjectName,
  className,
  students,
}: {
  open: boolean;
  onClose: () => void;
  subjectName: string;
  className?: string;
  students: StudentAssessmentRow[];
}) {
  const [filter, setFilter] = useState<"ALL" | "REMEDIAL" | "TUNTAS" | "PENGAYAAN">("ALL");
  const analysis = useMemo(() => analyzeAssessmentScores(students), [students]);

  const visibleRows = useMemo(
    () =>
      filter === "ALL"
        ? analysis.rows
        : analysis.rows.filter((r) => r.status === filter),
    [analysis.rows, filter]
  );

  async function handleExportExcel() {
    const wb = new ExcelJS.Workbook();
    wb.creator = "Manajemen Guru Kelas by WanDrone APP";
    const ws = wb.addWorksheet("Analisis_Ketuntasan");
    ws.addRow([`ANALISIS KETUNTASAN, REMEDIAL & PENGAYAAN — ${subjectName.toUpperCase()}`]);
    ws.addRow([`Kelas: ${className || "-"} | Ketuntasan Klasikal: ${analysis.masteryPercent}% | Rata-rata: ${analysis.averageScore ?? "-"}`]);
    ws.addRow([]);
    ws.addRow(["No", "NISN", "Nama Peserta Didik", "Nilai", "Kategori KKTP", "Status", "Tindak Lanjut"]);
    analysis.rows.forEach((r, idx) => {
      ws.addRow([idx + 1, r.nisn || "-", r.studentName, r.score ?? "", r.bandLabel, r.status, r.followUpAction]);
    });
    [6, 16, 34, 10, 26, 14, 34].forEach((w, i) => {
      ws.getColumn(i + 1).width = w;
    });
    const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    triggerBlobDownload(
      new Blob([buf], { type: XLSX_MIME }),
      `Analisis_Remedial_Pengayaan_${subjectName.replace(/\s+/g, "_")}.xlsx`
    );
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Analisis Ketuntasan — ${subjectName}`}
      subtitle="Otomatis mengelompokkan Remedial (<66), Tuntas (66–85), dan Pengayaan (86–100)"
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-3 text-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg bg-[#0A0E16] text-white p-2.5 text-center">
            <div className="font-display font-bold text-lg text-[#2DD4BF] tabular-nums">
              {analysis.masteryPercent}%
            </div>
            <div className="text-[10px] uppercase text-slate-300">Tuntas Klasikal</div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-center">
            <div className="font-display font-bold text-lg text-slate-900 tabular-nums">
              {analysis.averageScore ?? "-"}
            </div>
            <div className="text-[10px] uppercase text-slate-500">Rata-rata</div>
          </div>
          <div className="rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-center">
            <div className="font-display font-bold text-lg text-rose-800 tabular-nums">
              {analysis.remedialCount}
            </div>
            <div className="text-[10px] uppercase text-rose-700">Remedial</div>
          </div>
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2.5 text-center">
            <div className="font-display font-bold text-lg text-emerald-800 tabular-nums">
              {analysis.enrichmentCount}
            </div>
            <div className="text-[10px] uppercase text-emerald-700">Pengayaan</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "REMEDIAL", "TUNTAS", "PENGAYAAN"] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`h-8 px-3 rounded-lg border text-[11px] font-bold ${
                  filter === k
                    ? "bg-[#0A0E16] border-[#0A0E16] text-[#2DD4BF]"
                    : "bg-white border-wan-line text-slate-700"
                }`}
              >
                {k === "ALL" ? "Semua" : k === "REMEDIAL" ? "Remedial" : k === "TUNTAS" ? "Tuntas" : "Pengayaan"}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={analysis.rows.length === 0}
            onClick={handleExportExcel}
            className="h-8 px-3 rounded-lg bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-wan-line max-h-[45vh]">
          <table className="w-full text-[11.5px] min-w-[540px]">
            <thead className="bg-[#0A0E16] text-white sticky top-0">
              <tr>
                <th className="px-2.5 py-2 text-left">Nama Siswa</th>
                <th className="px-2 py-2 text-center w-16">Nilai</th>
                <th className="px-2.5 py-2 text-left w-40">Kategori KKTP</th>
                <th className="px-2.5 py-2 text-left">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {visibleRows.map((r) => (
                <tr key={r.enrollmentId}>
                  <td className="px-2.5 py-2 font-semibold text-slate-900">{r.studentName}</td>
                  <td className="px-2 py-2 text-center font-mono font-bold tabular-nums">
                    {r.score ?? "-"}
                  </td>
                  <td className="px-2.5 py-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                        r.status === "REMEDIAL"
                          ? "bg-rose-100 text-rose-800"
                          : r.status === "PENGAYAAN"
                          ? "bg-emerald-100 text-emerald-800"
                          : r.status === "TUNTAS"
                          ? "bg-teal-100 text-teal-800"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {r.status === "TUNTAS" && <CheckCircle2 className="w-3 h-3" />}
                      {r.status === "REMEDIAL" && <BarChart3 className="w-3 h-3" />}
                      {r.bandLabel}
                    </span>
                  </td>
                  <td className="px-2.5 py-2 text-slate-700">{r.followUpAction}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="pt-2 border-t border-wan-line flex justify-end">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg bg-[#0A0E16] text-[#2DD4BF] font-bold">
            Tutup
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
