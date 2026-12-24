import { CheckCircle2, Info, Sparkles } from "lucide-react";
import type { AtpTpItem } from "../types";
import { buildTpRubric, KKTP_VALUE_INTERVALS } from "../utils/atpRubric";
import { ModalDialog } from "./ModalDialog";

interface AtpRubricModalProps {
  open: boolean;
  onClose: () => void;
  item: AtpTpItem | null;
  subjectName?: string;
}

export function AtpRubricModal({
  open,
  onClose,
  item,
  subjectName,
}: AtpRubricModalProps) {
  if (!item) return null;

  const rubric = buildTpRubric(item, subjectName);
  const rubricCards = [
    {
      label: "Baru Berkembang",
      range: "0 – 40%",
      text: rubric.levels.baruBerkembang,
      tone: "border-rose-200 bg-rose-50/70 text-rose-950",
      chip: "bg-rose-100 text-rose-800",
    },
    {
      label: "Layak",
      range: "41 – 65%",
      text: rubric.levels.layak,
      tone: "border-amber-200 bg-amber-50/70 text-amber-950",
      chip: "bg-amber-100 text-amber-900",
    },
    {
      label: "Cakap",
      range: "66 – 85%",
      text: rubric.levels.cakap,
      tone: "border-teal-200 bg-teal-50/70 text-teal-950",
      chip: "bg-teal-100 text-teal-900",
    },
    {
      label: "Mahir",
      range: "86 – 100%",
      text: rubric.levels.mahir,
      tone: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
      chip: "bg-emerald-100 text-emerald-900",
    },
  ];

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Rubrik KKTP — ${item.tp_code}`}
      subtitle="Acuan Panduan Pembelajaran & Asesmen (PPA) Kemendikdasmen"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4 text-xs">
        {/* Ringkasan TP & Dimensi Profil Lulusan */}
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
            {rubric.dimensions.map((dim) => (
              <span
                key={dim}
                className="px-2 py-0.5 rounded-full bg-white border border-[#0F766E]/30 text-[#0F766E] font-semibold text-[10.5px]"
              >
                {dim}
              </span>
            ))}
          </div>
        </div>

        {/* Rubrik 4 Tingkat */}
        <div className="space-y-2">
          <h4 className="font-display font-bold text-sm text-wan-ink">
            Rubrik Ketercapaian 4 Tingkat
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {rubricCards.map((card) => (
              <div
                key={card.label}
                className={`rounded-lg border p-3 space-y-1.5 ${card.tone}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-xs">{card.label}</span>
                  <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${card.chip}`}>
                    {card.range}
                  </span>
                </div>
                <p className="text-[11.5px] leading-relaxed">{card.text}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Interval Nilai KKTP */}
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
            Rubrik dan interval nilai ini disusun otomatis dari rumusan TP serta level kognitif
            sesuai Panduan Pembelajaran &amp; Asesmen (PPA) Kemendikdasmen, dan otomatis ikut
            terlampir saat mencetak PDF ATP maupun mengunduh Excel ATP.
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
    </ModalDialog>
  );
}
