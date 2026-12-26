import { useEffect, useMemo, useState } from "react";
import { Check, ClipboardPaste, Copy, Download, ExternalLink, ShieldCheck, Sparkles } from "lucide-react";
import type { AcademicYear, AtpTpItem, ClassGroup, School, Subject } from "../types";
import {
  buildAiPromptFileName,
  buildAiPromptText,
  buildWordOutputFileName,
  DEFAULT_AI_PROMPT_OPTIONS,
  DEFAULT_MODUL_AJAR_CONFIG,
  DEFAULT_WORD_OUTPUT_CONFIG,
  type AiModulAjarConfig,
  type AiPromptContextOptions,
  type AiPromptKind,
  type AiPromptStyle,
  type AiWordOutputConfig,
  type ModulLearningModel,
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
import { ModalDialog } from "./ModalDialog";

interface AiPromptModalProps {
  open: boolean;
  onClose: () => void;
  kind: AiPromptKind;
  school?: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  subject?: Pick<Subject, "code" | "dapodik_code" | "name"> | null;
  subjectName: string;
  tpItem?: AtpTpItem | null;
  tpItems?: AtpTpItem[];
  pgCount?: number;
  essayCount?: number;
  examTitle?: string;
  onApplyPaste?: (pastedText: string) => void;
  applyPasteLabel?: string;
}

const KIND_TITLES: Record<AiPromptKind, string> = {
  modul_ajar: "Prompt AI — Modul Ajar",
  kisi_soal: "Prompt AI — Soal & Kunci Jawaban",
  rubrik_kktp: "Prompt AI — Rubrik KKTP",
};

export function AiPromptModal({
  open,
  onClose,
  kind,
  school,
  activeYear,
  activeClass,
  subject,
  subjectName,
  tpItem,
  tpItems,
  pgCount,
  essayCount,
  examTitle,
  onApplyPaste,
  applyPasteLabel = "Terapkan Hasil",
}: AiPromptModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [style, setStyle] = useState<AiPromptStyle>("lengkap");
  const [options, setOptions] = useState<AiPromptContextOptions>(DEFAULT_AI_PROMPT_OPTIONS);
  const [wordOutput, setWordOutput] = useState<AiWordOutputConfig>(DEFAULT_WORD_OUTPUT_CONFIG);
  const [modulConfig, setModulConfig] = useState<AiModulAjarConfig>(DEFAULT_MODUL_AJAR_CONFIG);
  const [pedoman, setPedoman] = useState<PedomanSubjectData | null>(null);
  const [customPrompt, setCustomPrompt] = useState("");
  const [edited, setEdited] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pastedText, setPastedText] = useState("");

  const phase = useMemo(
    () => resolveSdPhase(activeClass?.grade_label, activeClass?.grade_level_id),
    [activeClass?.grade_label, activeClass?.grade_level_id]
  );

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setEdited(false);
    setCopied(false);
    setPastedText("");
    setWordOutput({
      ...DEFAULT_WORD_OUTPUT_CONFIG,
      orientation: kind === "kisi_soal" ? "landscape" : "portrait",
      outputFileName: buildWordOutputFileName({
        kind,
        subjectName,
        phase,
        tpCode: tpItem?.tp_code,
      }),
    });
    const code = mapSubjectToPedomanCode(subject ?? { code: "", dapodik_code: null, name: subjectName });
    void loadPedomanSubject(code).then(setPedoman);
  }, [open, kind, phase, tpItem?.tp_code, subject, subjectName]);

  const generatedPrompt = useMemo(
    () =>
      buildAiPromptText({
        kind,
        style,
        school,
        activeYear,
        activeClass,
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
    [kind, style, school, activeYear, activeClass, subject, subjectName, phase, tpItem, tpItems, pgCount, essayCount, examTitle, pedoman, options, wordOutput, modulConfig]
  );

  const displayedPrompt = edited ? customPrompt : generatedPrompt;

  if (!open) return null;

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

  function toggleOpt(key: keyof AiPromptContextOptions) {
    setEdited(false);
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-3xl"
      title={KIND_TITLES[kind]}
      subtitle={`${subjectName} · Fase ${phase} (${activeClass?.grade_label || activeClass?.name || "SD"})`}
    >
      <div className="space-y-3.5 text-xs">
        {/* Indikator 3 langkah */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { num: 1 as const, label: "1. Pilih" },
            { num: 2 as const, label: "2. Cek & Salin" },
            ...(onApplyPaste ? [{ num: 3 as const, label: "3. Tempel Hasil" }] : []),
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`h-8 px-3 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors ${
                step === s.num
                  ? "bg-[#0E3F82] border-[#0E3F82] text-white"
                  : "bg-white border-wan-line text-wan-slate hover:border-[#0E3F82]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Langkah 1: Pilih gaya & bahan resmi */}
        {step === 1 && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="font-semibold text-wan-ink">Format Hasil:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex items-start gap-2 rounded-lg border border-wan-line bg-white px-3 py-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="aiPromptStyle"
                    checked={style === "ringkas"}
                    onChange={() => {
                      setEdited(false);
                      setStyle("ringkas");
                    }}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="block text-wan-ink">Ringkas</strong>
                    <span className="text-[11px] text-slate-600">Cepat dibaca untuk persiapan harian.</span>
                  </span>
                </label>
                <label className="flex items-start gap-2 rounded-lg border border-wan-line bg-white px-3 py-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="aiPromptStyle"
                    checked={style === "lengkap"}
                    onChange={() => {
                      setEdited(false);
                      setStyle("lengkap");
                    }}
                    className="mt-0.5"
                  />
                  <span>
                    <strong className="block text-wan-ink">Lengkap</strong>
                    <span className="text-[11px] text-slate-600">Detail lengkap beserta lampiran &amp; rubrik.</span>
                  </span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-wan-ink">Bahan Resmi yang Disertakan:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {[
                  { key: "includeCp" as const, label: "Capaian Pembelajaran (CP)" },
                  { key: "includeJp" as const, label: "Aturan JP Permendikdasmen 13/2025" },
                  {
                    key: "includePedomanMaterials" as const,
                    label: pedoman
                      ? "Materi Esensial Panduan Resmi"
                      : "Karakteristik Mapel (bila tersedia)",
                  },
                  { key: "includeDimensions" as const, label: "8 Dimensi Profil Lulusan" },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2 rounded-lg border border-wan-line bg-wan-mist/50 px-3 py-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={options[item.key]}
                      onChange={() => toggleOpt(item.key)}
                    />
                    <span className="text-wan-ink font-medium">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {kind === "modul_ajar" && (
              <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                <div className="font-semibold text-wan-ink">
                  Format &amp; Pengaturan RPP / Modul Ajar (Output Word):
                </div>
                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-slate-600 block">
                    Format Baku Dokumen
                  </span>
                  <select
                    value={modulConfig.templateFormat}
                    onChange={(e) => {
                      setEdited(false);
                      setModulConfig((m) => ({
                        ...m,
                        templateFormat: e.target.value as ModulTemplateFormat,
                      }));
                    }}
                    className="w-full h-9 rounded-lg border border-[#0E3F82]/50 bg-white px-2.5 text-[11px] font-bold text-[#0F172A]"
                  >
                    <option value="pembelajaran_mendalam_baku">
                      Format Baku Pembelajaran Mendalam (Persis Contoh RPP + LKM &amp; Instrumen Lengkap)
                    </option>
                    <option value="modul_ringkas">
                      Format Modul Ajar Ringkas Standar
                    </option>
                  </select>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 block">
                      Jumlah Pertemuan
                    </span>
                    <select
                      value={modulConfig.meetings}
                      onChange={(e) => {
                        setEdited(false);
                        setModulConfig((m) => ({ ...m, meetings: Number(e.target.value) }));
                      }}
                      className="w-full h-9 rounded-lg border border-wan-line bg-white px-2.5 text-[11px] font-semibold"
                    >
                      <option value={0}>Otomatis dari JP</option>
                      <option value={1}>1 Pertemuan</option>
                      <option value={2}>2 Pertemuan</option>
                      <option value={3}>3 Pertemuan</option>
                      <option value={4}>4 Pertemuan</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-medium text-slate-600 block">
                      Model Pembelajaran
                    </span>
                    <select
                      value={modulConfig.learningModel}
                      onChange={(e) => {
                        setEdited(false);
                        setModulConfig((m) => ({
                          ...m,
                          learningModel: e.target.value as ModulLearningModel,
                        }));
                      }}
                      className="w-full h-9 rounded-lg border border-wan-line bg-white px-2.5 text-[11px] font-semibold"
                    >
                      <option value="Problem Based Learning (Berbasis Masalah)">Berbasis Masalah (PBL)</option>
                      <option value="Project Based Learning (Berbasis Proyek)">Berbasis Proyek (PjBL)</option>
                      <option value="Discovery Learning (Penemuan)">Discovery (Penemuan)</option>
                      <option value="Pembelajaran Kooperatif (Diskusi Kelompok)">Diskusi Kooperatif</option>
                      <option value="Demonstrasi & Praktik Langsung">Demonstrasi &amp; Praktik</option>
                    </select>
                  </label>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-slate-600">
                    Lampiran Halaman Baru di Word (.docx):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                    {[
                      { key: "includeMaterial" as const, label: "Bahan Ajar & Media Pembelajaran" },
                      { key: "includeKisiKisiSoal" as const, label: "Kisi-Kisi Soal (tabel per butir)" },
                      { key: "includeLkpd" as const, label: "LKM Mandiri & Kunci Jawaban" },
                      { key: "includeGroupLkm" as const, label: "LKM Kelompok" },
                      { key: "includeReflection" as const, label: "Lembar Refleksi + Rumus Skor" },
                      { key: "includeAssessmentRubric" as const, label: "Format & Rubrik Asesmen (Diagnostik/Formatif/Sumatif)" },
                      { key: "includeDifferentiation" as const, label: "Diferensiasi (bimbingan & pengayaan)" },
                      { key: "includeGlossary" as const, label: "Glosarium & daftar pustaka" },
                    ].map((it) => (
                      <label
                        key={it.key}
                        className="flex items-center gap-2 rounded-lg border border-wan-line bg-white px-2.5 py-1.5 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={modulConfig[it.key]}
                          onChange={() => {
                            setEdited(false);
                            setModulConfig((m) => ({ ...m, [it.key]: !m[it.key] }));
                          }}
                        />
                        <span className="text-wan-ink font-medium">{it.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <label className="space-y-1 block">
                  <span className="text-[11px] font-medium text-slate-600 block">
                    Catatan Sarana / Karakter Kelas (opsional)
                  </span>
                  <input
                    type="text"
                    value={modulConfig.classroomContext}
                    onChange={(e) => {
                      setEdited(false);
                      setModulConfig((m) => ({ ...m, classroomContext: e.target.value }));
                    }}
                    placeholder="Contoh: 28 siswa, tanpa LCD, gunakan alat peraga sederhana"
                    className="w-full h-9 rounded-lg border border-wan-line bg-white px-2.5 text-[11px] focus:outline-none focus:border-[#0E3F82]"
                  />
                </label>
              </div>
            )}

            <div className="space-y-2 rounded-lg border border-blue-300/60 bg-blue-50/25 p-3">
              <div className="font-semibold text-wan-ink">Target File Word (.docx):</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={wordOutput.paperSize}
                  onChange={(e) => {
                    setEdited(false);
                    setWordOutput((w) => ({ ...w, paperSize: e.target.value as WordPaperSize }));
                  }}
                  className="h-9 rounded-lg border border-wan-line bg-white px-2 text-[11px] font-semibold"
                >
                  <option value="A4">Kertas A4</option>
                  <option value="F4">Kertas F4 (Folio)</option>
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
                  <option value="Times New Roman 12 pt">Times 12 pt</option>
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
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px]">
                {[
                  { key: "includeKop" as const, label: "Kop Sekolah" },
                  { key: "includeSignatures" as const, label: "Tanda Tangan NIP" },
                  { key: "includePageNumbers" as const, label: "Nomor Halaman" },
                  { key: "includeBorderedTables" as const, label: "Tabel Berbingkai" },
                ].map((opt) => (
                  <label key={opt.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wordOutput[opt.key]}
                      onChange={() => {
                        setEdited(false);
                        setWordOutput((w) => ({ ...w, [opt.key]: !w[opt.key] }));
                      }}
                    />
                    <span className="text-wan-ink font-medium">{opt.label}</span>
                  </label>
                ))}
              </div>
              <input
                type="text"
                value={wordOutput.outputFileName}
                onChange={(e) => {
                  setEdited(false);
                  setWordOutput((w) => ({ ...w, outputFileName: e.target.value }));
                }}
                placeholder="Nama file .docx"
                className="h-9 w-full rounded-lg border border-wan-line bg-white px-2.5 text-[11px] font-mono text-wan-ink"
              />
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Nama lengkap dan NISN siswa tidak pernah dimasukkan ke dalam prompt ini.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-wan-line">
              <button
                type="button"
                onClick={onClose}
                className="h-10 sm:h-9 px-3.5 rounded-lg border border-wan-line bg-white font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="h-10 sm:h-9 px-4 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white font-bold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Lanjut</span>
              </button>
            </div>
          </div>
        )}

        {/* Langkah 2: Cek, Edit, Salin & Buka AI */}
        {step === 2 && (
          <div className="space-y-3">
            <textarea
              value={displayedPrompt}
              onChange={(e) => {
                setEdited(true);
                setCustomPrompt(e.target.value);
              }}
              rows={12}
              className="w-full rounded-lg border border-wan-line bg-white p-3 text-[11.5px] font-mono leading-relaxed text-slate-800 focus:outline-none focus:border-[#0E3F82]"
            />

            <div className="flex flex-wrap items-center justify-end gap-2">
              <a
                href="https://chatgpt.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 sm:h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 text-wan-ink whitespace-nowrap shrink-0 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>ChatGPT</span>
              </a>
              <a
                href="https://gemini.google.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 sm:h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 text-wan-ink whitespace-nowrap shrink-0 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Gemini</span>
              </a>
              <a
                href="https://claude.ai/"
                target="_blank"
                rel="noopener noreferrer"
                className="h-10 sm:h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1.5 text-wan-ink whitespace-nowrap shrink-0 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Claude</span>
              </a>
              <button
                type="button"
                onClick={handleDownloadMd}
                className="h-10 sm:h-9 px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-wan-ink text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#0E3F82]" />
                <span>Unduh .md</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="h-10 sm:h-9 px-3.5 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Tersalin" : "Salin Prompt"}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-wan-line">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="h-10 sm:h-9 px-3.5 rounded-lg border border-wan-line bg-white font-semibold"
              >
                Kembali
              </button>
              {onApplyPaste ? (
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="h-10 sm:h-9 px-4 rounded-lg bg-[#0E3F82] text-white font-bold inline-flex items-center gap-1.5"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Tempel Hasil</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="h-10 sm:h-9 px-4 rounded-lg bg-[#0E3F82] text-white font-bold"
                >
                  Selesai
                </button>
              )}
            </div>
          </div>
        )}

        {/* Langkah 3: Tempel balik hasil dari AI */}
        {step === 3 && onApplyPaste && (
          <div className="space-y-3">
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {kind === "rubrik_kktp"
                ? "Tempel 4 baris hasil dari AI (Baru Berkembang, Layak, Cakap, Mahir) di bawah ini agar otomatis masuk ke kotak edit rubrik."
                : "Tempel hasil lengkap dari AI di bawah ini untuk menggantikan draf pada editor dan langsung siap dicetak dengan kop sekolah."}
            </p>
            <textarea
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              rows={10}
              placeholder={
                kind === "rubrik_kktp"
                  ? "Baru Berkembang: ...\nLayak: ...\nCakap: ...\nMahir: ..."
                  : "Tempel hasil dari ChatGPT / Gemini / Claude di sini..."
              }
              className="w-full rounded-lg border border-wan-line bg-white p-3 text-xs leading-relaxed focus:outline-none focus:border-[#0E3F82]"
            />
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-wan-line">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="h-10 sm:h-9 px-3.5 rounded-lg border border-wan-line bg-white font-semibold"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={!pastedText.trim()}
                onClick={() => {
                  onApplyPaste(pastedText.trim());
                  onClose();
                }}
                className="h-10 sm:h-9 px-4 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white font-bold disabled:opacity-40"
              >
                {applyPasteLabel}
              </button>
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
