import type { Subject } from "../types";

export type SdPhase = "A" | "B" | "C";

export interface PedomanSampleTp {
  text: string;
  shortText: string;
  gradeHint: number;
  semester: 1 | 2;
  order: number;
}

export interface PedomanCpElement {
  element: string;
  text: string;
}

export interface PedomanPhaseData {
  cpElements: PedomanCpElement[];
  essentialMaterials: string[];
  sampleTps: PedomanSampleTp[];
  sampleIndicators: string[];
  teacherStrategies: string[];
  atpPages: [number, number] | null;
}

export interface PedomanSubjectData {
  code: string;
  name: string;
  regulationCode: string;
  regulationLabel: string;
  sourceFile: string;
  sourceYear: number;
  extractedAt: string;
  characteristicSummary: string;
  availableAtpPhases: SdPhase[];
  phases: Partial<Record<SdPhase, PedomanPhaseData>>;
}

export interface PedomanReferenceLink {
  label: string;
  url: string;
  note: string;
}

export interface PedomanIndexEntry {
  code: string;
  name: string;
  phases: SdPhase[];
  availableAtpPhases: SdPhase[];
  regulationCode: string;
  regulationLabel: string;
  sourceFile: string;
  sourceYear: number;
  tpCount: number;
  file: string;
}

export interface PedomanIndex {
  extractedAt: string;
  regulationNotes: string[];
  references: PedomanReferenceLink[];
  subjects: PedomanIndexEntry[];
}

export const FALLBACK_PEDOMAN_REFERENCES: PedomanReferenceLink[] = [
  {
    label: "SIBI — Katalog Buku Siswa & Buku Guru Kemendikdasmen",
    url: "https://buku.kemendikdasmen.go.id/katalog",
    note: "Unduh resmi Buku Teks Utama terbaru",
  },
  {
    label: "Perumusan TP & Penyusunan ATP — Kemendikdasmen",
    url: "https://pusatinformasi.rumahpendidikan.kemendikdasmen.go.id/hc/id/articles/52513306767897-Perumusan-Tujuan-Pembelajaran-TP-dan-Penyusunan-Alur-Tujuan-Pembelajaran-ATP",
    note: "Artikel panduan resmi Rumah Pendidikan",
  },
  {
    label: "Pustaka ASIS — Referensi CP & TP SD",
    url: "https://pustaka.asis.id/cp?jenjang=sd&fase=c&mapel=2&q=",
    note: "Referensi tambahan penelusuran CP/TP SD",
  },
];

let indexCache: PedomanIndex | null = null;
const subjectCache = new Map<string, PedomanSubjectData>();

function resolveBaseUrl(): string {
  const base = import.meta.env?.BASE_URL || "/";
  return base.endsWith("/") ? base : `${base}/`;
}

/**
 * Mengurai Fase SD ("A" | "B" | "C") dari label kelas atau grade_level_id.
 */
export function resolveSdPhase(
  gradeLabel?: string | null,
  gradeLevelId?: number | null
): SdPhase {
  const raw = (gradeLabel || "").trim();
  const explicit = raw.match(/(?:kelas|kls)\.?\s*([1-6])(?:\b|[a-z])/i);
  let grade: number | null = explicit ? Number(explicit[1]) : null;
  if (grade == null) {
    if (/\bVI\b|\bV\b/i.test(raw)) grade = 5;
    else if (/\bIV\b|\bIII\b/i.test(raw)) grade = 3;
    else if (/\bII\b|\bI\b/i.test(raw)) grade = 1;
    else {
      const m = raw.match(/\b([1-6])\b/);
      grade = m ? Number(m[1]) : null;
    }
  }
  if (grade == null && gradeLevelId && gradeLevelId >= 1 && gradeLevelId <= 6) {
    grade = gradeLevelId;
  }
  if (grade != null && grade <= 2) return "A";
  if (grade != null && grade <= 4) return "B";
  return "C";
}

/**
 * Memetakan mata pelajaran aplikasi ke kode file JSON panduan resmi Kemendikdasmen.
 * Mengembalikan null untuk Mulok, Seni Teater, atau mapel khusus di luar paket nasional.
 */
export function mapSubjectToPedomanCode(
  subject?: Pick<Subject, "code" | "dapodik_code" | "name"> | null
): string | null {
  if (!subject) return null;
  const code = (subject.code || "").trim().toUpperCase();
  const dapodik = (subject.dapodik_code || "").trim();
  const name = (subject.name || "").trim().toLowerCase();

  if (code === "BIND" || code === "BIN" || dapodik === "300110000" || name.includes("bahasa indonesia")) {
    return "BIND";
  }
  if (code === "PAI" || dapodik === "100011070" || name.includes("agama islam")) {
    return "PAI";
  }
  if (code === "MTK" || code === "MAT" || dapodik === "401000000" || name.includes("matematika")) {
    return "MTK";
  }
  if (
    code === "PPKN" ||
    code === "PP" ||
    dapodik === "200010000" ||
    name.includes("pancasila") ||
    name.includes("ppkn")
  ) {
    return "PPKN";
  }
  if (
    code === "IPAS" ||
    dapodik === "401900000" ||
    name.includes("ipas") ||
    name.includes("pengetahuan alam dan sosial")
  ) {
    return "IPAS";
  }
  if (code === "BING" || code === "BIG" || code === "ENG" || name.includes("bahasa inggris")) {
    return "BING";
  }
  if (code === "PJOK" || dapodik === "500010000" || name.includes("jasmani") || name.includes("pjok")) {
    return "PJOK";
  }
  if (code === "SMU" || name.includes("musik")) return "SMU";
  if (code === "SRU" || name.includes("rupa") || code === "SBDP" || code === "SBD" || code === "SB") {
    return "SRU";
  }
  if (code === "STA" || name.includes("tari")) return "STA";
  if (
    ["KKA", "KODING", "AI"].includes(code) ||
    name.includes("koding") ||
    name.includes("kecerdasan artifisial")
  ) {
    return "KKA";
  }
  // Seni Teater & Muatan Lokal tidak termasuk dalam paket panduan nasional ini
  return null;
}

