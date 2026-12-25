#!/usr/bin/env python3
"""
Ekstraksi terstruktur khusus SD (Fase A, B, C / Kelas I–VI) dari folder lokal PEDOMAN/
ke JSON ringan di public/data/pedoman/ dan template TS src/utils/kokurikulerTemplates.ts.

Sumber PDF mentah (~196 MB) tetap di lokal dan diabaikan oleh .gitignore.
Skrip ini HANYA membaca (tidak pernah mengubah atau menghapus file di PEDOMAN/).
"""
from __future__ import annotations

import datetime
import json
import re
import subprocess
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PEDOMAN_DIR = ROOT / "PEDOMAN"
GUIDES_DIR = PEDOMAN_DIR / "PANDUAN MATA PELAJARAN"
OUT_JSON_DIR = ROOT / "public" / "data" / "pedoman"
OUT_KOKURIKULER_TS = ROOT / "src" / "utils" / "kokurikulerTemplates.ts"
OUT_AUDIT_MD = PEDOMAN_DIR / "_audit_cp_report.md"

# Rentang halaman ATP SD (1-indexed, inklusif) terverifikasi langsung dari setiap PDF.
# Hanya memuat contoh Fase A/B/C (SD); berhenti ketat sebelum Fase D/E/F (SMP/SMA).
SUBJECT_SPECS = [
    {
        "code": "BIND",
        "name": "Bahasa Indonesia",
        "file": "01_Panduan_Bahasa_Indonesia_Fase_A-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["A", "B", "C"],
        "atpPages": {"A": (87, 89), "B": (90, 92), "C": (93, 95)},
        "mode": "table4",
    },
    {
        "code": "PAI",
        "name": "Pendidikan Agama Islam dan Budi Pekerti",
        "file": "02_Panduan_Mata_Pelajaran_PAI_dan_BP_2026.pdf",
        "regCode": "BKPDM-020-2026",
        "regLabel": "Kep. Kepala BKPDM No. 020 Tahun 2026",
        "year": 2026,
        "phases": ["A", "B", "C"],
        "atpPages": {"A": (131, 132), "B": (133, 135), "C": (136, 138)},
        "mode": "table4",
    },
    {
        "code": "MTK",
        "name": "Matematika",
        "file": "02_Panduan_Matematika_Fase_A-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["A", "B", "C"],
        "atpPages": {"A": (260, 261), "B": (262, 263), "C": (264, 266)},
        "mode": "mtk_rows",
    },
    {
        "code": "PPKN",
        "name": "Pendidikan Pancasila",
        "file": "03_Panduan_Pendidikan_Pancasila_Fase_A-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["A", "B", "C"],
        "atpPages": {"A": (100, 106), "B": (107, 109), "C": (110, 111)},
        "mode": "table4",
    },
    {
        "code": "IPAS",
        "name": "Ilmu Pengetahuan Alam dan Sosial (IPAS)",
        "file": "04_Panduan_IPAS_Fase_B-C.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["B", "C"],
        "atpPages": {"B": (67, 70), "C": (71, 75)},
        "mode": "table4",
    },
    {
        "code": "BING",
        "name": "Bahasa Inggris",
        "file": "05_Panduan_Bahasa_Inggris_Fase_B-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["B", "C"],
        "atpPages": {"B": (94, 95)},
        "mode": "table4_tp_fallback",
    },
    {
        "code": "PJOK",
        "name": "Pendidikan Jasmani, Olahraga, dan Kesehatan (PJOK)",
        "file": "06_Panduan_PJOK_Fase_A-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["A", "B", "C"],
        "atpPages": {"B": (86, 87)},
        "mode": "table4",
    },
    {
        "code": "SMU",
        "name": "Seni Musik",
        "file": "07_Panduan_Seni_Musik_Fase_A-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["A", "B", "C"],
        "atpPages": {"B": (107, 108)},
        "mode": "table4_tp_fallback",
    },
    {
        "code": "SRU",
        "name": "Seni Rupa",
        "file": "08_Panduan_Seni_Rupa_Fase_A-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["A", "B", "C"],
        "atpPages": {"A": (74, 74)},
        "mode": "table4_tp_fallback",
    },
    {
        "code": "STA",
        "name": "Seni Tari",
        "file": "09_Panduan_Seni_Tari_Fase_A-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["A", "B", "C"],
        "atpPages": {"C": (65, 66)},
        "mode": "table4_tp_fallback",
    },
    {
        "code": "KKA",
        "name": "Koding dan Kecerdasan Artifisial",
        "file": "10_Panduan_Koding_dan_AI_Fase_C-F.pdf",
        "regCode": "BSKAP-046-2025",
        "regLabel": "Kep. Kepala BSKAP No. 046/H/KR/2025",
        "year": 2025,
        "phases": ["C"],
        "atpPages": {"C": (73, 75)},
        "mode": "table4",
    },
]

