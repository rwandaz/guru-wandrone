import { useEffect, useState } from "react";
import { Copy, Download, FileText, Printer, Sparkles } from "lucide-react";
import type { AcademicYear, AtpTpItem, ClassGroup, School, UserSession } from "../types";
import { buildTpRubric } from "../utils/atpRubric";
import { formatDateId } from "../utils/dateFormat";
import {
  loadPedomanSubject,
  mapSubjectToPedomanCode,
  resolveSdPhase,
} from "../utils/pedomanData";
import { resolveSchoolReportPlace } from "../utils/textFormat";
import { AiPromptModal } from "./AiPromptModal";
import { ModalDialog } from "./ModalDialog";

interface ModulAjarModalProps {
  open: boolean;
  onClose: () => void;
  item: AtpTpItem | null;
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  subjectName: string;
}

export function ModulAjarModal({
  open,
  onClose,
  item,
  school,
  activeYear,
  activeClass,
  session,
  subjectName,
}: ModulAjarModalProps) {
  const [copied, setCopied] = useState(false);
  const [draftText, setDraftText] = useState("");
  const [promptOpen, setPromptOpen] = useState(false);

  useEffect(() => {
    if (!open || !item) return;
    let active = true;
    const rubric = buildTpRubric(item, subjectName);
    const teacherName = activeClass?.homeroom_teacher_name || session?.full_name || "-";
    const jp = item.jp_allocation || 2;
    const durationMin = jp * 35;
    const meetings = Math.max(1, Math.ceil(jp / 2));
    const minPerMeeting = Math.round(durationMin / meetings);

    const compose = (materials: string[]) =>
      [
        `MODUL AJAR / RPP PEMBELAJARAN MENDALAM`,
        `Satuan Pendidikan : ${school?.name || "-"}`,
        `Kelas / Fase      : ${activeClass?.name || "-"} / Fase ${activeClass?.phase_code || "-"}`,
        `Tahun Ajaran      : ${activeYear?.year_label || "-"} (Semester ${activeYear?.semester || "-"})`,
        `Mata Pelajaran    : ${subjectName}`,
        `Guru / Penyusun   : ${teacherName}`,
        `Kode TP / Materi  : ${item.tp_code} — ${item.material_scope || "-"}`,
        `Alokasi Waktu     : ${jp} JP (${durationMin} menit)`,
        `Jumlah Pertemuan  : ${meetings} kali pertemuan (±${minPerMeeting} menit/pertemuan)`,
        ``,
        `1. TUJUAN PEMBELAJARAN`,
        `${item.description}`,
        ...(materials.length > 0
          ? [``, `MATERI ESENSIAL PANDUAN RESMI`, ...materials.slice(0, 5).map((m) => `• ${m}`)]
          : []),
        ``,
        `2. DIMENSI PROFIL LULUSAN`,
        `${rubric.dimensions.join(", ")}`,
        ``,
        `3. PRINSIP PEMBELAJARAN MENDALAM`,
        `• Berkesadaran: Guru mengajak siswa fokus melalui apersepsi & refleksi singkat.`,
        `• Bermakna: Mengaitkan materi "${rubric.scope}" dengan konteks kehidupan sehari-hari siswa.`,
        `• Menggembirakan: Diskusi kolaboratif, permainan edukatif, atau praktik langsung.`,
        ``,
        `4. LANGKAH KEGIATAN PEMBELAJARAN`,
        `A. Pendahuluan (10 menit): Salam, doa, cek kehadiran, apersepsi, penyampaian tujuan.`,
        `B. Kegiatan Inti (${Math.max(30, durationMin - 25)} menit): Memahami konsep, mengaplikasikan melalui diskusi/latihan/praktik, serta merefleksikan hasil belajar.`,
        `C. Penutup (15 menit): Simpulan bersama, refleksi, umpan balik, tindak lanjut & doa.`,
        ``,
        `5. ASESMEN & RUBRIK KKTP`,
        `• Formatif: Observasi keaktifan, tanya jawab, dan lembar kerja.`,
        `• Sumatif : Unjuk kerja/tes sesuai indikator ${item.kktp_criteria || rubric.levels.cakap}`,
        `• Baru Berkembang (0–40%): ${rubric.levels.baruBerkembang}`,
        `• Layak (41–65%)          : ${rubric.levels.layak}`,
        `• Cakap (66–85%)          : ${rubric.levels.cakap}`,
        `• Mahir (86–100%)         : ${rubric.levels.mahir}`,
      ].join("\n");

    setDraftText(compose([]));
    setCopied(false);

    const code = mapSubjectToPedomanCode({ code: "", dapodik_code: null, name: subjectName });
    const phase = resolveSdPhase(activeClass?.grade_label, activeClass?.grade_level_id);
    void loadPedomanSubject(code).then((data) => {
      if (!active || !data) return;
      const mats = data.phases[phase]?.essentialMaterials ?? [];
      if (mats.length > 0) setDraftText(compose(mats));
    });
    return () => {
      active = false;
    };
  }, [open, item?.id, subjectName]);

  if (!item) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(draftText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function buildDocumentHtml(autoPrint: boolean): string {
    const place = resolveSchoolReportPlace(school, "Tempat");
    const dateLabel = formatDateId(new Date());
    const esc = (s: string) =>
      s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<!doctype html><html lang="id" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Modul Ajar ${esc(
      item?.tp_code ?? ""
    )}</title><style>
      @page { size: A4 portrait; margin: 1.5cm; }
      body { font-family: Arial, sans-serif; color: #0f172a; font-size: 11px; line-height: 1.55; }
      .kop { text-align: center; border-bottom: 3px double #0f172a; padding-bottom: 8px; margin-bottom: 14px; }
      .kop h1 { margin: 0; font-size: 15px; text-transform: uppercase; }
      .kop p { margin: 2px 0 0; font-size: 10px; color: #334155; }
      pre { white-space: pre-wrap; font-family: Arial, sans-serif; font-size: 11px; margin: 0; }
      table.ttd { width: 100%; border: none; border-collapse: collapse; margin-top: 28px; page-break-inside: avoid; }
      table.ttd td { width: 50%; text-align: center; vertical-align: top; border: none; padding: 4px; font-size: 11px; }
      .space { height: 56px; }
    </style></head><body>
      <div class="kop">
        <h1>${esc(school?.name || "SEKOLAH DASAR")}</h1>
        <p>${esc([school?.address, school?.city, school?.province].filter(Boolean).join(", "))}</p>
      </div>
      <pre>${esc(draftText)}</pre>
      <table class="ttd"><tr>
        <td><div>Mengetahui,<br><strong>Kepala Sekolah</strong></div><div class="space"></div><div><strong><u>${esc(
          school?.principal_name || "........................"
        )}</u></strong><br>NIP. ${esc(school?.principal_nip || "-")}</div></td>
        <td><div>${esc(place)}, ${esc(dateLabel)}<br><strong>Guru / Wali Kelas</strong></div><div class="space"></div><div><strong><u>${esc(
          activeClass?.homeroom_teacher_name || session?.full_name || "........................"
        )}</u></strong><br>NIP. ${esc(activeClass?.homeroom_teacher_nip || session?.nip || "-")}</div></td>
      </tr></table>
      ${autoPrint ? "<script>window.onload = function(){ window.print(); };</script>" : ""}
    </body></html>`;
  }

  function handleDownloadWord() {
    if (!item) return;
    const blob = new Blob(["\ufeff", buildDocumentHtml(false)], {
      type: "application/msword;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const safeSub = subjectName.replace(/[^a-zA-Z0-9]+/g, "_").slice(0, 24) || "Mapel";
    const safeTp = item.tp_code.replace(/[^a-zA-Z0-9]+/g, "_") || "TP";
    const a = document.createElement("a");
    a.href = url;
    a.download = `Modul_Ajar_${safeSub}_${safeTp}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function handleOfficialPrint() {
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;
    win.document.write(buildDocumentHtml(true));
    win.document.close();
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Modul Ajar — ${item.tp_code}`}
      subtitle="Draf siap diedit dan dicetak dengan kop sekolah serta tanda tangan resmi"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-3 text-xs">
        <textarea
          rows={18}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          className="w-full rounded-lg border border-wan-line bg-white p-3 font-sans text-[11.5px] leading-relaxed focus:outline-none focus:border-[#0E3F82]"
        />

        <div className="pt-2 border-t border-wan-line flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setPromptOpen(true)}
            className="h-10 sm:h-9 px-3 rounded-lg border border-[#0E3F82] bg-blue-50/60 hover:bg-blue-50 text-[#0F172A] text-xs font-bold inline-flex items-center gap-1.5 mr-auto"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0E3F82]" />
            <span>Prompt AI</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? "Tersalin" : "Salin Teks"}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadWord}
            className="h-10 sm:h-9 px-3 rounded-lg border border-[#0E3F82] bg-white hover:bg-blue-50 text-[#0E3F82] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh Word</span>
          </button>
          <button
            type="button"
            onClick={handleOfficialPrint}
            className="h-10 sm:h-9 px-3 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Resmi</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-10 sm:h-9 px-4 rounded-lg bg-[#0E3F82] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tutup</span>
          </button>
        </div>
      </div>

      <AiPromptModal
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        kind="modul_ajar"
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subjectName={subjectName}
        tpItem={item}
        applyPasteLabel="Tempel ke Draf"
        onApplyPaste={(text) => {
          setDraftText(text);
          setCopied(false);
        }}
      />
    </ModalDialog>
  );
}
