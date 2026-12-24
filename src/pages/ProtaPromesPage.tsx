import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarRange,
  FileSpreadsheet,
  ListChecks,
  Printer,
} from "lucide-react";
import {
  computeProtaPromesSummary,
  formatAtpStatusLabel,
  getMonthFullLabel,
  getSemesterMonthsList,
  listAtpItems,
  listYearAtpItemsForProta,
} from "../api/atpApi";
import { getRecommendedWeeklyJp } from "../utils/kurikulumJp";
import { webApi } from "../api/webApi";
import { ActionDropdown } from "../components/ActionDropdown";
import { AlertBanner } from "../components/AlertBanner";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { LockBanner } from "../components/LockBanner";
import { PageHeaderCard } from "../components/PageHeaderCard";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import type {
  AcademicYear,
  AtpTpItem,
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
  Subject,
  UserSession,
} from "../types";
import { buildProtaPromesExcelBuffer } from "../utils/atpExport";
import {
  buildProtaPromesExcelFileName,
  buildProtaPromesPdfFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function ProtaPromesPage({
  session,
  school,
  activeYear,
  activeClass,
  onNavigate,
}: {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate: (page: PageId) => void;
}) {
  const academicYearId = activeYear?.id ?? "";
  const isLocked = Boolean(activeYear?.is_final_locked);
  const semester = activeYear?.semester === 2 ? 2 : 1;
  const months = useMemo(() => getSemesterMonthsList(semester), [semester]);

  const [tab, setTab] = useState<"promes" | "prota">("promes");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [items, setItems] = useState<AtpTpItem[]>([]);
  const [yearItems, setYearItems] = useState<AtpTpItem[]>([]);
  const [yearSemesters, setYearSemesters] = useState<number[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const summary = useMemo(() => computeProtaPromesSummary(items), [items]);

  useEffect(() => {
    let cancelled = false;
    webApi
      .listSubjects()
      .then((list) => {
        if (cancelled) return;
        const activeList = list.filter((s) => s.is_active);
        setSubjects(activeList);
        if (activeList.length > 0 && !selectedSubjectId) {
          setSelectedSubjectId(activeList[0].id);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setErr(e instanceof Error ? e.message : "Gagal memuat mata pelajaran.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadData = useCallback(async () => {
    if (!academicYearId || !selectedSubjectId) {
      setItems([]);
      setYearItems([]);
      setYearSemesters([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const [semRes, yrRes] = await Promise.all([
        listAtpItems({
          academicYearId,
          subjectId: selectedSubjectId,
          gradeLevelId: activeClass?.grade_level_id ?? null,
        }),
        listYearAtpItemsForProta({
          yearLabel: activeYear?.year_label ?? "",
          subjectId: selectedSubjectId,
          gradeLevelId: activeClass?.grade_level_id ?? null,
          fallbackAcademicYearId: academicYearId,
        }),
      ]);
      setItems(semRes.items);
      setYearItems(yrRes.items.length > 0 ? yrRes.items : semRes.items);
      setYearSemesters(yrRes.semestersFound);
      setSchemaStatus(semRes.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat data Prota & Promes.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, selectedSubjectId, activeClass?.grade_level_id, activeYear?.year_label]);

  const activeItems = tab === "prota" ? yearItems : items;
  const recommendedJp = useMemo(
    () =>
      getRecommendedWeeklyJp({
        subject: selectedSubject,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
      }),
    [selectedSubject, activeClass?.grade_label, activeClass?.grade_level_id]
  );
  const yearTotalJp = useMemo(
    () => yearItems.reduce((s, it) => s + (it.jp_allocation ?? 0), 0),
    [yearItems]
  );
  const semesterTotalJp = useMemo(
    () => items.reduce((s, it) => s + (it.jp_allocation ?? 0), 0),
    [items]
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleExportExcel() {
    const targetItems = tab === "prota" ? yearItems : items;
    if (!selectedSubject || targetItems.length === 0) return;
    try {
      const buf = await buildProtaPromesExcelBuffer({
        school,
        activeYear,
        activeClass,
        subjectName: selectedSubject.name,
        items: targetItems,
      });
      const fileName = buildProtaPromesExcelFileName({
        subjectName: selectedSubject.name,
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Berhasil mengekspor Prota & Promes: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengekspor Excel.");
    }
  }

  function openPdf(mode: "prota" | "promes") {
    if (!selectedSubject) return;
    const fileName = buildProtaPromesPdfFileName({
      mode,
      subjectName: selectedSubject.name,
      className: activeClass?.name ?? null,
      academicYear: activeYear,
    });
    setPdfSpec({
      kind: "prota_promes",
      mode,
      title: `${mode === "prota" ? "Program Tahunan (Prota)" : "Program Semester (Promes)"} — ${
        selectedSubject.name
      }`,
      fileName,
      school,
      activeYear,
      activeClass,
      session,
      subjectName: selectedSubject.name,
      items: mode === "prota" ? yearItems : items,
    });
  }

  if (!academicYearId) {
    return (
      <EmptyStateBanner
        title="Belum Ada Tahun Ajaran Aktif"
        description="Pilih Tahun Ajaran terlebih dahulu untuk menampilkan matriks Prota & Promes."
        actionLabel="Buka Tahun Ajaran"
        targetPage="academic_years"
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      <PageHeaderCard
        title="Prota & Promes Otomatis"
        subtitle="Program Semester dan Program Tahunan tersusun otomatis dari urutan ATP, alokasi JP, dan bulan target yang Anda atur."
        icon={<CalendarRange className="w-5 h-5" />}
        badges={
          <span className="px-2 py-0.5 rounded bg-[#CCFBF1] border border-[#2DD4BF] text-[#0F766E] text-[10px] font-bold font-mono">
            {summary.totalJp} JP · {summary.mappedTp}/{summary.totalTp} TP
          </span>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate("atp")}
              className="h-10 sm:h-9 px-3 rounded-lg border border-[#0F766E] bg-[#CCFBF1] hover:bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <ListChecks className="w-4 h-4" />
              <span>Atur di ATP</span>
            </button>
            <ActionDropdown
              label="Cetak / Excel"
              items={[
                {
                  key: "pdf_promes",
                  label: "Pratinjau & Cetak Promes (A4/F4 Landscape)",
                  icon: <Printer className="w-4 h-4" />,
                  disabled: !selectedSubject || items.length === 0,
                  onClick: () => openPdf("promes"),
                },
                {
                  key: "pdf_prota",
                  label: "Pratinjau & Cetak Prota (A4/F4 Portrait)",
                  icon: <Printer className="w-4 h-4" />,
                  disabled: !selectedSubject || items.length === 0,
                  onClick: () => openPdf("prota"),
                },
                {
                  key: "xlsx_prota_promes",
                  label: "Ekspor Excel Prota & Promes (.xlsx)",
                  icon: <FileSpreadsheet className="w-4 h-4" />,
                  disabled: !selectedSubject || items.length === 0,
                  onClick: handleExportExcel,
                },
              ]}
            />
          </>
        }
      />

      {isLocked && <LockBanner />}
      {!schemaStatus.ready && schemaStatus.warningMessage && (
        <EmptyStateBanner
          tone="info"
          title="Menunggu Migrasi Database 026"
          description={schemaStatus.warningMessage}
        />
      )}
      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
      {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

      {/* Filter & Tab Strip */}
      <div className="bg-white rounded-lg border border-wan-line p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="grid grid-cols-2 sm:flex items-center gap-1.5 whitespace-nowrap w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setTab("promes")}
            className={`h-10 sm:h-9 px-3 sm:px-3.5 rounded-lg text-xs font-bold border transition-colors ${
              tab === "promes"
                ? "bg-[#0A0E16] border-[#0A0E16] text-[#2DD4BF]"
                : "bg-white border-wan-line text-wan-slate hover:border-[#0F766E]"
            }`}
          >
            <span className="sm:hidden">Promes</span>
            <span className="hidden sm:inline">1. Program Semester (Promes)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("prota")}
            className={`h-10 sm:h-9 px-3 sm:px-3.5 rounded-lg text-xs font-bold border transition-colors ${
              tab === "prota"
                ? "bg-[#0A0E16] border-[#0A0E16] text-[#2DD4BF]"
                : "bg-white border-wan-line text-wan-slate hover:border-[#0F766E]"
            }`}
          >
            <span className="sm:hidden">Prota</span>
            <span className="hidden sm:inline">2. Program Tahunan (Prota)</span>
          </button>
        </div>

        <select
          value={selectedSubjectId}
          onChange={(e) => setSelectedSubjectId(e.target.value)}
          className="h-10 sm:h-9 w-full sm:w-64 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-semibold text-wan-ink"
        >
          {subjects.length === 0 ? (
            <option value="">-- Belum Ada Mapel --</option>
          ) : (
            subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))
          )}
        </select>
      </div>

      {tab === "promes" && items.length > 0 && (() => {
        const diff = semesterTotalJp - recommendedJp.jpPerSemester;
        const badgeCls =
          diff === 0
            ? "bg-emerald-100 text-emerald-800"
            : diff < 0
            ? "bg-amber-100 text-amber-900"
            : "bg-rose-100 text-rose-800";
        const badgeText =
          diff === 0
            ? "Sesuai Target"
            : diff < 0
            ? `Kurang ${Math.abs(diff)} JP`
            : `Lebih ${diff} JP`;
        return (
          <div className="rounded-lg border border-[#0F766E]/30 bg-[#CCFBF1]/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-800">
              <strong>Promes Semester {semester}</strong> — Total terencana:{" "}
              <strong className="font-mono text-[#0F766E]">{semesterTotalJp} JP</strong> vs target resmi{" "}
              <strong className="font-mono">{recommendedJp.jpPerSemester} JP</strong> (
              {recommendedJp.jpPerWeek} JP/mgg × {recommendedJp.effectiveWeeksPerSemester} mgg).
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}`}>
              {badgeText}
            </span>
          </div>
        );
      })()}

      {tab === "prota" && activeItems.length > 0 && (() => {
        const diff = yearTotalJp - recommendedJp.jpPerYear;
        const badgeCls =
          diff === 0
            ? "bg-emerald-100 text-emerald-800"
            : diff < 0
            ? "bg-amber-100 text-amber-900"
            : "bg-rose-100 text-rose-800";
        const badgeText =
          diff === 0
            ? "Sesuai Target"
            : diff < 0
            ? `Kurang ${Math.abs(diff)} JP`
            : `Lebih ${diff} JP`;
        return (
          <div className="rounded-lg border border-[#0F766E]/30 bg-[#CCFBF1]/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-800">
              <strong>Prota 1 Tahun ({activeYear?.year_label || "-"})</strong> — menggabungkan{" "}
              {yearSemesters.length >= 2
                ? "Semester 1 (Ganjil) & Semester 2 (Genap)"
                : `Semester ${yearSemesters[0] ?? semester}`}
              . Total terencana:{" "}
              <strong className="font-mono text-[#0F766E]">{yearTotalJp} JP</strong> vs target resmi{" "}
              <strong className="font-mono">{recommendedJp.jpPerYear} JP</strong> (
              {recommendedJp.jpPerWeek} JP/mgg × {recommendedJp.effectiveWeeksPerYear} mgg).
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badgeCls}`}>
              {badgeText}
            </span>
          </div>
        );
      })()}

      {loading ? (
        <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
          Memuat matriks Prota &amp; Promes...
        </div>
      ) : items.length === 0 ? (
        <EmptyStateBanner
          tone="info"
          title="Belum Ada Data ATP untuk Dipetakan"
          description="Tambahkan Tujuan Pembelajaran di CP & TP lalu atur alokasi JP dan bulan target di menu ATP."
          actionLabel="Buka ATP"
          targetPage="atp"
          onNavigate={onNavigate}
        />
      ) : tab === "promes" ? (
        <div className="bg-white rounded-lg border border-wan-line overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[700px]">
            <thead className="bg-[#0A0E16] text-white">
              <tr>
                <th className="px-2.5 py-2.5 text-center w-10">No</th>
                <th className="px-2.5 py-2.5 text-center w-20">Kode TP</th>
                <th className="px-3 py-2.5 text-left">Lingkup Materi / TP</th>
                <th className="px-2 py-2.5 text-center w-12">JP</th>
                {months.map((m) => (
                  <th key={m.month} className="px-2 py-2.5 text-center w-16">
                    {m.shortLabel}
                  </th>
                ))}
                <th className="px-2.5 py-2.5 text-center w-24">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                  <td className="px-2.5 py-2 text-center font-mono font-bold text-[#0A0E16]">
                    {item.tp_code}
                  </td>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-wan-ink">
                      {item.material_scope || item.description}
                    </div>
                  </td>
                  <td className="px-2 py-2 text-center font-mono font-bold tabular-nums">
                    {item.jp_allocation ?? "-"}
                  </td>
                  {months.map((m) => {
                    const hit = item.planned_month === m.month;
                    return (
                      <td key={m.month} className="px-1.5 py-2 text-center">
                        {hit ? (
                          <span
                            className={`inline-flex items-center justify-center rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                              item.status === "COMPLETED"
                                ? "bg-[#0F766E] text-white"
                                : item.status === "IN_PROGRESS"
                                ? "bg-amber-300 text-[#0A0E16]"
                                : "bg-[#2DD4BF] text-[#0A0E16]"
                            }`}
                          >
                            {item.jp_allocation ?? "✓"}
                            {item.planned_week ? `·M${item.planned_week}` : ""}
                          </span>
                        ) : (
                          <span className="text-slate-300">-</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-2.5 py-2 text-center">
                    <span className="text-[11px] font-semibold">
                      {formatAtpStatusLabel(item.status)}
                    </span>
                  </td>
                </tr>
              ))}
              <tr className="bg-[#CCFBF1] font-bold text-[#0A0E16]">
                <td colSpan={3} className="px-3 py-2 text-right">
                  TOTAL JP PER BULAN
                </td>
                <td className="px-2 py-2 text-center font-mono tabular-nums">{summary.totalJp}</td>
                {months.map((m) => (
                  <td key={m.month} className="px-2 py-2 text-center font-mono tabular-nums">
                    {summary.monthlyJp[m.month] || "-"}
                  </td>
                ))}
                <td className="px-2.5 py-2 text-center">-</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-wan-line overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[600px]">
            <thead className="bg-[#0A0E16] text-white">
              <tr>
                <th className="px-2.5 py-2.5 text-center w-12">No</th>
                <th className="px-2.5 py-2.5 text-center w-14">Smt</th>
                <th className="px-2.5 py-2.5 text-center w-20">Kode TP</th>
                <th className="px-3 py-2.5 text-left">Tujuan Pembelajaran</th>
                <th className="px-2.5 py-2.5 text-center w-20">Alokasi JP</th>
                <th className="px-3 py-2.5 text-center w-36">Bulan &amp; Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {yearItems.map((item, idx) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-2.5 py-2 text-center font-mono">{idx + 1}</td>
                  <td className="px-2.5 py-2 text-center">{item.target_semester}</td>
                  <td className="px-2.5 py-2 text-center font-mono font-bold">{item.tp_code}</td>
                  <td className="px-3 py-2">
                    {item.material_scope && (
                      <div className="font-bold text-wan-ink">{item.material_scope}</div>
                    )}
                    <div className="text-wan-slate">{item.description}</div>
                  </td>
                  <td className="px-2.5 py-2 text-center font-mono font-bold tabular-nums">
                    {item.jp_allocation ?? "-"}
                  </td>
                  <td className="px-3 py-2 text-center">
                    {getMonthFullLabel(item.planned_month)} · {formatAtpStatusLabel(item.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PortalPdfPreviewModal
        open={Boolean(pdfSpec)}
        spec={pdfSpec}
        initialPaperSize="A4"
        onClose={() => setPdfSpec(null)}
      />
    </div>
  );
}
