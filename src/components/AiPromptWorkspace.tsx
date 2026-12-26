import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, Download, ExternalLink, RotateCcw, Users } from "lucide-react";
import type { AcademicYear, AtpTpItem, ClassGroup, School, Subject } from "../types";
import { getTodayIsoLocal } from "../utils/academicCalendar";
import {
  buildAiPromptFileName,
  buildAiPromptText,
  buildWordOutputFileName,
  DEFAULT_AI_PROMPT_OPTIONS,
  DEFAULT_MODUL_AJAR_CONFIG,
  DEFAULT_WORD_OUTPUT_CONFIG,
  loadModulAjarPrefs,
  saveModulAjarPrefs,
  type AiModulAjarConfig,
  type AiPromptContextOptions,
  type AiPromptKind,
  type AiWordOutputConfig,
  type ModulLearningModel,
  type ModulQuestionType,
  type ModulTemplateFormat,
  type WordFontChoice,
  type WordMarginChoice,
  type WordOrientation,
  type WordPaperSize,
} from "../utils/aiPromptBuilder";
import {
  loadPedomanSubject,
  mapSubjectToPedomanCode,
  resolveSdPhase,
  type PedomanSubjectData,
} from "../utils/pedomanData";
import { ActionButton } from "./LoadingButton";
import { DateInputId } from "./DateInputId";

interface AiPromptWorkspaceProps {
  kind: AiPromptKind;
  onBack: () => void;
  school?: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  teacherFallbackName?: string | null;
  teacherFallbackNip?: string | null;
  semester: 1 | 2;
  studentNames?: string[];
  subject?: Pick<Subject, "code" | "dapodik_code" | "name"> | null;
  subjectName: string;
  tpItem?: AtpTpItem | null;
  tpItems?: AtpTpItem[];
  pgCount?: number;
  essayCount?: number;
  examTitle?: string;
}

const KIND_LABELS: Record<AiPromptKind, string> = {
  modul_ajar: "Perencanaan Pembelajaran (Modul Ajar)",
  kisi_soal: "Kisi-Kisi, Soal & Kunci Jawaban",
  rubrik_kktp: "Rubrik KKTP",
};

