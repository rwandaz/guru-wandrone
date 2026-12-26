import { useState } from "react";
import { FileSpreadsheet, Sparkles } from "lucide-react";
import type { AcademicYear, AtpTpItem, ClassGroup, School, Student } from "../types";
import { formatDateId } from "../utils/dateFormat";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { resolveSchoolReportPlace } from "../utils/textFormat";
import { AiPromptModal } from "./AiPromptModal";
import { ModalDialog } from "./ModalDialog";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

interface ExamAdminModalProps {
  open: boolean;
  onClose: () => void;
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  subjectName: string;
  items: AtpTpItem[];
  students: Student[];
}

export function ExamAdminModal({
  open,
  onClose,
  school,
  activeYear,
  activeClass,
  subjectName,
  items,
  students,
}: ExamAdminModalProps) {
  const [examTitle, setExamTitle] = useState("Sumatif Akhir Semester (SAS)");
  const [pgCount, setPgCount] = useState("20");
  const [essayCount, setEssayCount] = useState("5");
  const [busy, setBusy] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);

  async function handleDownloadExcel() {
    setBusy(true);
    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      wb.creator = "Manajemen Guru Kelas by WanDrone APP";

      const safePg = Math.max(0, Math.round(Number(pgCount) || 0));
      const safeEssay = Math.max(0, Math.round(Number(essayCount) || 0));
      const tpCount = Math.max(1, items.length);
      const pgPerTp = safePg / tpCount;
      const essayPerTp = safeEssay / tpCount;

      // Sheet 1: Kisi-kisi Soal dengan distribusi nomor soal nyata
      const wsKisi = wb.addWorksheet("Kisi_Kisi_Soal");
      wsKisi.addRow([`KISI-KISI SOAL — ${examTitle.toUpperCase()}`]);
      wsKisi.addRow([`${school?.name || "-"} | Kelas ${activeClass?.name || "-"} | ${subjectName} | Pilihan Ganda: ${safePg}, Uraian: ${safeEssay}`]);
      wsKisi.addRow([]);
      wsKisi.addRow(["No", "Elemen CP", "Kode TP", "Indikator / Tujuan Pembelajaran", "Level Kognitif", "Nomor Pilihan Ganda", "Nomor Uraian"]);

      let pgCursor = 1;
      let essayCursor = safePg + 1;
      items.forEach((tp, idx) => {
        const nextPgEnd = idx === items.length - 1 ? safePg : Math.round((idx + 1) * pgPerTp);
        const pgRange =
          pgCursor <= nextPgEnd
            ? pgCursor === nextPgEnd
              ? String(pgCursor)
              : `${pgCursor}–${nextPgEnd}`
            : "-";
        pgCursor = Math.max(pgCursor, nextPgEnd + 1);

        const nextEssayEnd =
          idx === items.length - 1 ? safePg + safeEssay : safePg + Math.round((idx + 1) * essayPerTp);
        const essayRange =
          essayCursor <= nextEssayEnd
            ? essayCursor === nextEssayEnd
              ? String(essayCursor)
              : `${essayCursor}–${nextEssayEnd}`
            : "-";
        essayCursor = Math.max(essayCursor, nextEssayEnd + 1);

        wsKisi.addRow([
          idx + 1,
          tp.cp_element || "-",
          tp.tp_code,
          tp.description,
          tp.taxonomy_level || "C2 Memahami",
          pgRange,
          essayRange,
        ]);
      });
      [6, 18, 12, 46, 18, 14, 14].forEach((w, i) => {
        wsKisi.getColumn(i + 1).width = w;
      });

      // Sheet 2: Daftar Hadir Ujian
      const wsHadir = wb.addWorksheet("Daftar_Hadir_Ujian");
      wsHadir.addRow([`DAFTAR HADIR — ${examTitle.toUpperCase()}`]);
      wsHadir.addRow([`${school?.name || "-"} | Kelas ${activeClass?.name || "-"} | TA ${activeYear?.year_label || "-"} Semester ${activeYear?.semester || "-"}`]);
      wsHadir.addRow([]);
      wsHadir.addRow(["No", "NISN", "Nama Peserta Didik", "L/P", "Tanda Tangan", "Keterangan"]);
      students.forEach((st, idx) => {
        wsHadir.addRow([idx + 1, st.nisn || "-", st.full_name, st.gender || "-", "", ""]);
      });
      [6, 16, 36, 8, 22, 20].forEach((w, i) => {
        wsHadir.getColumn(i + 1).width = w;
      });

      // Sheet 3: Berita Acara + Tanggal Cetak & Tanda Tangan Resmi 2 Pihak
      const placeCity = resolveSchoolReportPlace(school, "Kota");
      const dateLabel = formatDateId(new Date());
      const principalName = school?.principal_name?.trim() || "............................";
      const principalNip = school?.principal_nip?.trim() || "-";
      const teacherName = activeClass?.homeroom_teacher_name?.trim() || "............................";
      const teacherNip = activeClass?.homeroom_teacher_nip?.trim() || "-";

      const wsBa = wb.addWorksheet("Berita_Acara");
      wsBa.addRow([`BERITA ACARA PELAKSANAAN ${examTitle.toUpperCase()}`]);
      wsBa.getCell("A1").font = { bold: true, size: 13 };
      wsBa.addRow([]);
      wsBa.addRow([`Satuan Pendidikan: ${school?.name || "-"}`]);
      wsBa.addRow([`Tahun Ajaran / Semester: ${activeYear?.year_label || "-"} / Semester ${activeYear?.semester || "-"}`]);
      wsBa.addRow([`Kelas / Fase: ${activeClass?.name || "-"} / ${activeClass?.phase_code || "-"}`]);
      wsBa.addRow([`Mata Pelajaran: ${subjectName}`]);
      wsBa.addRow([`Jumlah Soal: ${safePg} Pilihan Ganda, ${safeEssay} Uraian`]);
      wsBa.addRow([`Jumlah Peserta Terdaftar: ${students.length} siswa`]);
      wsBa.addRow([`Jumlah Hadir: ...... siswa | Tidak Hadir: ...... siswa`]);
      wsBa.addRow([`Catatan Pelaksanaan: ................................................................`]);
      wsBa.addRow([]);
      wsBa.addRow([]);
      wsBa.addRow(["Mengetahui,", "", `${placeCity}, ${dateLabel}`]);
      wsBa.addRow(["Kepala Sekolah,", "", "Guru Kelas / Pengawas,"]);
      wsBa.addRow([]);
      wsBa.addRow([]);
      wsBa.addRow([]);
      wsBa.addRow([principalName, "", teacherName]);
      wsBa.addRow([`NIP ${principalNip}`, "", `NIP ${teacherNip}`]);
      wsBa.getColumn(1).width = 36;
      wsBa.getColumn(2).width = 8;
      wsBa.getColumn(3).width = 36;

      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      const safeSubj = subjectName.replace(/[^a-zA-Z0-9]+/g, "_");
      const safeCls = (activeClass?.name || "Kelas").replace(/[^a-zA-Z0-9]+/g, "_");
      triggerBlobDownload(
        new Blob([buf], { type: XLSX_MIME }),
        `Administrasi_Ujian_${safeSubj}_${safeCls}.xlsx`
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Kisi-Kisi & Administrasi Ujian"
      subtitle="Distribusi nomor soal proporsional dari TP/ATP & peserta didik aktif"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3 text-xs">
        <div>
          <label className="block font-semibold text-wan-ink mb-1">Jenis Asesmen</label>
          <select
            value={examTitle}
            onChange={(e) => setExamTitle(e.target.value)}
            className="h-9 w-full rounded-lg border border-wan-line px-2.5 bg-white font-semibold"
          >
            <option value="Sumatif Tengah Semester (STS)">Sumatif Tengah Semester (STS)</option>
            <option value="Sumatif Akhir Semester (SAS)">Sumatif Akhir Semester (SAS)</option>
            <option value="Sumatif Akhir Tahun (SAT)">Sumatif Akhir Tahun (SAT)</option>
            <option value="Ulangan Harian">Ulangan Harian</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block font-semibold text-wan-ink mb-1">Jumlah Pilihan Ganda</label>
            <input
              type="number"
              min={0}
              max={100}
              value={pgCount}
              onChange={(e) => setPgCount(e.target.value)}
              className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-wan-ink mb-1">Jumlah Uraian / Isian</label>
            <input
              type="number"
              min={0}
              max={50}
              value={essayCount}
              onChange={(e) => setEssayCount(e.target.value)}
              className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono"
            />
          </div>
        </div>

        <div className="rounded-lg bg-wan-mist border border-wan-line p-3 space-y-1 text-[11.5px] text-slate-700">
          <div><strong>Isi file Excel (3 sheet):</strong></div>
          <ul className="list-disc pl-4 space-y-0.5">
            <li><strong>Kisi_Kisi_Soal:</strong> {items.length} TP · distribusi {pgCount || 0} Pilihan Ganda &amp; {essayCount || 0} Uraian</li>
            <li><strong>Daftar_Hadir_Ujian:</strong> {students.length} siswa aktif kelas {activeClass?.name || "-"}</li>
            <li><strong>Berita_Acara:</strong> Format siap cetak &amp; tanda tangan pengawas</li>
          </ul>
        </div>

        <div className="pt-2 border-t border-wan-line flex flex-wrap justify-end gap-2">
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
            onClick={onClose}
            className="h-10 sm:h-9 px-3.5 rounded-lg border border-wan-line bg-white text-xs font-semibold"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={handleDownloadExcel}
            className="h-10 sm:h-9 px-4 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{busy ? "Membuat..." : "Unduh Excel"}</span>
          </button>
        </div>
      </div>

      <AiPromptModal
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        kind="kisi_soal"
        school={school}
        activeYear={activeYear}
        activeClass={activeClass}
        subjectName={subjectName}
        tpItems={items}
        pgCount={Math.max(0, Number(pgCount) || 0)}
        essayCount={Math.max(0, Number(essayCount) || 0)}
        examTitle={examTitle}
      />
    </ModalDialog>
  );
}