PHASE_GRADE_MAP = {"A": (1, 2), "B": (3, 4), "C": (5, 6)}
ROMAN_GRADE = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6}


def run_pdftotext(pdf_path: Path, layout: bool = False, first: int | None = None, last: int | None = None) -> str:
    cmd = ["pdftotext"]
    if layout:
        cmd.append("-layout")
    if first is not None:
        cmd += ["-f", str(first)]
    if last is not None:
        cmd += ["-l", str(last)]
    cmd += [str(pdf_path), "-"]
    res = subprocess.run(cmd, capture_output=True, text=True)
    return res.stdout if res.returncode == 0 else ""


def clean_ws(text: str) -> str:
    text = text.replace("\u200b", "").replace("\ufeff", "").replace("\xad", "")
    text = re.sub(r"-\s*\n\s*", "", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def is_noise_line(s: str) -> bool:
    if not s:
        return True
    low = s.lower()
    if low.startswith("pusat kurikulum dan pembelajaran"):
        return True
    if low.startswith("panduan mata pelajaran"):
        return True
    if low.startswith("bab "):
        return False
    if re.match(r"^\d{1,3}$", s):
        return True
    if re.match(r"^[ivxlcdm]{1,5}$", low):
        return True
    return False


def shorten_tp_100(text: str) -> str:
    clean = clean_ws(text).rstrip(".;,")
    if len(clean) <= 100:
        return clean
    cut = clean[:97]
    last_space = cut.rfind(" ")
    if last_space > 45:
        cut = cut[:last_space]
    return cut.rstrip(".;,:- ") + "…"


def dedupe_strs(items: list[str], min_len: int = 8, max_items: int = 20) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for item in items:
        c = clean_ws(item)
        if len(c) < min_len:
            continue
        if re.search(r"(pusat kurikulum|panduan mata pelajaran|daftar isi|^\.{3,})", c, re.I):
            continue
        key = re.sub(r"[^a-z0-9]", "", c.lower())[:55]
        if not key or key in seen:
            continue
        seen.add(key)
        out.append(c)
        if len(out) >= max_items:
            break
    return out


def finalize_tps(raw_items: list[dict], phase: str) -> list[dict]:
    g1, g2 = PHASE_GRADE_MAP[phase]
    cleaned: list[dict] = []
    seen: set[str] = set()
    for it in raw_items:
        txt = clean_ws(it["text"]).strip(" .;:-•▪,")
        # Hapus penomoran berulang di depan
        txt = re.sub(r"^(?:\d{1,2}\.|[A-Z]\.\d+\.?|[A-Z]\d+\.?)\s*", "", txt).strip()
        # Hapus potongan di akhir yang berasal dari footer/judul tabel
        txt = re.sub(r"\s*(Panduan Mata Pelajaran.*|Pusat Kurikulum.*)$", "", txt, flags=re.I).strip()
        txt = txt.strip(" .;:-•▪,")
        if len(txt) < 16 or len(txt) > 300:
            continue
        if re.search(r"^(elemen|capaian pembelajaran|tujuan pembelajaran|alur tujuan|contoh |tabel |gambar |kelas\s+[ivx1-6]+$|mengamati\s+murid)", txt, re.I):
            continue
        key = re.sub(r"[^a-z0-9]", "", txt.lower())[:55]
        if len(key) < 12 or key in seen:
            continue
        seen.add(key)
        grade_hint = it.get("gradeHint") if it.get("gradeHint") in (g1, g2) else g1
        cleaned.append({
            "text": txt,
            "shortText": shorten_tp_100(txt),
            "gradeHint": grade_hint,
        })

    by_grade: dict[int, list[dict]] = {}
    for it in cleaned:
        by_grade.setdefault(it["gradeHint"], []).append(it)

    out: list[dict] = []
    for g in sorted(by_grade.keys()):
        lst = by_grade[g]
        half = (len(lst) + 1) // 2
        for idx, it in enumerate(lst):
            out.append({
                "text": it["text"],
                "shortText": it["shortText"],
                "gradeHint": g,
                "semester": 1 if idx < half else 2,
                "order": len(out) + 1,
            })
    return out[:48]


def parse_mtk_rows(pdf_path: Path, first: int, last: int, phase: str) -> list[dict]:
    """Khusus format Matematika: tabel 2 kolom (No. | Alur Tujuan Pembelajaran) dengan kode B.1/A.1/G.1/P.1."""
    g1, g2 = PHASE_GRADE_MAP[phase]
    active_grade = g1
    raw = run_pdftotext(pdf_path, layout=True, first=first, last=last)
    items: list[dict] = []
    cur_buf: list[str] = []
    cur_grade = g1

    def flush():
        nonlocal cur_buf
        if cur_buf:
            items.append({"text": " ".join(cur_buf), "gradeHint": cur_grade})
            cur_buf = []

    for ln in raw.splitlines():
        clean_ln = clean_ws(ln)
        if not clean_ln or is_noise_line(clean_ln):
            continue
        if re.search(r"Contoh\s+Rumusan\s+ATP.*Fase\s+([D-F])", clean_ln, re.I):
            break
        m_g = re.match(r"^(?:Kelas|KLS)\s+(VI|IV|V|III|II|I|[1-6])\b", clean_ln, re.I)
        if m_g:
            flush()
            tok = m_g.group(1).upper()
            gn = int(tok) if tok.isdigit() else ROMAN_GRADE.get(tok, active_grade)
            if gn in (g1, g2):
                active_grade = gn
            continue
        if re.match(r"^(No\.?\s*Alur|Alur\s+Tujuan|ATP\s+dapat|Pendidik\s+dapat|Catatan)", clean_ln, re.I):
            continue
        # Baris baru: "1   B.1 Mengidentifikasi..." atau "11  G.1 Mengidentifikasi..." atau "5   Mengidentifikasi..."
        m_row = re.match(r"^\d{1,2}\s+((?:[ABGPD]\.?\d+\.?\s+)?[A-Z].*)$", clean_ln)
        if m_row:
            flush()
            cur_grade = active_grade
            cur_buf = [m_row.group(1)]
            continue
        # Lanjutan baris dalam kolom ATP
        if cur_buf and len(ln) - len(ln.lstrip()) >= 3:
            if len(" ".join(cur_buf)) < 260 and not clean_ln.startswith("Sumber"):
                cur_buf.append(clean_ln)
    flush()
    return finalize_tps(items, phase)


def parse_table4_layout(pdf_path: Path, first: int, last: int, phase: str, tp_fallback: bool = False) -> list[dict]:
    """Parser kolom tabel 4 kolom standar Kemendikdasmen (Elemen | CP | TP | ATP)."""
    g1, g2 = PHASE_GRADE_MAP[phase]
    active_grade = g1
    raw = run_pdftotext(pdf_path, layout=True, first=first, last=last)
    pages = raw.split("\x0c")

    atp_col_x: int | None = None
    tp_col_x: int | None = None
    tp_col_end: int | None = None

    atp_lines: list[tuple[int, str]] = []
    tp_lines: list[str] = []

    for pg in pages:
        lines = pg.splitlines()
        page_atp_x: int | None = None
        page_tp_x: int | None = None
        page_tp_end: int | None = None
        for ln in lines[:22]:
            m_atp = re.search(r"Alur\s+Tujuan|\(ATP\)", ln)
            m_tp = re.search(r"Tujuan\s+Pembelajaran|\(TP\)", ln)
            if m_atp and m_atp.start() > 35:
                page_atp_x = max(0, m_atp.start() - 2)
                if m_tp and m_tp.start() < m_atp.start():
                    page_tp_x = max(0, m_tp.start() - 2)
                    page_tp_end = max(page_tp_x + 8, page_atp_x - 2)
                break
        if page_atp_x is not None:
            atp_col_x = page_atp_x
        if page_tp_x is not None:
            tp_col_x = page_tp_x
            tp_col_end = page_tp_end

        if atp_col_x is None:
            widths = [len(l) for l in lines if len(l.strip()) > 25]
            if widths:
                atp_col_x = int(sorted(widths)[int(len(widths) * 0.7)] * 0.66)

        for ln in lines:
            c = clean_ws(ln)
            if is_noise_line(c):
                continue
            if re.search(r"(?:Contoh\s+)?(?:ATP|Alur\s+Tujuan)\s+Fase\s+([D-F])\b|Jenjang\s+(?:SMP|SMA|SMK)", c, re.I):
                break
            if atp_col_x is not None and len(ln) > atp_col_x:
                col = ln[atp_col_x:].strip()
                # Skip fragments cut mid-word from left column when preceded by non-space
                if atp_col_x > 0 and ln[atp_col_x - 1] != " " and not re.match(r"^\d{1,2}\.", col):
                    parts = re.split(r"\s{2,}", col, maxsplit=1)
                    if len(parts) == 2:
                        col = parts[1].strip()
                    else:
                        continue
                # Split merged left-column leakage separated by >=3 spaces
                if re.search(r"\s{3,}\d{1,2}\.\s", col):
                    col = re.split(r"\s{3,}", col)[-1].strip()
                if col and not re.match(r"^(Alur\s+Tujuan|Pembelajaran|\(ATP\)|ATP$|Tujuan|Capaian|Elemen|Murid\s+mengamati)", col, re.I):
                    m_g = re.match(r"^Kelas\s+(VI|IV|V|III|II|I|[1-6])\b", col, re.I)
                    if m_g:
                        tok = m_g.group(1).upper()
                        gn = int(tok) if tok.isdigit() else ROMAN_GRADE.get(tok, active_grade)
                        if gn in (g1, g2):
                            active_grade = gn
                        continue
                    atp_lines.append((active_grade, col))
            if tp_fallback and tp_col_x is not None and len(ln) > tp_col_x:
                end_x = tp_col_end if tp_col_end else len(ln)
                tcol = ln[tp_col_x:end_x].strip()
                if tcol and not re.match(r"^(Tujuan|Pembelajaran|\(TP\)|TP$|Capaian|Elemen|Alur)", tcol, re.I):
                    tp_lines.append(tcol)

    # Group numbered items from ATP column
    items: list[dict] = []
    cur_buf: list[str] = []
    cur_g = g1

    def flush_atp():
        nonlocal cur_buf
        if cur_buf:
            items.append({"text": " ".join(cur_buf), "gradeHint": cur_g})
            cur_buf = []

    for g, col in atp_lines:
        m_num = re.match(r"^(?:\d{1,2}\.|[•▪])\s*(.*)$", col)
        if m_num:
            flush_atp()
            cur_g = g
            if m_num.group(1).strip():
                cur_buf = [m_num.group(1).strip()]
            continue
        if cur_buf and len(" ".join(cur_buf)) < 260:
            cur_buf.append(col)
    flush_atp()

    # Fallback: if ATP column returned < 3 items (merged/bullet layout), parse TP bullets from plain text
    if tp_fallback and len(items) < 3:
        plain = run_pdftotext(pdf_path, layout=False, first=first, last=last)
        tp_items: list[dict] = []
        buf: list[str] = []
        for ln in plain.splitlines():
            s = clean_ws(ln)
            if is_noise_line(s):
                continue
            if re.search(r"Jenjang\s+(?:SMP|SMA|SMK)|Fase\s+([D-F])\b", s, re.I):
                break
            m_b = re.match(r"^[•▪\-]\s*(.+)$", s)
            if m_b:
                if buf:
                    tp_items.append({"text": " ".join(buf), "gradeHint": g1})
                buf = [m_b.group(1)]
            elif buf and len(" ".join(buf)) < 200 and not re.match(r"^(Elemen|Capaian|Tujuan|Alur|Mengalami|Merefleksikan|Menciptakan|Berdampak|Berpikir)", s, re.I):
                buf.append(s)
        if buf:
            tp_items.append({"text": " ".join(buf), "gradeHint": g1})
        if len(tp_items) > len(items):
            items = tp_items

    return finalize_tps(items, phase)


def extract_characteristic_summary(pages: list[str]) -> str:
    chunks: list[str] = []
    capture = False
    for pg in pages[:30]:
        lines = [clean_ws(ln) for ln in pg.splitlines() if not is_noise_line(clean_ws(ln))]
        joined = "\n".join(lines)
        if re.search(r"\b(c\.\s*)?karakteristik\b", joined, re.I):
            capture = True
        if capture:
            for ln in lines:
                if "...." in ln or re.match(r"^(tabel|gambar)\s+\d", ln, re.I):
                    continue
                if re.search(r"\b(d\.\s*)?capaian pembelajaran\b", ln, re.I) and chunks:
                    capture = False
                    break
                if len(ln) >= 40:
                    chunks.append(ln)
                if len(" ".join(chunks)) >= 600:
                    capture = False
                    break
        if len(" ".join(chunks)) >= 600:
            break
    summary = clean_ws(" ".join(chunks))
    if len(summary) > 600:
        cut = summary[:590]
        sp = cut.rfind(".")
        summary = cut[: sp + 1] if sp > 220 else cut.rsplit(" ", 1)[0] + "…"
    return summary


def extract_bagian_c_and_cp(pages: list[str], phase: str) -> tuple[list[str], list[str], list[str], list[dict]]:
    """Ambil Materi Esensial, Indikator Ketercapaian, Strategi Guru & ringkasan CP per Fase A/B/C."""
    materials: list[str] = []
    indicators: list[str] = []
    strategies: list[str] = []
    cp_elements: list[dict] = []

    c_start = 0
    c_end = len(pages)
    for i, pg in enumerate(pages):
        if i < 12:
            continue
        if c_start == 0 and re.search(r"Pemetaan\s+Materi\s+Esensial", pg, re.I):
            c_start = i
        if c_start > 0 and i > c_start + 3 and re.search(r"Perencanaan\s+Pembelajaran\s+Mendalam|Kerangka\s+Kerja\s+Pembelajaran", pg, re.I):
            c_end = i
            break

    active_phase: str | None = None
    for i in range(c_start, c_end):
        pg = pages[i]
        m_ph = re.search(r"\bFase\s+([A-F])\b", pg[:900], re.I)
        if m_ph:
            active_phase = m_ph.group(1).upper()
        if active_phase != phase:
            continue

        lines = [clean_ws(ln) for ln in pg.splitlines() if not is_noise_line(clean_ws(ln))]
        mode: str | None = None
        for ln in lines:
            low = ln.lower()
            if "materi esensial" in low and len(ln) < 120:
                m_val = re.search(r"materi\s+esensial\s*[:\-]\s*(.+)", ln, re.I)
                if m_val and len(m_val.group(1)) >= 4:
                    materials.append(m_val.group(1))
                mode = "mat"
                continue
            if re.search(r"cara\s+murid\s+menunjukkan|indikator\s+ketercapaian|bukti\s+ketercapaian|murid\s+mampu\s+menunjukkan", low):
                mode = "ind"
                continue
            if re.search(r"hal-hal\s+yang\s+dapat\s+dilakukan|strategi\s+(?:pembelajaran|pendidik)|peran\s+pendidik", low):
                mode = "str"
                continue
            m_b = re.match(r"^[•▪\-]\s+(.+)$", ln)
            if m_b:
                body = m_b.group(1).strip()
                if mode == "ind" and 18 <= len(body) <= 240:
                    indicators.append(body)
                elif mode == "str" and 18 <= len(body) <= 240:
                    strategies.append(body)
                elif mode == "mat" and 5 <= len(body) <= 100:
                    materials.append(body)
            elif mode == "mat" and 8 <= len(ln) <= 90 and not ln.endswith(".") and not re.search(r"(elemen|tujuan|capaian|fase\s+[a-f]|kemampuan)", low):
                if re.match(r"^(?:\d+\.\s*)?[A-Z]", ln):
                    materials.append(re.sub(r"^\d+\.\s*", "", ln).strip())

    # Ringkasan CP resmi fase dari Bagian B
    b_end = c_start if c_start > 10 else min(32, len(pages))
    cp_buf: list[str] = []
    in_cp = False
    for i in range(8, b_end):
        pg = pages[i]
        lines = [clean_ws(ln) for ln in pg.splitlines() if not is_noise_line(clean_ws(ln))]
        for ln in lines:
            if re.match(rf"^(?:\d+\.\s*)?Fase\s+{phase}\b", ln, re.I):
                in_cp = True
                continue
            if in_cp and re.match(r"^(?:\d+\.\s*)?Fase\s+[A-F]\b", ln, re.I) and not re.match(rf"^(?:\d+\.\s*)?Fase\s+{phase}\b", ln, re.I):
                in_cp = False
                break
            if in_cp and len(ln) >= 20 and "...." not in ln:
                cp_buf.append(ln)
                if len(" ".join(cp_buf)) >= 1200:
                    in_cp = False
                    break
        if len(" ".join(cp_buf)) >= 1200:
            break

    if cp_buf:
        cp_text = clean_ws(" ".join(cp_buf))
        if len(cp_text) > 1200:
            cp_text = cp_text[:1190].rsplit(" ", 1)[0] + "…"
        cp_elements.append({"element": f"Fase {phase}", "text": cp_text})

    return (
        dedupe_strs(materials, min_len=6, max_items=15),
        dedupe_strs(indicators, min_len=18, max_items=8),
        dedupe_strs(strategies, min_len=18, max_items=8),
        cp_elements,
    )


def extract_kokurikuler_docx() -> None:
    docx_path = PEDOMAN_DIR / "Panduan_Kokurikuler_SD_2026_2027.docx"
    if not docx_path.exists():
        return
    with zipfile.ZipFile(docx_path) as z:
        tree = ET.fromstring(z.read("word/document.xml"))
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}

    def read_table(tbl) -> list[list[str]]:
        rows = []
        for tr in tbl.findall("./w:tr", ns):
            cells = [clean_ws(" ".join(t.text or "" for t in tc.findall(".//w:t", ns))) for tc in tr.findall("./w:tc", ns)]
            if any(cells):
                rows.append(cells)
        return rows

    tables = [read_table(t) for t in tree.findall(".//w:tbl", ns)]
    dim_info = [{"dimension": r[0], "meaning": r[1], "exampleActivity": r[2]} for r in tables[1][1:] if len(r) >= 3] if len(tables) > 1 else []
    theme_focus = [{"theme": r[0], "focus": r[1]} for r in tables[4][1:] if len(r) >= 2] if len(tables) > 4 else []
    habits_schedule = [{"day": r[0], "activity": r[1]} for r in tables[6][1:] if len(r) >= 2] if len(tables) > 6 else []
    dim_indicators = [{"dimension": r[0], "indicator": r[1]} for r in tables[7][1:] if len(r) >= 2] if len(tables) > 7 else []
    sample_rubric = [
        {
            "criterion": r[0],
            "mulaiBerkembang": r[1],
            "berkembangSesuaiHarapan": r[2],
            "sangatBerkembang": r[3],
        }
        for r in tables[8][1:] if len(r) >= 4
    ] if len(tables) > 8 else []
    sample_programs = []
    if len(tables) > 14:
        for r in tables[14][1:]:
            if len(r) >= 4:
                sample_programs.append({
                    "theme": r[1],
                    "title": r[2],
                    "dimensions": [clean_ws(d) for d in re.split(r"[,;&]", r[3]) if clean_ws(d)],
                })
    sample_programs.append({
        "theme": "7 Kebiasaan Anak Indonesia Hebat",
        "title": "Pembiasaan 7 Kebiasaan Anak Indonesia Hebat",
        "dimensions": ["Keimanan dan Ketakwaan", "Kesehatan", "Kemandirian"],
    })
    admin_formats = [
        "Program Kerja Kokurikuler",
        "Pemetaan Program Kokurikuler",
        "Rencana Kegiatan Kokurikuler",
        "Jurnal Pelaksanaan Kokurikuler",
        "Rekap Asesmen Kokurikuler",
        "Laporan Akhir Kokurikuler",
    ]
    ts = f"""// Dihasilkan otomatis dari PEDOMAN/Panduan_Kokurikuler_SD_2026_2027.docx
// Sumber acuan: Panduan Kokurikuler Kemendikdasmen 2025 (TP 2026/2027)

export interface KokurikulerSampleProgram {{
  theme: string;
  title: string;
  dimensions: string[];
}}

export interface KokurikulerSampleRubricRow {{
  criterion: string;
  mulaiBerkembang: string;
  berkembangSesuaiHarapan: string;
  sangatBerkembang: string;
}}

export interface KokurikulerWeeklyHabitRow {{
  day: string;
  activity: string;
}}

export const KOKURIKULER_SOURCE_LABEL =
  "Panduan Kokurikuler SD TP 2026/2027 (acuan BSKAP Kemendikdasmen 2025)";

export const KOKURIKULER_SAMPLE_PROGRAMS: KokurikulerSampleProgram[] = {json.dumps(sample_programs, ensure_ascii=False, indent=2)};

export const KOKURIKULER_THEME_FOCUS: {{ theme: string; focus: string }}[] = {json.dumps(theme_focus, ensure_ascii=False, indent=2)};

export const KOKURIKULER_SEVEN_HABITS_WEEKLY: KokurikulerWeeklyHabitRow[] = {json.dumps(habits_schedule, ensure_ascii=False, indent=2)};

export const KOKURIKULER_DIMENSION_INFO: {{ dimension: string; meaning: string; exampleActivity: string }}[] = {json.dumps(dim_info, ensure_ascii=False, indent=2)};

export const KOKURIKULER_DIMENSION_INDICATORS: {{ dimension: string; indicator: string }}[] = {json.dumps(dim_indicators, ensure_ascii=False, indent=2)};

export const KOKURIKULER_SAMPLE_RUBRIC: KokurikulerSampleRubricRow[] = {json.dumps(sample_rubric, ensure_ascii=False, indent=2)};

export const KOKURIKULER_ADMIN_FORMATS: string[] = {json.dumps(admin_formats, ensure_ascii=False, indent=2)};
"""
    OUT_KOKURIKULER_TS.write_text(ts, encoding="utf-8")
    print(f"OK: {OUT_KOKURIKULER_TS.relative_to(ROOT)} ({len(sample_programs)} programs, {len(sample_rubric)} rubric rows)")


