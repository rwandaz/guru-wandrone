import { useState } from "react";
import { Copy, FileText, Printer } from "lucide-react";
import type { AcademicYear, AtpTpItem, ClassGroup, School, UserSession } from "../types";
import { buildTpRubric } from "../utils/atpRubric";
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
  if (!item) return null;

  const rubric = buildTpRubric(item, subjectName);
  const teacherName = activeClass?.homeroom_teacher_name || session?.full_name || "-";
  const jp = item.jp_allocation || 2;
  const durationMin = jp * 35;

  const plainText = [
    `MODUL AJAR / RPP PEMBELAJARAN MENDALAM (DEEP LEARNING)`,
    `Satuan Pendidikan : ${school?.name || "-"}`,
    `Kelas / Fase      : ${activeClass?.name || "-"} / Fase ${activeClass?.phase_code || "-"}`,
    `Tahun Ajaran      : ${activeYear?.year_label || "-"} (Semester ${activeYear?.semester || "-"})`,
    `Mata Pelajaran    : ${subjectName}`,
    `Guru / Penyusun   : ${teacherName}`,
    `Kode TP / Materi  : ${item.tp_code} — ${item.material_scope || "-"}`,
    `Alokasi Waktu     : ${jp} JP (${durationMin} menit)`,
    ``,
    `1. TUJUAN PEMBELAJARAN`,
    `${item.description}`,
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
    `B. Kegiatan Inti (${Math.max(30, durationMin - 25)} menit): Eksplorasi konsep, diskusi kelompok, latihan terbimbing & mandiri, presentasi.`,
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

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`Modul Ajar — ${item.tp_code}`}
      subtitle="Draf RPP Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan)"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-3 text-xs">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11.5px]">
          <div><strong>Mapel:</strong> {subjectName}</div>
          <div><strong>Kelas/Fase:</strong> {activeClass?.name || "-"} / {activeClass?.phase_code || "-"}</div>
          <div><strong>Alokasi:</strong> {jp} JP ({durationMin} menit)</div>
          <div><strong>Dimensi:</strong> {rubric.dimensions.join(", ")}</div>
        </div>

        <div className="rounded-lg border border-wan-line bg-white p-3.5 space-y-3 max-h-[55vh] overflow-y-auto leading-relaxed">
          <section>
            <h5 className="font-display font-bold text-[#0F766E] uppercase text-[11px]">
              1. Tujuan Pembelajaran
            </h5>
            <p className="mt-0.5 text-slate-800">{item.description}</p>
          </section>
          <section>
            <h5 className="font-display font-bold text-[#0F766E] uppercase text-[11px]">
              2. Pengalaman Belajar (Pembelajaran Mendalam)
            </h5>
            <ul className="mt-1 space-y-1 list-disc pl-4 text-slate-700">
              <li><strong>Berkesadaran:</strong> Apersepsi kontekstual &amp; kesiapan belajar siswa.</li>
              <li><strong>Bermakna:</strong> Penerapan <em>{rubric.scope}</em> pada situasi nyata.</li>
              <li><strong>Menggembirakan:</strong> Aktivitas interaktif, diskusi kelompok &amp; apresiasi.</li>
            </ul>
          </section>
          <section>
            <h5 className="font-display font-bold text-[#0F766E] uppercase text-[11px]">
              3. Langkah Kegiatan
            </h5>
            <div className="mt-1 space-y-1 text-slate-700">
              <p><strong>Pendahuluan (10 mnt):</strong> Salam, doa, presensi, apersepsi, dan tujuan belajar.</p>
              <p><strong>Inti ({Math.max(30, durationMin - 25)} mnt):</strong> Eksplorasi, pemecahan masalah terbimbing, praktik mandiri, dan presentasi hasil.</p>
              <p><strong>Penutup (15 mnt):</strong> Refleksi, rangkuman bersama, tindak lanjut, dan doa.</p>
            </div>
          </section>
          <section>
            <h5 className="font-display font-bold text-[#0F766E] uppercase text-[11px]">
              4. Asesmen &amp; Rubrik KKTP
            </h5>
            <p className="mt-0.5 text-slate-700">
              <strong>Kriteria:</strong> {item.kktp_criteria || rubric.levels.cakap}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mt-1.5 text-[11px]">
              <div className="p-2 rounded bg-rose-50 border border-rose-200"><strong>Baru Berkembang:</strong> {rubric.levels.baruBerkembang}</div>
              <div className="p-2 rounded bg-amber-50 border border-amber-200"><strong>Layak:</strong> {rubric.levels.layak}</div>
              <div className="p-2 rounded bg-teal-50 border border-teal-200"><strong>Cakap:</strong> {rubric.levels.cakap}</div>
              <div className="p-2 rounded bg-emerald-50 border border-emerald-200"><strong>Mahir:</strong> {rubric.levels.mahir}</div>
            </div>
          </section>
        </div>

        <div className="pt-2 border-t border-wan-line flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? "Tersalin" : "Salin Teks"}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-[#0A0E16] text-[#2DD4BF] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Tutup</span>
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
