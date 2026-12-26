import type { AcademicYear, ClassGroup, P5Dimension, P5Project, School, UserSession } from "../types";
import { formatDateId } from "../utils/dateFormat";
import {
  KOKURIKULER_SAMPLE_RUBRIC,
  KOKURIKULER_SEVEN_HABITS_WEEKLY,
  KOKURIKULER_SOURCE_LABEL,
} from "../utils/kokurikulerTemplates";
import { resolveSchoolReportPlace } from "../utils/textFormat";

function esc(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Membuka jendela cetak resmi A4 Administrasi Kokurikuler SD sesuai format
 * Panduan Kokurikuler SD 2026/2027 lengkap kop sekolah dan tanda tangan NIP.
 */
export function openKokurikulerOfficialPrint(params: {
  school: School | null;
  activeYear?: AcademicYear | null;
  activeClass?: ClassGroup | null;
  session?: Pick<UserSession, "full_name" | "nip"> | null;
  projects: P5Project[];
  dimensions?: P5Dimension[];
}) {
  const { school, activeYear, activeClass, session, projects, dimensions = [] } = params;
  const dimNameMap = new Map(dimensions.map((d) => [d.id, d.dimension_name]));
  const win = window.open("", "_blank", "width=980,height=720");
  if (!win) {
    const toast = document.createElement("div");
    toast.textContent =
      "Jendela cetak diblokir browser. Izinkan popup untuk mencetak dokumen.";
    toast.style.cssText =
      "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#0F172A;color:#fff;padding:10px 16px;border-radius:10px;font:600 12px/1.4 sans-serif;z-index:99999;box-shadow:0 8px 24px rgba(15,23,42,.28);";
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 4500);
    return;
  }

  const place = resolveSchoolReportPlace(school) || "............";
  const dateStr = formatDateId(new Date());
  const principalName = school?.principal_name || "............................";
  const principalNip = school?.principal_nip || "-";
  const teacherName = activeClass?.homeroom_teacher_name || session?.full_name || "............................";
  const teacherNip = activeClass?.homeroom_teacher_nip || session?.nip || "-";

  const projectRows =
    projects.length > 0
      ? projects
          .map((p, idx) => {
            const dimLabels = Array.from(
              new Set(
                (p.target_dimension_ids || []).map((id) => dimNameMap.get(id) || id).filter(Boolean)
              )
            );
            return `<tr>
              <td style="text-align:center">${idx + 1}</td>
              <td>${esc(p.theme_name)}</td>
              <td><strong>${esc(p.project_title)}</strong></td>
              <td>${esc(dimLabels.join(", ") || "-")}</td>
            </tr>`;
          })
          .join("")
      : `<tr><td colspan="4" style="text-align:center;color:#64748b">Belum ada program kokurikuler yang dicatat pada semester ini.</td></tr>`;

  const habitsRows = KOKURIKULER_SEVEN_HABITS_WEEKLY.map(
    (h) => `<tr><td><strong>${esc(h.day)}</strong></td><td>${esc(h.activity)}</td></tr>`
  ).join("");

  const rubricRows = KOKURIKULER_SAMPLE_RUBRIC.map(
    (r) => `<tr>
      <td><strong>${esc(r.criterion)}</strong></td>
      <td>${esc(r.mulaiBerkembang)}</td>
      <td>${esc(r.berkembangSesuaiHarapan)}</td>
      <td>${esc(r.sangatBerkembang)}</td>
    </tr>`
  ).join("");

  win.document.write(`<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<title>Administrasi Kokurikuler SD — ${esc(activeClass?.name || "-")}</title>
<style>
  @page { size: A4 portrait; margin: 16mm; }
  body { font-family: Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; }
  .kop { text-align: center; border-bottom: 3px double #0f172a; padding-bottom: 8px; margin-bottom: 14px; }
  .kop h1 { font-size: 14px; margin: 2px 0; text-transform: uppercase; }
  .kop p { font-size: 10px; margin: 1px 0; color: #334155; }
  h2 { font-size: 12px; margin: 14px 0 6px; text-transform: uppercase; }
  .meta { margin-bottom: 10px; font-size: 10.5px; }
  .meta td { border: none; padding: 2px 8px 2px 0; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  th, td { border: 1px solid #334155; padding: 5px 6px; vertical-align: top; text-align: left; }
  th { background: #e2e8f0; font-size: 10px; }
  .signs { display: flex; justify-content: space-between; margin-top: 18px; page-break-inside: avoid; break-inside: avoid; page-break-before: avoid; break-before: avoid; }
  .sign-box { width: 42%; text-align: center; font-size: 10.5px; }
  .sign-space { height: 46px; }
  .page-break { page-break-before: always; }
  .note { font-size: 9.5px; color: #475569; margin-top: 6px; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="background:#0A0E16;color:#fff;padding:8px 14px;display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
    <span>Administrasi Kokurikuler SD — ${esc(activeClass?.name || "-")}</span>
    <button onclick="window.print()" style="background:#2DD4BF;border:none;color:#0A0E16;font-weight:700;padding:6px 14px;border-radius:6px;cursor:pointer;">Cetak</button>
  </div>

  <div class="kop">
    <h1>${esc(school?.name || "NAMA SEKOLAH")}</h1>
    <p>${esc(school?.address || "")} ${school?.npsn ? `· NPSN: ${esc(school.npsn)}` : ""}</p>
  </div>

  <h2 style="text-align:center;margin-top:4px;">PEMETAAN PROGRAM KOKURIKULER SD</h2>
  <table class="meta">
    <tr><td><strong>Kelas / Fase</strong></td><td>: ${esc(activeClass?.name || "-")} / Fase ${esc(activeClass?.phase_code || "-")}</td>
        <td><strong>Tahun Ajaran</strong></td><td>: ${esc(activeYear?.year_label || "-")}</td></tr>
    <tr><td><strong>Semester</strong></td><td>: ${esc(String(activeYear?.semester || "-"))}</td>
        <td><strong>Acuan</strong></td><td>: ${esc(KOKURIKULER_SOURCE_LABEL)}</td></tr>
  </table>

  <table>
    <thead>
      <tr><th style="width:36px;text-align:center">No</th><th style="width:24%">Tema / Bentuk</th><th style="width:34%">Nama Kegiatan</th><th>Dimensi Profil Lulusan</th></tr>
    </thead>
    <tbody>${projectRows}</tbody>
  </table>

  <div class="signs">
    <div class="sign-box">
      <div>Mengetahui,</div>
      <div>Kepala Sekolah</div>
      <div class="sign-space"></div>
      <div style="font-weight:700;text-decoration:underline">${esc(principalName)}</div>
      <div>NIP. ${esc(principalNip)}</div>
    </div>
    <div class="sign-box">
      <div>${esc(place)}, ${esc(dateStr)}</div>
      <div>Wali Kelas ${esc(activeClass?.name || "")}</div>
      <div class="sign-space"></div>
      <div style="font-weight:700;text-decoration:underline">${esc(teacherName)}</div>
      <div>NIP. ${esc(teacherNip)}</div>
    </div>
  </div>

  <div class="page-break"></div>
  <div class="kop">
    <h1>${esc(school?.name || "NAMA SEKOLAH")}</h1>
    <p>Lampiran Acuan Rubrik &amp; Gerakan 7 Kebiasaan Anak Indonesia Hebat</p>
  </div>

  <h2>A. Contoh Rubrik Observasi Kokurikuler</h2>
  <table>
    <thead>
      <tr><th style="width:18%">Kriteria</th><th>Mulai Berkembang</th><th>Berkembang Sesuai Harapan</th><th>Sangat Berkembang</th></tr>
    </thead>
    <tbody>${rubricRows}</tbody>
  </table>

  <h2>B. Contoh Jadwal Mingguan 7 Kebiasaan Anak Indonesia Hebat</h2>
  <table>
    <thead><tr><th style="width:20%">Hari</th><th>Contoh Kegiatan</th></tr></thead>
    <tbody>${habitsRows}</tbody>
  </table>
  <p class="note">Sumber: ${esc(KOKURIKULER_SOURCE_LABEL)}. Sesuaikan kembali dengan kondisi dan kurikulum satuan pendidikan.</p>
</body>
</html>`);
  win.document.close();
}
