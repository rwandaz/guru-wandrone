import type { AtpTpItem } from "../types";
import { getLocalCustomRubric } from "../api/completeAdminApi";
import { extractCompetencyAndScope } from "./tpGenerator";

export const GRADUATE_PROFILE_DIMENSIONS = [
  "Keimanan & Ketakwaan",
  "Kewargaan",
  "Penalaran Kritis",
  "Kreativitas",
  "Kolaborasi",
  "Kemandirian",
  "Kesehatan",
  "Komunikasi",
] as const;

export type GraduateProfileDimension = (typeof GRADUATE_PROFILE_DIMENSIONS)[number];

export interface KktpValueInterval {
  range: string;
  level: string;
  status: string;
  followUp: string;
  badgeClass: string;
}

export const KKTP_VALUE_INTERVALS: KktpValueInterval[] = [
  {
    range: "0 – 40%",
    level: "Baru Berkembang",
    status: "Belum mencapai ketuntasan",
    followUp: "Remedial di seluruh bagian",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
  },
  {
    range: "41 – 65%",
    level: "Layak",
    status: "Belum mencapai ketuntasan",
    followUp: "Remedial di bagian yang diperlukan",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    range: "66 – 85%",
    level: "Cakap",
    status: "Sudah mencapai ketuntasan",
    followUp: "Tidak perlu remedial",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
  },
  {
    range: "86 – 100%",
    level: "Mahir",
    status: "Sudah mencapai ketuntasan",
    followUp: "Perlu pengayaan atau tantangan lebih",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
];

export interface TpRubricLevels {
  baruBerkembang: string;
  layak: string;
  cakap: string;
  mahir: string;
}

export interface TpRubricResult {
  competency: string;
  scope: string;
  taxonomyLevel: string;
  cognitiveRank: number;
  dimensions: GraduateProfileDimension[];
  levels: TpRubricLevels;
}

export interface CpSummaryItem {
  cpCode: string;
  elementName: string;
  description: string;
}

function parseRank(taxonomyLevel?: string | null): number {
  const m = String(taxonomyLevel ?? "").match(/C([1-6])/i);
  return m ? Number(m[1]) : 2;
}

function cleanScopeText(raw: string, maxLen = 115): string {
  const text = raw.replace(/\s+/g, " ").replace(/[.。,;:]+$/g, "").trim();
  if (!text) return "materi pembelajaran";
  if (text.length <= maxLen) return text;
  const cut = text.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 40 ? cut.slice(0, lastSpace) : cut).replace(/[.。,;:]+$/g, "").trim();
}

export function inferGraduateProfileDimensions(params: {
  subjectName?: string | null;
  description?: string | null;
  cpElement?: string | null;
}): GraduateProfileDimension[] {
  const subj = (params.subjectName || "").toLowerCase();
  const text = `${params.cpElement || ""} ${params.description || ""}`.toLowerCase();
  const picked: GraduateProfileDimension[] = [];

  const add = (dim: GraduateProfileDimension) => {
    if (!picked.includes(dim) && picked.length < 3) picked.push(dim);
  };

  // Keyword-based cues from TP description & CP element
  if (/allah|tuhan|ibadah|doa|akhlak|iman|takwa|agama|kitab|syukur|kejujuran/.test(text)) {
    add("Keimanan & Ketakwaan");
  }
  if (/pancasila|gotong|hak|kewajiban|norma|aturan|negara|budaya|toleransi|kebinekaan|warga/.test(text)) {
    add("Kewargaan");
  }
  if (/menganalisis|mengevaluasi|membandingkan|memecahkan|menghitung|menalar|membuktikan|menyimpulkan/.test(text)) {
    add("Penalaran Kritis");
  }
  if (/merancang|mencipta|membuat|karya|inovasi|menggambar|menulis cerita|puisi|musik|tari/.test(text)) {
    add("Kreativitas");
  }
  if (/kerja sama|kelompok|diskusi|kolaborasi|bersama|tim|berbagi/.test(text)) {
    add("Kolaborasi");
  }
  if (/sehat|kebugaran|olahraga|gerak|gizi|kebersihan|jasmani|lokomotor/.test(text)) {
    add("Kesehatan");
  }
  if (/menyajikan|mempresentasikan|bercerita|komunikasi|berbicara|menulis|membaca|dialog|teks/.test(text)) {
    add("Komunikasi");
  }

  // Subject defaults to ensure 2–3 relevant dimensions
  if (/agama|pai|budi pekerti/.test(subj)) {
    add("Keimanan & Ketakwaan");
    add("Kemandirian");
  } else if (/pancasila|ppkn|pkn/.test(subj)) {
    add("Kewargaan");
    add("Kolaborasi");
  } else if (/matematika|mtk/.test(subj)) {
    add("Penalaran Kritis");
    add("Kemandirian");
  } else if (/ipas|ipa|ips/.test(subj)) {
    add("Penalaran Kritis");
    add("Kolaborasi");
  } else if (/pjok|olahraga|penjas/.test(subj)) {
    add("Kesehatan");
    add("Kolaborasi");
  } else if (/seni|sbdp/.test(subj)) {
    add("Kreativitas");
    add("Komunikasi");
  } else if (/bahasa|inggris|indonesia|sunda|jawa/.test(subj)) {
    add("Komunikasi");
    add("Kreativitas");
  } else if (/koding|informatika|ka\b/.test(subj)) {
    add("Penalaran Kritis");
    add("Kreativitas");
  }

  if (picked.length < 2) {
    add("Penalaran Kritis");
    add("Kemandirian");
  }

  return picked;
}

