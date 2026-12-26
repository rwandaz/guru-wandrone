import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FileSpreadsheet,
  MessageSquareText,
  Printer,
  Trash2,
} from "lucide-react";
import {
  ANECDOTE_CATEGORY_META,
  ANECDOTE_SENTIMENT_LABELS,
  deleteStudentAnecdote,
  listStudentAnecdotes,
  saveStudentAnecdote,
} from "../api/fase3Api";
import { webApi } from "../api/webApi";
import { formatDateShortId } from "../utils/dateFormat";
import { ActionDropdown } from "../components/ActionDropdown";
import { AlertBanner } from "../components/AlertBanner";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { DateInputId } from "../components/DateInputId";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { LoadingButton } from "../components/LoadingButton";
import { LockBanner } from "../components/LockBanner";
import { PageHeaderCard } from "../components/PageHeaderCard";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import type {
  AcademicYear,
  AnecdoteCategory,
  AnecdoteSentiment,
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
  Student,
  StudentAnecdoteNote,
  UserSession,
} from "../types";
import { getTodayIsoLocal } from "../utils/academicCalendar";
import { getSupabase } from "../api/supabaseClient";
import {
  buildCatatanSiswaExcelFileName,
  buildCatatanSiswaPdfFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { buildCatatanSiswaExcelBuffer } from "../utils/fase3Export";
import { buildStudentNoteWaMessage } from "../utils/whatsappTemplates";

const NOTE_TEMPLATES = [
  "Aktif bertanya dan membantu teman selama diskusi kelas.",
  "Menunjukkan peningkatan ketelitian dan kemandirian dalam menyelesaikan tugas.",
  "Perlu pendampingan tambahan pada pemahaman konsep dasar dan latihan terstruktur.",
  "Hadir tepat waktu, sopan, dan menjaga kerapian perlengkapan belajar.",
];

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function StudentNotesPage({
  session,
  school,
  activeYear,
  activeClass,
  onNavigate,
}: {
  session: UserSession;
  school: School | null;
  activeYear: AcademicYear | null;
  activeClass: ClassGroup | null;
  onNavigate: (page: PageId) => void;
}) {
  const academicYearId = activeYear?.id ?? "";
  const classGroupId = activeClass?.id ?? "";
  const isLocked = Boolean(activeYear?.is_final_locked);

  const [students, setStudents] = useState<Student[]>([]);
  const [items, setItems] = useState<StudentAnecdoteNote[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [filterStudent, setFilterStudent] = useState("");
  const [filterCat, setFilterCat] = useState<AnecdoteCategory | "">("");

  const [enrollmentId, setEnrollmentId] = useState("");
  const [noteDate, setNoteDate] = useState(getTodayIsoLocal());
  const [category, setCategory] = useState<AnecdoteCategory>("PRESTASI");
  const [sentiment, setSentiment] = useState<AnecdoteSentiment>("POSITIF");
  const [content, setContent] = useState("");
  const [followUp, setFollowUp] = useState("");

  const [confirmDelete, setConfirmDelete] = useState<StudentAnecdoteNote | null>(null);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);
  const [attendanceAlerts, setAttendanceAlerts] = useState<Array<{ name: string; count: number }>>([]);

  const readOnly = isLocked || !schemaStatus.ready;

  useEffect(() => {
    if (!academicYearId || !classGroupId) return;
    webApi
      .listStudents(academicYearId, classGroupId)
      .then((list) => {
        const enrolled = list.filter((s) => Boolean(s.enrollment_id));
        setStudents(enrolled);
        if (enrolled.length > 0 && !enrollmentId) {
          setEnrollmentId(enrolled[0].enrollment_id!);
        }
      })
      .catch(() => {});
  }, [academicYearId, classGroupId]);

  const load = useCallback(async () => {
    if (!academicYearId || !classGroupId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const res = await listStudentAnecdotes(academicYearId, classGroupId);
      setItems(res.items);
      setSchemaStatus(res.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat catatan siswa.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, classGroupId]);

  useEffect(() => {
    void load();
  }, [load]);

  // #10 Deteksi dini siswa dengan >= 3 hari Sakit/Alpa pada semester aktif
  useEffect(() => {
    if (!academicYearId || !classGroupId || students.length === 0) {
      setAttendanceAlerts([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const sb = getSupabase();
        if (!sb) return;
        const { data } = await sb
          .from("daily_attendance_entries")
          .select("student_enrollment_id, status")
          .eq("academic_year_id", academicYearId)
          .eq("class_group_id", classGroupId)
          .in("status", ["S", "A"]);
        const counts = new Map<string, number>();
        for (const r of (data ?? []) as Array<{ student_enrollment_id: string }>) {
          counts.set(r.student_enrollment_id, (counts.get(r.student_enrollment_id) ?? 0) + 1);
        }
        const alerts: Array<{ name: string; count: number }> = [];
        for (const stu of students) {
          const c = stu.enrollment_id ? counts.get(stu.enrollment_id) ?? 0 : 0;
          if (c >= 3) alerts.push({ name: stu.full_name, count: c });
        }
        if (!cancelled) setAttendanceAlerts(alerts);
      } catch {
        // ignore if table absent
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [academicYearId, classGroupId, students]);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (filterStudent && it.student_enrollment_id !== filterStudent) return false;
      if (filterCat && it.category !== filterCat) return false;
      return true;
    });
  }, [items, filterStudent, filterCat]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!academicYearId || !classGroupId || !enrollmentId || readOnly) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await saveStudentAnecdote({
        academic_year_id: academicYearId,
        class_group_id: classGroupId,
        student_enrollment_id: enrollmentId,
        note_date: noteDate,
        category,
        sentiment,
        content,
        follow_up: followUp,
      });
      setContent("");
      setFollowUp("");
      setMsg("Catatan perkembangan siswa berhasil disimpan.");
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan catatan.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete || readOnly) return;
    try {
      await deleteStudentAnecdote(academicYearId, confirmDelete.id, classGroupId);
      setConfirmDelete(null);
      setMsg("Catatan siswa berhasil dihapus.");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menghapus catatan.");
    }
  }

  async function handleExportExcel() {
    try {
      const buf = await buildCatatanSiswaExcelBuffer({
        school,
        activeYear,
        activeClass,
        items: filtered,
      });
      const fileName = buildCatatanSiswaExcelFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Berhasil mengekspor Catatan Siswa: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengekspor Excel.");
    }
  }

  function openPdf() {
    setPdfSpec({
      kind: "student_notes",
      title: `Catatan Perkembangan & Anekdot Siswa — Kelas ${activeClass?.name ?? "-"}`,
      fileName: buildCatatanSiswaPdfFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      }),
      school,
      activeYear,
      activeClass,
      session,
      items: filtered,
    });
  }

  if (!academicYearId || !classGroupId) {
    return (
      <EmptyStateBanner
        title="Kelas Aktif Belum Diatur"
        description="Atur Tahun Ajaran dan Profil Kelas terlebih dahulu untuk mencatat anekdot siswa."
        actionLabel="Buka Profil Kelas"
        targetPage="school"
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      <PageHeaderCard
        title="Catatan Perkembangan & Anekdot Siswa"
        subtitle="Dokumentasikan sikap, prestasi, pembinaan, dan komunikasi orang tua sebagai referensi Catatan Wali Kelas di E-Rapor."
        icon={<MessageSquareText className="w-5 h-5" />}
        badges={
          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-300 text-[#0E3F82] text-[10px] font-bold font-mono">
            {items.length} Catatan
          </span>
        }
        actions={
          <ActionDropdown
            label="Cetak / Excel"
            variant="secondary-white"
            icon={<Printer className="w-3.5 h-3.5 text-[#0E3F82]" />}
            items={[
              {
                key: "pdf_catatan",
                label: "Pratinjau & Cetak PDF (A4/F4)",
                icon: <Printer className="w-4 h-4" />,
                onClick: openPdf,
              },
              {
                key: "xlsx_catatan",
                label: "Ekspor Excel Catatan Siswa (.xlsx)",
                icon: <FileSpreadsheet className="w-4 h-4" />,
                onClick: handleExportExcel,
              },
            ]}
          />
        }
      />

      {isLocked && <LockBanner activeYear={activeYear} onNavigate={onNavigate} />}
      {!schemaStatus.ready && schemaStatus.warningMessage && (
        <EmptyStateBanner
          tone="info"
          title="Menunggu Migrasi Database 027"
          description={schemaStatus.warningMessage}
        />
      )}
      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}
      {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}
      {attendanceAlerts.length > 0 && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <strong>Deteksi Dini Kehadiran:</strong>{" "}
          {attendanceAlerts.map((a) => `${a.name} (${a.count} hari S/A)`).join(", ")} —
          pertimbangkan catatan pembinaan atau komunikasi orang tua.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3.5">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white rounded-lg border border-wan-line p-4 space-y-3 h-fit"
        >
          <h4 className="font-display font-bold text-sm text-wan-ink border-b border-wan-line pb-2">
            Tambah Catatan Baru
          </h4>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Peserta Didik</label>
            <select
              value={enrollmentId}
              onChange={(e) => setEnrollmentId(e.target.value)}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white font-semibold"
            >
              {students.map((s) => (
                <option key={s.enrollment_id} value={s.enrollment_id!}>
                  {s.attendance_number ? `${s.attendance_number}. ` : ""}
                  {s.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Tanggal</label>
              <DateInputId
                value={noteDate}
                ariaLabel="Tanggal Catatan"
                onValueChange={setNoteDate}
                className="h-9 w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AnecdoteCategory)}
                className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white"
              >
                {(Object.keys(ANECDOTE_CATEGORY_META) as AnecdoteCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {ANECDOTE_CATEGORY_META[k].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Sifat Catatan</label>
            <select
              value={sentiment}
              onChange={(e) => setSentiment(e.target.value as AnecdoteSentiment)}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white"
            >
              {(Object.keys(ANECDOTE_SENTIMENT_LABELS) as AnecdoteSentiment[]).map((k) => (
                <option key={k} value={k}>
                  {ANECDOTE_SENTIMENT_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label className="block font-semibold text-wan-ink">Uraian Catatan</label>
              <button
                type="button"
                disabled={!content.trim()}
                onClick={async () => {
                  const stu = students.find((s) => s.enrollment_id === enrollmentId);
                  const text = buildStudentNoteWaMessage({
                    schoolName: school?.name,
                    className: activeClass?.name,
                    date: noteDate,
                    studentName: stu?.full_name ?? "Siswa",
                    categoryLabel: ANECDOTE_CATEGORY_META[category]?.label ?? category,
                    content,
                    followUp,
                    teacherName: activeClass?.homeroom_teacher_name || session.full_name,
                  });
                  try {
                    await navigator.clipboard.writeText(text);
                    setMsg("Pesan WhatsApp orang tua berhasil disalin ke clipboard.");
                  } catch {
                    setErr("Gagal menyalin pesan otomatis.");
                  }
                }}
                className="text-[11px] font-bold text-[#0E3F82] hover:underline disabled:opacity-40"
              >
                Salin Pesan WA
              </button>
            </div>
            <div className="flex flex-wrap gap-1 mb-1.5">
              {NOTE_TEMPLATES.map((tpl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setContent(tpl)}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 text-[10px] font-medium text-slate-700"
                >
                  Template {idx + 1}
                </button>
              ))}
            </div>
            <textarea
              required
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tulis observasi singkat dan objektif..."
              className="w-full rounded-lg border border-wan-line p-2"
            />
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">
              Tindak Lanjut (Opsional)
            </label>
            <input
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder="Mis. Pendampingan membaca di rumah"
              className="h-9 w-full rounded-lg border border-wan-line px-2.5"
            />
          </div>
          <LoadingButton
            type="submit"
            loading={saving}
            disabled={readOnly || !enrollmentId}
            className="w-full h-10 sm:h-9 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold disabled:opacity-40"
          >
            Simpan Catatan Siswa
          </LoadingButton>
        </form>

        <div className="lg:col-span-3 space-y-2.5">
          {/* Filter */}
          <div className="bg-white rounded-lg border border-wan-line p-2.5 flex flex-col sm:flex-row gap-2">
            <select
              value={filterStudent}
              onChange={(e) => setFilterStudent(e.target.value)}
              className="h-9 flex-1 rounded-lg border border-wan-line px-2 text-xs bg-white"
            >
              <option value="">Semua Siswa</option>
              {students.map((s) => (
                <option key={s.enrollment_id} value={s.enrollment_id!}>
                  {s.full_name}
                </option>
              ))}
            </select>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value as AnecdoteCategory | "")}
              className="h-9 w-full sm:w-44 rounded-lg border border-wan-line px-2 text-xs bg-white"
            >
              <option value="">Semua Kategori</option>
              {(Object.keys(ANECDOTE_CATEGORY_META) as AnecdoteCategory[]).map((k) => (
                <option key={k} value={k}>
                  {ANECDOTE_CATEGORY_META[k].label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
              Memuat catatan siswa...
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500 space-y-2.5">
              <div>
                {filterStudent || filterCat
                  ? "Belum ada catatan yang cocok dengan filter."
                  : "Belum ada catatan siswa. Gunakan form di samping untuk menambahkan."}
              </div>
              {(filterStudent || filterCat) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterStudent("");
                    setFilterCat("");
                  }}
                  className="h-8 px-3.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-[#0E3F82] text-[#0E3F82] hover:text-white text-xs font-bold transition-colors"
                >
                  Reset Filter
                </button>
              )}
            </div>
          ) : (
            filtered.map((n) => {
              const meta = ANECDOTE_CATEGORY_META[n.category];
              return (
                <div
                  key={n.id}
                  className="bg-white rounded-lg border border-wan-line p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-wan-ink">
                        {n.attendance_number ? `${n.attendance_number}. ` : ""}
                        {n.student_name || "-"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                          meta?.badgeClass ?? "bg-slate-100 border-slate-300"
                        }`}
                      >
                        {meta?.label ?? n.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-slate-500">{formatDateShortId(n.note_date)}</span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(n)}
                          className="p-1 rounded text-slate-400 hover:text-rose-700 hover:bg-rose-50"
                          title="Hapus catatan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-wan-slate leading-relaxed">{n.content}</p>
                  {n.follow_up && (
                    <div className="text-[11px] text-[#0E3F82]">
                      <strong>Tindak lanjut:</strong> {n.follow_up}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Hapus Catatan Siswa"
        message={`Hapus catatan untuk ${confirmDelete?.student_name ?? "siswa ini"}?`}
        confirmLabel="Ya, Hapus"
        tone="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      <PortalPdfPreviewModal
        open={Boolean(pdfSpec)}
        spec={pdfSpec}
        initialPaperSize="A4"
        onClose={() => setPdfSpec(null)}
      />
    </div>
  );
}
