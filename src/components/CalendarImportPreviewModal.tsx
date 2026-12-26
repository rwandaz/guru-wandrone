import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Filter,
  Lock,
  Search,
  XCircle,
} from "lucide-react";
import type {
  CalendarImportPreviewData,
  CalendarImportPreviewRow,
} from "../types";
import { EVENT_TYPE_META } from "../utils/academicCalendar";
import { formatDateShortId } from "../utils/dateFormat";
import { ModalDialog } from "./ModalDialog";

interface CalendarImportPreviewModalProps {
  open: boolean;
  preview: CalendarImportPreviewData | null;
  isLocked?: boolean;
  busy?: boolean;
  onClose: () => void;
  onConfirm: (selectedRows: CalendarImportPreviewRow[]) => void | Promise<void>;
}

export function CalendarImportPreviewModal({
  open,
  preview,
  isLocked = false,
  busy = false,
  onClose,
  onConfirm,
}: CalendarImportPreviewModalProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "new" | "duplicate" | "error"
  >("all");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open || !preview) return;
    setSearchQuery("");
    setStatusFilter("all");
    const next = new Set<string>();
    for (const row of preview.rows) {
      if (row.status === "new") {
        next.add(row.rowKey);
      }
    }
    setSelectedKeys(next);
  }, [open, preview]);

  const counts = useMemo(() => {
    if (!preview) return { total: 0, fresh: 0, dup: 0, err: 0 };
    let fresh = 0;
    let dup = 0;
    let err = 0;
    for (const r of preview.rows) {
      if (r.status === "new") fresh++;
      else if (r.status === "duplicate") dup++;
      else err++;
    }
    return { total: preview.rows.length, fresh, dup, err };
  }, [preview]);

  const filteredRows = useMemo(() => {
    if (!preview) return [] as CalendarImportPreviewRow[];
    const q = searchQuery.trim().toLowerCase();
    return preview.rows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (q) {
        const typeLabel = EVENT_TYPE_META[row.eventType]?.label ?? row.eventType;
        const hay = `${row.eventDate} ${row.endDate ?? ""} ${row.title} ${typeLabel} ${row.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [preview, statusFilter, searchQuery]);

  const selectedRows = useMemo(() => {
    if (!preview) return [] as CalendarImportPreviewRow[];
    return preview.rows.filter(
      (r) => r.status !== "error" && selectedKeys.has(r.rowKey)
    );
  }, [preview, selectedKeys]);

  const toggleRow = (row: CalendarImportPreviewRow) => {
    if (row.status === "error" || isLocked || busy) return;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(row.rowKey)) next.delete(row.rowKey);
      else next.add(row.rowKey);
      return next;
    });
  };

  const selectAllNewVisible = () => {
    if (isLocked || busy) return;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const r of filteredRows) {
        if (r.status === "new") next.add(r.rowKey);
      }
      return next;
    });
  };

  const clearAllVisible = () => {
    if (isLocked || busy) return;
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      for (const r of filteredRows) {
        next.delete(r.rowKey);
      }
      return next;
    });
  };

  if (!preview) return null;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      busy={busy}
      maxWidthClass="max-w-5xl"
      title="Pratinjau Impor Kalender Pendidikan dari Excel"
      subtitle={`File: ${preview.fileName} · Periksa agenda baru, duplikat, dan baris error sebelum disimpan`}
    >
      <div className="space-y-4">
        {isLocked && (
          <div className="rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-rose-900">
            <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong>Semester Terkunci:</strong> Perubahan kalender tidak dapat disimpan selama
              semester aktif berstatus terkunci. Buka kunci di menu Tahun Ajaran terlebih dahulu.
            </div>
          </div>
        )}

        {/* Ringkasan KPI */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">Total Baris</div>
            <div className="text-lg font-bold text-[#0F172A]">{counts.total}</div>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <div className="text-[11px] font-medium text-emerald-700">Agenda Baru</div>
            <div className="text-lg font-bold text-emerald-800">{counts.fresh}</div>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
            <div className="text-[11px] font-medium text-amber-800">Duplikat</div>
            <div className="text-lg font-bold text-amber-900">{counts.dup}</div>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
            <div className="text-[11px] font-medium text-rose-700">Error / Ditolak</div>
            <div className="text-lg font-bold text-rose-800">{counts.err}</div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-lg border border-[#0E3F82]/30 bg-[#0E3F82]/5 px-3 py-2">
            <div className="text-[11px] font-medium text-[#0E3F82]">Dipilih Disimpan</div>
            <div className="text-lg font-bold text-[#0E3F82]">{selectedRows.length}</div>
          </div>
        </div>

        {counts.err > 0 && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              Terdapat <strong>{counts.err}</strong> baris dengan format tanggal atau kolom tidak
              valid. Baris error otomatis dilewati dan tidak akan ditulis ke database.
            </div>
          </div>
        )}

        {/* Filter & Aksi Cepat */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 mr-1">
              <Filter className="w-3.5 h-3.5 text-[#0E3F82]" />
              Filter:
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari tanggal, nama kegiatan, atau catatan..."
                className="w-full h-9 sm:h-8 pl-8 pr-3 text-xs rounded-md border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-[#0E3F82]/30"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "new" | "duplicate" | "error")
              }
              className="h-9 sm:h-8 text-xs rounded-md border border-slate-300 bg-white px-2.5 focus:outline-none focus:ring-2 focus:ring-[#0E3F82]/30"
            >
              <option value="all">Semua Status ({counts.total})</option>
              <option value="new">Agenda Baru ({counts.fresh})</option>
              <option value="duplicate">Duplikat ({counts.dup})</option>
              <option value="error">Error ({counts.err})</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/80 text-xs">
            <span className="text-slate-600">
              Menampilkan <strong>{filteredRows.length}</strong> dari {counts.total} baris
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={selectAllNewVisible}
                disabled={busy || isLocked}
                className="px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-medium inline-flex items-center gap-1 disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Pilih Semua Baru
              </button>
              <button
                type="button"
                onClick={clearAllVisible}
                disabled={busy || isLocked}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 font-medium inline-flex items-center gap-1 disabled:opacity-50"
              >
                <XCircle className="w-3.5 h-3.5" />
                Lewati Semua Tampil
              </button>
            </div>
          </div>
        </div>

        {/* Tampilan Desktop */}
        <div className="hidden md:block max-h-[46vh] overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-slate-100 sticky top-0 z-10 text-slate-700">
              <tr className="border-b border-slate-200">
                <th className="px-2.5 py-2 text-center w-10">Pilih</th>
                <th className="px-2.5 py-2 text-center w-12">Baris</th>
                <th className="px-2.5 py-2 text-left w-36">Tanggal</th>
                <th className="px-2.5 py-2 text-left">Nama Kegiatan / Hari Libur</th>
                <th className="px-2.5 py-2 text-left w-36">Jenis</th>
                <th className="px-2.5 py-2 text-center w-20">Efektif</th>
                <th className="px-2.5 py-2 text-center w-28">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada baris yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const checked = row.status !== "error" && selectedKeys.has(row.rowKey);
                  const meta = EVENT_TYPE_META[row.eventType];
                  const dateText =
                    row.endDate && row.endDate !== row.eventDate
                      ? `${formatDateShortId(row.eventDate, row.eventDate)} – ${formatDateShortId(row.endDate, row.endDate)}`
                      : formatDateShortId(row.eventDate, row.eventDate || "-");

                  return (
                    <tr
                      key={row.rowKey}
                      className={
                        row.status === "error"
                          ? "bg-rose-50/60 text-rose-900"
                          : row.status === "duplicate"
                          ? checked
                            ? "bg-amber-50/50"
                            : "bg-slate-50/70 text-slate-500"
                          : checked
                          ? "bg-emerald-50/30 hover:bg-emerald-50/60"
                          : "hover:bg-slate-50"
                      }
                    >
                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={row.status === "error" || isLocked || busy}
                          onChange={() => toggleRow(row)}
                          className="h-4 w-4 accent-[#0E3F82] rounded cursor-pointer disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="px-2.5 py-2 text-center font-mono text-slate-500">
                        {row.rowNumber}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-slate-700 whitespace-nowrap">
                        {dateText}
                      </td>
                      <td className="px-2.5 py-2">
                        <div className="font-semibold text-slate-900">{row.title}</div>
                        {row.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5">{row.notes}</div>
                        )}
                        {row.errorReason && (
                          <div className="text-[11px] font-medium text-rose-700 mt-0.5">
                            {row.errorReason}
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-2">
                        <span
                          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${
                            meta?.badgeClass ?? "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {meta?.label ?? row.eventType}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 text-center font-semibold">
                        {row.isEffectiveDay ? (
                          <span className="text-emerald-700">YA</span>
                        ) : (
                          <span className="text-rose-700">TIDAK</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        {row.status === "new" ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800">
                            Baru
                          </span>
                        ) : row.status === "duplicate" ? (
                          <span
                            title="Tanggal & judul sudah ada; centang bila ingin memperbarui data yang ada"
                            className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800"
                          >
                            Duplikat
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-100 text-rose-800">
                            Error
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Tampilan Mobile */}
        <div className="md:hidden max-h-[46vh] overflow-y-auto space-y-2">
          {filteredRows.length === 0 ? (
            <div className="rounded-lg border border-slate-200 p-6 text-center text-xs text-slate-500">
              Tidak ada baris yang cocok dengan filter saat ini.
            </div>
          ) : (
            filteredRows.map((row) => {
              const checked = row.status !== "error" && selectedKeys.has(row.rowKey);
              const meta = EVENT_TYPE_META[row.eventType];
              return (
                <div
                  key={row.rowKey}
                  className={`rounded-lg border p-3 text-xs space-y-1.5 ${
                    row.status === "error"
                      ? "border-rose-200 bg-rose-50/70"
                      : checked
                      ? "border-emerald-300 bg-emerald-50/30"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={row.status === "error" || isLocked || busy}
                        onChange={() => toggleRow(row)}
                        className="mt-0.5 h-4 w-4 accent-[#0E3F82] rounded"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 break-words">{row.title}</div>
                        <div className="font-mono text-[11px] text-slate-600">
                          Baris {row.rowNumber} · {row.eventDate}
                          {row.endDate ? ` s.d. ${row.endDate}` : ""}
                        </div>
                      </div>
                    </label>
                    <span
                      className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        row.status === "new"
                          ? "bg-emerald-100 text-emerald-800"
                          : row.status === "duplicate"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {row.status === "new"
                        ? "Baru"
                        : row.status === "duplicate"
                        ? "Duplikat"
                        : "Error"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 font-semibold ${
                        meta?.badgeClass ?? "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {meta?.label ?? row.eventType}
                    </span>
                    <span className="text-slate-600">
                      Efektif: <strong>{row.isEffectiveDay ? "YA" : "TIDAK"}</strong>
                    </span>
                  </div>
                  {row.errorReason && (
                    <div className="text-[11px] font-medium text-rose-700">{row.errorReason}</div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Konfirmasi */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <div className="text-xs text-slate-600">
            Data belum disimpan sebelum Anda menekan tombol konfirmasi. Terpilih{" "}
            <strong>{selectedRows.length}</strong> agenda.
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-10 sm:h-9 px-4 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => void onConfirm(selectedRows)}
              disabled={busy || isLocked || selectedRows.length === 0}
              className="h-10 sm:h-9 px-4 text-xs font-semibold rounded-lg bg-[#0E3F82] text-white hover:bg-[#0A2F66] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy
                ? "Menyimpan Impor..."
                : `Konfirmasi & Simpan (${selectedRows.length} Agenda)`}
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
