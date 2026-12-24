import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import ExcelJS from "exceljs";
import type { AcademicYear, AtpTpItem, ClassGroup, School, Student } from "../types";
import { triggerBlobDownload } from "../utils/eraporZipExport";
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
  const [busy, setBusy] = useState(false);

  async function handleDownloadExcel() {
    setBusy(true);
    try {
      const wb = new ExcelJS.Workbook();
      wb.creator = "Manajemen Guru Kelas by WanDrone APP";

      // Sheet 1: Kisi-kisi Soal
      const wsKisi = wb.addWorksheet("Kisi_Kisi_Soal");
      wsKisi.addRow([`KISI-KISI SOAL — ${examTitle.toUpperCase()}`]);
      wsKisi.addRow([`${school?.name || "-"} | Kelas ${activeClass?.name || "-"} | ${subjectName}`]);
      wsKisi.addRow([]);
      wsKisi.addRow(["No", "Elemen CP", "Kode TP", "Indikator / Tujuan Pembelajaran", "Level Kognitif", "Bentuk Soal", "No. Soal"]);
      items.forEach((tp, idx) => {
        wsKisi.addRow([
          idx + 1,
          tp.cp_element || "-",
          tp.tp_code,
          tp.description,
          tp.taxonomy_level || "C2 Memahami",
          idx % 2 === 0 ? "Pilihan Ganda" : "Isian / Uraian",
          idx * 2 + 1,
        ]);
      });
      [6, 18, 12, 46, 18, 18, 12].forEach((w, i) => {
        wsKisi.getColumn(i + 1).width = w;
      });

      // Sheet 2: Daftar Hadir Ujian
      const wsHadir = wb.addWorksheet("Daftar_Hadir_Ujian");
      wsHadir.addRow([`DAFTAR HADIR — ${examTitle.toUpperCase()}`]);
      wsHadir.addRow([`${school?.name || "-"} | Kelas ${activeClass?.name || "-"} | TA ${activeYear?.year_label || "-"} Smt ${activeYear?.semester || "-"}`]);
      wsHadir.addRow([]);
      wsHadir.addRow(["No", "NISN", "Nama Peserta Didik", "L/P", "Tanda Tangan", "Keterangan"]);
      students.forEach((st, idx) => {
        wsHadir.addRow([idx + 1, st.nisn || "-", st.full_name, st.gender || "-", "", ""]);
      });
      [6, 16, 36, 8, 22, 20].forEach((w, i) => {
        wsHadir.getColumn(i + 1).width = w;
      });

      // Sheet 3: Berita Acara
      const wsBa = wb.addWorksheet("Berita_Acara");
      wsBa.addRow([`BERITA ACARA PELAKSANAAN ${examTitle.toUpperCase()}`]);
      wsBa.addRow([`Satuan Pendidikan: ${school?.name || "-"}`]);
      wsBa.addRow([`Kelas / Fase: ${activeClass?.name || "-"} / ${activeClass?.phase_code || "-"}`]);
      wsBa.addRow([`Mata Pelajaran: ${subjectName}`]);
      wsBa.addRow([`Jumlah Peserta Terdaftar: ${students.length} siswa`]);
      wsBa.addRow([`Jumlah Hadir: ...... siswa | Tidak Hadir: ...... siswa`]);
      wsBa.addRow([`Catatan Pelaksanaan: ................................................................`]);
      wsBa.getColumn(1).width = 65;

      const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
      triggerBlobDownload(
        new Blob([buf], { type: XLSX_MIME }),
        `Administrasi_Ujian_${subjectName.replace(/\s+/g, "_")}_${activeClass?.name || "Kelas"}.xlsx`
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
      subtitle="Otomatis dari daftar TP/ATP & peserta didik aktif"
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

        <div className="rounded-lg bg-wan-mist border border-wan-line p-3 space-y-1 text-[11.5px] text-slate-700">
          <div><strong>Isi file Excel (3 sheet):</strong></div>
          <ul className="list-disc pl-4 space-y-0.5">
            <li><strong>Kisi_Kisi_Soal:</strong> {items.length} baris dari TP {subjectName}</li>
            <li><strong>Daftar_Hadir_Ujian:</strong> {students.length} siswa aktif kelas {activeClass?.name || "-"}</li>
            <li><strong>Berita_Acara:</strong> Format siap cetak &amp; tanda tangan pengawas</li>
          </ul>
        </div>

        <div className="pt-2 border-t border-wan-line flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg border border-wan-line bg-white text-xs font-semibold"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={handleDownloadExcel}
            className="h-9 px-4 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{busy ? "Membuat..." : "Unduh Excel"}</span>
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
