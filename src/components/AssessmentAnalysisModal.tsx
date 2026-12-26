import { useEffect, useMemo, useState } from "react";
import { BarChart3, CheckCircle2, FileSpreadsheet, Printer, Save } from "lucide-react";
import {
  loadRemedialRecords,
  saveRemedialRecord,
  type RemedialEnrichmentRecord,
} from "../api/completeAdminApi";
import {
  analyzeAssessmentScores,
  type StudentAssessmentRow,
} from "../utils/assessmentAnalysis";
import type { ClassGroup, School, UserSession } from "../types";
import { formatDateId } from "../utils/dateFormat";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { resolveSchoolReportPlace } from "../utils/textFormat";
import { AlertBanner } from "./AlertBanner";
import { ModalDialog } from "./ModalDialog";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function AssessmentAnalysisModal({
  open,
  onClose,
  schoolId = "",
  academicYearId = "",
  classGroupId = "",
  subjectId = "",
  subjectName,
  className,
  school,
  activeClass,
  session,
  students,
}: {
  open: boolean;
  onClose: () => void;
  schoolId?: string;
  academicYearId?: string;
  classGroupId?: string;
  subjectId?: string;
  subjectName: string;
  className?: string;
  school?: School | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  students: StudentAssessmentRow[];
}) {
  const [filter, setFilter] = useState<"ALL" | "REMEDIAL" | "TUNTAS" | "PENGAYAAN">("ALL");
  const [records, setRecords] = useState<Record<string, RemedialEnrichmentRecord>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const analysis = useMemo(() => analyzeAssessmentScores(students), [students]);

  useEffect(() => {
    if (!open || !academicYearId || !subjectId) return;
    let cancelled = false;
    loadRemedialRecords({ schoolId, academicYearId, classGroupId, subjectId })
      .then((list) => {
        if (cancelled) return;
        const map: Record<string, RemedialEnrichmentRecord> = {};
        list.forEach((r) => {
          map[r.student_enrollment_id] = r;
        });
        setRecords(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, schoolId, academicYearId, classGroupId, subjectId]);

  const visibleRows = useMemo(
    () =>
      filter === "ALL"
        ? analysis.rows
        : analysis.rows.filter((r) => r.status === filter),
    [analysis.rows, filter]
  );

  function updateDraft(enrollmentId: string, patch: Partial<RemedialEnrichmentRecord>, programType: "REMEDIAL" | "PENGAYAAN", originalScore: number | null) {
    setRecords((prev) => ({
      ...prev,
      [enrollmentId]: {
        school_id: schoolId,
        academic_year_id: academicYearId,
        class_group_id: classGroupId,
        subject_id: subjectId,
        student_enrollment_id: enrollmentId,
        program_type: programType,
        original_score: originalScore,
        follow_up_score: prev[enrollmentId]?.follow_up_score ?? null,
        activity_note: prev[enrollmentId]?.activity_note ?? "",
        activity_date: prev[enrollmentId]?.activity_date ?? new Date().toISOString().slice(0, 10),
        ...patch,
      },
    }));
  }

  async function handleSaveFollowUp(enrollmentId: string) {
    const rec = records[enrollmentId];
    if (!rec) return;
    setSavingId(enrollmentId);
    setMsg(null);
    try {
      await saveRemedialRecord(rec);
      setMsg("Catatan tindak lanjut berhasil disimpan.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleExportExcel() {
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    wb.creator = "Manajemen Guru Kelas by WanDrone APP";
    const ws = wb.addWorksheet("Analisis_Ketuntasan");
    ws.addRow([`ANALISIS KETUNTASAN, REMEDIAL & PENGAYAAN — ${subjectName.toUpperCase()}`]);
    ws.addRow([`Kelas: ${className || "-"} | Ketuntasan Klasikal: ${analysis.masteryPercent}% | Rata-rata: ${analysis.averageScore ?? "-"}`]);
    ws.addRow([]);
    ws.addRow(["No", "NISN", "Nama Peserta Didik", "Nilai Awal", "Kategori KKTP", "Status", "Nilai Perbaikan", "Catatan Tindak Lanjut"]);
    analysis.rows.forEach((r, idx) => {
      const rec = records[r.enrollmentId];
      ws.addRow([
        idx + 1,
        r.nisn || "-",
        r.studentName,
        r.score ?? "",
        r.bandLabel,
        r.status,
        rec?.follow_up_score ?? "",
        rec?.activity_note || r.followUpAction,
      ]);
    });
    [6, 16, 32, 11, 24, 13, 14, 34].forEach((w, i) => {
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
      subtitle="Otomatis mengelompokkan Remedial (<66), Tuntas (66–85), dan Pengayaan (86–100) + simpan nilai perbaikan"
      maxWidthClass="max-w-5xl"
    >
      <div className="space-y-3 text-xs">
        {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg bg-[#0E3F82] text-white p-2.5 text-center">
            <div className="font-display font-bold text-lg text-[#FBBF24] tabular-nums">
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
                    ? "bg-[#0E3F82] border-[#0E3F82] text-white"
                    : "bg-white border-wan-line text-slate-700"
                }`}
              >
                {k === "ALL" ? "Semua" : k === "REMEDIAL" ? "Remedial" : k === "TUNTAS" ? "Tuntas" : "Pengayaan"}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={visibleRows.length === 0}
              onClick={() => {
                const win = window.open("", "_blank", "width=920,height=700");
                if (!win) {
                  setMsg("Jendela cetak diblokir browser. Izinkan popup untuk mencetak Berita Acara.");
                  return;
                }
                const esc = (s: string) =>
                  String(s || "")
                    .replace(/&/g, "&amp;")
                    .replace(/</g, "&lt;")
                    .replace(/>/g, "&gt;");
                const rowsHtml = visibleRows
                  .map((r, i) => {
                    const rec = records[r.enrollmentId];
                    return `<tr>
                      <td style="text-align:center">${i + 1}</td>
                      <td>${esc(r.studentName)}</td>
                      <td style="text-align:center">${r.score ?? "-"}</td>
                      <td style="text-align:center">${esc(r.bandLabel)}</td>
                      <td style="text-align:center">${esc(r.status)}</td>
                      <td style="text-align:center">${rec?.follow_up_score ?? "-"}</td>
                      <td>${esc(rec?.activity_note || r.followUpAction || "-")}</td>
                    </tr>`;
                  })
                  .join("");
                const placeCity = resolveSchoolReportPlace(school, "Kota");
                const dateLabel = formatDateId(new Date());
                const principalName = school?.principal_name?.trim() || "............................";
                const principalNip = school?.principal_nip?.trim() || "-";
                const teacherName =
                  activeClass?.homeroom_teacher_name?.trim() ||
                  session?.full_name?.trim() ||
                  "............................";
                const teacherNip =
                  activeClass?.homeroom_teacher_nip?.trim() ||
                  session?.nip?.trim() ||
                  "-";
                const kopHtml = school?.name
                  ? `<div style="text-align:center;border-bottom:2px solid #0f172a;padding-bottom:8px;margin-bottom:12px"><div style="font-size:15px;font-weight:700;text-transform:uppercase">${esc(school.name)}</div><div style="font-size:10px;color:#334155">${esc([school.npsn ? `NPSN: ${school.npsn}` : "", school.address || ""].filter(Boolean).join(" · "))}</div></div>`
                  : "";
                win.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Berita Acara Remedial & Pengayaan</title>
                  <style>body{font-family:Arial,sans-serif;padding:24px;color:#0f172a}h2{margin:0;text-align:center;font-size:14px}p{text-align:center;font-size:11px;color:#475569;margin:4px 0 14px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #334155;padding:6px 8px}th{background:#e2e8f0}.sig{display:flex;justify-content:space-between;margin-top:20px;font-size:11px;text-align:center;page-break-inside:avoid;break-inside:avoid;page-break-before:avoid;break-before:avoid}.sp{height:44px}</style></head>
                  <body>${kopHtml}<h2>BERITA ACARA PROGRAM REMEDIAL & PENGAYAAN</h2>
                  <p>${esc(subjectName)} · Kelas ${esc(className || activeClass?.name || "-")} · Ketuntasan Klasikal: ${analysis.masteryPercent}%</p>
                  <table><thead><tr><th>No</th><th>Nama Peserta Didik</th><th>Nilai Awal</th><th>Kategori KKTP</th><th>Status</th><th>Nilai Perbaikan</th><th>Catatan Tindak Lanjut</th></tr></thead><tbody>${rowsHtml}</tbody></table>
                  <div class="sig"><div>Mengetahui,<br>Kepala Sekolah,<div class="sp"></div><strong style="text-decoration:underline">${esc(principalName)}</strong><br>NIP ${esc(principalNip)}</div><div>${esc(placeCity)}, ${esc(dateLabel)}<br>Guru Kelas,<div class="sp"></div><strong style="text-decoration:underline">${esc(teacherName)}</strong><br>NIP ${esc(teacherNip)}</div></div>
                  <script>window.onload=function(){window.print();}</script></body></html>`);
                win.document.close();
              }}
              className="h-8 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5 text-[#0E3F82]" />
              <span>Cetak Berita Acara</span>
            </button>
            <button
              type="button"
              disabled={analysis.rows.length === 0}
              onClick={handleExportExcel}
              className="h-8 px-3 rounded-lg bg-[#0E3F82] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor Excel</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-wan-line max-h-[45vh]">
          <table className="w-full text-[11.5px] min-w-[680px]">
            <thead className="bg-[#0E3F82] text-white sticky top-0">
              <tr>
                <th className="px-2.5 py-2 text-left">Nama Siswa</th>
                <th className="px-2 py-2 text-center w-14">Nilai</th>
                <th className="px-2.5 py-2 text-left w-40">Kategori KKTP</th>
                <th className="px-2 py-2 text-center w-24">Perbaikan</th>
                <th className="px-2.5 py-2 text-left">Catatan Tindak Lanjut</th>
                <th className="px-2 py-2 text-center w-16">Simpan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {visibleRows.map((r) => {
                const canFollow = r.status === "REMEDIAL" || r.status === "PENGAYAAN";
                const rec = records[r.enrollmentId];
                return (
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
                    <td className="px-2 py-1.5 text-center">
                      {canFollow ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={rec?.follow_up_score ?? ""}
                          onChange={(e) =>
                            updateDraft(
                              r.enrollmentId,
                              { follow_up_score: e.target.value === "" ? null : Number(e.target.value) },
                              r.status === "REMEDIAL" ? "REMEDIAL" : "PENGAYAAN",
                              r.score
                            )
                          }
                          placeholder="-"
                          className="h-7 w-16 rounded border border-slate-300 px-1.5 text-center font-mono text-[11px]"
                        />
                      ) : (
                        <span className="text-slate-300">-</span>
                      )}
                    </td>
                    <td className="px-2 py-1.5">
                      {canFollow ? (
                        <input
                          value={rec?.activity_note ?? ""}
                          onChange={(e) =>
                            updateDraft(
                              r.enrollmentId,
                              { activity_note: e.target.value },
                              r.status === "REMEDIAL" ? "REMEDIAL" : "PENGAYAAN",
                              r.score
                            )
                          }
                          placeholder={r.followUpAction}
                          className="h-7 w-full rounded border border-slate-300 px-2 text-[11px]"
                        />
                      ) : (
                        <span className="text-slate-500">{r.followUpAction}</span>
                      )}
                    </td>
                    <td className="px-2 py-1.5 text-center">
                      {canFollow && (
                        <button
                          type="button"
                          disabled={savingId === r.enrollmentId || !rec}
                          onClick={() => handleSaveFollowUp(r.enrollmentId)}
                          aria-label="Simpan tindak lanjut"
                          className="h-7 w-7 inline-flex items-center justify-center rounded bg-[#0E3F82] text-white disabled:opacity-30"
                        >
                          <Save className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pt-2 border-t border-wan-line flex justify-end">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg bg-[#0E3F82] text-white font-bold">
            Tutup
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