def main() -> int:
    OUT_JSON_DIR.mkdir(parents=True, exist_ok=True)
    today = datetime.date.today().isoformat()
    index_entries = []
    total_bytes = 0

    for spec in SUBJECT_SPECS:
        pdf_path = GUIDES_DIR / spec["file"]
        if not pdf_path.exists():
            continue
        plain_pages = run_pdftotext(pdf_path, layout=False).split("\x0c")
        char_summary = extract_characteristic_summary(plain_pages)

        phases_data: dict[str, dict] = {}
        available_atp_phases: list[str] = []
        total_tps = 0

        for ph in spec["phases"]:
            mats, inds, strats, cp_els = extract_bagian_c_and_cp(plain_pages, ph)
            sample_tps: list[dict] = []
            page_range = spec["atpPages"].get(ph)
            if page_range:
                first, last = page_range
                if spec["mode"] == "mtk_rows":
                    sample_tps = parse_mtk_rows(pdf_path, first, last, ph)
                elif spec["mode"] == "table4_tp_fallback":
                    sample_tps = parse_table4_layout(pdf_path, first, last, ph, tp_fallback=True)
                else:
                    sample_tps = parse_table4_layout(pdf_path, first, last, ph, tp_fallback=True)
            if sample_tps:
                available_atp_phases.append(ph)
            total_tps += len(sample_tps)
            phases_data[ph] = {
                "cpElements": cp_els,
                "essentialMaterials": mats,
                "sampleTps": sample_tps,
                "sampleIndicators": inds,
                "teacherStrategies": strats,
                "atpPages": list(page_range) if page_range else None,
            }

        payload = {
            "code": spec["code"],
            "name": spec["name"],
            "regulationCode": spec["regCode"],
            "regulationLabel": spec["regLabel"],
            "sourceFile": spec["file"],
            "sourceYear": spec["year"],
            "extractedAt": today,
            "characteristicSummary": char_summary,
            "availableAtpPhases": available_atp_phases,
            "phases": phases_data,
        }
        out_file = OUT_JSON_DIR / f"{spec['code'].lower()}.json"
        serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        out_file.write_text(serialized, encoding="utf-8")
        sz = len(serialized.encode("utf-8"))
        total_bytes += sz
        print(
            f"OK {spec['code']:4s} | {sz/1024:5.1f} KB | "
            f"TPs={ {k: len(phases_data[k]['sampleTps']) for k in spec['phases']} } | "
            f"Mat={ {k: len(phases_data[k]['essentialMaterials']) for k in spec['phases']} } | "
            f"Ind={ {k: len(phases_data[k]['sampleIndicators']) for k in spec['phases']} }"
        )
        index_entries.append({
            "code": spec["code"],
            "name": spec["name"],
            "phases": spec["phases"],
            "availableAtpPhases": available_atp_phases,
            "regulationCode": spec["regCode"],
            "regulationLabel": spec["regLabel"],
            "sourceFile": spec["file"],
            "sourceYear": spec["year"],
            "tpCount": total_tps,
            "file": f"{spec['code'].lower()}.json",
        })

    index_payload = {
        "extractedAt": today,
        "regulationNotes": [
            "Mapel umum mengacu pada Kep. Kepala BSKAP No. 046/H/KR/2025.",
            "Pendidikan Agama dan Budi Pekerti mengacu pada Kep. Kepala BKPDM No. 020 Tahun 2026.",
            "Muatan Lokal (Mulok) dan Seni Teater belum termasuk dalam paket panduan nasional ini.",
        ],
        "references": [
            {
                "label": "SIBI — Katalog Buku Siswa & Buku Guru Kemendikdasmen",
                "url": "https://buku.kemendikdasmen.go.id/katalog",
                "note": "Unduh resmi Buku Teks Utama terbaru",
            },
            {
                "label": "Perumusan TP & Penyusunan ATP — Kemendikdasmen",
                "url": "https://pusatinformasi.rumahpendidikan.kemendikdasmen.go.id/hc/id/articles/52513306767897-Perumusan-Tujuan-Pembelajaran-TP-dan-Penyusunan-Alur-Tujuan-Pembelajaran-ATP",
                "note": "Artikel panduan resmi Rumah Pendidikan",
            },
            {
                "label": "Pustaka ASIS — Referensi CP & TP SD",
                "url": "https://pustaka.asis.id/cp?jenjang=sd&fase=c&mapel=2&q=",
                "note": "Referensi tambahan penelusuran CP/TP SD",
            },
        ],
        "subjects": index_entries,
    }
    (OUT_JSON_DIR / "index.json").write_text(
        json.dumps(index_payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"TOTAL JSON: {total_bytes/1024:.1f} KB across {len(index_entries)} subjects")
    extract_kokurikuler_docx()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
