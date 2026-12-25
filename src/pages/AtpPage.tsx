import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  ListChecks,
  Printer,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import {
  buildAutoDistributedAtpPlan,
  bulkUpdateAtpItems,
  computeProtaPromesSummary,
  formatAtpStatusLabel,
  getMonthShortLabel,
  getSemesterMonthsList,
  listAtpItems,
  sortAtpItems,
  updateAtpItem,
} from "../api/atpApi";
import { listAcademicCalendarEvents } from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import { ActionDropdown } from "../components/ActionDropdown";
import { AlertBanner } from "../components/AlertBanner";
import { AtpAutoGenerateModal } from "../components/AtpAutoGenerateModal";
import { AtpImportPreviewModal } from "../components/AtpImportPreviewModal";
import { AtpRubricModal } from "../components/AtpRubricModal";
import { ExamAdminModal } from "../components/ExamAdminModal";
import { ModulAjarModal } from "../components/ModulAjarModal";
import { PedomanPickerModal, type SelectedPedomanTp } from "../components/PedomanPickerModal";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { LoadingButton } from "../components/LoadingButton";
import { LockBanner } from "../components/LockBanner";
import { ModalDialog } from "../components/ModalDialog";
import { PageHeaderCard } from "../components/PageHeaderCard";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import type {
  AcademicCalendarEvent,
  AcademicYear,
  AtpImportPreviewData,
  AtpStatus,
  AtpTpItem,
  AtpUpdateInput,
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
  Student,
  Subject,
  UserSession,
} from "../types";
import {
  buildAtpExcelBuffer,
  buildAtpTemplateExcelBuffer,
  parseAtpImportExcel,
} from "../utils/atpExport";
import {
  buildAtpExcelFileName,
  buildAtpPdfFileName,
  buildTemplateAtpExcelFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { getRecommendedWeeklyJp } from "../utils/kurikulumJp";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function AtpPage({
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
  const semesterMonths = useMemo(() => getSemesterMonthsList(semester), [semester]);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [items, setItems] = useState<AtpTpItem[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Edit modal state
  const [editing, setEditing] = useState<AtpTpItem | null>(null);
  const [rubricItem, setRubricItem] = useState<AtpTpItem | null>(null);
  const [modulItem, setModulItem] = useState<AtpTpItem | null>(null);
  const [examOpen, setExamOpen] = useState(false);
  const [pedomanOpen, setPedomanOpen] = useState(false);
  const [classStudents, setClassStudents] = useState<Student[]>([]);
  const [editScope, setEditScope] = useState("");
  const [editTax, setEditTax] = useState("");
  const [editJp, setEditJp] = useState("");
  const [editMonth, setEditMonth] = useState("");
  const [editWeek, setEditWeek] = useState("");
  const [editKktp, setEditKktp] = useState("");
  const [editStatus, setEditStatus] = useState<AtpStatus>("PLANNED");

  // Auto distribute & Auto generate modal state
  const [showAutoModal, setShowAutoModal] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [jpPerWeek, setJpPerWeek] = useState("3");

  // Import & PDF Preview state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<AtpImportPreviewData | null>(null);
  const [importing, setImporting] = useState(false);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const recommendedJp = useMemo(
    () =>
      getRecommendedWeeklyJp({
        subject: selectedSubject,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
      }),
    [selectedSubject, activeClass?.grade_label, activeClass?.grade_level_id]
  );

  // Sinkronkan nilai default JP per minggu sesuai struktur kurikulum Kemendikbud/Kemendikdasmen setiap kali mapel/kelas berubah
  useEffect(() => {
    setJpPerWeek(String(recommendedJp.jpPerWeek));
  }, [recommendedJp.jpPerWeek, selectedSubjectId, activeClass?.id]);

  const summary = useMemo(() => computeProtaPromesSummary(items), [items]);
  const readOnly = isLocked || !schemaStatus.ready;

  // Load subjects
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
          setErr(e instanceof Error ? e.message : "Gagal memuat daftar mata pelajaran.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadAtp = useCallback(async () => {
    if (!academicYearId || !selectedSubjectId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const res = await listAtpItems({
        academicYearId,
        subjectId: selectedSubjectId,
        gradeLevelId: activeClass?.grade_level_id ?? null,
      });
      setItems(res.items);
      setSchemaStatus(res.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat data ATP.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, selectedSubjectId, activeClass?.grade_level_id]);

  useEffect(() => {
    void loadAtp();
  }, [loadAtp]);

  // Muat kalender pendidikan untuk pemetaan minggu efektif nyata pada Generate ATP Otomatis
  useEffect(() => {
    if (!academicYearId) {
      setCalendarEvents([]);
      return;
    }
    listAcademicCalendarEvents(academicYearId)
      .then((res) => setCalendarEvents(res.events))
      .catch(() => setCalendarEvents([]));
  }, [academicYearId]);

  useEffect(() => {
    if (!academicYearId || !activeClass?.id) return;
    webApi
      .listStudents(academicYearId, activeClass.id)
      .then(setClassStudents)
      .catch(() => setClassStudents([]));
  }, [academicYearId, activeClass?.id]);

  async function handleConfirmGenerate(updates: AtpUpdateInput[]) {
    if (readOnly || updates.length === 0) return;
    setBulkBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await bulkUpdateAtpItems(academicYearId, updates);
      setShowGenerateModal(false);
      setMsg(
        `Berhasil menyusun ATP otomatis untuk ${updates.length} TP. Cek hasilnya di tabel maupun Prota & Promes.`
      );
      await loadAtp();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menerapkan hasil Generate ATP.");
    } finally {
      setBulkBusy(false);
    }
  }

  function openEdit(item: AtpTpItem) {
    setEditing(item);
    setEditScope(item.material_scope ?? "");
    setEditTax(item.taxonomy_level ?? "");
    setEditJp(item.jp_allocation ? String(item.jp_allocation) : "");
    setEditMonth(item.planned_month ? String(item.planned_month) : "");
    setEditWeek(item.planned_week ? String(item.planned_week) : "");
    setEditKktp(item.kktp_criteria ?? "");
    setEditStatus(item.status);
  }

  async function handleSaveEdit() {
    if (!editing || readOnly) return;
    setSavingId(editing.id);
    setErr(null);
    setMsg(null);
    try {
      const jpNum = editJp.trim() ? Number(editJp) : null;
      const monthNum = editMonth.trim() ? Number(editMonth) : null;
      const weekNum = editWeek.trim() ? Number(editWeek) : null;
      if (jpNum !== null && (!Number.isFinite(jpNum) || jpNum < 1 || jpNum > 200)) {
        throw new Error("Alokasi JP harus antara 1 s.d. 200.");
      }
      await updateAtpItem(academicYearId, {
        id: editing.id,
        material_scope: editScope,
        taxonomy_level: editTax,
        jp_allocation: jpNum,
        planned_month: monthNum,
        planned_week: weekNum,
        kktp_criteria: editKktp,
        status: editStatus,
      });
      setEditing(null);
      setMsg(`Detail ATP untuk ${editing.tp_code} berhasil disimpan.`);
      await loadAtp();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan perubahan ATP.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleMove(index: number, delta: -1 | 1) {
    if (readOnly) return;
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    const reindexed = next.map((it, idx) => ({ ...it, atp_order: idx + 1 }));
    setItems(reindexed);
    setSavingId(tmp.id);
    setErr(null);
    try {
      await bulkUpdateAtpItems(academicYearId, [
        { id: reindexed[index].id, atp_order: reindexed[index].atp_order },
        { id: reindexed[target].id, atp_order: reindexed[target].atp_order },
      ]);
      setMsg(`Urutan ATP diperbarui (${tmp.tp_code}).`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memperbarui urutan ATP.");
      await loadAtp();
    } finally {
      setSavingId(null);
    }
  }

  async function handleCycleStatus(item: AtpTpItem) {
    if (readOnly) return;
    const order: AtpStatus[] = ["PLANNED", "IN_PROGRESS", "COMPLETED"];
    const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
    setSavingId(item.id);
    setErr(null);
    try {
      await updateAtpItem(academicYearId, { id: item.id, status: nextStatus });
      setItems((prev) => sortAtpItems(prev.map((x) => (x.id === item.id ? { ...x, status: nextStatus } : x))));
      setMsg(`Status ${item.tp_code} diubah ke ${formatAtpStatusLabel(nextStatus)}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengubah status TP.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleAutoDistribute() {
    if (readOnly || items.length === 0) return;
    setBulkBusy(true);
    setErr(null);
    try {
      const plan = buildAutoDistributedAtpPlan({
        items,
        semester,
        jpPerWeek: Number(jpPerWeek) || recommendedJp.jpPerWeek,
        effectiveWeeks: recommendedJp.effectiveWeeksPerSemester,
      });
      await bulkUpdateAtpItems(academicYearId, plan);
      setShowAutoModal(false);
      setMsg(`Distribusi otomatis diterapkan pada ${plan.length} TP. Cek hasilnya di Prota & Promes.`);
      await loadAtp();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mendistribusikan JP otomatis.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleExportExcel() {
    if (!selectedSubject || items.length === 0) return;
    try {
      const buf = await buildAtpExcelBuffer({
        school,
        activeYear,
        activeClass,
        subjectName: selectedSubject.name,
        items,
      });
      const fileName = buildAtpExcelFileName({
        subjectName: selectedSubject.name,
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Berhasil mengekspor Excel ATP: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengekspor Excel ATP.");
    }
  }

  async function handleDownloadTemplate() {
    try {
      const buf = await buildAtpTemplateExcelBuffer({
        subjectName: selectedSubject?.name,
        items,
      });
      const fileName = buildTemplateAtpExcelFileName({
        subjectName: selectedSubject?.name ?? null,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Template impor ATP diunduh: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengunduh template ATP.");
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedSubject) return;
    try {
      const buf = await file.arrayBuffer();
      const preview = await parseAtpImportExcel({
        buffer: buf,
        fileName: file.name,
        subjectName: selectedSubject.name,
        existingItems: items,
      });
      setImportPreview(preview);
    } catch (errObj) {
      setErr(errObj instanceof Error ? errObj.message : "File Excel tidak dapat dibaca.");
    }
  }

  async function handleConfirmImport() {
    if (!importPreview || readOnly) return;
    const valid = importPreview.rows.filter((r) => r.matchStatus === "update" && r.targetTpId);
    if (valid.length === 0) return;
    setImporting(true);
    setErr(null);
    try {
      await bulkUpdateAtpItems(
        academicYearId,
        valid.map((r) => ({
          id: r.targetTpId!,
          atp_order: r.atpOrder,
          material_scope: r.materialScope,
          jp_allocation: r.jpAllocation,
          planned_month: r.plannedMonth,
          planned_week: r.plannedWeek,
          taxonomy_level: r.taxonomyLevel,
          kktp_criteria: r.kktpCriteria,
          status: r.status,
        }))
      );
      setImportPreview(null);
      setMsg(`Berhasil memperbarui ${valid.length} baris ATP dari Excel.`);
      await loadAtp();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menerapkan impor ATP.");
    } finally {
      setImporting(false);
    }
  }

  function openPdfPreview() {
    if (!selectedSubject) return;
    const fileName = buildAtpPdfFileName({
      subjectName: selectedSubject.name,
      className: activeClass?.name ?? null,
      academicYear: activeYear,
    });
    setPdfSpec({
      kind: "atp",
      title: `Alur Tujuan Pembelajaran (ATP) — ${selectedSubject.name}`,
      fileName,
      school,
      activeYear,
      activeClass,
      session,
      subjectName: selectedSubject.name,
      items,
    });
  }

  function statusBadgeClass(status: AtpStatus): string {
    if (status === "COMPLETED") {
      return "bg-[#0F766E] border-[#0F766E] text-white";
    }
    if (status === "IN_PROGRESS") {
      return "bg-amber-100 border-amber-400 text-amber-900";
    }
    return "bg-white border-wan-line text-wan-slate hover:border-[#0F766E]";
  }

  if (!academicYearId) {
    return (
      <EmptyStateBanner
        title="Belum Ada Tahun Ajaran Aktif"
        description="Pilih atau buat Tahun Ajaran terlebih dahulu untuk menyusun Alur Tujuan Pembelajaran (ATP)."
        actionLabel="Buka Tahun Ajaran"
        targetPage="academic_years"
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx"
        onChange={handleFileSelected}
        className="hidden"
      />

      <PageHeaderCard
        title="Alur Tujuan Pembelajaran (ATP)"
        subtitle="Susun urutan Tujuan Pembelajaran (TP), alokasi JP, bulan/minggu target, dan KKTP. Data terintegrasi langsung dengan CP & TP serta Prota/Promes."
        icon={<ListChecks className="w-5 h-5" />}
        badges={
          <span className="px-2 py-0.5 rounded bg-[#CCFBF1] border border-[#2DD4BF] text-[#0F766E] text-[10px] font-bold font-mono">
            {summary.totalJp} JP · {summary.totalTp} TP
          </span>
        }
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate("prota_promes")}
              className="h-10 sm:h-9 px-3 rounded-lg border border-[#0F766E] bg-[#CCFBF1] hover:bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <CalendarRange className="w-4 h-4" />
              <span>Prota &amp; Promes</span>
            </button>
            <ActionDropdown
              label="Cetak / Excel"
              items={[
                {
                  key: "pdf_atp",
                  label: "Pratinjau & Cetak PDF (A4/F4)",
                  icon: <Printer className="w-4 h-4" />,
                  disabled: !selectedSubject || items.length === 0,
                  onClick: openPdfPreview,
                },
                {
                  key: "xlsx_atp",
                  label: "Ekspor Excel ATP (.xlsx)",
                  icon: <FileSpreadsheet className="w-4 h-4" />,
                  disabled: !selectedSubject || items.length === 0,
                  onClick: handleExportExcel,
                },
                {
                  key: "xlsx_template_atp",
                  label: "Unduh Template Impor ATP",
                  icon: <Download className="w-4 h-4" />,
                  disabled: !selectedSubject,
                  onClick: handleDownloadTemplate,
                },
                {
                  key: "import_atp",
                  label: "Impor Excel ATP (.xlsx)",
                  icon: <Upload className="w-4 h-4" />,
                  disabled: readOnly || !selectedSubject || items.length === 0,
                  onClick: () => fileInputRef.current?.click(),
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

      {/* Filter Mapel & Aksi Cepat */}
      <div className="bg-white rounded-lg border border-wan-line p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <label className="text-xs font-semibold text-wan-slate shrink-0">Mata Pelajaran:</label>
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="h-10 sm:h-9 w-full sm:w-72 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-semibold text-wan-ink"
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

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={readOnly || !selectedSubject}
            onClick={() => setPedomanOpen(true)}
            className="h-10 sm:h-9 px-3 rounded-lg border border-[#0F766E] bg-white hover:bg-[#CCFBF1] text-[#0F766E] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Tarik Contoh ATP</span>
          </button>
          <button
            type="button"
            disabled={readOnly || items.length === 0}
            onClick={() => setShowGenerateModal(true)}
            className="h-10 sm:h-9 px-3 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate ATP Otomatis</span>
          </button>
          <button
            type="button"
            disabled={readOnly || items.length === 0}
            onClick={() => {
              setJpPerWeek(String(recommendedJp.jpPerWeek));
              setShowAutoModal(true);
            }}
            className="h-10 sm:h-9 px-3 rounded-lg bg-[#0A0E16] hover:bg-[#1E293B] text-[#2DD4BF] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Distribusi JP</span>
          </button>
          <button
            type="button"
            disabled={items.length === 0}
            onClick={() => setExamOpen(true)}
            className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>Ujian</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("cp_tp")}
            className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" />
            <span>Kelola CP &amp; TP</span>
          </button>
        </div>
      </div>

      {/* Ringkasan KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-[#0A0E16] rounded-lg border border-[#232B38] p-3">
          <div className="text-[11px] font-semibold text-[#9FB0C4]">Total Alokasi Waktu</div>
          <div className="font-display font-bold text-xl text-[#2DD4BF] mt-0.5 tabular-nums">
            {summary.totalJp} JP
          </div>
          <div className="text-[11px] text-[#9FB0C4]">
            Target {recommendedJp.jpPerSemester} JP · {summary.mappedTp}/{summary.totalTp} TP terpetakan
          </div>
        </div>
        <div className="bg-white rounded-lg border border-wan-line p-3">
          <div className="text-[11px] font-semibold text-wan-slate">Selesai</div>
          <div className="font-display font-bold text-xl text-[#0F766E] mt-0.5 tabular-nums">
            {summary.completedJp} JP
          </div>
          <div className="text-[11px] text-slate-500">Klik status untuk ubah</div>
        </div>
        <div className="bg-white rounded-lg border border-wan-line p-3">
          <div className="text-[11px] font-semibold text-wan-slate">Berjalan</div>
          <div className="font-display font-bold text-xl text-amber-700 mt-0.5 tabular-nums">
            {summary.inProgressJp} JP
          </div>
          <div className="text-[11px] text-slate-500">Sedang diajarkan</div>
        </div>
        <div className="bg-white rounded-lg border border-wan-line p-3">
          <div className="text-[11px] font-semibold text-wan-slate">Terjadwal</div>
          <div className="font-display font-bold text-xl text-wan-ink mt-0.5 tabular-nums">
            {summary.plannedJp} JP
          </div>
          <div className="text-[11px] text-slate-500">Siap masuk Promes</div>
        </div>
      </div>

      {/* Konten utama */}
      {loading ? (
        <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
          Memuat daftar ATP...
        </div>
      ) : items.length === 0 ? (
        <EmptyStateBanner
          tone="info"
          title="Belum Ada Tujuan Pembelajaran (TP)"
          description={`Tambahkan Tujuan Pembelajaran untuk ${
            selectedSubject?.name ?? "mata pelajaran ini"
          } di menu CP & TP terlebih dahulu, lalu susun urutan ATP-nya di sini.`}
          actionLabel="Buka CP & TP"
          targetPage="cp_tp"
          onNavigate={onNavigate}
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-lg border border-wan-line overflow-x-auto">
            <table className="w-full text-xs border-collapse min-w-[780px]">
              <thead className="bg-[#0A0E16] text-white">
                <tr>
                  <th className="px-2.5 py-2.5 text-center w-20">Urutan</th>
                  <th className="px-2.5 py-2.5 text-center w-20">Kode TP</th>
                  <th className="px-3 py-2.5 text-left">Lingkup Materi &amp; Rumusan TP</th>
                  <th className="px-2.5 py-2.5 text-center w-16">JP</th>
                  <th className="px-2.5 py-2.5 text-center w-28">Jadwal</th>
                  <th className="px-2.5 py-2.5 text-center w-28">Status</th>
                  <th className="px-2.5 py-2.5 text-center w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-2 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={readOnly || idx === 0 || savingId === item.id}
                          onClick={() => handleMove(idx, -1)}
                          title="Geser naik"
                          className="p-1 rounded border border-wan-line hover:bg-wan-mist disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono font-bold w-5 text-center">{idx + 1}</span>
                        <button
                          type="button"
                          disabled={readOnly || idx === items.length - 1 || savingId === item.id}
                          onClick={() => handleMove(idx, 1)}
                          title="Geser turun"
                          className="p-1 rounded border border-wan-line hover:bg-wan-mist disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <span className="px-1.5 py-0.5 rounded bg-[#0A0E16] text-[#2DD4BF] font-mono font-bold text-[11px]">
                        {item.tp_code}
                      </span>
                    </td>
                    <td className="px-3 py-2 align-top">
                      {item.material_scope && (
                        <div className="font-bold text-wan-ink">{item.material_scope}</div>
                      )}
                      <div className="text-wan-slate leading-relaxed">{item.description}</div>
                      {item.kktp_criteria && (
                        <div className="text-[11px] text-[#0F766E] mt-0.5">
                          KKTP: {item.kktp_criteria}
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-center font-mono font-bold tabular-nums">
                      {item.jp_allocation ?? "-"}
                    </td>
                    <td className="px-2.5 py-2 text-center font-mono text-[11px]">
                      {item.planned_month
                        ? `${getMonthShortLabel(item.planned_month)}${
                            item.planned_week ? ` M${item.planned_week}` : ""
                          }`
                        : "-"}
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <button
                        type="button"
                        disabled={readOnly || savingId === item.id}
                        onClick={() => handleCycleStatus(item)}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition-colors disabled:opacity-50 ${statusBadgeClass(
                          item.status
                        )}`}
                      >
                        {formatAtpStatusLabel(item.status)}
                      </button>
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setRubricItem(item)}
                          className="h-8 px-2.5 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <ListChecks className="w-3.5 h-3.5 text-[#0F766E]" />
                          <span>Rubrik</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setModulItem(item)}
                          className="h-8 px-2.5 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <span>Modul</span>
                        </button>
                        <button
                          type="button"
                          disabled={readOnly}
                          onClick={() => openEdit(item)}
                          className="h-8 px-2.5 rounded-lg border border-[#0F766E] bg-[#CCFBF1] hover:bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Atur</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-2.5">
            {items.map((item, idx) => (
              <div
                key={item.id}
                className="bg-white rounded-lg border border-wan-line p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-6 h-6 rounded bg-slate-100 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0A0E16] text-[#2DD4BF] font-mono text-[11px] font-bold shrink-0">
                      {item.tp_code}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-[#0F766E] truncate">
                      {item.jp_allocation ? `${item.jp_allocation} JP` : "JP -"}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={readOnly || savingId === item.id}
                    onClick={() => handleCycleStatus(item)}
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${statusBadgeClass(
                      item.status
                    )}`}
                  >
                    {formatAtpStatusLabel(item.status)}
                  </button>
                </div>

                <div className="space-y-1">
                  {item.material_scope && (
                    <div className="text-xs font-bold text-wan-ink">{item.material_scope}</div>
                  )}
                  <p className="text-xs text-wan-slate leading-relaxed">{item.description}</p>
                  <div className="text-[11px] text-slate-500">
                    Jadwal:{" "}
                    <strong>
                      {item.planned_month
                        ? `${getMonthShortLabel(item.planned_month)}${
                            item.planned_week ? ` M${item.planned_week}` : ""
                          }`
                        : "Belum diatur"}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={readOnly || idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="h-9 w-9 rounded-lg border border-wan-line flex items-center justify-center disabled:opacity-30"
                      aria-label="Geser naik"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={readOnly || idx === items.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="h-9 w-9 rounded-lg border border-wan-line flex items-center justify-center disabled:opacity-30"
                      aria-label="Geser turun"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRubricItem(item)}
                      className="h-10 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ListChecks className="w-3.5 h-3.5 text-[#0F766E]" />
                      <span>Rubrik</span>
                    </button>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => openEdit(item)}
                      className="h-10 px-4 rounded-lg bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Atur ATP</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Modal Edit Atribut ATP */}
      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Atur Detail ATP — ${editing?.tp_code ?? ""}`}
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-lg bg-wan-mist border border-wan-line p-2.5 text-wan-slate leading-relaxed">
            {editing?.description}
          </div>
          <div>
            <label className="block font-semibold text-wan-ink mb-1">Lingkup Materi</label>
            <input
              value={editScope}
              onChange={(e) => setEditScope(e.target.value)}
              placeholder="Mis. Bilangan cacah s.d. 10.000"
              className="h-9 w-full rounded-lg border border-wan-line px-2.5"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Alokasi JP</label>
              <input
                type="number"
                min={1}
                max={200}
                value={editJp}
                onChange={(e) => setEditJp(e.target.value)}
                placeholder="Mis. 8"
                className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Bulan Target</label>
              <select
                value={editMonth}
                onChange={(e) => setEditMonth(e.target.value)}
                className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white"
              >
                <option value="">-- Belum diatur --</option>
                {semesterMonths.map((m) => (
                  <option key={m.month} value={m.month}>
                    {m.label} ({m.month})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Minggu Ke-</label>
              <select
                value={editWeek}
                onChange={(e) => setEditWeek(e.target.value)}
                className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white"
              >
                <option value="">-- Otomatis --</option>
                {[1, 2, 3, 4, 5, 6].map((w) => (
                  <option key={w} value={w}>
                    Minggu ke-{w}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">
                Level Kognitif (Opsional)
              </label>
              <input
                value={editTax}
                onChange={(e) => setEditTax(e.target.value)}
                placeholder="Mis. Memahami (C2)"
                className="h-9 w-full rounded-lg border border-wan-line px-2.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Status Pelaksanaan</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as AtpStatus)}
                className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white font-semibold"
              >
                <option value="PLANNED">Terjadwal</option>
                <option value="IN_PROGRESS">Berjalan</option>
                <option value="COMPLETED">Selesai</option>
              </select>
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block font-semibold text-wan-ink">
                KKTP / Kriteria Ketercapaian
              </label>
              {editing && (
                <button
                  type="button"
                  onClick={() => setRubricItem(editing)}
                  className="text-[11px] font-bold text-[#0F766E] hover:underline"
                >
                  Lihat Rubrik
                </button>
              )}
            </div>
            <textarea
              rows={2}
              value={editKktp}
              onChange={(e) => setEditKktp(e.target.value)}
              placeholder="Mis. Mampu menyelesaikan minimal 8 dari 10 soal kontekstual secara tepat"
              className="w-full rounded-lg border border-wan-line p-2.5"
            />
          </div>
          <div className="pt-3 border-t border-wan-line flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="h-9 px-3.5 rounded-lg border border-wan-line bg-white text-xs font-semibold"
            >
              Batal
            </button>
            <LoadingButton
              loading={Boolean(editing && savingId === editing.id)}
              onClick={handleSaveEdit}
              className="h-9 px-4 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold"
            >
              Simpan Perubahan
            </LoadingButton>
          </div>
        </div>
      </ModalDialog>

      {/* Modal Distribusi JP Otomatis */}
      <ModalDialog
        open={showAutoModal}
        onClose={() => setShowAutoModal(false)}
        title="Distribusi JP & Jadwal Otomatis"
      >
        <div className="space-y-3 text-xs text-wan-slate">
          <p className="leading-relaxed">
            Fitur ini mengisi urutan, alokasi JP default (bagi TP yang belum memiliki JP), serta
            bulan &amp; minggu target secara merata pada Semester {semester}.
          </p>
          <div className="rounded-lg border border-[#2DD4BF] bg-[#CCFBF1]/60 px-3 py-2.5 text-[#0A0E16] space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold">
                Rekomendasi Resmi: {recommendedJp.jpPerWeek} JP / minggu
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#0F766E]">
                ≈ {recommendedJp.jpPerSemester} JP/smt · {recommendedJp.jpPerYear} JP/thn
              </span>
            </div>
            <div className="text-[11px] text-[#3A4657] leading-snug">{recommendedJp.note}</div>
            <div className="text-[10px] text-[#0F766E] font-medium">
              Acuan: {recommendedJp.regulationLabel}
            </div>
          </div>
          <div>
            <label className="block font-semibold text-wan-ink mb-1">
              Jumlah JP per Minggu untuk {selectedSubject?.name ?? "Mapel ini"}:
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                max={20}
                value={jpPerWeek}
                onChange={(e) => setJpPerWeek(e.target.value)}
                className="h-9 w-28 rounded-lg border border-wan-line px-2.5 font-mono font-bold text-wan-ink"
              />
              {Number(jpPerWeek) !== recommendedJp.jpPerWeek && (
                <button
                  type="button"
                  onClick={() => setJpPerWeek(String(recommendedJp.jpPerWeek))}
                  className="h-9 px-3 rounded-lg border border-[#0F766E] bg-white hover:bg-[#CCFBF1] text-[#0F766E] text-xs font-bold"
                >
                  Pakai Rekomendasi
                </button>
              )}
            </div>
          </div>
          <div className="pt-3 border-t border-wan-line flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAutoModal(false)}
              className="h-9 px-3.5 rounded-lg border border-wan-line bg-white text-xs font-semibold"
            >
              Batal
            </button>
            <LoadingButton
              loading={bulkBusy}
              onClick={handleAutoDistribute}
              className="h-9 px-4 rounded-lg bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Terapkan Distribusi</span>
            </LoadingButton>
          </div>
        </div>
      </ModalDialog>

      <AtpRubricModal
        open={Boolean(rubricItem)}
        onClose={() => setRubricItem(null)}
        item={rubricItem}
        subjectName={selectedSubject?.name}
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
      />

      <ModulAjarModal
        open={Boolean(modulItem)}
        onClose={() => setModulItem(null)}
        item={modulItem}
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        session={session}
        subjectName={selectedSubject?.name ?? ""}
      />

      <ExamAdminModal
        open={examOpen}
        onClose={() => setExamOpen(false)}
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subjectName={selectedSubject?.name ?? "Mapel"}
        items={items}
        students={classStudents}
      />

      <AtpAutoGenerateModal
        open={showGenerateModal}
        busy={bulkBusy}
        items={items}
        subject={selectedSubject}
        activeYear={activeYear}
        activeClass={activeClass}
        calendarEvents={calendarEvents}
        onConfirm={handleConfirmGenerate}
        onClose={() => setShowGenerateModal(false)}
      />

      <AtpImportPreviewModal
        data={importPreview}
        busy={importing}
        onConfirm={handleConfirmImport}
        onCancel={() => setImportPreview(null)}
      />

      <PortalPdfPreviewModal
        open={Boolean(pdfSpec)}
        spec={pdfSpec}
        initialPaperSize="A4"
        onClose={() => setPdfSpec(null)}
      />

      <PedomanPickerModal
        open={pedomanOpen}
        onClose={() => setPedomanOpen(false)}
        mode="atp"
        subject={selectedSubject}
        activeClass={activeClass}
        activeYear={activeYear}
        existingDescriptions={items.map((t) => t.description)}
        nextActionLabel="Buka Prota & Promes"
        onNextAction={() => onNavigate("prota_promes")}
        onSaveSelected={async (picked: SelectedPedomanTp[]) => {
          if (!selectedSubject || !activeClass?.grade_level_id) return 0;
          const existingCodes = new Set(items.map((t) => t.tp_code.toUpperCase()));
          let seq = items.length + 1;
          const updates: { id: string; atp_order: number; jp_allocation: number | null }[] = [];
          for (const item of picked) {
            let code = `TP.${seq}`;
            while (existingCodes.has(code.toUpperCase())) {
              seq += 1;
              code = `TP.${seq}`;
            }
            existingCodes.add(code.toUpperCase());
            seq += 1;
            const created = await webApi.upsertTujuanPembelajaran({
              academic_year_id: academicYearId,
              subject_id: selectedSubject.id,
              grade_level_id: activeClass.grade_level_id,
              tp_code: code,
              description: item.description,
              target_semester: item.targetSemester,
            });
            updates.push({
              id: created.id,
              atp_order: items.length + updates.length + 1,
              jp_allocation: item.jpAllocation,
            });
          }
          if (updates.length > 0) {
            await bulkUpdateAtpItems(academicYearId, updates).catch(() => undefined);
          }
          await loadAtp();
          return updates.length;
        }}
      />
    </div>
  );
}
