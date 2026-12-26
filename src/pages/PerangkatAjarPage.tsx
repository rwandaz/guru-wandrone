import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Sparkles,
} from "lucide-react";
import { listYearAtpItemsForProta } from "../api/atpApi";
import { webApi } from "../api/webApi";
import { AiPromptModal } from "../components/AiPromptModal";
import { AlertBanner } from "../components/AlertBanner";
import { AtpRubricModal } from "../components/AtpRubricModal";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { ExamAdminModal } from "../components/ExamAdminModal";
import { LockBanner } from "../components/LockBanner";
import { PageHeaderCard } from "../components/PageHeaderCard";
import type {
  AcademicYear,
  AtpTpItem,
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
  Student,
  Subject,
  UserSession,
} from "../types";
import { buildTpRubric } from "../utils/atpRubric";

export type PerangkatAjarTab = "kktp" | "modul_ajar" | "kisi_soal";

export const PERANGKAT_AJAR_TAB_KEY = "wandrone_perangkat_ajar_tab";

function readInitialTab(): PerangkatAjarTab {
  try {
    const saved = window.localStorage.getItem(PERANGKAT_AJAR_TAB_KEY);
    if (saved === "kktp" || saved === "modul_ajar" || saved === "kisi_soal") {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return "kktp";
}

interface PerangkatAjarPageProps {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate: (page: PageId) => void;
}

export function PerangkatAjarPage({
  school,
  activeYear,
  activeClass,
  onNavigate,
}: PerangkatAjarPageProps) {
  const academicYearId = activeYear?.id ?? "";
  const isLocked = Boolean(activeYear?.is_final_locked);

  const [tab, setTab] = useState<PerangkatAjarTab>(() => readInitialTab());
  const [semesterFilter, setSemesterFilter] = useState<"all" | 1 | 2>("all");
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [allTps, setAllTps] = useState<AtpTpItem[]>([]);
  const [allAtps, setAllAtps] = useState<AtpTpItem[]>([]);
  const [classStudents, setClassStudents] = useState<Student[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [schemaNoticeDismissed, setSchemaNoticeDismissed] = useState(false);

  const [rubricItem, setRubricItem] = useState<AtpTpItem | null>(null);
  const [modulItem, setModulItem] = useState<AtpTpItem | null>(null);
  const [modulMultiOpen, setModulMultiOpen] = useState(false);
  const [examOpen, setExamOpen] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [soalPromptOpen, setSoalPromptOpen] = useState(false);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const subjectName = selectedSubject?.name ?? "Mata Pelajaran";

  const handleTabChange = (next: PerangkatAjarTab) => {
    setTab(next);
    try {
      window.localStorage.setItem(PERANGKAT_AJAR_TAB_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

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

  useEffect(() => {
    if (!academicYearId || !activeClass?.id) {
      setClassStudents([]);
      return;
    }
    webApi
      .listStudents(academicYearId, activeClass.id)
      .then(setClassStudents)
      .catch(() => setClassStudents([]));
  }, [academicYearId, activeClass?.id]);

  const loadData = useCallback(async () => {
    if (!academicYearId || !selectedSubjectId) {
      setAllTps([]);
      setAllAtps([]);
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
      setAllTps(res.items);
      // Modul Ajar membaca murni baris ATP nyata — tanpa fallback paksa ke TP mentah!
      setAllAtps(res.atpRows);
      setSchemaStatus(res.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat data Perangkat Ajar.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, selectedSubjectId, activeClass?.grade_level_id, activeYear?.year_label]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Tab Modul Ajar → berbasis ATP nyata; Tab KKTP & Kisi-kisi/Soal → berbasis TP
  const activeItems = useMemo(() => {
    const base = tab === "modul_ajar" ? allAtps : allTps;
    return semesterFilter === "all"
      ? base
      : base.filter((it) => it.target_semester === semesterFilter);
  }, [tab, allAtps, allTps, semesterFilter]);

  const getRowKey = (it: AtpTpItem) => it.atp_id ?? it.id;

  useEffect(() => {
    setSelectedRowKeys(activeItems.map((it) => it.atp_id ?? it.id));
  }, [activeItems]);

  const toggleRowSelect = (key: string) => {
    setSelectedRowKeys((prev) =>
      prev.includes(key) ? prev.filter((x) => x !== key) : [...prev, key]
    );
  };

  const selectedItems = useMemo(
    () => activeItems.filter((it) => selectedRowKeys.includes(getRowKey(it))),
    [activeItems, selectedRowKeys]
  );

  const tabs: { id: PerangkatAjarTab; label: string; icon: typeof ListChecks }[] = [
    { id: "kktp", label: "KKTP (Kriteria TP)", icon: CheckSquare },
    { id: "modul_ajar", label: "Modul Ajar / RPP", icon: FileText },
    { id: "kisi_soal", label: "Kisi-kisi, Soal & Ujian", icon: Sparkles },
  ];

  return (
    <div className="space-y-4 pb-6">
      <PageHeaderCard
        title="Perangkat Ajar"
        subtitle="Satu rumah untuk rubrik KKTP 4 tingkat (dari TP), Prompt AI Modul Ajar (dari ATP), serta Kisi-kisi, Soal & Administrasi Ujian."
        badges={
          activeClass ? (
            <span className="inline-flex items-center rounded bg-[#CCFBF1] border border-[#2DD4BF] px-2 py-0.5 text-[10px] font-bold text-[#0F766E]">
              {activeClass.name} · Fase {activeClass.phase_code}
            </span>
          ) : undefined
        }
        actions={
          <button
            type="button"
            onClick={() => onNavigate(tab === "modul_ajar" ? "atp" : "cp_tp")}
            className="inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:border-teal-600 text-xs font-semibold text-wan-ink shrink-0 transition-colors"
          >
            <ListChecks className="w-4 h-4 text-teal-700" />
            <span>{tab === "modul_ajar" ? "Buka ATP" : "Buka CP & TP"}</span>
          </button>
        }
      />

      {isLocked && (
        <LockBanner
          activeYear={activeYear}
          subjectLabel="Perubahan rubrik KKTP"
        />
      )}
      {!schemaStatus.ready && !schemaNoticeDismissed && (
        <AlertBanner
          tone="error"
          message={
            schemaStatus.warningMessage ||
            "Kolom ATP belum tersedia lengkap. Beberapa fitur berjalan terbatas."
          }
          onClose={() => setSchemaNoticeDismissed(true)}
        />
      )}
      {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

      {/* Filter Mapel, Lintas Semester & Tab Bar */}
      <div className="rounded-xl border border-[#D6DCE5] bg-white p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 lg:pb-0">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTabChange(t.id)}
                  className={`inline-flex items-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg text-xs font-semibold border transition-colors shrink-0 ${
                    active
                      ? "bg-[#0F766E] border-[#0F766E] text-white"
                      : "bg-white border-[#D6DCE5] text-slate-700 hover:border-[#0F766E]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <div className="inline-flex items-center rounded-lg border border-wan-line bg-slate-50 p-0.5">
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

            <div className="flex items-center gap-2 flex-1 sm:flex-none">
              <BookOpen className="w-4 h-4 text-slate-500 shrink-0 hidden sm:block" />
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                aria-label="Pilih Mata Pelajaran"
                className="h-10 sm:h-9 w-full sm:w-56 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-semibold text-wan-ink focus:outline-none focus:border-teal-600"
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
          </div>
        </div>

        {(tab === "kisi_soal" || tab === "modul_ajar") && activeItems.length > 0 && (
          <div className="pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="text-xs text-slate-600">
              Terpilih <strong className="text-[#0A0E16]">{selectedItems.length}</strong> dari{" "}
              {activeItems.length} {tab === "modul_ajar" ? "unit ATP" : "TP"} untuk menyusun{" "}
              {tab === "modul_ajar" ? "paket Modul Ajar" : "kisi-kisi & soal"}.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedRowKeys(
                    selectedRowKeys.length === activeItems.length
                      ? []
                      : activeItems.map((it) => getRowKey(it))
                  )
                }
                className="h-9 px-3 rounded-lg border border-[#D6DCE5] bg-white hover:border-[#0F766E] text-xs font-semibold text-slate-700"
              >
                {selectedRowKeys.length === activeItems.length ? "Batal Pilih Semua" : "Pilih Semua"}
              </button>
              {tab === "kisi_soal" && (
                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={() => setExamOpen(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#0F766E] bg-[#CCFBF1]/60 hover:bg-[#CCFBF1] disabled:opacity-50 text-[#0A0E16] text-xs font-bold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#0F766E]" />
                  <span>Administrasi Ujian</span>
                </button>
              )}
              <button
                type="button"
                disabled={selectedItems.length === 0}
                onClick={() =>
                  tab === "modul_ajar" ? setModulMultiOpen(true) : setSoalPromptOpen(true)
                }
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{tab === "modul_ajar" ? "Buat Prompt Mapel" : "Buat Prompt Soal"}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Content — Jujur melaporkan bila prasyarat belum ada, tanpa fallback paksa */}
      {loading ? (
        <div className="rounded-xl border border-[#D6DCE5] bg-white p-8 text-center text-xs text-slate-500">
          Memuat data perangkat ajar...
        </div>
      ) : activeItems.length === 0 ? (
        tab === "modul_ajar" ? (
          <EmptyStateBanner
            title="Belum Ada ATP Tersusun"
            description={`Belum ada unit ATP untuk ${subjectName}${
              semesterFilter === "all" ? "" : ` pada Semester ${semesterFilter}`
            }. Susun ATP terlebih dahulu di menu ATP agar Modul Ajar selaras dengan unit materi dan alokasi JP.`}
            actionLabel="Buka ATP"
            onAction={() => onNavigate("atp")}
          />
        ) : (
          <EmptyStateBanner
            title="Belum Ada Tujuan Pembelajaran (TP)"
            description={`Belum ada TP aktif untuk ${subjectName}${
              semesterFilter === "all" ? "" : ` pada Semester ${semesterFilter}`
            }. Tambahkan atau susun TP terlebih dahulu di menu CP & TP.`}
            actionLabel="Buka CP & TP"
            onAction={() => onNavigate("cp_tp")}
          />
        )
      ) : (
        <>
          {/* Mobile Vertical Cards */}
          <div className="md:hidden space-y-2.5">
            {activeItems.map((item) => {
              const rowKey = getRowKey(item);
              const rubric = buildTpRubric(item, subjectName);
              const checked = selectedRowKeys.includes(rowKey);
              return (
                <div
                  key={rowKey}
                  className="rounded-xl border border-[#D6DCE5] bg-white p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(tab === "kisi_soal" || tab === "modul_ajar") && (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRowSelect(rowKey)}
                            className="w-4 h-4 rounded accent-[#0F766E]"
                          />
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">
                          S{item.target_semester}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] text-[11px] font-bold">
                          {item.tp_code}
                        </span>
                        {item.jp_allocation && (
                          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                            {item.jp_allocation} JP
                          </span>
                        )}
                      </div>
                      {tab === "modul_ajar" && item.material_scope && (
                        <div className="text-xs font-bold text-[#0A0E16] mt-1">
                          {item.material_scope}
                        </div>
                      )}
                      <p className="text-xs text-slate-700 mt-1 leading-snug">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {tab === "kktp" && (
                    <div className="text-[11px] text-slate-600 bg-slate-50 rounded-lg p-2.5 space-y-1">
                      <div>
                        <strong className="text-[#0F766E]">Cakap (66–85%):</strong>{" "}
                        {rubric.levels.cakap}
                      </div>
                    </div>
                  )}

                  {tab !== "kisi_soal" && (
                    <button
                      type="button"
                      onClick={() =>
                        tab === "kktp" ? setRubricItem(item) : setModulItem(item)
                      }
                      className="w-full h-10 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white text-xs font-semibold transition-colors"
                    >
                      {tab === "kktp" ? "Lihat Rubrik KKTP" : "Buat Prompt Modul"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-xl border border-[#D6DCE5] bg-white overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-[#D6DCE5] text-slate-600">
                  {(tab === "kisi_soal" || tab === "modul_ajar") && (
                    <th className="px-3.5 py-2.5 w-10">Pilih</th>
                  )}
                  <th className="px-2.5 py-2.5 font-bold w-14 text-center">Smt</th>
                  <th className="px-3.5 py-2.5 font-bold w-24">Kode TP</th>
                  <th className="px-3.5 py-2.5 font-bold">
                    {tab === "modul_ajar" ? "Unit ATP & Tujuan Pembelajaran" : "Tujuan Pembelajaran"}
                  </th>
                  <th className="px-3.5 py-2.5 font-bold w-20 text-center">JP</th>
                  <th className="px-3.5 py-2.5 font-bold w-64">
                    {tab === "kktp" ? "Kriteria Cakap (66–85%)" : "Lingkup Materi"}
                  </th>
                  {tab !== "kisi_soal" && (
                    <th className="px-3.5 py-2.5 font-bold w-36 text-right">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeItems.map((item) => {
                  const rowKey = getRowKey(item);
                  const rubric = buildTpRubric(item, subjectName);
                  const checked = selectedRowKeys.includes(rowKey);
                  return (
                    <tr key={rowKey} className="hover:bg-slate-50/70">
                      {(tab === "kisi_soal" || tab === "modul_ajar") && (
                        <td className="px-3.5 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRowSelect(rowKey)}
                            className="w-4 h-4 rounded accent-[#0F766E]"
                          />
                        </td>
                      )}
                      <td className="px-2.5 py-3 align-top text-center">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono font-bold text-[11px]">
                          S{item.target_semester}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 align-top">
                        <span className="inline-block px-2 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] font-bold">
                          {item.tp_code}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 align-top text-[#0A0E16] leading-relaxed">
                        {item.description}
                      </td>
                      <td className="px-3.5 py-3 align-top text-center font-semibold text-slate-700 tabular-nums">
                        {item.jp_allocation ?? "-"}
                      </td>
                      <td className="px-3.5 py-3 align-top text-slate-600 leading-snug">
                        {tab === "kktp" ? rubric.levels.cakap : item.material_scope || "-"}
                      </td>
                      {tab !== "kisi_soal" && (
                        <td className="px-3.5 py-3 align-top text-right">
                          <button
                            type="button"
                            onClick={() =>
                              tab === "kktp" ? setRubricItem(item) : setModulItem(item)
                            }
                            className="inline-flex items-center justify-center h-9 px-3 rounded-lg bg-[#0F766E] hover:bg-[#0D655E] text-white font-semibold whitespace-nowrap transition-colors"
                          >
                            {tab === "kktp" ? "Lihat Rubrik" : "Buat Prompt"}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <AtpRubricModal
        open={Boolean(rubricItem)}
        onClose={() => {
          setRubricItem(null);
          void loadData();
        }}
        item={rubricItem}
        subjectName={subjectName}
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
      />

      <AiPromptModal
        open={Boolean(modulItem)}
        onClose={() => setModulItem(null)}
        kind="modul_ajar"
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subject={selectedSubject}
        subjectName={subjectName}
        tpItem={modulItem}
      />

      <AiPromptModal
        open={modulMultiOpen}
        onClose={() => setModulMultiOpen(false)}
        kind="modul_ajar"
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subject={selectedSubject}
        subjectName={subjectName}
        tpItems={selectedItems}
      />

      <AiPromptModal
        open={soalPromptOpen}
        onClose={() => setSoalPromptOpen(false)}
        kind="kisi_soal"
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subject={selectedSubject}
        subjectName={subjectName}
        tpItems={selectedItems}
      />

      <ExamAdminModal
        open={examOpen}
        onClose={() => setExamOpen(false)}
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subjectName={subjectName}
        items={selectedItems}
        students={classStudents}
      />
    </div>
  );
}
