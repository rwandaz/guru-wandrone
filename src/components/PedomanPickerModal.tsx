import { useEffect, useMemo, useState } from "react";
import { AlertCircle, ArrowRight, BookOpenCheck, CheckCircle2 } from "lucide-react";
import type { AcademicYear, ClassGroup, Subject } from "../types";
import { getRecommendedWeeklyJp, resolveSdGradeNumber } from "../utils/kurikulumJp";
import {
  getPedomanUnavailableReason,
  loadPedomanSubject,
  mapSubjectToPedomanCode,
  resolveSdPhase,
  type PedomanSubjectData,
  type SdPhase,
} from "../utils/pedomanData";
import { AlertBanner } from "./AlertBanner";
import { LoadingButton } from "./LoadingButton";
import { ModalDialog } from "./ModalDialog";

export interface SelectedPedomanTp {
  description: string;
  targetSemester: 1 | 2;
  order: number;
  jpAllocation: number | null;
}

interface PedomanPickerModalProps {
  open: boolean;
  onClose: () => void;
  mode: "tp" | "atp";
  subject: Subject | null;
  activeClass: ClassGroup | null;
  activeYear?: AcademicYear | null;
  existingDescriptions: string[];
  onSaveSelected: (items: SelectedPedomanTp[]) => Promise<number>;
  nextActionLabel?: string;
  onNextAction?: () => void;
}

function normalizeCompare(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 60);
}

