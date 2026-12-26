import { useCallback, useEffect, useState } from "react";
import {
  FileSpreadsheet,
  NotebookPen,
  Printer,
  Sparkles,
  Trash2,
} from "lucide-react";
import { listAtpItems } from "../api/atpApi";
import {
  deleteTeachingJournal,
  listLessonSchedules,
  listTeachingJournals,
  saveTeachingJournal,
} from "../api/fase3Api";
import { listDailyAttendanceByDate } from "../api/learningPortalApi";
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
import { TeachingJournalAutoModal } from "../components/TeachingJournalAutoModal";
import type {
  AcademicYear,
  AtpTpItem,
  ClassGroup,
  JournalAttendanceSnapshot,
  PageId,
  PortalSchemaStatus,
  School,
  Subject,
  TeachingJournalItem,
  UserSession,
} from "../types";
import { getTodayIsoLocal } from "../utils/academicCalendar";
import {
  buildJurnalMengajarExcelFileName,
  buildJurnalMengajarPdfFileName,
} from "../utils/downloadFilename";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { buildJurnalExcelBuffer } from "../utils/fase3Export";

const XLSX_MIME =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export function TeachingJournalPage({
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

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tpOptions, setTpOptions] = useState<AtpTpItem[]>([]);
  const [items, setItems] = useState<TeachingJournalItem[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [errAction, setErrAction] = useState<{ label: string; page: PageId } | null>(null);

  // Form state
  const [journalDate, setJournalDate] = useState(getTodayIsoLocal());
  const [lessonHours, setLessonHours] = useState("1–2");
  const [subjectId, setSubjectId] = useState("");
  const [tpId, setTpId] = useState("");
  const [topic, setTopic] = useState("");
  const [activities, setActivities] = useState("");
  const [reflection, setReflection] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [attSnap, setAttSnap] = useState<JournalAttendanceSnapshot | null>(null);

  const [confirmDelete, setConfirmDelete] = useState<TeachingJournalItem | null>(null);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);
  const [autoOpen, setAutoOpen] = useState(false);

  const readOnly = isLocked || !schemaStatus.ready;

  useEffect(() => {
    webApi
      .listSubjects()
      .then((list) => {
        const active = list.filter((s) => s.is_active);
        setSubjects(active);
        if (active.length > 0 && !subjectId) setSubjectId(active[0].id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!academicYearId || !subjectId) {
      setTpOptions([]);
      return;
    }
    listAtpItems({
      academicYearId,
      subjectId,
      gradeLevelId: activeClass?.grade_level_id ?? null,
    })
      .then((res) => setTpOptions(res.atpRows ?? []))
      .catch(() => setTpOptions([]));
  }, [academicYearId, subjectId, activeClass?.grade_level_id]);

  // Auto-tarik snapshot presensi harian pada tanggal jurnal
  useEffect(() => {
    if (!academicYearId || !classGroupId || !journalDate) return;
    listDailyAttendanceByDate({
      academicYearId,
      classGroupId,
      date: journalDate,
    })
      .then((res) => {
        const snap: JournalAttendanceSnapshot = { H: 0, S: 0, I: 0, A: 0, T: 0 };
        let anySaved = false;
        res.rows.forEach((r) => {
          if (r.has_saved_record) anySaved = true;
          snap[r.status] += 1;
        });
        setAttSnap(anySaved ? snap : null);
      })
      .catch(() => setAttSnap(null));
  }, [academicYearId, classGroupId, journalDate]);

  const load = useCallback(async () => {
    if (!academicYearId || !classGroupId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const res = await listTeachingJournals(academicYearId, classGroupId);
      setItems(res.items);
      setSchemaStatus(res.schemaStatus);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat jurnal mengajar.");
    } finally {
      setLoading(false);
    }
  }, [academicYearId, classGroupId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleFillFromSchedule() {
    if (!academicYearId || !classGroupId) return;
    setErr(null);
    setMsg(null);
    try {
      const { items: schedItems } = await listLessonSchedules(academicYearId, classGroupId);
      const dt = new Date(`${journalDate}T00:00:00`);
      const jsDow = dt.getDay(); // 1=Mon..6=Sat
      const todaySessions = schedItems
        .filter((s) => s.day_of_week === jsDow)
        .sort((a, b) => a.lesson_slot - b.lesson_slot);
      if (todaySessions.length === 0) {
        setErr("Belum ada jadwal pelajaran pada hari tanggal yang dipilih.");
        setErrAction({ label: "Atur Jadwal", page: "schedule" });
        return;
      }
      setErrAction(null);
      const first = todaySessions[0];
      const last = todaySessions[todaySessions.length - 1];
      setSubjectId(first.subject_id);
      setLessonHours(
        todaySessions.length > 1
          ? `${first.lesson_slot}–${last.lesson_slot}`
          : String(first.lesson_slot)
      );
      const atpRes = await listAtpItems({
        academicYearId,
        subjectId: first.subject_id,
        gradeLevelId: activeClass?.grade_level_id ?? null,
      });
      const realAtps = atpRes.atpRows ?? [];
      const nextTp =
        realAtps.find((t) => t.status === "IN_PROGRESS") ||
        realAtps.find((t) => t.status === "PLANNED") ||
        realAtps[0];
      if (nextTp) {
        setTpId(nextTp.id);
        setTopic(nextTp.material_scope || nextTp.tp_code);
        setActivities(`Pembelajaran sesuai ${nextTp.tp_code}: ${nextTp.description}`);
      }
      setMsg(
        `Terisi otomatis dari jadwal hari ini (${first.subject_name || "Mapel"}${
          nextTp ? ` · ${nextTp.tp_code}` : " · belum ada ATP untuk mapel ini"
        }).`
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal memuat jadwal hari ini.");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!academicYearId || !classGroupId || !subjectId || readOnly) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await saveTeachingJournal({
        academic_year_id: academicYearId,
        class_group_id: classGroupId,
        subject_id: subjectId,
        tp_id: tpId || null,
        journal_date: journalDate,
        lesson_hours: lessonHours,
        topic,
        activities_summary: activities,
        reflection,
        follow_up: followUp,
        attendance_snapshot: attSnap,
      });
      setTopic("");
      setActivities("");
      setReflection("");
      setFollowUp("");
      setMsg("Jurnal mengajar berhasil disimpan. Status TP terkait ikut diperbarui bila masih Terjadwal.");
      await load();
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Gagal menyimpan jurnal.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete || readOnly) return;
    try {
      await deleteTeachingJournal(academicYearId, confirmDelete.id, classGroupId);
      setConfirmDelete(null);
      setMsg("Entri jurnal berhasil dihapus.");
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menghapus jurnal.");
    }
  }

  async function handleExportExcel() {
    try {
      const buf = await buildJurnalExcelBuffer({ school, activeYear, activeClass, items });
      const fileName = buildJurnalMengajarExcelFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      });
      triggerBlobDownload(new Blob([buf], { type: XLSX_MIME }), fileName);
      setMsg(`Berhasil mengekspor Jurnal: ${fileName}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal mengekspor Excel.");
    }
  }

  function openPdf() {
    setPdfSpec({
      kind: "teaching_journal",
      title: `Jurnal Mengajar Harian — Kelas ${activeClass?.name ?? "-"}`,
      fileName: buildJurnalMengajarPdfFileName({
        className: activeClass?.name ?? null,
        academicYear: activeYear,
      }),
      school,
      activeYear,
      activeClass,
      session,
      items,
    });
  }

  if (!academicYearId || !classGroupId) {
    return (
      <EmptyStateBanner
        title="Kelas Aktif Belum Diatur"
        description="Atur Tahun Ajaran dan Profil Kelas terlebih dahulu untuk mencatat Jurnal Mengajar."
        actionLabel="Buka Profil Kelas"
        targetPage="school"
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      <PageHeaderCard
        title="Jurnal Mengajar Harian"
        subtitle="Catat pelaksanaan pembelajaran harian. Otomatis menarik ringkasan absensi hari tersebut & menautkan progres TP di ATP."
        icon={<NotebookPen className="w-5 h-5" />}
        badges={
          <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-300 text-[#0E3F82] text-[10px] font-bold font-mono">
            {items.length} Pertemuan
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={readOnly}
              onClick={handleFillFromSchedule}
              className="h-10 sm:h-9 px-3 rounded-lg border border-wan-line bg-white hover:bg-wan-mist text-wan-ink text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <NotebookPen className="w-4 h-4 text-[#0E3F82]" />
              <span>Isi dari Jadwal</span>
            </button>
            <button
              type="button"
              disabled={readOnly}
              onClick={() => setAutoOpen(true)}
              className="h-10 sm:h-9 px-3 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate Otomatis</span>
            </button>
            <ActionDropdown
            label="Cetak / Excel"
            items={[
              {
                key: "pdf_jurnal",
                label: "Pratinjau & Cetak PDF (A4/F4)",
                icon: <Printer className="w-4 h-4" />,
                onClick: openPdf,
              },
              {
                key: "xlsx_jurnal",
                label: "Ekspor Excel Jurnal (.xlsx)",
                icon: <FileSpreadsheet className="w-4 h-4" />,
                onClick: handleExportExcel,
              },
            ]}
          />
          </div>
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
      {err && (
        <AlertBanner
          tone="error"
          message={err}
          actionLabel={errAction?.label}
          onAction={errAction ? () => onNavigate(errAction.page) : undefined}
          onClose={() => {
            setErr(null);
            setErrAction(null);
          }}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3.5">
        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-white rounded-lg border border-wan-line p-4 space-y-3 h-fit"
        >
          <div className="flex items-center justify-between border-b border-wan-line pb-2">
            <h4 className="font-display font-bold text-sm text-wan-ink">Form Jurnal Baru</h4>
            {attSnap && (
              <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0E3F82] text-[10px] font-mono font-bold">
                H:{attSnap.H} S:{attSnap.S} I:{attSnap.I} A:{attSnap.A}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Tanggal</label>
              <DateInputId
                value={journalDate}
                ariaLabel="Tanggal Jurnal"
                onValueChange={setJournalDate}
                className="h-9 w-full"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Jam Ke-</label>
              <input
                value={lessonHours}
                onChange={(e) => setLessonHours(e.target.value)}
                placeholder="1–2"
                className="h-9 w-full rounded-lg border border-wan-line px-2.5 font-mono"
              />
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Mata Pelajaran</label>
            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setTpId("");
              }}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white font-semibold"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Tautkan Unit ATP (Opsional)</label>
            <select
              value={tpId}
              onChange={(e) => setTpId(e.target.value)}
              className="h-9 w-full rounded-lg border border-wan-line px-2 bg-white"
            >
              <option value="">
                {tpOptions.length === 0 ? "-- Belum ada ATP untuk mapel ini --" : "-- Tidak ditautkan --"}
              </option>
              {tpOptions.map((tp) => (
                <option key={tp.atp_id ?? tp.id} value={tp.id}>
                  {tp.tp_code} — {(tp.material_scope || tp.description).slice(0, 55)}
                </option>
              ))}
            </select>
            {subjectId && tpOptions.length === 0 && (
              <div className="mt-1 text-[11px] text-amber-800 flex items-center justify-between gap-2">
                <span>Belum ada ATP tersusun untuk mapel ini.</span>
                <button
                  type="button"
                  onClick={() => onNavigate("atp")}
                  className="font-bold text-[#0E3F82] hover:underline shrink-0"
                >
                  Susun ATP
                </button>
              </div>
            )}
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Topik / Materi</label>
            <input
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Mis. Eksplorasi pecahan senilai"
              className="h-9 w-full rounded-lg border border-wan-line px-2.5"
            />
          </div>
          <div className="text-xs">
            <label className="block font-semibold text-wan-ink mb-1">Kegiatan Pembelajaran</label>
            <textarea
              rows={2}
              value={activities}
              onChange={(e) => setActivities(e.target.value)}
              placeholder="Ringkasan kegiatan siswa..."
              className="w-full rounded-lg border border-wan-line p-2"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Refleksi</label>
              <textarea
                rows={2}
                value={reflection}
                onChange={(e) => setReflection(e.target.value)}
                className="w-full rounded-lg border border-wan-line p-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-wan-ink mb-1">Tindak Lanjut</label>
              <textarea
                rows={2}
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                className="w-full rounded-lg border border-wan-line p-2"
              />
            </div>
          </div>
          <LoadingButton
            type="submit"
            loading={saving}
            disabled={readOnly}
            className="w-full h-10 sm:h-9 rounded-lg bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold disabled:opacity-40"
          >
            Simpan Jurnal Hari Ini
          </LoadingButton>
        </form>

        <div className="lg:col-span-3 space-y-2.5">
          {loading ? (
            <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-wan-slate">
              Memuat jurnal...
            </div>
          ) : items.length === 0 ? (
            <div className="bg-white rounded-lg border border-wan-line p-8 text-center text-xs text-slate-500">
              Belum ada catatan jurnal mengajar. Gunakan form di samping untuk menambahkan.
            </div>
          ) : (
            items.map((j) => (
              <article
                key={j.id}
                className="bg-white rounded-lg border border-wan-line p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-[#0E3F82] text-white text-[11px] font-mono font-bold">
                      {formatDateShortId(j.journal_date)}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-[#0E3F82] text-[11px] font-bold">
                      {j.subject_name || "-"}
                      {j.lesson_hours ? ` · Jam ${j.lesson_hours}` : ""}
                    </span>
                    {j.tp_code && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-[11px] font-mono font-bold">
                        {j.tp_code}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {j.attendance_snapshot && (
                      <span className="text-[11px] font-mono text-slate-500">
                        H:{j.attendance_snapshot.H} S:{j.attendance_snapshot.S} I:
                        {j.attendance_snapshot.I} A:{j.attendance_snapshot.A}
                      </span>
                    )}
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(j)}
                        className="p-1 rounded text-slate-400 hover:text-rose-700 hover:bg-rose-50"
                        title="Hapus jurnal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-xs font-bold text-wan-ink">{j.topic}</div>
                {j.activities_summary && (
                  <p className="text-xs text-wan-slate leading-relaxed">
                    <strong>Kegiatan:</strong> {j.activities_summary}
                  </p>
                )}
                {(j.reflection || j.follow_up) && (
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {j.reflection && <><strong>Refleksi:</strong> {j.reflection} </>}
                    {j.follow_up && <><strong>Tindak lanjut:</strong> {j.follow_up}</>}
                  </p>
                )}
              </article>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Hapus Entri Jurnal"
        message={`Hapus catatan jurnal "${confirmDelete?.topic ?? ""}"?`}
        confirmLabel="Ya, Hapus"
        tone="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(null)}
      />

      {activeYear && activeClass && (
        <TeachingJournalAutoModal
          open={autoOpen}
          onClose={() => setAutoOpen(false)}
          schoolId={school?.id}
          activeYear={activeYear}
          activeClass={activeClass}
          existingJournals={items}
          onSaved={async (savedCount) => {
            setMsg(`Berhasil membuat ${savedCount} entri jurnal mengajar secara otomatis.`);
            await load();
          }}
          onNavigate={onNavigate}
        />
      )}

      <PortalPdfPreviewModal
        open={Boolean(pdfSpec)}
        spec={pdfSpec}
        initialPaperSize="A4"
        onClose={() => setPdfSpec(null)}
      />
    </div>
  );
}
