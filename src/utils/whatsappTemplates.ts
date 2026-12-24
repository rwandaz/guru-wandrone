import { formatDateId } from "./dateFormat";

export function buildAttendanceWaMessage(params: {
  schoolName?: string | null;
  className?: string | null;
  date: string;
  studentName: string;
  status: "H" | "S" | "I" | "A" | "T";
  note?: string | null;
  teacherName?: string | null;
}): string {
  const statusMap: Record<string, string> = {
    H: "Hadir",
    S: "Sakit",
    I: "Izin",
    A: "Alpa (tanpa keterangan)",
    T: "Terlambat",
  };
  const dateLabel = formatDateId(params.date, params.date);
  return [
    `Assalamu'alaikum / Salam sejahtera Bapak/Ibu orang tua dari *${params.studentName}*.`,
    ``,
    `Menginformasikan kehadiran ananda pada hari *${dateLabel}* di kelas *${params.className || "-"}* (${params.schoolName || "Sekolah"}):`,
    `• Status: *${statusMap[params.status] ?? params.status}*`,
    params.note?.trim() ? `• Catatan: ${params.note.trim()}` : null,
    ``,
    `Mohon konfirmasi bila ada informasi tambahan. Terima kasih atas kerja sama Bapak/Ibu.`,
    `— ${params.teacherName || "Wali Kelas"}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function buildStudentNoteWaMessage(params: {
  schoolName?: string | null;
  className?: string | null;
  date: string;
  studentName: string;
  categoryLabel: string;
  content: string;
  followUp?: string | null;
  teacherName?: string | null;
}): string {
  const dateLabel = formatDateId(params.date, params.date);
  return [
    `Assalamu'alaikum / Salam sejahtera Bapak/Ibu orang tua dari *${params.studentName}*.`,
    ``,
    `Berikut catatan perkembangan ananda pada *${dateLabel}* (${params.className || "-"} · ${params.schoolName || "Sekolah"}):`,
    `• Kategori: *${params.categoryLabel}*`,
    `• Uraian: ${params.content.trim()}`,
    params.followUp?.trim() ? `• Tindak lanjut: ${params.followUp.trim()}` : null,
    ``,
    `Mari kita dampingi bersama perkembangan ananda. Terima kasih.`,
    `— ${params.teacherName || "Wali Kelas"}`,
  ]
    .filter((line) => line !== null)
    .join("\n");
}

export function buildExamReminderWaMessage(params: {
  schoolName?: string | null;
  className?: string | null;
  examTitle: string;
  dateRangeLabel: string;
  teacherName?: string | null;
}): string {
  return [
    `Assalamu'alaikum / Salam sejahtera Bapak/Ibu orang tua siswa kelas *${params.className || "-"}* (${params.schoolName || "Sekolah"}).`,
    ``,
    `Mengingatkan pelaksanaan *${params.examTitle}* pada *${params.dateRangeLabel}*.`,
    `Mohon dukungan Bapak/Ibu agar ananda istirahat cukup, hadir tepat waktu, dan membawa perlengkapan belajar.`,
    ``,
    `Terima kasih atas kerja samanya.`,
    `— ${params.teacherName || "Wali Kelas"}`,
  ].join("\n");
}
