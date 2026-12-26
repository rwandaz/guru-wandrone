import { FormEvent, useEffect, useState } from "react";
import { BookOpenCheck, CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, Phone, School, ShieldCheck, UserCheck, UserPlus } from "lucide-react";
import { isOfflineMode } from "../api/supabaseClient";
import { fetchOfflineStatus, setStoredOfflineAccount, type OfflineAccountEntry } from "../api/offlineSupabaseShim";
import { api } from "../api/webApi";
import { AlertBanner } from "../components/AlertBanner";
import { ActionLoadingBar } from "../components/LoadingScreen";
import type { UserSession } from "../types";

interface LoginPageProps {
  onSuccess: (session: UserSession) => void;
}

const SD_GRADES = [
  { grade: 1, label: "Kelas 1", phase: "Fase A" },
  { grade: 2, label: "Kelas 2", phase: "Fase A" },
  { grade: 3, label: "Kelas 3", phase: "Fase B" },
  { grade: 4, label: "Kelas 4", phase: "Fase B" },
  { grade: 5, label: "Kelas 5", phase: "Fase C" },
  { grade: 6, label: "Kelas 6", phase: "Fase C" },
];

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [mode, setMode] = useState<"LOGIN" | "SIGNUP">("LOGIN");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Sign-Up fields (SD-only Individual Teacher, compact grid)
  const [fullName, setFullName] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [gradeNumber, setGradeNumber] = useState<number>(4);
  const [className, setClassName] = useState("4A");
  const [classNameEdited, setClassNameEdited] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineAccounts, setOfflineAccounts] = useState<OfflineAccountEntry[]>([]);
  const [offlineFile, setOfflineFile] = useState<string | null>(null);
  const [offlineSearch, setOfflineSearch] = useState("");
  const offline = isOfflineMode();

  useEffect(() => {
    if (!offline) return;
    fetchOfflineStatus(true)
      .then((st) => {
        if (st.available) {
          setOfflineAccounts(st.accounts ?? []);
          setOfflineFile(st.file_name ?? null);
        } else if (st.message) {
          setError(st.message);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [offline]);

  async function handleSelectOfflineAccount(acc: OfflineAccountEntry) {
    setError(null);
    setLoading(true);
    try {
      setStoredOfflineAccount(acc);
      const session = await api.getCurrentSession(true);
      if (!session) throw new Error("Gagal membuka akun dari database backup terakhir.");
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "LOGIN") {
        const session = await api.loginWeb(identifier, password);
        onSuccess(session);
      } else {
        const session = await api.signUpWeb({
          full_name: fullName,
          email: email || undefined,
          phone: phone || undefined,
          password,
          school_name: schoolName,
          education_level_code: "SD",
          grade_number: gradeNumber,
          class_name: className.trim() || `Kelas ${gradeNumber}`,
        });
        onSuccess(session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] bg-dot-pattern p-3 sm:p-5">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-slate-200/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-[0_12px_40px_rgb(15,23,42,0.08)] lg:min-h-[510px]">
        {/* Left Kemendikdasmen Info Panel (Desktop) */}
        <div className="relative overflow-hidden hidden lg:flex lg:col-span-5 flex-col justify-between gap-6 p-7 bg-gradient-to-b from-[#0F4593] via-[#0E3F82] to-[#0A2F66] text-white">
          <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-sky-400/15 blur-2xl" />
          <div className="pointer-events-none absolute -left-10 -bottom-12 h-40 w-40 rounded-full bg-indigo-400/20 blur-2xl" />
          <div className="relative space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.1em] text-[#FDE68A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" />
              Kurikulum Merdeka · SD
            </span>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/95 shadow-md flex items-center justify-center shrink-0">
                <img
                  src="/favicon.png"
                  alt="Logo Manajemen Guru Kelas by WanDrone APP"
                  className="w-9 h-9 object-contain shrink-0"
                />
              </div>
              <div>
                <h1 className="font-display font-extrabold text-xl tracking-tight text-white leading-tight">
                  Manajemen Guru Kelas
                </h1>
                <p className="text-[11px] font-extrabold text-[#FBBF24] tracking-wider uppercase mt-0.5">
                  by WanDrone APP
                </p>
              </div>
            </div>
            <p className="text-blue-100 text-xs leading-relaxed">
              Aplikasi pengolahan nilai dan rapor Kurikulum Merdeka khusus{" "}
              <strong className="text-white font-semibold">Guru Kelas Sekolah Dasar</strong>. Kelola
              Tujuan Pembelajaran, penilaian harian, hingga ekspor siap unggah ke{" "}
              <strong className="text-[#FDE68A] font-semibold">E-Raport Dapodik</strong> dalam
              satu alur kerja.
            </p>
          </div>

          <div className="relative space-y-3 text-xs bg-white/10 border border-white/15 rounded-2xl p-4">
            <div className="font-display font-bold text-sm text-[#FBBF24] flex items-center gap-2 pb-2.5 border-b border-white/15">
              <BookOpenCheck className="w-4 h-4 shrink-0" />
              <span>Terpadu &amp; Praktis dalam Satu Alur</span>
            </div>
            <ul className="space-y-2.5 text-[11.5px] leading-snug text-blue-50">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5" />
                <span>Menyesuaikan Kelas 1–6 dan Fase A–C secara otomatis sesuai rombongan belajar</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5" />
                <span>Penyusunan Tujuan Pembelajaran dari katalog CP resmi dengan kalimat rapi</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5" />
                <span>Ekspor Excel &amp; ZIP siap unggah langsung ke E-Raport Dapodik</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#FBBF24] shrink-0 mt-0.5" />
                <span>Cetak rapor ukuran A4 yang rapi, terstruktur, dan siap ditandatangani</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Form Panel (Stable Height Across Tabs) */}
        <div className="lg:col-span-7 p-5 sm:p-7 flex flex-col justify-start">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5 lg:hidden">
              <img
                src="/favicon.png"
                alt="Logo Manajemen Guru Kelas by WanDrone APP"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div>
                <div className="font-display font-bold text-base text-wan-ink leading-tight">
                  Manajemen Guru Kelas
                </div>
                <div className="text-[10px] font-bold text-[#0E3F82]">
                  by WanDrone APP
                </div>
              </div>
            </div>

            {!offline && (
              <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200 w-full sm:w-auto sm:min-w-[240px] sm:ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setMode("LOGIN");
                    setPassword("");
                    setShowPassword(false);
                    setError(null);
                  }}
                  className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    mode === "LOGIN"
                      ? "bg-[#0E3F82] text-white shadow-sm"
                      : "text-wan-slate hover:text-wan-ink"
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Masuk</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("SIGNUP");
                    setPassword("");
                    setShowPassword(false);
                    setError(null);
                  }}
                  className={`h-8 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    mode === "SIGNUP"
                      ? "bg-[#0E3F82] text-white shadow-sm"
                      : "text-wan-slate hover:text-wan-ink"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftar Akun</span>
                </button>
              </div>
            )}
          </div>

          {offline ? (
            <div className="space-y-3 no-empty-highlight">
              <div>
                <h2 className="font-display font-bold text-lg text-wan-ink">
                  Pilih Akun E-Raport Offline
                </h2>
                <p className="text-xs text-wan-slate">
                  Sumber database: <span className="font-mono font-semibold text-[#0E3F82]">{offlineFile || "Backup terakhir"}</span>
                </p>
              </div>

              <input
                type="text"
                value={offlineSearch}
                onChange={(e) => setOfflineSearch(e.target.value)}
                placeholder="Cari nama sekolah, nama akun, atau username..."
                className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
              />

              <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
                {offlineAccounts
                  .filter((acc) => {
                    const q = offlineSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      acc.school_name.toLowerCase().includes(q) ||
                      acc.full_name.toLowerCase().includes(q) ||
                      (acc.username || "").toLowerCase().includes(q) ||
                      (acc.email || "").toLowerCase().includes(q)
                    );
                  })
                  .map((acc) => (
                    <button
                      key={acc.school_id}
                      type="button"
                      disabled={loading}
                      onClick={() => void handleSelectOfflineAccount(acc)}
                      className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-blue-50 hover:border-[#0E3F82] text-xs flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-wan-ink truncate">{acc.school_name}</div>
                        <div className="text-[11px] text-wan-slate font-mono truncate">
                          {acc.username ? `@${acc.username}` : acc.email}
                        </div>
                      </div>
                      <span className="text-[#0E3F82] font-bold shrink-0">{acc.full_name} →</span>
                    </button>
                  ))}
                {offlineAccounts.length === 0 && !error && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    Belum ada data sekolah di file backup terakhir.
                  </div>
                )}
              </div>

              {error && (
                <AlertBanner tone="error" message={error} onClose={() => setError(null)} />
              )}

              <ActionLoadingBar active={loading} label="Membuka database offline..." compact />
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-3 no-empty-highlight">
            {mode === "LOGIN" ? (
              <>
                <div className="mb-1">
                  <h2 className="font-display font-extrabold text-lg text-wan-ink">
                    Masuk ke Aplikasi
                  </h2>
                  <p className="text-xs text-wan-slate">
                    Gunakan Username, Email, atau Nomor Telepon beserta kata sandi Anda.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-wan-ink mb-1">
                    Username / Email / No. HP
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="username atau guru@sdn.sch.id"
                    className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                    required
                  />
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display font-extrabold text-base text-wan-ink">
                      Buat Akun Guru SD
                    </h2>
                    <p className="text-[11px] text-wan-slate">
                      Kelola rapor kelas SD Anda secara mandiri.
                    </p>
                  </div>
                  <span className="inline-flex lg:hidden items-center gap-1.5 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-[11px] font-bold text-[#0E3F82]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0E3F82]" />
                    Jenjang: SD
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-wan-ink mb-1">
                      Nama Guru &amp; Gelar
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Santi Rahayu, S.Pd"
                      className="block w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-wan-ink mb-1">
                      Nama Sekolah (SD)
                    </label>
                    <div className="relative">
                      <School className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={schoolName}
                        onChange={(e) => setSchoolName(e.target.value)}
                        placeholder="SDN Harapan 01"
                        className="w-full h-10 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col">
                    <label className="block text-[11px] font-semibold text-wan-ink mb-1">
                      Kelas Diampu
                    </label>
                    <select
                      value={gradeNumber}
                      onChange={(e) => {
                        const gn = Number(e.target.value);
                        setGradeNumber(gn);
                        if (!classNameEdited || !className.trim() || /^Kelas\s+[1-6]$/i.test(className.trim())) {
                          setClassName(`${gn}A`);
                        }
                      }}
                      className="flex items-center justify-between w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs text-wan-ink leading-normal focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                    >
                      {SD_GRADES.map((g) => (
                        <option key={g.grade} value={g.grade}>
                          {g.label} ({g.phase})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col">
                    <label className="block text-[11px] font-semibold text-wan-ink mb-1">
                      Label Kelas
                    </label>
                    <input
                      type="text"
                      value={className}
                      onChange={(e) => {
                        setClassName(e.target.value);
                        setClassNameEdited(e.target.value.trim().length > 0);
                      }}
                      placeholder="Misalnya: 4A"
                      className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-wan-ink mb-1">
                      Email (atau isi No. HP)
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="guru@sdn.id"
                        className="w-full h-10 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-wan-ink mb-1">
                      No. Telepon
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0812xxxx"
                        className="w-full h-10 rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-wan-ink mb-1">Kata Sandi</label>
              <div className="relative">
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "SIGNUP" ? "Minimal 6 karakter" : "Masukkan kata sandi"}
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white pl-9 pr-10 text-xs focus:border-[#0E3F82] focus:ring-2 focus:ring-[#0E3F82]/15 focus:outline-none transition-shadow"
                  required
                  minLength={mode === "SIGNUP" ? 6 : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  title={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-[#0E3F82] hover:bg-blue-50 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <AlertBanner tone="error" message={error} onClose={() => setError(null)} />
            )}

            <ActionLoadingBar
              active={loading}
              label={mode === "LOGIN" ? "Memverifikasi akun Anda..." : "Mendaftarkan akun & menyiapkan kelas..."}
              compact
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0E3F82] hover:bg-[#0A2F66] text-white font-bold text-xs shadow-[0_6px_16px_-6px_rgba(14,63,130,0.45)] transition-colors disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
              <span>
                {loading
                  ? "Memproses..."
                  : mode === "LOGIN"
                  ? "Masuk Sekarang"
                  : "Daftar & Mulai Mengajar"}
              </span>
            </button>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Data tiap kelas terisolasi &amp; aman</span>
              </span>
              {mode === "LOGIN" && (
                <span className="font-semibold text-[#0E3F82]">
                  Lupa sandi? Hubungi Admin
                </span>
              )}
            </div>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
