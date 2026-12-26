import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  DatabaseBackup,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  Users,
} from "lucide-react";
import { api } from "../api/webApi";
import { AlertBanner } from "../components/AlertBanner";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import type { ClassGroup, DashboardStats, PageId } from "../types";

interface DashboardPageProps {
  academicYearId: string;
  activeClass: ClassGroup | null;
  onNavigate: (page: PageId) => void;
}

export function DashboardPage({ academicYearId, activeClass, onNavigate }: DashboardPageProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [backupErr, setBackupErr] = useState<string | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [reloadTick, setReloadTick] = useState(0);

  const loadStats = useCallback(() => {
    if (!academicYearId) {
      setStats(null);
      setLoadErr(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadErr(null);
    api
      .getDashboardStats(academicYearId, "AKHIR_SEMESTER", activeClass?.id ?? null)
      .then((res) => {
        if (!cancelled) setStats(res);
      })
      .catch((e) => {
        if (!cancelled) {
          setStats(null);
          setLoadErr(e instanceof Error ? e.message : "Gagal memuat statistik dashboard.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [academicYearId, activeClass?.id, reloadTick]);

  useEffect(() => {
    return loadStats();
  }, [loadStats]);

  async function handleBackup() {
    setBackupMsg(null);
    setBackupErr(null);
    setBackingUp(true);
    try {
      const path = await api.exportSchoolBackupJson();
      if (path) {
        setBackupMsg(`Cadangan lengkap JSON berhasil diunduh: ${path}`);
      }
    } catch (e) {
      setBackupErr(e instanceof Error ? e.message : "Gagal mengunduh cadangan JSON.");
    } finally {
      setBackingUp(false);
    }
  }

  if (!academicYearId && !loading) {
    return (
      <EmptyStateBanner
        title="Belum Ada Tahun Ajaran Aktif"
        description="Buat paket Tahun Ajaran (Semester 1 & 2) terlebih dahulu agar dashboard, daftar siswa, dan penilaian dapat digunakan."
        actionLabel="Buka Tahun Ajaran"
        targetPage="academic_years"
        onNavigate={onNavigate}
      />
    );
  }

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-32 rounded bg-white border border-wan-line animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (loadErr || !stats) {
    return (
      <div className="space-y-3">
        <AlertBanner
          tone="error"
          message={loadErr || "Data statistik dashboard tidak tersedia."}
          onClose={() => setLoadErr(null)}
        />
        <button
          type="button"
          onClick={() => setReloadTick((x) => x + 1)}
          className="h-9 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white px-4 text-xs font-bold shadow-sm transition-colors"
        >
          Muat Ulang Dashboard
        </button>
      </div>
    );
  }

  const cards = [
    {
      label: "Penilaian Intrakurikuler",
      metric: stats.intrakurikuler,
      icon: ClipboardCheck,
      accent: "text-white bg-gradient-to-br from-[#0F4593] to-[#0E3F82] border-[#0E3F82]",
      cardBorder: "border border-slate-200/80 hover:border-[#0E3F82]",
      bar: "bg-[#0E3F82]",
      linkColor: "text-[#0E3F82]",
      target: "input_nilai" as PageId,
    },
    {
      label: "Kokurikuler SD (8 Dimensi)",
      metric: stats.kokurikuler,
      icon: Layers,
      accent: "text-white bg-gradient-to-br from-indigo-600 to-indigo-700 border-indigo-700",
      cardBorder: "border border-slate-200/80 hover:border-indigo-600",
      bar: "bg-indigo-600",
      linkColor: "text-indigo-700",
      target: "kokurikuler" as PageId,
    },
    {
      label: "Nilai Ekstrakurikuler",
      metric: stats.ekstrakurikuler,
      icon: GraduationCap,
      accent: "text-white bg-gradient-to-br from-amber-500 to-amber-600 border-amber-600",
      cardBorder: "border border-slate-200/80 hover:border-amber-500",
      bar: "bg-amber-500",
      linkColor: "text-amber-700",
      target: "ekstrakurikuler" as PageId,
    },
    {
      label: "Kehadiran & Catatan Wali Kelas",
      metric: stats.kehadiran,
      icon: Users,
      accent: "text-white bg-gradient-to-br from-emerald-500 to-emerald-600 border-emerald-600",
      cardBorder: "border border-slate-200/80 hover:border-emerald-600",
      bar: "bg-emerald-600",
      linkColor: "text-emerald-700",
      target: "kehadiran" as PageId,
    },
  ];

  return (
    <div className="space-y-4 w-full">
      {stats.student_count === 0 && (
        <EmptyStateBanner
          title="Langkah Pertama: Tambahkan Peserta Didik Kelas Anda"
          description={`Kelas aktif saat ini adalah ${activeClass?.name ?? "Kelas SD"}. Masukkan daftar siswa atau unggah lewat Template Excel agar siap dinilai.`}
          actionLabel="Kelola Data Siswa"
          targetPage="students"
          onNavigate={onNavigate}
        />
      )}

      {stats.student_count > 0 && stats.tp_count === 0 && (
        <EmptyStateBanner
          tone="info"
          title="Susun Tujuan Pembelajaran (TP) Terlebih Dahulu"
          description="Anda sudah memiliki daftar siswa. Sekarang buka menu CP & TP untuk menyusun TP per mata pelajaran dari database CP resmi SD."
          actionLabel="Buka CP & TP"
          targetPage="cp_tp"
          onNavigate={onNavigate}
        />
      )}

      {/* Ringkasan Kelas Individu */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-gradient-to-br from-[#0F4593] via-[#0E3F82] to-[#0A2F66] rounded-2xl border border-blue-900/40 shadow-[0_8px_24px_-8px_rgba(14,63,130,0.45)] p-4">
          <div className="text-[11px] sm:text-xs font-semibold text-blue-200">Kelas Aktif</div>
          <div className="font-display font-extrabold text-lg sm:text-xl text-white mt-1 truncate">
            {activeClass?.name ?? "-"}
          </div>
          <div className="text-[11px] font-bold text-[#FBBF24] mt-0.5 truncate">
            {activeClass?.grade_label ?? "SD"} · Fase {activeClass?.phase_code ?? "-"}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:border-[#0E3F82] transition-colors p-4">
          <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Peserta Didik</div>
          <div className="font-display font-extrabold text-lg sm:text-xl text-wan-ink mt-1">
            {stats.student_count} Siswa
          </div>
          <div className="text-[11px] font-semibold text-[#0E3F82] mt-0.5">Terdaftar semester aktif</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:border-[#0E3F82] transition-colors p-4">
          <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Mata Pelajaran</div>
          <div className="font-display font-extrabold text-lg sm:text-xl text-wan-ink mt-1">
            {stats.subject_count} Pelajaran
          </div>
          <div className="text-[11px] font-semibold text-[#0E3F82] mt-0.5">Kurikulum Merdeka SD</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.03)] hover:border-[#0E3F82] transition-colors p-4">
          <div className="text-[11px] sm:text-xs font-semibold text-slate-500">Tujuan Pembelajaran</div>
          <div className="font-display font-extrabold text-lg sm:text-xl text-wan-ink mt-1">
            {stats.tp_count} TP
          </div>
          <div className="text-[11px] font-semibold text-[#0E3F82] mt-0.5">Siap untuk deskripsi</div>
        </div>
      </div>

      {/* 4 Kartu Progres Penilaian Simetris */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate(c.target)}
              className={`text-left bg-white rounded-2xl border shadow-[0_4px_20px_rgb(0,0,0,0.03)] p-4 transition-all hover:-translate-y-0.5 flex flex-col justify-between ${c.cardBorder}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-wan-slate">{c.label}</div>
                  <div className="font-display font-extrabold text-2xl text-wan-ink mt-1">
                    {c.metric.percent}%
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 shadow-sm ${c.accent}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-4">
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-colors ${c.bar}`}
                    style={{ width: `${Math.max(0, Math.min(100, c.metric.percent))}%` }}
                  />
                </div>
                <div className="text-[11px] text-wan-slate mt-2 flex items-center justify-between">
                  <span>
                    Terisi {c.metric.filled} / {c.metric.total}
                  </span>
                  <span className={`font-semibold ${c.linkColor}`}>Buka →</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Alur Pengerjaan Rapor & Cadangan Data */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.03)] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-display font-extrabold text-base text-wan-ink">
                Panduan Alur Penyusunan Rapor SD
              </h3>
              <p className="text-xs text-wan-slate">
                Ikuti 5 tahap berurutan berikut hingga rapor siap dicetak dan diarsipkan.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {stats.workflow_steps.map((step, i) => (
              <div
                key={step.key}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 hover:border-[#0E3F82] hover:bg-blue-50/20 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {step.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-wan-ink">
                      {i + 1}. {step.title}
                    </div>
                    <div className="text-[11px] text-wan-slate mt-0.5 leading-relaxed">{step.description}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(step.target_page)}
                  className="shrink-0 w-full sm:w-auto h-9 rounded-xl border border-blue-200 bg-blue-50 hover:bg-[#0E3F82] text-[#0E3F82] hover:text-white px-4 text-xs font-bold transition-colors"
                >
                  Kerjakan
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_4px_20px_rgb(0,0,0,0.03)] p-5 flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0F4593] to-[#0E3F82] text-white flex items-center justify-center shadow-sm">
              <FileText className="w-5 h-5" />
            </div>
            <h3 className="font-display font-extrabold text-base text-wan-ink">
              Siap Cetak &amp; Arsip Lokal
            </h3>
            <p className="text-xs text-wan-slate leading-relaxed">
              Seluruh nilai tersimpan otomatis secara cloud di Supabase dan terisolasi khusus untuk
              akun guru Anda. Anda juga dapat mengunduh cadangan JSON lengkap (profil, tahun ajaran,
              siswa, mata pelajaran, TP, kokurikuler, dan ekstrakurikuler) kapan saja.
            </p>
            {backupMsg && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-950">
                {backupMsg}
              </div>
            )}
            {backupErr && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-[11px] text-rose-800">
                {backupErr}
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => onNavigate("rapor_semester")}
              className="w-full h-10 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white text-xs font-bold shadow-sm transition-colors"
            >
              Buka Pratinjau &amp; Cetak Rapor →
            </button>
            <button
              type="button"
              disabled={backingUp}
              onClick={handleBackup}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-[#0E3F82] text-xs font-semibold text-wan-ink transition-colors disabled:opacity-50"
            >
              {backingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <DatabaseBackup className="w-4 h-4" />}
              <span>{backingUp ? "Menyiapkan Cadangan..." : "Unduh Cadangan JSON"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