export async function loadPedomanIndex(): Promise<PedomanIndex | null> {
  if (indexCache) return indexCache;
  try {
    const res = await fetch(`${resolveBaseUrl()}data/pedoman/index.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as PedomanIndex;
    indexCache = data;
    return data;
  } catch {
    return null;
  }
}

export async function loadPedomanSubject(code: string | null | undefined): Promise<PedomanSubjectData | null> {
  if (!code) return null;
  const key = code.trim().toUpperCase();
  if (subjectCache.has(key)) return subjectCache.get(key) ?? null;
  try {
    const res = await fetch(`${resolveBaseUrl()}data/pedoman/${key.toLowerCase()}.json`);
    if (!res.ok) return null;
    const data = (await res.json()) as PedomanSubjectData;
    subjectCache.set(key, data);
    return data;
  } catch {
    return null;
  }
}

export function getPedomanUnavailableReason(
  subject?: Pick<Subject, "code" | "dapodik_code" | "name"> | null
): string {
  const name = (subject?.name || "").toLowerCase();
  if (name.includes("teater")) {
    return "Panduan Seni Teater tidak tersedia pada paket PDF nasional Anda. Silakan susun TP/ATP secara manual.";
  }
  if (name.includes("muatan lokal") || name.includes("mulok") || name.includes("daerah")) {
    return "Muatan Lokal mengikuti kurikulum daerah/KOSP sekolah dan tidak termasuk dalam paket panduan nasional.";
  }
  if (name.includes("agama")) {
    return "Panduan mata pelajaran ini tersedia untuk Pendidikan Agama Islam (PAI 2026). Untuk agama lain, silakan gunakan CP resmi atau susun manual.";
  }
  return "Contoh panduan resmi belum tersedia untuk mata pelajaran ini. Anda tetap dapat menyusun TP/ATP dari CP atau input manual.";
}

const MATCH_STOPWORDS = new Set([
  "dan",
  "yang",
  "di",
  "ke",
  "dari",
  "pada",
  "dalam",
  "untuk",
  "dengan",
  "sebagai",
  "serta",
  "atau",
  "secara",
  "melalui",
  "terhadap",
  "antara",
  "suatu",
  "adalah",
  "tentang",
]);

function tokenizeForMatch(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !MATCH_STOPWORDS.has(w));
  return new Set(words);
}

export interface PedomanTpMatch {
  sample: PedomanSampleTp;
  score: number;
  regulationLabel: string;
  sourceFile: string;
}

export function findMatchingPedomanAtps(params: {
  pedoman: PedomanSubjectData | null;
  phase: SdPhase;
  tpDescription: string;
  gradeHint?: number | null;
  minScore?: number;
  limit?: number;
}): PedomanTpMatch[] {
  const { pedoman, phase, tpDescription, gradeHint, minScore = 0.22, limit = 8 } = params;
  const samples = pedoman?.phases[phase]?.sampleTps ?? [];
  if (!pedoman || samples.length === 0 || !tpDescription.trim()) return [];

  const tpTokens = tokenizeForMatch(tpDescription);
  if (tpTokens.size === 0) return [];

  const matches: PedomanTpMatch[] = [];
  for (const sample of samples) {
    const sampleTokens = tokenizeForMatch(sample.text);
    if (sampleTokens.size === 0) continue;
    let overlap = 0;
    for (const tok of tpTokens) {
      if (sampleTokens.has(tok)) overlap += 1;
    }
    const union = new Set([...tpTokens, ...sampleTokens]).size;
    let score = union > 0 ? overlap / union : 0;
    if (gradeHint && sample.gradeHint === gradeHint) score += 0.08;
    if (score >= minScore) {
      matches.push({
        sample,
        score: Math.min(1, score),
        regulationLabel: pedoman.regulationLabel,
        sourceFile: pedoman.sourceFile,
      });
    }
  }
  matches.sort((a, b) => b.score - a.score || a.sample.order - b.sample.order);
  return matches.slice(0, limit);
}

export function findBestPedomanTpMatch(params: {
  pedoman: PedomanSubjectData | null;
  phase: SdPhase;
  tpDescription: string;
  gradeHint?: number | null;
}): PedomanTpMatch | null {
  return findMatchingPedomanAtps({ ...params, minScore: 0.28, limit: 1 })[0] ?? null;
}