export function AiPromptWorkspace({
  kind,
  onBack,
  school,
  activeYear,
  activeClass,
  teacherFallbackName,
  teacherFallbackNip,
  semester,
  studentNames = [],
  subject,
  subjectName,
  tpItem,
  tpItems,
  pgCount,
  essayCount,
  examTitle,
}: AiPromptWorkspaceProps) {
  const modulPrefsScope = `${school?.id ?? "default"}.${activeClass?.id ?? "default"}`;
  const loadedScopeRef = useRef<string>(modulPrefsScope);
  const [options] = useState<AiPromptContextOptions>(DEFAULT_AI_PROMPT_OPTIONS);
  const [modulConfig, setModulConfig] = useState<AiModulAjarConfig>(() => ({
    ...DEFAULT_MODUL_AJAR_CONFIG,
    ...loadModulAjarPrefs(`${school?.id ?? "default"}.${activeClass?.id ?? "default"}`),
    rppDate: activeYear?.final_report_date?.slice(0, 10) || getTodayIsoLocal(),
  }));

  useEffect(() => {
    const saved = loadModulAjarPrefs(modulPrefsScope);
    setModulConfig((prev) => ({
      ...prev,
      includeMaterial: DEFAULT_MODUL_AJAR_CONFIG.includeMaterial,
      includeMaterialImages: DEFAULT_MODUL_AJAR_CONFIG.includeMaterialImages,
      includeKisiKisiSoal: DEFAULT_MODUL_AJAR_CONFIG.includeKisiKisiSoal,
      includeLkpd: DEFAULT_MODUL_AJAR_CONFIG.includeLkpd,
      includeGroupLkm: DEFAULT_MODUL_AJAR_CONFIG.includeGroupLkm,
      includeReflection: DEFAULT_MODUL_AJAR_CONFIG.includeReflection,
      includeAssessmentRubric: DEFAULT_MODUL_AJAR_CONFIG.includeAssessmentRubric,
      includeDifferentiation: DEFAULT_MODUL_AJAR_CONFIG.includeDifferentiation,
      includeGlossary: DEFAULT_MODUL_AJAR_CONFIG.includeGlossary,
      includeStudentNames: DEFAULT_MODUL_AJAR_CONFIG.includeStudentNames,
      questionType: DEFAULT_MODUL_AJAR_CONFIG.questionType,
      pgQuestionCount: DEFAULT_MODUL_AJAR_CONFIG.pgQuestionCount,
      isianQuestionCount: DEFAULT_MODUL_AJAR_CONFIG.isianQuestionCount,
      blankAssessmentRows: DEFAULT_MODUL_AJAR_CONFIG.blankAssessmentRows,
      classroomContext: DEFAULT_MODUL_AJAR_CONFIG.classroomContext,
      ...saved,
    }));
  }, [modulPrefsScope]);

  useEffect(() => {
    if (loadedScopeRef.current !== modulPrefsScope) {
      loadedScopeRef.current = modulPrefsScope;
      return;
    }
    saveModulAjarPrefs(modulPrefsScope, modulConfig);
  }, [
    modulPrefsScope,
    modulConfig.includeMaterial,
    modulConfig.includeMaterialImages,
    modulConfig.includeKisiKisiSoal,
    modulConfig.includeLkpd,
    modulConfig.includeGroupLkm,
    modulConfig.includeReflection,
    modulConfig.includeAssessmentRubric,
    modulConfig.includeDifferentiation,
    modulConfig.includeGlossary,
    modulConfig.includeStudentNames,
    modulConfig.questionType,
    modulConfig.pgQuestionCount,
    modulConfig.isianQuestionCount,
    modulConfig.blankAssessmentRows,
    modulConfig.classroomContext,
  ]);
  const [wordOutput, setWordOutput] = useState<AiWordOutputConfig>(() => ({
    ...DEFAULT_WORD_OUTPUT_CONFIG,
    includeKop: kind !== "modul_ajar",
    orientation: kind === "kisi_soal" ? "landscape" : "portrait",
    outputFileName: "",
  }));
  const [pedoman, setPedoman] = useState<PedomanSubjectData | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [edited, setEdited] = useState(false);
  const [copied, setCopied] = useState(false);

  const phase = useMemo(
    () => resolveSdPhase(activeClass?.grade_label, activeClass?.grade_level_id),
    [activeClass?.grade_label, activeClass?.grade_level_id]
  );

  useEffect(() => {
    setEdited(false);
    setWordOutput((prev) => ({
      ...prev,
      includeKop: kind === "modul_ajar" && modulConfig.templateFormat === "pembelajaran_mendalam_baku" ? false : prev.includeKop,
      outputFileName: buildWordOutputFileName({
        kind,
        subjectName,
        phase,
        semester: kind === "modul_ajar" ? semester : undefined,
        tpCode: tpItem?.tp_code,
      }),
    }));
  }, [kind, subjectName, phase, semester, tpItem?.tp_code, modulConfig.templateFormat]);

  useEffect(() => {
    const code = mapSubjectToPedomanCode(subject ?? { code: "", dapodik_code: null, name: subjectName });
    void loadPedomanSubject(code).then(setPedoman);
  }, [subject, subjectName]);

  const generatedPrompt = useMemo(
    () =>
      buildAiPromptText({
        kind,
        style: "lengkap",
        school,
        activeYear,
        activeClass,
        teacherFallbackName,
        teacherFallbackNip,
        semesterOverride: kind === "modul_ajar" ? semester : undefined,
        studentNames,
        subject,
        subjectName,
        phase,
        tpItem,
        tpItems,
        pgCount,
        essayCount,
        examTitle,
        pedoman,
        options,
        wordOutput,
        modulConfig,
      }),
    [
      kind,
      school,
      activeYear,
      activeClass,
      teacherFallbackName,
      teacherFallbackNip,
      semester,
      studentNames,
      subject,
      subjectName,
      phase,
      tpItem,
      tpItems,
      pgCount,
      essayCount,
      examTitle,
      pedoman,
      options,
      wordOutput,
      modulConfig,
    ]
  );

  const displayedPrompt = edited ? customPrompt : generatedPrompt;
  const isBakuRpp = kind === "modul_ajar" && modulConfig.templateFormat === "pembelajaran_mendalam_baku";
  const scopeLabel = tpItem
    ? `${tpItem.tp_code} · ${tpItem.material_scope || tpItem.description.slice(0, 48)}`
    : `Paket ${tpItems?.length ?? 0} Unit ATP`;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(displayedPrompt);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = displayedPrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  function handleDownloadMd() {
    const fileName = buildAiPromptFileName({
      kind,
      subjectName,
      phase,
      tpCode: tpItem?.tp_code,
    });
    const blob = new Blob([displayedPrompt], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3.5 w-full pb-6">
      {/* Bar Atas Workspace 1 Halaman Penuh */}
      <div className="bg-white rounded-lg border border-wan-line p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <ActionButton
            variant="secondary-white"
            icon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={onBack}
          >
            Kembali ke Daftar
          </ActionButton>
          <div className="min-w-0">
            <div className="font-display font-bold text-sm text-wan-ink truncate">
              {KIND_LABELS[kind]} — {subjectName}
            </div>
            <div className="text-[11px] text-wan-slate truncate">
              Semester {semester} · Fase {phase} · {scopeLabel}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
          {isBakuRpp && (
            <span className="px-2 py-1 rounded-md bg-slate-100 border border-wan-line text-slate-700">
              Tanpa Kop
            </span>
          )}
          <span className="px-2 py-1 rounded-md bg-blue-50 border border-blue-300 text-[#0E3F82]">
            Word (.docx)
          </span>
        </div>
      </div>

      {/* Layout 2 Kolom Lega Desktop / 1 Kolom HP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Kolom Kiri: Pengaturan */}
        <div className="lg:col-span-5 bg-white rounded-lg border border-wan-line p-4 space-y-3.5 text-xs">
          {kind === "modul_ajar" && (
            <>
              <label className="block space-y-1">
                <span className="font-bold text-wan-ink">Format Baku Dokumen</span>
                <select
                  value={modulConfig.templateFormat}
                  onChange={(e) => {
                    setEdited(false);
                    setModulConfig((m) => ({
                      ...m,
                      templateFormat: e.target.value as ModulTemplateFormat,
                    }));
                  }}
                  className="w-full h-10 sm:h-9 rounded-lg border border-wan-line bg-white px-2.5 text-xs font-semibold text-wan-ink"
                >
                  <option value="pembelajaran_mendalam_baku">
                    Pembelajaran Mendalam (Format Baku RPP)
                  </option>
                  <option value="modul_ringkas">Modul Ajar Ringkas Standar</option>
                </select>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Model Pembelajaran</span>
                  <select
                    value={modulConfig.learningModel}
                    onChange={(e) => {
                      setEdited(false);
                      setModulConfig((m) => ({
                        ...m,
                        learningModel: e.target.value as ModulLearningModel,
                      }));
                    }}
                    className="w-full h-10 sm:h-9 rounded-lg border border-wan-line bg-white px-2 text-xs font-semibold"
                  >
                    <option value="Problem Based Learning (Berbasis Masalah)">Berbasis Masalah (PBL)</option>
                    <option value="Project Based Learning (Berbasis Proyek)">Berbasis Proyek (PjBL)</option>
                    <option value="Discovery Learning (Penemuan)">Discovery (Penemuan)</option>
                    <option value="Pembelajaran Kooperatif (Diskusi Kelompok)">Diskusi Kooperatif</option>
                    <option value="Demonstrasi & Praktik Langsung">Demonstrasi &amp; Praktik</option>
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-slate-700">Jumlah Pertemuan</span>
                  <select
                    value={modulConfig.meetings}
                    onChange={(e) => {
                      setEdited(false);
                      setModulConfig((m) => ({ ...m, meetings: Number(e.target.value) }));
                    }}
                    className="w-full h-10 sm:h-9 rounded-lg border border-wan-line bg-white px-2 text-xs font-semibold"
                  >
                    <option value={0}>Otomatis dari JP</option>
                    <option value={1}>1 Pertemuan</option>
                    <option value={2}>2 Pertemuan</option>
                    <option value={3}>3 Pertemuan</option>
                    <option value={4}>4 Pertemuan</option>
                  </select>
                </label>

                <div className="block space-y-1.5 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-semibold text-slate-700">Jumlah &amp; Bentuk Soal</span>
                    {(modulConfig.includeLkpd || modulConfig.includeKisiKisiSoal) && (
                      <span className="text-[11px] font-mono font-bold text-[#0E3F82]">
                        Total:{" "}
                        {modulConfig.questionType === "pg"
                          ? modulConfig.pgQuestionCount || modulConfig.lkmQuestionCount || 10
                          : modulConfig.questionType === "isian_singkat"
                          ? modulConfig.isianQuestionCount || modulConfig.lkmQuestionCount || 10
                          : (modulConfig.pgQuestionCount ?? 5) + (modulConfig.isianQuestionCount ?? 5)}{" "}
                        soal
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <select
                      disabled={!modulConfig.includeLkpd && !modulConfig.includeKisiKisiSoal}
                      value={modulConfig.questionType}
                      onChange={(e) => {
                        const nextType = e.target.value as ModulQuestionType;
                        setEdited(false);
                        setModulConfig((m) => {
                          const pgVal = Math.max(1, m.pgQuestionCount || 5);
                          const isianVal = Math.max(1, m.isianQuestionCount || 5);
                          return {
                            ...m,
                            questionType: nextType,
                            pgQuestionCount: nextType === "isian_singkat" ? 0 : pgVal,
                            isianQuestionCount: nextType === "pg" ? 0 : isianVal,
                            lkmQuestionCount:
                              nextType === "pg"
                                ? pgVal
                                : nextType === "isian_singkat"
                                ? isianVal
                                : pgVal + isianVal,
                          };
                        });
                      }}
                      className="h-10 sm:h-9 rounded-lg border border-wan-line bg-white px-2 text-[11px] font-semibold disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed sm:col-span-1"
                    >
                      <option value="pg_dan_isian">Pilihan Ganda &amp; Isian Singkat</option>
                      <option value="pg">Pilihan Ganda</option>
                      <option value="isian_singkat">Isian Singkat</option>
                    </select>

                    {modulConfig.questionType !== "isian_singkat" && (
                      <label className="flex items-center gap-1.5 rounded-lg border border-wan-line bg-white px-2 h-10 sm:h-9">
                        <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0">
                          Pilihan Ganda
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          disabled={!modulConfig.includeLkpd && !modulConfig.includeKisiKisiSoal}
                          value={modulConfig.pgQuestionCount ?? 5}
                          onChange={(e) => {
                            setEdited(false);
                            const v = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                            setModulConfig((m) => ({
                              ...m,
                              pgQuestionCount: v,
                              lkmQuestionCount:
                                m.questionType === "pg" ? v : v + (m.isianQuestionCount ?? 5),
                            }));
                          }}
                          className="w-full min-w-0 bg-transparent text-right text-xs font-mono font-bold text-[#0F172A] focus:outline-none disabled:text-slate-400"
                        />
                      </label>
                    )}

                    {modulConfig.questionType !== "pg" && (
                      <label className="flex items-center gap-1.5 rounded-lg border border-wan-line bg-white px-2 h-10 sm:h-9">
                        <span className="text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0">
                          Isian Singkat
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          disabled={!modulConfig.includeLkpd && !modulConfig.includeKisiKisiSoal}
                          value={modulConfig.isianQuestionCount ?? 5}
                          onChange={(e) => {
                            setEdited(false);
                            const v = Math.max(1, Math.min(50, Number(e.target.value) || 1));
                            setModulConfig((m) => ({
                              ...m,
                              isianQuestionCount: v,
                              lkmQuestionCount:
                                m.questionType === "isian_singkat"
                                  ? v
                                  : (m.pgQuestionCount ?? 5) + v,
                            }));
                          }}
                          className="w-full min-w-0 bg-transparent text-right text-xs font-mono font-bold text-[#0F172A] focus:outline-none disabled:text-slate-400"
                        />
                      </label>
                    )}
                  </div>
                  {modulConfig.questionType === "pg_dan_isian" &&
                    (modulConfig.includeLkpd || modulConfig.includeKisiKisiSoal) && (
                      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                        <span className="text-slate-500">Pilih cepat:</span>
                        {(
                          [
                            { pg: 5, isian: 5 },
                            { pg: 10, isian: 5 },
                            { pg: 10, isian: 10 },
                          ] as const
                        ).map((preset) => {
                          const active =
                            (modulConfig.pgQuestionCount ?? 5) === preset.pg &&
                            (modulConfig.isianQuestionCount ?? 5) === preset.isian;
                          return (
                            <button
                              key={`${preset.pg}-${preset.isian}`}
                              type="button"
                              onClick={() => {
                                setEdited(false);
                                setModulConfig((m) => ({
                                  ...m,
                                  pgQuestionCount: preset.pg,
                                  isianQuestionCount: preset.isian,
                                  lkmQuestionCount: preset.pg + preset.isian,
                                }));
                              }}
                              className={`px-2 py-0.5 rounded-md border font-semibold whitespace-nowrap transition-colors ${
                                active
                                  ? "border-[#0E3F82] bg-[#0E3F82] text-white"
                                  : "border-wan-line bg-slate-50 hover:bg-blue-50 text-slate-700"
                              }`}
                            >
                              {preset.pg} Pilihan Ganda + {preset.isian} Isian Singkat
                            </button>
                          );
                        })}
                      </div>
                    )}
                  {!modulConfig.includeLkpd && !modulConfig.includeKisiKisiSoal && (
                    <span className="block text-[10.5px] text-slate-500 leading-snug">
                      Centang Kisi-Kisi Soal atau LKM untuk mengatur soal.
                    </span>
                  )}
                </div>

                <div className="block space-y-1">
                  <span className="font-semibold text-slate-700 block">Tanggal RPP</span>
                  <DateInputId
                    value={modulConfig.rppDate}
                    ariaLabel="Tanggal RPP"
                    onValueChange={(val) => {
                      setEdited(false);
                      setModulConfig((m) => ({ ...m, rppDate: val }));
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="font-semibold text-slate-700">Lampiran Tambahan</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  {[
                    { key: "includeMaterial" as const, label: "Materi & Media Ajar", required: true },
                    { key: "includeKisiKisiSoal" as const, label: "Kisi-Kisi Soal", required: true },
                    { key: "includeLkpd" as const, label: "Lembar Kerja Siswa & Kunci", required: true },
                    { key: "includeAssessmentRubric" as const, label: "Tabel & Rubrik Penilaian", required: true },
                    { key: "includeGlossary" as const, label: "Glosarium & Daftar Pustaka", required: true },
                    { key: "includeMaterialImages" as const, label: "Prompt Gambar Materi & Media", required: false },
                    { key: "includeGroupLkm" as const, label: "Lembar Kerja Kelompok", required: false },
                    { key: "includeReflection" as const, label: "Lembar Refleksi & Skor", required: false },
                    { key: "includeDifferentiation" as const, label: "Pendampingan & Pengayaan", required: false },
                  ].map((it) => (
                    <label
                      key={it.key}
                      className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 cursor-pointer ${
                        it.required
                          ? "border-blue-200 bg-blue-50/40"
                          : "border-wan-line bg-slate-50"
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={modulConfig[it.key]}
                          disabled={it.key === "includeMaterialImages" && !modulConfig.includeMaterial}
                          onChange={() => {
                            setEdited(false);
                            setModulConfig((m) => ({ ...m, [it.key]: !m[it.key] }));
                          }}
                        />
                        <span className="font-medium text-wan-ink leading-tight">{it.label}</span>
                      </span>
                      {it.required && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#0E3F82] text-white text-[9px] font-bold tracking-wide">
                          WAJIB
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </div>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-700">Catatan Sarana / Karakter Kelas</span>
                <input
                  type="text"
                  value={modulConfig.classroomContext}
                  onChange={(e) => {
                    setEdited(false);
                    setModulConfig((m) => ({ ...m, classroomContext: e.target.value }));
                  }}
                  placeholder="Mis. 28 siswa, tanpa LCD, gunakan alat peraga sederhana"
                  className="w-full h-10 sm:h-9 rounded-lg border border-wan-line bg-white px-2.5 text-xs"
                />
              </label>

              {isBakuRpp && (
                <div className="rounded-lg border border-blue-300/60 bg-blue-50/70 px-3 py-2 text-[11px] text-[#0F172A] space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={modulConfig.includeStudentNames}
                      onChange={() => {
                        setEdited(false);
                        setModulConfig((m) => ({
                          ...m,
                          includeStudentNames: !m.includeStudentNames,
                        }));
                      }}
                      className="shrink-0"
                    />
                    <Users className="w-3.5 h-3.5 text-[#0E3F82] shrink-0" />
                    <span className="font-bold">Nama murid di 3 tabel nilai</span>
                    <span className="text-slate-600">
                      {modulConfig.includeStudentNames
                        ? studentNames.length > 0
                          ? `(${studentNames.length} murid aktif otomatis)`
                          : "(belum ada murid)"
                        : ""}
                    </span>
                  </label>
                  {(!modulConfig.includeStudentNames || studentNames.length === 0) && (
                    <label className="flex items-center gap-2 pl-6 text-[11px]">
                      <span className="text-slate-700 font-semibold">Baris kosong:</span>
                      <input
                        type="number"
                        min={1}
                        max={60}
                        value={modulConfig.blankAssessmentRows}
                        onChange={(e) => {
                          setEdited(false);
                          const v = Math.max(1, Math.min(60, Number(e.target.value) || 10));
                          setModulConfig((m) => ({ ...m, blankAssessmentRows: v }));
                        }}
                        className="w-16 h-8 rounded-md border border-wan-line bg-white px-2 text-xs font-mono font-bold text-wan-ink"
                      />
                      <span className="text-slate-500">baris</span>
                    </label>
                  )}
                </div>
              )}
            </>
          )}

          {/* Pengaturan File Word (.docx) */}
          <div className="pt-2.5 border-t border-wan-line space-y-2">
            <div className="font-bold text-wan-ink">File Word (.docx)</div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={wordOutput.paperSize}
                onChange={(e) => {
                  setEdited(false);
                  setWordOutput((w) => ({ ...w, paperSize: e.target.value as WordPaperSize }));
                }}
                className="h-9 rounded-lg border border-wan-line bg-white px-2 text-[11px] font-semibold"
              >
                <option value="A4">Kertas A4</option>
                <option value="F4">Kertas F4</option>
              </select>
              <select
                value={wordOutput.orientation}
                onChange={(e) => {
                  setEdited(false);
                  setWordOutput((w) => ({ ...w, orientation: e.target.value as WordOrientation }));
                }}
                className="h-9 rounded-lg border border-wan-line bg-white px-2 text-[11px] font-semibold"
              >
                <option value="portrait">Potret</option>
                <option value="landscape">Lanskap</option>
              </select>
              <select
                value={wordOutput.fontChoice}
                onChange={(e) => {
                  setEdited(false);
                  setWordOutput((w) => ({ ...w, fontChoice: e.target.value as WordFontChoice }));
                }}
                className="h-9 rounded-lg border border-wan-line bg-white px-2 text-[11px] font-semibold"
              >
                <option value="Arial 11 pt">Arial 11 pt</option>
                <option value="Times New Roman 12 pt">Times New Roman 12 pt</option>
                <option value="Calibri 11 pt">Calibri 11 pt</option>
              </select>
              <select
                value={wordOutput.marginChoice}
                onChange={(e) => {
                  setEdited(false);
                  setWordOutput((w) => ({ ...w, marginChoice: e.target.value as WordMarginChoice }));
                }}
                className="h-9 rounded-lg border border-wan-line bg-white px-2 text-[11px] font-semibold"
              >
                <option value="Standar (2 cm)">Margin 2 cm</option>
                <option value="Rapi (2,5 cm)">Margin 2,5 cm</option>
                <option value="Rapat (1,5 cm)">Margin 1,5 cm</option>
              </select>
            </div>
            <input
              type="text"
              value={wordOutput.outputFileName}
              onChange={(e) => {
                setEdited(false);
                setWordOutput((w) => ({ ...w, outputFileName: e.target.value }));
              }}
              aria-label="Nama file Word"
              className="h-9 w-full rounded-lg border border-wan-line bg-white px-2.5 text-[11px] font-mono text-wan-ink"
            />
          </div>
        </div>

        {/* Kolom Kanan: Live Preview & Aksi */}
        <div className="lg:col-span-7 bg-white rounded-lg border border-wan-line p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-wan-ink">
              Pratinjau Prompt (bisa diedit langsung)
            </span>
            {edited && (
              <button
                type="button"
                onClick={() => setEdited(false)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0E3F82] hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset otomatis</span>
              </button>
            )}
          </div>

          <textarea
            value={displayedPrompt}
            onChange={(e) => {
              setEdited(true);
              setCustomPrompt(e.target.value);
            }}
            rows={20}
            className="w-full min-h-[420px] rounded-lg border border-wan-line bg-slate-50/50 p-3 text-[11.5px] font-mono leading-relaxed text-slate-800 focus:outline-none focus:border-[#0E3F82] focus:bg-white"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-wan-line">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href="https://chatgpt.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold inline-flex items-center gap-1.5 text-wan-ink"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>ChatGPT</span>
              </a>
              <a
                href="https://gemini.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold inline-flex items-center gap-1.5 text-wan-ink"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Gemini</span>
              </a>
              <a
                href="https://claude.ai/"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold inline-flex items-center gap-1.5 text-wan-ink"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Claude</span>
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ActionButton
                variant="secondary-white"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={handleDownloadMd}
              >
                Unduh .md
              </ActionButton>
              <ActionButton
                variant="primary"
                icon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                onClick={() => void handleCopy()}
              >
                {copied ? "Tersalin" : "Salin Prompt"}
              </ActionButton>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