export function buildTpRubric(item: AtpTpItem, subjectName?: string | null): TpRubricResult {
  const parsed = extractCompetencyAndScope(item.description || "");
  const verb = (parsed.competency.split(",")[0] || "memahami").trim().toLowerCase();
  const scope = cleanScopeText(item.material_scope || parsed.materialScope || item.description || "");
  const taxonomyLevel = item.taxonomy_level?.trim() || parsed.taxonomyLevel || "C2 Memahami";
  const cognitiveRank = parseRank(taxonomyLevel);

  const autoLevels: TpRubricLevels =
    cognitiveRank >= 5
      ? {
          baruBerkembang: `Belum mampu ${verb} ${scope}; masih memerlukan bimbingan penuh untuk mengenali konsep dasar.`,
          layak: `Mulai mampu ${verb} ${scope} pada contoh sederhana dengan bantuan guru, namun simpulan belum utuh.`,
          cakap: `Mampu ${verb} ${scope} secara mandiri dan menyajikan simpulan atau hasil karya yang runtut serta tepat.`,
          mahir: `Mampu ${verb} ${scope} secara mendalam, memberikan argumen/karya kreatif, dan membantu teman memahami materi.`,
        }
      : cognitiveRank >= 3
      ? {
          baruBerkembang: `Belum mampu ${verb} ${scope}; langkah penyelesaian masih keliru dan membutuhkan pendampingan penuh.`,
          layak: `Mampu ${verb} ${scope} pada sebagian langkah sederhana, namun masih melakukan beberapa kekeliruan konsep.`,
          cakap: `Mampu ${verb} ${scope} secara tepat dengan langkah penyelesaian yang runtut pada soal maupun tugas kontekstual.`,
          mahir: `Mampu ${verb} ${scope} secara cepat, akurat, dan menerapkannya pada persoalan baru yang lebih menantang.`,
        }
      : {
          baruBerkembang: `Belum mampu ${verb} ${scope}; baru mengenali sebagian kecil informasi dengan bantuan guru.`,
          layak: `Mampu ${verb} ${scope} sebagian dengan beberapa kesalahan minor dan masih membutuhkan pengingat.`,
          cakap: `Mampu ${verb} ${scope} secara tepat dan lengkap melalui latihan terbimbing maupun mandiri.`,
          mahir: `Mampu ${verb} ${scope} dengan sangat tepat, memberi contoh relevan, serta menjelaskannya kembali kepada teman.`,
        };

  const custom = item.custom_rubric_json ?? getLocalCustomRubric(item.id);
  const autoDimensions = inferGraduateProfileDimensions({
    subjectName: subjectName ?? item.subject_name,
    description: item.description,
    cpElement: item.cp_element,
  });

  return {
    competency: verb,
    scope,
    taxonomyLevel,
    cognitiveRank,
    dimensions:
      custom?.dimensions && custom.dimensions.length > 0
        ? (custom.dimensions as GraduateProfileDimension[])
        : autoDimensions,
    levels: custom
      ? {
          baruBerkembang: custom.baruBerkembang?.trim() || autoLevels.baruBerkembang,
          layak: custom.layak?.trim() || autoLevels.layak,
          cakap: custom.cakap?.trim() || autoLevels.cakap,
          mahir: custom.mahir?.trim() || autoLevels.mahir,
        }
      : autoLevels,
  };
}

export function extractUniqueCpSummaries(items: AtpTpItem[]): CpSummaryItem[] {
  const seen = new Set<string>();
  const result: CpSummaryItem[] = [];

  for (const item of items) {
    const desc = (item.cp_description || "").trim();
    if (!desc) continue;
    const cpCode = (item.cp_code || "").trim();
    const elementName = (item.cp_element || "Umum").trim();
    const key = `${cpCode.toLowerCase()}|${elementName.toLowerCase()}|${desc.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ cpCode, elementName, description: desc });
  }

  return result;
}
