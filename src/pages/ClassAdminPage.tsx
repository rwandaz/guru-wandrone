import { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, Plus, Printer, Save, Shuffle, Trash2 } from "lucide-react";
import ExcelJS from "exceljs";
import { triggerBlobDownload } from "../utils/eraporZipExport";
import { buildAdministrasiKelasPdfFileName } from "../utils/downloadFilename";
import {
  loadClassroomAdminRecord,
  saveClassroomAdminRecord,
} from "../api/completeAdminApi";
import { webApi } from "../api/webApi";
import { AlertBanner } from "../components/AlertBanner";
import { EmptyStateBanner } from "../components/EmptyStateBanner";
import { ActionButton } from "../components/LoadingButton";
import {
  PortalPdfPreviewModal,
  type PortalPdfDocumentSpec,
} from "../components/PortalPdfPreviewModal";
import type {
  AcademicYear,
  ClassGroup,
  PageId,
  PortalSchemaStatus,
  School,
  Student,
  UserSession,
} from "../types";
import { formatSchoolDaysRangeLabel, getActiveDaysArray, useSchoolDaysPerWeek } from "../utils/schoolWeekPreference";

type TabKey = "struktur" | "piket" | "denah" | "inventaris";

interface StrukturData {
  ketua: string;
  wakil: string;
  sekretaris: string;
  bendahara: string;
  seksiKebersihan: string;
  seksiKeamanan: string;
}

interface InventarisItem {
  id: string;
  name: string;
  qty: string;
  condition: "Baik" | "Rusak Ringan" | "Rusak Berat";
}

const DAY_NAMES: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
};

