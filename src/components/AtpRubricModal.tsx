import { useEffect, useState } from "react";
import { CheckCircle2, Edit3, Info, RotateCcw, Sparkles } from "lucide-react";
import { saveCustomTpRubric } from "../api/completeAdminApi";
import type { AcademicYear, AtpTpItem, ClassGroup, School } from "../types";
import { parseRubricPasteFromAi } from "../utils/aiPromptBuilder";
import {
  buildTpRubric,
  GRADUATE_PROFILE_DIMENSIONS,
  KKTP_VALUE_INTERVALS,
} from "../utils/atpRubric";
import { AiPromptModal } from "./AiPromptModal";
import { AlertBanner } from "./AlertBanner";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

interface AtpRubricModalProps {
  open: boolean;
  onClose: () => void;
  item: AtpTpItem | null;
  subjectName?: string;
  school?: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
}

export function AtpRubricModal({
  open,
  onClose,
  item,
  subjectName,
  school,
  activeYear,
  activeClass,
}: AtpRubricModalProps) {
  const [editing, setEditing] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [baruBerkembang, setBaruBerkembang] = useState("");
  const [layak, setLayak] = useState("");
  const [cakap, setCakap] = useState("");
  const [mahir, setMahir] = useState("");
  const [dims, setDims] = useState<string[]>([]);

  useEffect(() => {
    if (!open || !item) return;
    const rubric = buildTpRubric(item, subjectName);
    setBaruBerkembang(rubric.levels.baruBerkembang);
    setLayak(rubric.levels.layak);
    setCakap(rubric.levels.cakap);
    setMahir(rubric.levels.mahir);
    setDims(rubric.dimensions);
    setEditing(false);
    setMsg(null);
  }, [open, item?.id, subjectName]);

  if (!item) return null;

  const rubric = buildTpRubric(item, subjectName);
  const rubricCards = [
    {
      key: "baruBerkembang",
      label: "Baru Berkembang",
      range: "0 – 40%",
      value: editing ? baruBerkembang : rubric.levels.baruBerkembang,
      setter: setBaruBerkembang,
      tone: "border-rose-200 bg-rose-50/70 text-rose-950",
      chip: "bg-rose-100 text-rose-800",
    },
    {
      key: "layak",
      label: "Layak",
      range: "41 – 65%",
      value: editing ? layak : rubric.levels.layak,
      setter: setLayak,
      tone: "border-amber-200 bg-amber-50/70 text-amber-950",
      chip: "bg-amber-100 text-amber-900",
    },
    {
      key: "cakap",
      label: "Cakap",
      range: "66 – 85%",
      value: editing ? cakap : rubric.levels.cakap,
      setter: setCakap,
      tone: "border-teal-200 bg-teal-50/70 text-teal-950",
      chip: "bg-teal-100 text-teal-900",
    },
    {
      key: "mahir",
      label: "Mahir",
      range: "86 – 100%",
      value: editing ? mahir : rubric.levels.mahir,
      setter: setMahir,
      tone: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
      chip: "bg-emerald-100 text-emerald-900",
    },
  ];

  async function handleSave() {
    if (!item) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await saveCustomTpRubric(item.id, {
        baruBerkembang: baruBerkembang.trim(),
        layak: layak.trim(),
        cakap: cakap.trim(),
        mahir: mahir.trim(),
        dimensions: dims,
      });
      setEditing(false);
      setMsg(res.message || "Rubrik KKTP kustom berhasil disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (!item) return;
    setSaving(true);
    setMsg(null);
    try {
      await saveCustomTpRubric(item.id, null);
      const next = buildTpRubric({ ...item, custom_rubric_json: null }, subjectName);
      setBaruBerkembang(next.levels.baruBerkembang);
      setLayak(next.levels.layak);
      setCakap(next.levels.cakap);
      setMahir(next.levels.mahir);
      setDims(next.dimensions);
      setEditing(false);
      setMsg("Rubrik dikembalikan ke hasil otomatis.");
    } finally {
      setSaving(false);
    }
  }

  function toggleDim(dim: string) {
    setDims((prev) =>
      prev.includes(dim) ? prev.filter((d) => d !== dim) : prev.length < 4 ? [...prev, dim] : prev
    );
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Rubrik KKTP — ${item.tp_code}`}
      subtitle="Acuan Panduan Pembelajaran & Asesmen (PPA) Kemendikdasmen"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}

        <div className="rounded-lg border border-wan-line bg-wan-mist p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-[#0A0E16] text-[#2DD4BF] font-mono font-bold text-[11px]">
              {item.tp_code}
            </span>
            {item.cp_element && (
              <span className="px-2 py-0.5 rounded bg-white border border-wan-line text-slate-700 font-semibold text-[11px]">
                Elemen: {item.cp_element}
              </span>
            )}
            <span className="px-2 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] font-semibold text-[11px]">
              {rubric.taxonomyLevel}
            </span>
          </div>
          <p className="text-wan-ink leading-relaxed font-medium">{item.description}</p>
          {item.kktp_criteria && (
            <div className="flex items-start gap-1.5 text-[11px] text-[#0F766E]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                <strong>Deskripsi KKTP:</strong> {item.kktp_criteria}
              </span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              <Sparkles className="w-3 h-3 text-[#0F766E]" />
              Dimensi Profil Lulusan:
            </span>
            {editing
              ? GRADUATE_PROFILE_DIMENSIONS.map((dim) => {
                  const active = dims.includes(dim);
                  return (
                    <button
                      key={dim}
                      type="button"
                      onClick={() => toggleDim(dim)}
                      className={`px-2 py-0.5 rounded-full border font-semibold text-[10.5px] transition-colors ${
                        active
                          ? "bg-[#0F766E] border-[#0F766E] text-white"
                          : "bg-white border-slate-300 text-slate-600"
                      }`}
                    >
                      {dim}
                    </button>
                  );
                })
              : rubric.dimensions.map((dim) => (
                  <span
                    key={dim}
                    className="px-2 py-0.5 rounded-full bg-white border border-[#0F766E]/30 text-[#0F766E] font-semibold text-[10.5px]"
                  >
                    {dim}
                  </span>
                ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-display font-bold text-sm text-wan-ink">
              Rubrik Ketercapaian 4 Tingkat
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPromptOpen(true)}
                className="h-8 px-2.5 rounded-lg border border-[#0F766E] bg-white hover:bg-[#CCFBF1] text-[#0F766E] text-xs font-bold inline-flex items-center gap-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Prompt AI</span>
              </button>
              {!editing ? (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="h-8 px-3 rounded-lg border border-[#0F766E] bg-[#CCFBF1] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Rubrik</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleReset}
                    className="h-8 px-2.5 rounded-lg border border-wan-line bg-white text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                  <LoadingButton
                    loading={saving}
                    onClick={handleSave}
                    className="h-8 px-3 rounded-lg bg-[#2DD4BF] text-[#0A0E16] text-xs font-bold"
                  >
                    Simpan
                  </LoadingButton>
                </>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {rubricCards.map((card) => (
              <div
                key={card.key}
                className={`rounded-lg border p-3 space-y-1.5 ${card.tone}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs">{card.label}</span>
                  <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${card.chip}`}>
                    {card.range}
                  </span>
                </div>
                {editing ? (
                  <textarea
                    rows={3}
                    value={card.value}
                    onChange={(e) => card.setter(e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white p-2 text-[11px] leading-snug text-slate-900"
                  />
                ) : (
                  <p className="text-[11.5px] leading-relaxed">{card.value}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="font-display font-bold text-sm text-wan-ink">
            Tabel Interval Nilai &amp; Tindak Lanjut
          </h4>
          <div className="overflow-x-auto rounded-lg border border-wan-line">
            <table className="w-full text-[11.5px]">
              <thead className="bg-[#0A0E16] text-white">
                <tr>
                  <th className="px-2.5 py-2 text-center w-24">Interval</th>
                  <th className="px-2.5 py-2 text-left w-32">Kategori</th>
                  <th className="px-2.5 py-2 text-left">Status Ketuntasan</th>
                  <th className="px-2.5 py-2 text-left">Tindak Lanjut Guru</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {KKTP_VALUE_INTERVALS.map((row) => (
                  <tr key={row.range}>
                    <td className="px-2.5 py-2 text-center font-mono font-bold tabular-nums">
                      {row.range}
                    </td>
                    <td className="px-2.5 py-2">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full border font-semibold text-[10.5px] ${row.badgeClass}`}
                      >
                        {row.level}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-wan-slate">{row.status}</td>
                    <td className="px-2.5 py-2 text-wan-ink font-medium">{row.followUp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0F766E]" />
          <span>
            Anda dapat menyesuaikan redaksi rubrik dan dimensi profil lulusan sesuai kebutuhan kelas.
            Hasil otomatis maupun suntingan kustom ikut terlampir saat dicetak atau diekspor Excel.
          </span>
        </div>

        <div className="pt-2 border-t border-wan-line flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-[#0A0E16] hover:bg-[#1E293B] text-[#2DD4BF] text-xs font-bold"
          >
            Tutup
          </button>
        </div>
      </div>
      <AiPromptModal
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        kind="rubrik_kktp"
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subjectName={subjectName || "Mata Pelajaran"}
        tpItem={item}
        applyPasteLabel="Isi Rubrik"
        onApplyPaste={(raw) => {
          const parsed = parseRubricPasteFromAi(raw);
          if (parsed.baruBerkembang) setBaruBerkembang(parsed.baruBerkembang);
          if (parsed.layak) setLayak(parsed.layak);
          if (parsed.cakap) setCakap(parsed.cakap);
          if (parsed.mahir) setMahir(parsed.mahir);
          setEditing(true);
          const count = [parsed.baruBerkembang, parsed.layak, parsed.cakap, parsed.mahir].filter(Boolean).length;
          setMsg(
            count > 0
              ? `${count} tingkat rubrik diisi dari hasil AI. Periksa lalu klik Simpan.`
              : "Format baris belum dikenali. Gunakan awalan Baru Berkembang:, Layak:, Cakap:, Mahir:."
          );
        }}
      />
    </ModalDialog>
  );
}
