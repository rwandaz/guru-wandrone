import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  Download,
  Edit3,
  FileSpreadsheet,
  ListChecks,
  Plus,
  Printer,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  bulkUpdateAtpItems,
  computeProtaPromesSummary,
  deleteAtpItem,
  formatAtpSourceLabel,
  formatAtpStatusLabel,
  insertAtpRows,
  listYearAtpItemsForProta,
  sortAtpItems,
  updateAtpItem,
} from "../api/atpApi";
import { listAcademicCalendarEvents } from "../api/learningPortalApi";
import { webApi } from "../api/webApi";
import { ActionDropdown } from "../components/ActionDropdown";
import { AddAtpFromTpModal } from "../components/AddAtpFromTpModal";
import { AlertBanner } from "../components/AlertBanner";
import { AtpImportPreviewModal } from "../components/AtpImportPreviewModal";
import { ConfirmDialog } from "../components/ConfirmDialog";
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
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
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

  const [semesterFilter, setSemesterFilter] = useState<"all" | 1 | 2>("all");
  const [lockedYearIds, setLockedYearIds] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [allAtpItems, setAllAtpItems] = useState<AtpTpItem[]>([]);
  const [allTpItems, setAllTpItems] = useState<AtpTpItem[]>([]);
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

  // Edit modal state (murni atribut ATP — Bulan & Minggu diatur penuh di Prota & Promes)
  const [editing, setEditing] = useState<AtpTpItem | null>(null);
  const [confirmDeleteTp, setConfirmDeleteTp] = useState<AtpTpItem | null>(null);
  const [deletingTp, setDeletingTp] = useState(false);
  const [editScope, setEditScope] = useState("");
  const [editTax, setEditTax] = useState("");
  const [editJp, setEditJp] = useState("");
  const [editKktp, setEditKktp] = useState("");
  const [editStatus, setEditStatus] = useState<AtpStatus>("PLANNED");

  // Susun ATP dari TP inline panel state
  const [showAddAtpModal, setShowAddAtpModal] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<AcademicCalendarEvent[]>([]);
  const [selectedAtpKey, setSelectedAtpKey] = useState<string>("");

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

  const items = useMemo(
    () =>
      semesterFilter === "all"
        ? allAtpItems
        : allAtpItems.filter((it) => it.target_semester === semesterFilter),
    [allAtpItems, semesterFilter]
  );

  const visibleTps = useMemo(
    () =>
      semesterFilter === "all"
        ? allTpItems
        : allTpItems.filter((it) => it.target_semester === semesterFilter),
    [allTpItems, semesterFilter]
  );

  const isRowLocked = (row: AtpTpItem) =>
    !schemaStatus.ready || lockedYearIds.includes(row.academic_year_id);

  const selectedAtp = useMemo(
    () =>
      items.find((it) => (it.atp_id ?? it.id) === selectedAtpKey) ??
      items[0] ??
      null,
    [items, selectedAtpKey]
  );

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
      setAllAtpItems([]);
      setAllTpItems([]);
      setLockedYearIds([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const res = await listYearAtpItemsForProta({
        yearLabel: activeYear?.year_label ?? "",
        subjectId: selectedSubjectId,
        gradeLevelId: activeClass?.grade_level_id ?? null,
        fallbackAcademicYearId: academicYearId,
      });
      setAllTpItems(res.items);
      // Murni baca baris ATP nyata dari alur_tujuan_pembelajaran — tanpa fallback paksa ke TP mentah!
      setAllAtpItems(res.atpRows);
      setLockedYearIds(res.lockedYearIds);
      setSchemaStatus(res.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat data ATP.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, selectedSubjectId, activeClass?.grade_level_id, activeYear?.year_label]);

  useEffect(() => {
    void loadAtp();
  }, [loadAtp]);

  // Muat kalender pendidikan untuk referensi alokasi JP saat menyusun ATP
  useEffect(() => {
    if (!academicYearId) {
      setCalendarEvents([]);
      return;
    }
    listAcademicCalendarEvents(academicYearId)
      .then((res) => setCalendarEvents(res.events))
      .catch(() => setCalendarEvents([]));
  }, [academicYearId]);

  function openEdit(item: AtpTpItem) {
    setEditing(item);
    setEditScope(item.material_scope ?? "");
    setEditTax(item.taxonomy_level ?? "");
    setEditJp(item.jp_allocation ? String(item.jp_allocation) : "");
    setEditKktp(item.kktp_criteria ?? "");
    setEditStatus(item.status);
  }

  async function handleSaveEdit() {
    if (!editing || isRowLocked(editing)) return;
    setSavingId(editing.atp_id ?? editing.id);
    setErr(null);
    setMsg(null);
    try {
      const jpNum = editJp.trim() ? Number(editJp) : null;
      if (jpNum !== null && (!Number.isFinite(jpNum) || jpNum < 1 || jpNum > 200)) {
        throw new Error("Alokasi JP harus antara 1 s.d. 200.");
      }
      await updateAtpItem(editing.academic_year_id || academicYearId, {
        id: editing.id,
        atp_id: editing.atp_id ?? null,
        atp_code: editing.atp_code ?? null,
        source_type: editing.source_type ?? "pedoman",
        material_scope: editScope,
        taxonomy_level: editTax,
        jp_allocation: jpNum,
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
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const a = items[index];
    const b = items[target];
    if (isRowLocked(a) || isRowLocked(b)) return;
    if (a.academic_year_id !== b.academic_year_id) {
      setErr("Geser urutan hanya berlaku untuk baris ATP dalam semester yang sama.");
      return;
    }
    const next = [...items];
    next[index] = b;
    next[target] = a;
    const reindexed = next.map((it, idx) => ({ ...it, atp_order: idx + 1 }));
    setSavingId(a.atp_id ?? a.id);
    setErr(null);
    try {
      await bulkUpdateAtpItems(a.academic_year_id || academicYearId, [
        {
          id: reindexed[index].id,
          atp_id: reindexed[index].atp_id ?? null,
          atp_order: reindexed[index].atp_order,
        },
        {
          id: reindexed[target].id,
          atp_id: reindexed[target].atp_id ?? null,
          atp_order: reindexed[target].atp_order,
        },
      ]);
      setMsg(`Urutan ATP diperbarui (${a.tp_code}).`);
      await loadAtp();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memperbarui urutan ATP.");
      await loadAtp();
    } finally {
      setSavingId(null);
    }
  }

  async function handleCycleStatus(item: AtpTpItem) {
    if (isRowLocked(item)) return;
    const order: AtpStatus[] = ["PLANNED", "IN_PROGRESS", "COMPLETED"];
    const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
    const rowKey = item.atp_id ?? item.id;
    setSavingId(rowKey);
    setErr(null);
    try {
      await updateAtpItem(item.academic_year_id || academicYearId, {
        id: item.id,
        atp_id: item.atp_id ?? null,
        source_type: item.source_type ?? "pedoman",
        status: nextStatus,
      });
      setAllAtpItems((prev) =>
        sortAtpItems(
          prev.map((x) =>
            (x.atp_id ?? x.id) === rowKey ? { ...x, status: nextStatus } : x
          )
        )
      );
      setMsg(`Status ${item.tp_code} diubah ke ${formatAtpStatusLabel(nextStatus)}.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengubah status ATP.");
    } finally {
      setSavingId(null);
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
      const existingByTp = new Map<string, AtpTpItem>();
      for (const row of allAtpItems) {
        if (!existingByTp.has(row.id)) existingByTp.set(row.id, row);
      }
      await bulkUpdateAtpItems(
        academicYearId,
        valid.map((r) => {
          const ex = existingByTp.get(r.targetTpId!);
          return {
            id: r.targetTpId!,
            atp_id: ex?.atp_id ?? null,
            atp_order: r.atpOrder,
            material_scope: r.materialScope,
            jp_allocation: r.jpAllocation,
            taxonomy_level: r.taxonomyLevel,
            kktp_criteria: r.kktpCriteria,
            status: r.status,
          };
        })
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
        subtitle="Turunkan TP menjadi urutan unit ATP, lingkup materi, level kognitif, dan alokasi JP. Penjadwalan bulan/minggu diatur di Prota & Promes."
        icon={<ListChecks className="w-5 h-5" />}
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

      {/* Filter Mapel, Lintas Semester & Aksi Cepat */}
      <div className="bg-white rounded-lg border border-wan-line p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
          <select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            aria-label="Pilih Mata Pelajaran"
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

          <div className="inline-flex items-center rounded-lg border border-wan-line bg-slate-50 p-0.5 self-start sm:self-auto">
            {(
              [
                { val: "all" as const, label: "Semua (Smt 1 & 2)" },
                { val: 1 as const, label: "Smt 1" },
                { val: 2 as const, label: "Smt 2" },
              ] as const
            ).map((opt) => (
              <button
                key={String(opt.val)}
                type="button"
                onClick={() => setSemesterFilter(opt.val)}
                className={`h-8 px-2.5 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                  semesterFilter === opt.val
                    ? "bg-[#0A0E16] text-[#2DD4BF]"
                    : "text-slate-600 hover:text-[#0A0E16]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={readOnly || !selectedSubject || visibleTps.length === 0}
            onClick={() => setShowAddAtpModal(true)}
            className="h-10 sm:h-9 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Susun ATP dari TP</span>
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
            Target {semesterFilter === "all" ? recommendedJp.jpPerYear : recommendedJp.jpPerSemester} JP ·{" "}
            {items.length} unit ATP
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
      {showAddAtpModal ? (
        <AddAtpFromTpModal
          open={showAddAtpModal}
          busy={bulkBusy}
          availableTps={visibleTps}
          allTpItems={visibleTps}
          existingAtpCount={items.length}
          subject={selectedSubject}
          activeYear={activeYear}
          activeClass={activeClass}
          calendarEvents={calendarEvents}
          onSaveBatch={async (inputs) => {
            setBulkBusy(true);
            setErr(null);
            try {
              const byYear = new Map<string, typeof inputs>();
              for (const row of inputs) {
                const tp = allTpItems.find((t) => t.id === row.id);
                const yrId = tp?.academic_year_id || academicYearId;
                const list = byYear.get(yrId) ?? [];
                list.push(row);
                byYear.set(yrId, list);
              }
              let totalInserted = 0;
              for (const [yrId, rows] of byYear.entries()) {
                const res = await insertAtpRows(yrId, rows);
                totalInserted += res.inserted;
              }
              setMsg(`${totalInserted} baris ATP berhasil ditambahkan dari TP terpilih.`);
              setShowAddAtpModal(false);
              await loadAtp();
            } catch (e) {
              setErr(e instanceof Error ? e.message : "Gagal menyimpan ATP.");
            } finally {
              setBulkBusy(false);
            }
          }}
          onClose={() => setShowAddAtpModal(false)}
        />
      ) : loading ? (
        <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
          Memuat daftar ATP...
        </div>
      ) : items.length === 0 ? (
        <EmptyStateBanner
          tone="info"
          title={visibleTps.length > 0 ? "Belum Ada ATP Tersusun" : "Belum Ada Tujuan Pembelajaran (TP)"}
          description={
            visibleTps.length > 0
              ? `Ditemukan ${visibleTps.length} TP aktif untuk ${selectedSubject?.name ?? "mata pelajaran ini"}. Klik "Susun ATP dari TP" di atas untuk menurunkan unit ATP.`
              : `Tambahkan Tujuan Pembelajaran untuk ${selectedSubject?.name ?? "mata pelajaran ini"} di menu CP & TP terlebih dahulu, lalu susun urutan ATP-nya di sini.`
          }
          actionLabel="Buka CP & TP"
          targetPage="cp_tp"
          onNavigate={onNavigate}
        />
      ) : (
        <div className="bg-white rounded-lg border border-wan-line overflow-hidden grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-wan-line">
          {/* Kolom Kiri (7): Daftar Unit ATP */}
          <div className="lg:col-span-7 min-w-0">
          {/* Desktop Table — Murni ATP (Urutan, Smt, TP, Materi/Level, JP, Status, Aksi) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#0A0E16] text-white">
                <tr>
                  <th className="px-2 py-2.5 text-center w-20">Urutan</th>
                  <th className="px-2 py-2.5 text-center w-12">Smt</th>
                  <th className="px-2 py-2.5 text-center w-20">Kode TP</th>
                  <th className="px-2.5 py-2.5 text-left">Lingkup Materi &amp; Sumber</th>
                  <th className="px-2 py-2.5 text-center w-12">JP</th>
                  <th className="px-2 py-2.5 text-center w-24">Status</th>
                  <th className="px-2 py-2.5 text-center w-20">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((item, idx) => {
                  const rowKey = item.atp_id ?? item.id;
                  const rowLocked = isRowLocked(item);
                  const isSelected = (selectedAtp?.atp_id ?? selectedAtp?.id) === rowKey;
                  return (
                  <tr
                    key={rowKey}
                    onClick={() => setSelectedAtpKey(rowKey)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? "bg-[#CCFBF1]/60" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-2 py-2 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={rowLocked || idx === 0 || savingId === rowKey}
                          onClick={() => handleMove(idx, -1)}
                          title="Geser naik"
                          className="p-1 rounded border border-wan-line hover:bg-wan-mist disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono font-bold w-5 text-center">{idx + 1}</span>
                        <button
                          type="button"
                          disabled={rowLocked || idx === items.length - 1 || savingId === rowKey}
                          onClick={() => handleMove(idx, 1)}
                          title="Geser turun"
                          className="p-1 rounded border border-wan-line hover:bg-wan-mist disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-2 py-2 text-center">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[11px]">
                        S{item.target_semester}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <span className="px-1.5 py-0.5 rounded bg-[#0A0E16] text-[#2DD4BF] font-mono font-bold text-[11px]">
                        {item.tp_code}
                      </span>
                    </td>
                    <td className="px-3 py-2 align-top">
                      <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {(item.cp_code || item.cp_element) && (
                          <>
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">
                              CP{item.cp_code ? ` ${item.cp_code}` : ""}
                              {item.cp_element ? ` · ${item.cp_element}` : ""}
                            </span>
                            <span className="text-slate-400">→</span>
                            <span className="font-semibold text-[#0F766E]">TP {item.tp_code}</span>
                          </>
                        )}
                        {item.taxonomy_level && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            {item.taxonomy_level}
                          </span>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold border ${
                            item.source_type === "developer"
                              ? "bg-amber-50 border-amber-200 text-amber-800"
                              : item.source_type === "manual"
                              ? "bg-slate-50 border-slate-200 text-slate-600"
                              : "bg-[#CCFBF1] border-[#2DD4BF] text-[#0F766E]"
                          }`}
                        >
                          {formatAtpSourceLabel(item.source_type)}
                        </span>
                      </div>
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
                    <td className="px-2.5 py-2 text-center">
                      <button
                        type="button"
                        disabled={rowLocked || savingId === rowKey}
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
                          disabled={rowLocked}
                          onClick={() => openEdit(item)}
                          className="h-8 px-2.5 rounded-lg border border-[#0F766E] bg-[#CCFBF1] hover:bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Atur</span>
                        </button>
                        <button
                          type="button"
                          disabled={rowLocked}
                          onClick={() => setConfirmDeleteTp(item)}
                          className="h-8 w-8 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 inline-flex items-center justify-center disabled:opacity-40"
                          aria-label={`Hapus ${item.tp_code}`}
                          title={`Hapus ${item.tp_code}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-wan-line">
            {items.map((item, idx) => {
              const rowKey = item.atp_id ?? item.id;
              const rowLocked = isRowLocked(item);
              const isSelected = (selectedAtp?.atp_id ?? selectedAtp?.id) === rowKey;
              return (
              <div
                key={rowKey}
                onClick={() => setSelectedAtpKey(rowKey)}
                className={`p-3 space-y-2.5 ${isSelected ? "bg-[#CCFBF1]/50" : "bg-white"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-6 h-6 rounded bg-slate-100 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px] font-bold text-slate-700 shrink-0">
                      S{item.target_semester}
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
                    disabled={rowLocked || savingId === rowKey}
                    onClick={() => handleCycleStatus(item)}
                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${statusBadgeClass(
                      item.status
                    )}`}
                  >
                    {formatAtpStatusLabel(item.status)}
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {(item.cp_code || item.cp_element) && (
                      <>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">
                          CP{item.cp_code ? ` ${item.cp_code}` : ""}
                          {item.cp_element ? ` · ${item.cp_element}` : ""}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-semibold text-[#0F766E]">TP {item.tp_code}</span>
                      </>
                    )}
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold border ${
                        item.source_type === "developer"
                          ? "bg-amber-50 border-amber-200 text-amber-800"
                          : item.source_type === "manual"
                          ? "bg-slate-50 border-slate-200 text-slate-600"
                          : "bg-[#CCFBF1] border-[#2DD4BF] text-[#0F766E]"
                      }`}
                    >
                      {formatAtpSourceLabel(item.source_type)}
                    </span>
                  </div>
                  {item.material_scope && (
                    <div className="text-xs font-bold text-wan-ink">{item.material_scope}</div>
                  )}
                  <p className="text-xs text-wan-slate leading-relaxed">{item.description}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={rowLocked || idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      className="h-9 w-9 rounded-lg border border-wan-line flex items-center justify-center disabled:opacity-30"
                      aria-label="Geser naik"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={rowLocked || idx === items.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      className="h-9 w-9 rounded-lg border border-wan-line flex items-center justify-center disabled:opacity-30"
                      aria-label="Geser turun"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={rowLocked}
                      onClick={() => openEdit(item)}
                      className="h-10 px-3 rounded-lg bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Atur</span>
                    </button>
                    <button
                      type="button"
                      disabled={rowLocked}
                      onClick={() => setConfirmDeleteTp(item)}
                      className="h-10 w-10 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 inline-flex items-center justify-center disabled:opacity-40"
                      aria-label={`Hapus ${item.tp_code}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
          </div>

          {/* Kolom Kanan (5): Panel Detail & Jejak CP → TP → ATP (seperti halaman CP & TP) */}
          <div className="lg:col-span-5 bg-slate-50/70 p-4 space-y-3 text-xs">
            {selectedAtp ? (
              <>
                <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-wan-line">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#0A0E16] text-[#2DD4BF] font-mono font-bold text-[11px]">
                        {selectedAtp.atp_code || selectedAtp.tp_code}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-white border border-wan-line font-mono text-[10px] font-bold text-slate-700">
                        Semester {selectedAtp.target_semester}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                          selectedAtp.source_type === "developer"
                            ? "bg-amber-50 border-amber-200 text-amber-800"
                            : selectedAtp.source_type === "manual"
                            ? "bg-white border-slate-200 text-slate-600"
                            : "bg-[#CCFBF1] border-[#2DD4BF] text-[#0F766E]"
                        }`}
                      >
                        {formatAtpSourceLabel(selectedAtp.source_type)}
                      </span>
                    </div>
                    <h4 className="font-display font-bold text-sm text-[#0A0E16] leading-snug">
                      {selectedAtp.material_scope || selectedAtp.description}
                    </h4>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-[#CCFBF1] text-[#0F766E] font-mono font-bold text-xs shrink-0">
                    {selectedAtp.jp_allocation ?? "-"} JP
                  </span>
                </div>

                {/* Jejak Sumber CP -> TP */}
                <div className="rounded-lg border border-wan-line bg-white p-3 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#0F766E]">
                    Jejak Penurunan (CP → TP → ATP)
                  </div>
                  <div className="text-[11px] font-semibold text-slate-700">
                    {selectedAtp.cp_code ? `CP ${selectedAtp.cp_code}` : "CP Terkait"}
                    {selectedAtp.cp_element ? ` · ${selectedAtp.cp_element}` : ""} →{" "}
                    <span className="text-[#0F766E]">TP {selectedAtp.tp_code}</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {selectedAtp.description}
                  </p>
                </div>

                {/* Meta Level & KKTP */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-wan-line bg-white p-2.5">
                    <div className="text-[10px] font-semibold text-slate-500">Level Kognitif</div>
                    <div className="font-bold text-[#0A0E16] mt-0.5">
                      {selectedAtp.taxonomy_level || "-"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-wan-line bg-white p-2.5">
                    <div className="text-[10px] font-semibold text-slate-500">Status</div>
                    <div className="font-bold text-[#0F766E] mt-0.5">
                      {formatAtpStatusLabel(selectedAtp.status)}
                    </div>
                  </div>
                </div>

                {selectedAtp.kktp_criteria && (
                  <div className="rounded-lg border border-[#2DD4BF]/60 bg-[#F0FDFA] p-3 space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[#0F766E]">
                      Ringkasan KKTP
                    </div>
                    <p className="text-xs text-[#0A0E16] leading-relaxed">
                      {selectedAtp.kktp_criteria}
                    </p>
                  </div>
                )}

                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isRowLocked(selectedAtp)}
                    onClick={() => openEdit(selectedAtp)}
                    className="h-9 px-3 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Atur Detail</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("prota_promes")}
                    className="h-9 px-3 rounded-lg border border-wan-line bg-white hover:border-[#0F766E] text-xs font-semibold text-wan-ink inline-flex items-center gap-1.5"
                  >
                    <CalendarRange className="w-3.5 h-3.5 text-[#0F766E]" />
                    <span>Atur Jadwal Promes</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="text-center text-slate-500 py-8">
                Klik salah satu baris ATP di kiri untuk melihat detail &amp; sumber TP-nya.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Edit Atribut ATP — Murni ATP (Bulan/Minggu di Prota & Promes) */}
      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Atur Detail ATP — ${editing?.tp_code ?? ""}`}
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-lg bg-wan-mist border border-wan-line p-2.5 space-y-1 text-wan-slate leading-relaxed">
            {(editing?.cp_code || editing?.cp_element) && (
              <div className="text-[11px] font-semibold text-[#0F766E]">
                Sumber CP: {editing?.cp_code ? `${editing.cp_code}` : ""}
                {editing?.cp_element ? ` · ${editing.cp_element}` : ""} → TP {editing?.tp_code}
              </div>
            )}
            <div>{editing?.description}</div>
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
              <label className="block font-semibold text-wan-ink mb-1">Level Kognitif</label>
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
            <label className="block font-semibold text-wan-ink mb-1">
              Ringkasan KKTP (Rubrik 4 tingkat dikelola di Perangkat Ajar)
            </label>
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
              loading={Boolean(editing && savingId === (editing.atp_id ?? editing.id))}
              onClick={handleSaveEdit}
              className="h-9 px-4 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold"
            >
              Simpan Perubahan
            </LoadingButton>
          </div>
        </div>
      </ModalDialog>

      <AtpImportPreviewModal
        data={importPreview}
        busy={importing}
        onConfirm={handleConfirmImport}
        onCancel={() => setImportPreview(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteTp)}
        title={`Hapus ATP untuk ${confirmDeleteTp?.tp_code ?? "TP"}?`}
        message={confirmDeleteTp?.description ?? ""}
        details={[
          "Hanya baris ATP ini yang akan dihapus.",
          "TP induk di menu CP & TP (beserta nilai & deskripsi rapor) maupun ATP saudara lainnya tetap aman dan tidak ikut terhapus.",
        ]}
        confirmLabel="Hapus ATP"
        tone="danger"
        busy={deletingTp}
        onCancel={() => setConfirmDeleteTp(null)}
        onConfirm={async () => {
          if (!confirmDeleteTp) return;
          setDeletingTp(true);
          setErr(null);
          try {
            await deleteAtpItem(
              confirmDeleteTp.academic_year_id || academicYearId,
              confirmDeleteTp.id,
              confirmDeleteTp.atp_id
            );
            setMsg(`ATP untuk ${confirmDeleteTp.tp_code} berhasil dihapus. TP induk tetap utuh.`);
            setConfirmDeleteTp(null);
            await loadAtp();
          } catch (e) {
            setErr(e instanceof Error ? e.message : "Gagal menghapus item ATP.");
            setConfirmDeleteTp(null);
          } finally {
            setDeletingTp(false);
          }
        }}
      />

      <PortalPdfPreviewModal
        open={Boolean(pdfSpec)}
        spec={pdfSpec}
        initialPaperSize="A4"
        onClose={() => setPdfSpec(null)}
      />
    </div>
  );
}