export function ClassAdminPage({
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
  const [schoolDaysPerWeek] = useSchoolDaysPerWeek(school?.id);
  const activeDays = getActiveDaysArray(schoolDaysPerWeek);
  const [tab, setTab] = useState<TabKey>("struktur");
  const [students, setStudents] = useState<Student[]>([]);
  const [schemaStatus, setSchemaStatus] = useState<PortalSchemaStatus>({
    ready: true,
    missingTables: [],
    warningMessage: null,
  });
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pdfSpec, setPdfSpec] = useState<PortalPdfDocumentSpec | null>(null);

  const [struktur, setStruktur] = useState<StrukturData>({
    ketua: "",
    wakil: "",
    sekretaris: "",
    bendahara: "",
    seksiKebersihan: "",
    seksiKeamanan: "",
  });
  const [piket, setPiket] = useState<Record<number, string[]>>({});
  const [denah, setDenah] = useState<string[]>([]);
  const [inventaris, setInventaris] = useState<InventarisItem[]>([]);
  const [newInvName, setNewInvName] = useState("");
  const [newInvQty, setNewInvQty] = useState("1");

  const loadAll = useCallback(async () => {
    if (!activeYear || !activeClass || !school) return;
    const [stuList, stRes, pkRes, dnRes, invRes] = await Promise.all([
      webApi.listStudents(activeYear.id, activeClass.id),
      loadClassroomAdminRecord<StrukturData>({
        schoolId: school.id,
        academicYearId: activeYear.id,
        classGroupId: activeClass.id,
        recordType: "STRUKTUR",
        fallback: { ketua: "", wakil: "", sekretaris: "", bendahara: "", seksiKebersihan: "", seksiKeamanan: "" },
      }),
      loadClassroomAdminRecord<Record<number, string[]>>({
        schoolId: school.id,
        academicYearId: activeYear.id,
        classGroupId: activeClass.id,
        recordType: "PIKET",
        fallback: {},
      }),
      loadClassroomAdminRecord<string[]>({
        schoolId: school.id,
        academicYearId: activeYear.id,
        classGroupId: activeClass.id,
        recordType: "DENAH",
        fallback: [],
      }),
      loadClassroomAdminRecord<InventarisItem[]>({
        schoolId: school.id,
        academicYearId: activeYear.id,
        classGroupId: activeClass.id,
        recordType: "INVENTARIS",
        fallback: [
          { id: "inv-1", name: "Meja & Kursi Siswa", qty: String(Math.max(1, 28)), condition: "Baik" },
          { id: "inv-2", name: "Papan Tulis Whiteboard", qty: "1", condition: "Baik" },
          { id: "inv-3", name: "Alat Kebersihan Kelas", qty: "1 set", condition: "Baik" },
        ],
      }),
    ]);
    setStudents(stuList);
    setStruktur(stRes.data);
    setPiket(pkRes.data);
    setDenah(dnRes.data);
    setInventaris(invRes.data);
    setSchemaStatus(stRes.schemaStatus);
  }, [activeYear?.id, activeClass?.id, school?.id]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function autoGeneratePiket() {
    const next: Record<number, string[]> = {};
    activeDays.forEach((d) => {
      next[d] = [];
    });
    students.forEach((st, idx) => {
      const day = activeDays[idx % activeDays.length];
      next[day].push(st.full_name);
    });
    setPiket(next);
    setMsg(`Jadwal piket otomatis dibagi rata untuk ${formatSchoolDaysRangeLabel(schoolDaysPerWeek)}.`);
  }

  function autoGenerateDenah() {
    const males = students.filter((s) => s.gender === "L").map((s) => s.full_name);
    const females = students.filter((s) => s.gender === "P").map((s) => s.full_name);
    const mixed: string[] = [];
    const maxLen = Math.max(males.length, females.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (males[i]) mixed.push(males[i]);
      if (females[i]) mixed.push(females[i]);
    }
    setDenah(mixed);
    setMsg("Denah tempat duduk otomatis disusun seimbang L/P.");
  }

  async function saveCurrent() {
    if (!school || !activeYear || !activeClass) return;
    setSaving(true);
    setMsg(null);
    try {
      const map = {
        struktur: { type: "STRUKTUR" as const, payload: struktur },
        piket: { type: "PIKET" as const, payload: piket },
        denah: { type: "DENAH" as const, payload: denah },
        inventaris: { type: "INVENTARIS" as const, payload: inventaris },
      };
      const entry = map[tab];
      const res = await saveClassroomAdminRecord({
        schoolId: school.id,
        academicYearId: activeYear.id,
        classGroupId: activeClass.id,
        recordType: entry.type,
        payload: entry.payload,
      });
      setMsg(res.message || `Data ${tab} berhasil disimpan.`);
    } finally {
      setSaving(false);
    }
  }

  if (!activeYear || !activeClass) {
    return (
      <EmptyStateBanner
        title="Kelas Aktif Belum Diatur"
        description="Atur Tahun Ajaran dan Profil Kelas terlebih dahulu untuk mengelola Administrasi Kelas."
        actionLabel="Buka Profil Kelas"
        targetPage="school"
        onNavigate={onNavigate}
      />
    );
  }

  function handleOfficialPrint() {
    if (!activeClass) return;
    setPdfSpec({
      kind: "class_admin",
      title: `Administrasi Kelas ${activeClass.name} — ${tab.toUpperCase()}`,
      fileName: buildAdministrasiKelasPdfFileName({
        tab,
        className: activeClass.name,
        academicYear: activeYear,
      }),
      school,
      activeYear,
      activeClass,
      session,
      tab,
      activeDays,
      dayNames: DAY_NAMES,
      struktur,
      piket,
      denah: denah.length > 0 ? denah : students.map((s) => s.full_name),
      inventaris,
    });
  }

  async function handleExportExcel() {
    if (!activeClass) return;
    const wb = new ExcelJS.Workbook();
    wb.creator = "Manajemen Guru Kelas by WanDrone APP";
    const ws1 = wb.addWorksheet("Struktur");
    ws1.addRow(["Jabatan", "Nama"]);
    ws1.addRow(["Wali Kelas", activeClass.homeroom_teacher_name || session.full_name]);
    ws1.addRow(["Ketua Kelas", struktur.ketua]);
    ws1.addRow(["Wakil Ketua", struktur.wakil]);
    ws1.addRow(["Sekretaris", struktur.sekretaris]);
    ws1.addRow(["Bendahara", struktur.bendahara]);
    ws1.addRow(["Seksi Kebersihan", struktur.seksiKebersihan]);
    ws1.addRow(["Seksi Keamanan", struktur.seksiKeamanan]);
    const ws2 = wb.addWorksheet("Piket");
    ws2.addRow(activeDays.map((d) => DAY_NAMES[d]));
    const maxP = Math.max(0, ...activeDays.map((d) => (piket[d] ?? []).length));
    for (let i = 0; i < maxP; i += 1) {
      ws2.addRow(activeDays.map((d) => (piket[d] ?? [])[i] ?? ""));
    }
    const ws3 = wb.addWorksheet("Inventaris");
    ws3.addRow(["No", "Nama Barang", "Jumlah", "Kondisi"]);
    inventaris.forEach((inv, i) => ws3.addRow([i + 1, inv.name, inv.qty, inv.condition]));
    const buf = (await wb.xlsx.writeBuffer()) as ArrayBuffer;
    triggerBlobDownload(
      new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      `Administrasi_Kelas_${activeClass.name.replace(/\s+/g, "_")}.xlsx`
    );
  }

  return (
    <div className="w-full space-y-3.5 pb-6">
      {/* Bar Kontrol Tunggal Seragam: Kiri (Tab) | Kanan (Cetak/PDF -> Excel -> Simpan) */}
      <div className="bg-white rounded-lg border border-wan-line p-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="grid grid-cols-4 sm:inline-flex w-full sm:w-auto max-w-full items-center gap-0.5 rounded-xl bg-slate-100 border border-wan-line p-0.5 text-[11px] sm:text-xs">
          {([
            { id: "struktur", label: "Struktur" },
            { id: "piket", label: "Piket" },
            { id: "denah", label: "Denah" },
            { id: "inventaris", label: "Inventaris" },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-8 px-1.5 sm:px-3 rounded-lg font-bold transition-colors truncate ${
                tab === t.id
                  ? "bg-[#0E3F82] text-white shadow-sm"
                  : "text-wan-slate hover:text-wan-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ActionButton
            variant="secondary-white"
            icon={<Printer className="w-3.5 h-3.5 text-[#0E3F82]" />}
            onClick={handleOfficialPrint}
            className="h-10 sm:h-9"
          >
            Cetak / PDF
          </ActionButton>
          <ActionButton
            variant="secondary-white"
            icon={<FileSpreadsheet className="w-3.5 h-3.5 text-[#0E3F82]" />}
            onClick={handleExportExcel}
            className="h-10 sm:h-9"
          >
            Excel
          </ActionButton>
          <ActionButton
            variant="primary"
            loading={saving}
            icon={<Save className="w-3.5 h-3.5" />}
            onClick={saveCurrent}
            className="h-10 sm:h-9"
          >
            Simpan
          </ActionButton>
        </div>
      </div>

      {!schemaStatus.ready && schemaStatus.warningMessage && (
        <EmptyStateBanner
          tone="info"
          title="Penyimpanan Lokal Aktif"
          description={schemaStatus.warningMessage}
        />
      )}
      {msg && <AlertBanner tone="success" message={msg} onClose={() => setMsg(null)} />}

      <div className="hidden">
        {([
          { id: "struktur", label: "Struktur" },
          { id: "piket", label: "Piket" },
          { id: "denah", label: "Denah" },
          { id: "inventaris", label: "Inventaris" },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-10 sm:h-9 px-2.5 sm:px-4 rounded-lg border text-[11.5px] sm:text-xs font-bold ${
              tab === t.id
                ? "bg-[#0E3F82] border-[#0E3F82] text-white"
                : "bg-white border-wan-line text-wan-slate hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "struktur" && (
        <div className="bg-white rounded-lg border border-wan-line p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2 text-xs text-slate-600">
            Wali Kelas: <strong className="text-slate-900">{activeClass.homeroom_teacher_name || session.full_name}</strong>
          </div>
          {([
            ["ketua", "Ketua Kelas"],
            ["wakil", "Wakil Ketua"],
            ["sekretaris", "Sekretaris"],
            ["bendahara", "Bendahara"],
            ["seksiKebersihan", "Seksi Kebersihan"],
            ["seksiKeamanan", "Seksi Keamanan"],
          ] as const).map(([key, label]) => (
            <div key={key}>
              <label className="block font-semibold text-wan-ink mb-1">{label}</label>
              <div className="flex items-center gap-1.5">
                <input
                  list="class-students-list"
                  value={struktur[key]}
                  onChange={(e) => setStruktur({ ...struktur, [key]: e.target.value })}
                  placeholder={`Pilih atau ketik ${label}`}
                  className="h-9 flex-1 rounded-lg border border-wan-line px-2.5"
                />
                {struktur[key] && (
                  <button
                    type="button"
                    onClick={() => setStruktur({ ...struktur, [key]: "" })}
                    className="h-9 w-9 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center shrink-0"
                    aria-label={`Hapus ${label}`}
                    title={`Kosongkan ${label}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
          <datalist id="class-students-list">
            {students.map((s) => (
              <option key={s.id} value={s.full_name} />
            ))}
          </datalist>
        </div>
      )}

      {tab === "piket" && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={autoGeneratePiket}
              className="h-9 px-3 rounded-lg bg-[#0E3F82] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Bagi Otomatis</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {activeDays.map((d) => (
              <div key={d} className="bg-white rounded-lg border border-wan-line p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1">
                  <div className="font-display font-bold text-sm text-[#0E3F82]">
                    {DAY_NAMES[d]}
                  </div>
                  {(piket[d] ?? []).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPiket({ ...piket, [d]: [] })}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Kosongkan
                    </button>
                  )}
                </div>
                {(piket[d] ?? []).length === 0 ? (
                  <p className="text-[11px] text-slate-400">Belum ada petugas</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-800">
                    {(piket[d] ?? []).map((name, i) => (
                      <li key={`${d}-${i}`} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {i + 1}. {name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPiket({
                              ...piket,
                              [d]: (piket[d] ?? []).filter((_, idx) => idx !== i),
                            })
                          }
                          className="p-1 rounded text-rose-600 hover:bg-rose-50 shrink-0"
                          aria-label={`Hapus ${name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "denah" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-300 rounded px-3 py-1.5">
              Papan Tulis &amp; Meja Guru (Depan)
            </div>
            <button
              type="button"
              onClick={autoGenerateDenah}
              className="h-9 px-3 rounded-lg bg-[#0E3F82] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Acak Seimbang</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(denah.length > 0 ? denah : students.map((s) => s.full_name)).map((name, idx) => (
              <div key={`${name}-${idx}`} className="bg-white rounded-lg border border-wan-line p-2.5 text-center">
                <div className="text-[10px] font-mono text-slate-400">Bangku {idx + 1}</div>
                <div className="text-xs font-bold text-slate-900 mt-0.5 leading-snug">{name}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "inventaris" && (
        <div className="bg-white rounded-lg border border-wan-line p-3.5 space-y-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <input
              value={newInvName}
              onChange={(e) => setNewInvName(e.target.value)}
              placeholder="Nama barang (mis. Peta Indonesia)"
              className="h-9 flex-1 min-w-[180px] rounded-lg border border-wan-line px-2.5"
            />
            <input
              value={newInvQty}
              onChange={(e) => setNewInvQty(e.target.value)}
              placeholder="Jumlah"
              className="h-9 w-24 rounded-lg border border-wan-line px-2.5"
            />
            <button
              type="button"
              onClick={() => {
                if (!newInvName.trim()) return;
                setInventaris([
                  ...inventaris,
                  { id: `inv-${Date.now()}`, name: newInvName.trim(), qty: newInvQty.trim() || "1", condition: "Baik" },
                ]);
                setNewInvName("");
              }}
              className="h-9 px-3 rounded-lg bg-[#0E3F82] text-white font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah</span>
            </button>
          </div>
          <div className="divide-y divide-slate-200 border border-wan-line rounded-lg overflow-hidden">
            {inventaris.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-2 px-3 py-2">
                <div>
                  <div className="font-bold text-slate-900">{inv.name}</div>
                  <div className="text-[11px] text-slate-500">Jumlah: {inv.qty} · {inv.condition}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setInventaris(inventaris.filter((x) => x.id !== inv.id))}
                  className="p-1.5 rounded text-rose-600 hover:bg-rose-50"
                  aria-label="Hapus barang"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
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