export function PedomanPickerModal({
  open,
  onClose,
  mode,
  subject,
  activeClass,
  activeYear,
  existingDescriptions,
  onSaveSelected,
  nextActionLabel,
  onNextAction,
}: PedomanPickerModalProps) {
  const defaultPhase = useMemo(
    () => resolveSdPhase(activeClass?.grade_label, activeClass?.grade_level_id),
    [activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const activeGradeNumber = useMemo(
    () => resolveSdGradeNumber(activeClass?.grade_label, activeClass?.grade_level_id),
    [activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPhase, setSelectedPhase] = useState<SdPhase>(defaultPhase);
  const [semesterFilter, setSemesterFilter] = useState<"ALL" | 1 | 2>("ALL");
  const [includeOtherGradeInPhase, setIncludeOtherGradeInPhase] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [pedoman, setPedoman] = useState<PedomanSubjectData | null>(null);
  const [checkedKeys, setCheckedKeys] = useState<Set<number>>(new Set());
  const [editedTexts, setEditedTexts] = useState<Record<number, string>>({});
  const [savedCount, setSavedCount] = useState(0);

  const pedomanCode = useMemo(() => mapSubjectToPedomanCode(subject), [subject]);

  const jpRec = useMemo(
    () =>
      getRecommendedWeeklyJp({
        subject,
        gradeLabel: activeClass?.grade_label,
        gradeLevelId: activeClass?.grade_level_id,
      }),
    [subject, activeClass?.grade_label, activeClass?.grade_level_id]
  );

  const existingSet = useMemo(
    () => new Set(existingDescriptions.map(normalizeCompare).filter(Boolean)),
    [existingDescriptions]
  );

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setSelectedPhase(defaultPhase);
    setSemesterFilter("ALL");
    setIncludeOtherGradeInPhase(false);
    setErr(null);
    setSavedCount(0);
    setEditedTexts({});
    setCheckedKeys(new Set());
    if (!pedomanCode) {
      setPedoman(null);
      return;
    }
    setLoading(true);
    void loadPedomanSubject(pedomanCode)
      .then((data) => {
        setPedoman(data);
        if (data && !data.availableAtpPhases.includes(defaultPhase) && data.availableAtpPhases.length > 0) {
          setSelectedPhase(data.availableAtpPhases[0]);
        }
      })
      .finally(() => setLoading(false));
  }, [open, pedomanCode, defaultPhase]);

  const phaseData = pedoman?.phases[selectedPhase] ?? null;
  const rawList = phaseData?.sampleTps ?? [];

  // Cek apakah PDF memisahkan item khusus untuk kelas aktif (mis. Kelas 5 vs Kelas 6)
  const hasExactGradeMatch = useMemo(() => {
    if (!activeGradeNumber) return false;
    return rawList.some((tp) => tp.gradeHint === activeGradeNumber);
  }, [rawList, activeGradeNumber]);

  const hasOtherGradeItems = useMemo(() => {
    if (!activeGradeNumber) return false;
    return rawList.some((tp) => tp.gradeHint !== activeGradeNumber);
  }, [rawList, activeGradeNumber]);

  const filteredList = useMemo(() => {
    return rawList
      .map((tp, idx) => ({ tp, idx }))
      .filter(({ tp }) => {
        if (semesterFilter !== "ALL" && tp.semester !== semesterFilter) return false;
        if (
          activeGradeNumber &&
          hasExactGradeMatch &&
          !includeOtherGradeInPhase &&
          tp.gradeHint !== activeGradeNumber
        ) {
          return false;
        }
        return true;
      });
  }, [rawList, semesterFilter, activeGradeNumber, hasExactGradeMatch, includeOtherGradeInPhase]);

  const matchingExistingCount = useMemo(() => {
    return filteredList.filter(({ tp }) => {
      const short = tp.shortText || tp.text;
      return (
        existingSet.has(normalizeCompare(short)) ||
        existingSet.has(normalizeCompare(tp.text))
      );
    }).length;
  }, [filteredList, existingSet]);

  // Saat masuk langkah 2, otomatis centang hanya item baru untuk kelas aktif (tanpa duplikat)
  useEffect(() => {
    if (step !== 2 || checkedKeys.size > 0) return;
    const next = new Set<number>();
    filteredList.forEach(({ tp, idx }) => {
      const txt = tp.shortText || tp.text;
      if (!existingSet.has(normalizeCompare(txt)) && !existingSet.has(normalizeCompare(tp.text))) {
        next.add(idx);
      }
    });
    setCheckedKeys(next);
  }, [step, filteredList, existingSet, checkedKeys.size]);

  if (!open) return null;

  const selectedRows = filteredList.filter(({ idx }) => checkedKeys.has(idx));
  const overLimitCount = selectedRows.filter(({ tp, idx }) => {
    const val = (editedTexts[idx] ?? tp.shortText ?? tp.text).trim();
    return val.length === 0 || val.length > 100;
  }).length;

  function toggleRow(idx: number) {
    setCheckedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  }

  function selectAllNonDup() {
    const next = new Set<number>();
    filteredList.forEach(({ tp, idx }) => {
      if (
        !existingSet.has(normalizeCompare(tp.shortText || tp.text)) &&
        !existingSet.has(normalizeCompare(tp.text))
      ) {
        next.add(idx);
      }
    });
    setCheckedKeys(next);
  }

  async function handleSave() {
    if (selectedRows.length === 0 || overLimitCount > 0) return;
    setSaving(true);
    setErr(null);
    try {
      const perTpJp =
        mode === "atp" && selectedRows.length > 0
          ? Math.max(2, Math.round(jpRec.jpPerSemester / selectedRows.length))
          : null;

      const payload: SelectedPedomanTp[] = selectedRows.map(({ tp, idx }, i) => ({
        description: (editedTexts[idx] ?? tp.shortText ?? tp.text).trim(),
        targetSemester: tp.semester,
        order: i + 1,
        jpAllocation: perTpJp,
      }));
      const inserted = await onSaveSelected(payload);
      setSavedCount(inserted);
      setStep(3);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Gagal menyimpan contoh dari panduan resmi.");
    } finally {
      setSaving(false);
    }
  }

  const titleText = mode === "atp" ? "Tarik Contoh ATP" : "Tarik Contoh TP";
  const phaseLockedToActiveClass = Boolean(
    pedoman && pedoman.availableAtpPhases.includes(defaultPhase)
  );
  const classContextLabel = activeGradeNumber
    ? `Kelas ${activeGradeNumber} · Fase ${selectedPhase}`
    : `Fase ${selectedPhase}`;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      busy={saving}
      maxWidthClass="max-w-4xl"
      title={`${titleText} — ${subject?.name || "Mata Pelajaran"}`}
      subtitle={`${classContextLabel} · ${pedoman?.regulationLabel || "Panduan Resmi Kemendikdasmen 2025/2026"}`}
    >
      <div className="space-y-3.5 text-xs">
        {/* Stepper */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { num: 1 as const, label: "1. Kelas & Filter" },
            { num: 2 as const, label: "2. Cek & Pilih" },
            { num: 3 as const, label: "3. Selesai" },
          ].map((s) => (
            <span
              key={s.num}
              className={`h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center whitespace-nowrap ${
                step === s.num
                  ? "bg-[#0A0E16] border-[#0A0E16] text-[#2DD4BF]"
                  : "bg-white border-wan-line text-slate-500"
              }`}
            >
              {s.label}
            </span>
          ))}
        </div>

        {err && <AlertBanner tone="error" message={err} onClose={() => setErr(null)} />}

        {!pedomanCode ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 flex items-start gap-2.5 text-amber-900">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-bold">Belum Tersedia di Paket Panduan Nasional</div>
              <p className="text-[11.5px] leading-relaxed">{getPedomanUnavailableReason(subject)}</p>
            </div>
          </div>
        ) : loading ? (
          <div className="py-8 text-center text-slate-500">Memuat data panduan resmi...</div>
        ) : !pedoman ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-900 text-[11.5px]">
            Data panduan untuk mata pelajaran ini belum dapat dimuat. Pastikan koneksi tersedia atau susun manual.
          </div>
        ) : step === 1 ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block font-semibold text-wan-ink">Cakupan Kelas Aktif:</label>
                {phaseLockedToActiveClass ? (
                  <div className="h-10 sm:h-9 rounded-lg border border-[#0F766E]/40 bg-[#CCFBF1]/45 px-3 flex items-center justify-between font-bold text-[#0A0E16]">
                    <span>{classContextLabel}</span>
                    <span className="text-[11px] font-mono text-[#0F766E]">
                      {filteredList.length} item
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {(["A", "B", "C"] as SdPhase[]).map((ph) => {
                      const hasAtp = pedoman.availableAtpPhases.includes(ph);
                      return (
                        <button
                          key={ph}
                          type="button"
                          disabled={!hasAtp}
                          onClick={() => {
                            setSelectedPhase(ph);
                            setCheckedKeys(new Set());
                          }}
                          className={`h-10 sm:h-9 px-3.5 rounded-lg border font-bold text-xs ${
                            selectedPhase === ph
                              ? "bg-[#0A0E16] border-[#0A0E16] text-[#2DD4BF]"
                              : hasAtp
                              ? "bg-white border-wan-line text-wan-ink hover:border-[#0F766E]"
                              : "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          Fase {ph}
                        </button>
                      );
                    })}
                  </div>
                )}

                {!phaseLockedToActiveClass && pedoman.availableAtpPhases.length > 0 && (
                  <p className="text-[11px] text-amber-800">
                    Contoh tabel ATP di PDF resmi hanya tersedia untuk Fase{" "}
                    {pedoman.availableAtpPhases.join(", ")}.
                  </p>
                )}

                {phaseLockedToActiveClass && activeGradeNumber && !hasExactGradeMatch && (
                  <p className="text-[11px] text-amber-800">
                    Buku panduan menyatukan contoh Fase {selectedPhase}; pilih item yang sesuai
                    untuk Kelas {activeGradeNumber}.
                  </p>
                )}

                {phaseLockedToActiveClass && activeGradeNumber && hasExactGradeMatch && hasOtherGradeItems && (
                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer pt-0.5">
                    <input
                      type="checkbox"
                      checked={includeOtherGradeInPhase}
                      onChange={() => {
                        setIncludeOtherGradeInPhase((v) => !v);
                        setCheckedKeys(new Set());
                      }}
                    />
                    <span>Tampilkan juga kelas lain di Fase {selectedPhase}</span>
                  </label>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-semibold text-wan-ink">Filter Semester:</label>
                <select
                  value={String(semesterFilter)}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSemesterFilter(v === "ALL" ? "ALL" : (Number(v) as 1 | 2));
                    setCheckedKeys(new Set());
                  }}
                  className="h-10 sm:h-9 w-full rounded-lg border border-wan-line bg-white px-2.5 font-semibold"
                >
                  <option value="ALL">Semua Semester (1 &amp; 2)</option>
                  <option value="1">Semester 1 (Ganjil)</option>
                  <option value="2">Semester 2 (Genap)</option>
                </select>
                {existingDescriptions.length > 0 && (
                  <div className="text-[11px] text-slate-600">
                    Sudah selaras dengan <strong>{matchingExistingCount}</strong> TP aktif Anda di{" "}
                    {activeClass?.name || `Kelas ${activeGradeNumber ?? ""}`}.
                  </div>
                )}
              </div>
            </div>

            {mode === "atp" && (
              <div className="rounded-lg border border-[#2DD4BF] bg-[#CCFBF1]/45 px-3 py-2 text-[11.5px] text-[#0A0E16]">
                <strong>Acuan JP Resmi (Permendikdasmen 13/2025):</strong> {jpRec.jpPerWeek} JP/minggu ×{" "}
                {jpRec.effectiveWeeksPerSemester} minggu efektif ={" "}
                <strong className="font-mono">{jpRec.jpPerSemester} JP/semester</strong>. TP yang
                sudah ada tidak ditimpa.
              </div>
            )}

            {pedoman.characteristicSummary && (
              <div className="rounded-lg border border-wan-line bg-wan-mist/60 p-3 text-[11px] text-slate-700 leading-relaxed">
                <strong>Catatan Panduan ({pedoman.sourceFile}):</strong> {pedoman.characteristicSummary}
              </div>
            )}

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
                disabled={filteredList.length === 0}
                onClick={() => setStep(2)}
                className="h-10 sm:h-9 px-4 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <span>Lanjut</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : step === 2 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11.5px] text-slate-700">
                Terpilih: <strong>{selectedRows.length}</strong> / {filteredList.length} item (
                {classContextLabel})
                {overLimitCount > 0 && (
                  <span className="ml-2 text-rose-700 font-bold">
                    ({overLimitCount} item melebihi 100 huruf)
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={selectAllNonDup}
                  className="h-8 px-2.5 rounded-lg border border-wan-line bg-white hover:bg-wan-mist font-semibold text-[11px]"
                >
                  Pilih Baru
                </button>
                <button
                  type="button"
                  onClick={() => setCheckedKeys(new Set())}
                  className="h-8 px-2.5 rounded-lg border border-wan-line bg-white hover:bg-wan-mist font-semibold text-[11px]"
                >
                  Kosongkan
                </button>
              </div>
            </div>

            <div className="max-h-[340px] overflow-y-auto space-y-2 pr-1">
              {filteredList.map(({ tp, idx }) => {
                const isChecked = checkedKeys.has(idx);
                const val = editedTexts[idx] ?? tp.shortText ?? tp.text;
                const isDup =
                  existingSet.has(normalizeCompare(val)) || existingSet.has(normalizeCompare(tp.text));
                const len = val.trim().length;
                const tooLong = len > 100 || len === 0;

                return (
                  <div
                    key={`${selectedPhase}-${idx}`}
                    className={`rounded-lg border p-2.5 transition-colors ${
                      isChecked
                        ? "border-[#0F766E] bg-[#CCFBF1]/20"
                        : "border-wan-line bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleRow(idx)}
                        className="mt-1 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            Kls {tp.gradeHint} · Smt {tp.semester}
                          </span>
                          {isDup ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-semibold">
                              {mode === "atp" ? "Sesuai TP Anda" : "Sudah ada"}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 font-semibold">
                              Baru
                            </span>
                          )}
                          <span
                            className={`ml-auto font-mono font-bold ${
                              tooLong ? "text-rose-700" : "text-emerald-700"
                            }`}
                          >
                            {len}/100
                          </span>
                        </div>
                        <input
                          type="text"
                          value={val}
                          onChange={(e) =>
                            setEditedTexts((prev) => ({ ...prev, [idx]: e.target.value }))
                          }
                          className={`w-full rounded border px-2 py-1 text-xs ${
                            tooLong ? "border-rose-400 bg-rose-50/40" : "border-slate-200 bg-white"
                          }`}
                        />
                        {tp.text.length > 100 && (
                          <div className="text-[10.5px] text-slate-500 leading-snug">
                            Asli PDF: {tp.text}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-wan-line">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="h-10 sm:h-9 px-3.5 rounded-lg border border-wan-line bg-white font-semibold"
              >
                Kembali
              </button>
              <LoadingButton
                loading={saving}
                disabled={selectedRows.length === 0 || overLimitCount > 0}
                onClick={handleSave}
                className="h-10 sm:h-9 px-4 rounded-lg bg-[#2DD4BF] hover:bg-[#22B8A6] text-[#0A0E16] font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
              >
                <BookOpenCheck className="w-4 h-4" />
                <span>Simpan</span>
              </LoadingButton>
            </div>
          </div>
        ) : (
          <div className="py-5 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <div className="font-display font-bold text-base text-wan-ink">
              {savedCount} Item Berhasil Ditambahkan
            </div>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Khusus {classContextLabel} · Semester {activeYear?.semester ?? "-"}. Data lama Anda tetap utuh.
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 sm:h-9 px-4 rounded-lg border border-wan-line bg-white font-semibold"
              >
                Tutup
              </button>
              {onNextAction && nextActionLabel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onNextAction();
                  }}
                  className="h-10 sm:h-9 px-4 rounded-lg bg-[#0A0E16] text-[#2DD4BF] font-bold inline-flex items-center gap-1.5"
                >
                  <span>{nextActionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </ModalDialog>
  );
}
