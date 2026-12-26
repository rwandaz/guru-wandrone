import type {
  AcademicCalendarEvent,
  AtpTpItem,
  JournalAttendanceSnapshot,
  LessonScheduleItem,
  TeachingJournalInput,
  TeachingJournalItem,
} from "../types";
import {
  getDayOfWeekLocal,
  listIsoDatesInRange,
  resolveCalendarDateStatus,
} from "./academicCalendar";

export const JS_DAY_LABELS_ID: Record<number, string> = {
  0: "Minggu",
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
};

export interface TeachingJournalDraftRow {
  rowKey: string;
  journal_date: string;
  dayLabel: string;
  subject_id: string;
  subjectName: string;
  lesson_hours: string;
  jpCount: number;
  tp_id: string | null;
  tp_code: string | null;
  topic: string;
  activities_summary: string;
  reflection: string;
  follow_up: string;
  attendance_snapshot: JournalAttendanceSnapshot | null;
  isDuplicate: boolean;
  isAssessmentDay: boolean;
  warning: string | null;
  selected: boolean;
}

export interface GroupedScheduleBlock {
  subject_id: string;
  subject_name: string;
  startSlot: number;
  endSlot: number;
  jpCount: number;
  lessonHours: string;
}

function normalizeHours(raw?: string | null): string {
  return String(raw ?? "")
    .trim()
    .replace(/\s+/g, "")
    .replace(/[-–—]+/g, "-");
}

function makeDedupKey(date: string, subjectId: string, lessonHours?: string | null): string {
  const hrs = normalizeHours(lessonHours);
  return hrs ? `${date}|${subjectId}|${hrs}` : `${date}|${subjectId}`;
}

export function parseLessonHoursToJp(raw?: string | null): number {
  const clean = String(raw ?? "")
    .trim()
    .replace(/\s+/g, "")
    .replace(/[–—]+/g, "-");
  if (!clean) return 2;
  const rangeMatch = clean.match(/^(\d+)-(\d+)$/);
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      return Math.max(1, end - start + 1);
    }
  }
  const singleMatch = clean.match(/^(\d+)$/);
  if (singleMatch) {
    return 1;
  }
  return 2;
}

/**
 * Mengelompokkan baris jadwal berturut-turut untuk mapel yang sama (slot_kind = PELAJARAN)
 * menjadi 1 blok pertemuan (mis. slot 1 & slot 2 Matematika → "1–2", 2 JP).
 */
export function groupScheduleBlocksByDay(
  schedules: LessonScheduleItem[]
): Map<number, GroupedScheduleBlock[]> {
  const map = new Map<number, GroupedScheduleBlock[]>();

  for (let d = 1; d <= 6; d += 1) {
    const daySlots = schedules
      .filter((s) => s.day_of_week === d && (!s.slot_kind || s.slot_kind === "PELAJARAN"))
      .sort((a, b) => a.lesson_slot - b.lesson_slot);

    const blocks: GroupedScheduleBlock[] = [];
    for (const s of daySlots) {
      const slotJp = Math.max(1, Number(s.jp_count || 1));
      const last = blocks[blocks.length - 1];
      if (last && last.subject_id === s.subject_id && s.lesson_slot === last.endSlot + 1) {
        last.endSlot = s.lesson_slot;
        last.jpCount += slotJp;
        last.lessonHours =
          last.startSlot === last.endSlot
            ? String(last.startSlot)
            : `${last.startSlot}–${last.endSlot}`;
      } else {
        blocks.push({
          subject_id: s.subject_id,
          subject_name: s.subject_name || "Mata Pelajaran",
          startSlot: s.lesson_slot,
          endSlot: s.lesson_slot,
          jpCount: slotJp,
          lessonHours:
            slotJp > 1
              ? `${s.lesson_slot}–${s.lesson_slot + slotJp - 1}`
              : String(s.lesson_slot),
        });
      }
    }
    map.set(d, blocks);
  }
  return map;
}

function buildAutoReflectionAndFollowUp(params: {
  tpCode: string | null;
  isTpEnding: boolean;
  isAssessmentDay: boolean;
  attendance: JournalAttendanceSnapshot | null;
}): { reflection: string; follow_up: string } {
  const absent = params.attendance
    ? params.attendance.S + params.attendance.I + params.attendance.A
    : 0;

  if (params.isAssessmentDay) {
    return {
      reflection: "Pelaksanaan asesmen/agenda sekolah berlangsung tertib sesuai jadwal.",
      follow_up:
        absent > 0
          ? `Menjadwalkan asesmen susulan bagi ${absent} murid yang berhalangan hadir.`
          : "Mengoreksi hasil asesmen dan menyiapkan tindak lanjut pembelajaran.",
    };
  }

  const reflection = params.tpCode
    ? params.isTpEnding
      ? `Pembelajaran ${params.tpCode} telah mencapai alokasi JP yang direncanakan; murid antusias mengikuti kegiatan.`
      : `Murid mulai memahami konsep pada ${params.tpCode} melalui diskusi dan latihan terbimbing.`
    : "Kegiatan pembelajaran berlangsung aktif dan kondusif.";

  const followParts: string[] = [];
  if (params.isTpEnding) {
    followParts.push("Melanjutkan ke TP berikutnya atau penguatan/SLS lingkup materi.");
  } else {
    followParts.push("Memberikan pendampingan lanjutan bagi murid yang masih memerlukan bimbingan.");
  }
  if (absent > 0) {
    followParts.push(`Menyampaikan materi susulan untuk ${absent} murid (S/I/A).`);
  }

  return { reflection, follow_up: followParts.join(" ") };
}

/**
 * Generator murni & deterministik draf Jurnal Mengajar Harian berdasarkan:
 * - Kalender Pendidikan & pola 5/6 hari sekolah
 * - Jadwal Pelajaran mingguan (blok mapel berurutan)
 * - ATP/TP aktif (memajukan TP otomatis sesuai alokasi JP)
 * - Anti-duplikat terhadap jurnal existing kelas aktif
 * - Snapshot Absensi Harian (opsional bila tersedia)
 */
export function generateTeachingJournalDrafts(params: {
  startDate: string;
  endDate: string;
  schedules: LessonScheduleItem[];
  calendarEvents: AcademicCalendarEvent[];
  schoolDaysPerWeek: 5 | 6;
  atpBySubject: Map<string, AtpTpItem[]>;
  existingJournals: TeachingJournalItem[];
  attendanceByDate?: Map<string, JournalAttendanceSnapshot>;
  skipHolidays?: boolean;
  skipDuplicates?: boolean;
  includeAssessmentDays?: boolean;
  includeDraftReflection?: boolean;
}): {
  drafts: TeachingJournalDraftRow[];
  skippedHolidayDays: number;
  skippedNoScheduleDays: number;
  duplicateCount: number;
  missingAtpSubjects: string[];
} {
  const {
    startDate,
    endDate,
    schedules,
    calendarEvents,
    schoolDaysPerWeek,
    atpBySubject,
    existingJournals,
    attendanceByDate,
    skipHolidays = true,
    skipDuplicates = true,
    includeAssessmentDays = true,
    includeDraftReflection = true,
  } = params;

  const dates = listIsoDatesInRange(startDate, endDate);
  const blocksByDay = groupScheduleBlocksByDay(schedules);

  // Kumpulan kunci anti-duplikat (tanggal + mapel + jam / tanpa jam)
  const existingExact = new Set<string>();
  const existingDateSubject = new Set<string>();
  const existingTpJp = new Map<string, number>();

  for (const j of existingJournals) {
    existingExact.add(makeDedupKey(j.journal_date, j.subject_id, j.lesson_hours));
    existingDateSubject.add(`${j.journal_date}|${j.subject_id}`);
    if (j.tp_id) {
      existingTpJp.set(j.tp_id, (existingTpJp.get(j.tp_id) ?? 0) + parseLessonHoursToJp(j.lesson_hours));
    }
  }

  // Pelacak progres JP per mapel agar TP maju otomatis sesuai alokasi JP nyata
  const subjectCursor = new Map<string, { idx: number; usedJp: number }>();
  const initCursorForSubject = (subjectId: string) => {
    if (subjectCursor.has(subjectId)) return subjectCursor.get(subjectId)!;
    const list = atpBySubject.get(subjectId) ?? [];
    let idx = 0;
    let usedJp = 0;
    // Lewati TP yang sudah COMPLETED bila ada yang belum selesai
    while (idx < list.length - 1 && list[idx].status === "COMPLETED") {
      idx += 1;
    }
    const existingJp = existingTpJp.get(list[idx]?.id ?? "") ?? 0;
    if (existingJp > 0 && list[idx]) {
      usedJp = existingJp;
      while (idx < list.length - 1 && usedJp >= Math.max(1, list[idx].jp_allocation || 2)) {
        usedJp -= Math.max(1, list[idx].jp_allocation || 2);
        idx += 1;
      }
    }
    const cur = { idx, usedJp };
    subjectCursor.set(subjectId, cur);
    return cur;
  };

  const drafts: TeachingJournalDraftRow[] = [];
  const missingAtpSet = new Set<string>();
  let skippedHolidayDays = 0;
  let skippedNoScheduleDays = 0;
  let duplicateCount = 0;

  for (const iso of dates) {
    const status = resolveCalendarDateStatus(iso, calendarEvents, schoolDaysPerWeek);
    if (skipHolidays && !status.isEffective) {
      skippedHolidayDays += 1;
      continue;
    }

    const jsDow = getDayOfWeekLocal(iso);
    const dayBlocks = blocksByDay.get(jsDow) ?? [];
    if (dayBlocks.length === 0) {
      skippedNoScheduleDays += 1;
      continue;
    }

    const assessEvent = status.coveringEvents.find(
      (ev) => ev.event_type === "UJIAN_ASESMEN"
    );
    const isAssessmentDay = Boolean(assessEvent);
    if (isAssessmentDay && !includeAssessmentDays) {
      continue;
    }

    const attSnap = attendanceByDate?.get(iso) ?? null;

    if (isAssessmentDay && assessEvent) {
      const firstBlock = dayBlocks[0];
      const dup =
        existingExact.has(makeDedupKey(iso, firstBlock.subject_id, firstBlock.lessonHours)) ||
        existingDateSubject.has(`${iso}|${firstBlock.subject_id}`);
      if (dup) duplicateCount += 1;
      const rf = includeDraftReflection
        ? buildAutoReflectionAndFollowUp({
            tpCode: null,
            isTpEnding: false,
            isAssessmentDay: true,
            attendance: attSnap,
          })
        : { reflection: "", follow_up: "" };

      drafts.push({
        rowKey: `${iso}-assess-${firstBlock.subject_id}`,
        journal_date: iso,
        dayLabel: JS_DAY_LABELS_ID[jsDow] ?? "",
        subject_id: firstBlock.subject_id,
        subjectName: firstBlock.subject_name,
        lesson_hours: firstBlock.lessonHours,
        jpCount: firstBlock.jpCount,
        tp_id: null,
        tp_code: null,
        topic: assessEvent.title,
        activities_summary: `Pelaksanaan agenda sekolah: ${assessEvent.title}.`,
        reflection: rf.reflection,
        follow_up: rf.follow_up,
        attendance_snapshot: attSnap,
        isDuplicate: dup,
        isAssessmentDay: true,
        warning: null,
        selected: !(skipDuplicates && dup),
      });
      continue;
    }

    for (const block of dayBlocks) {
      const exactKey = makeDedupKey(iso, block.subject_id, block.lessonHours);
      const isDuplicate =
        existingExact.has(exactKey) ||
        existingDateSubject.has(`${iso}|${block.subject_id}`);
      if (isDuplicate) duplicateCount += 1;

      const atpList = atpBySubject.get(block.subject_id) ?? [];
      let tpId: string | null = null;
      let tpCode: string | null = null;
      let topic = `Pembelajaran ${block.subject_name}`;
      let activities = `Kegiatan pembelajaran ${block.subject_name} sesuai jadwal (${block.jpCount} JP).`;
      let warning: string | null = null;
      let isTpEnding = false;

      if (atpList.length === 0) {
        missingAtpSet.add(block.subject_name);
        warning = "Belum ada ATP untuk mapel ini";
      } else {
        const cur = initCursorForSubject(block.subject_id);
        const activeAtp = atpList[Math.min(cur.idx, atpList.length - 1)];
        const alloc = Math.max(1, activeAtp.jp_allocation || 2);
        const nextUsed = cur.usedJp + block.jpCount;
        isTpEnding = nextUsed >= alloc;

        tpId = activeAtp.id;
        tpCode = activeAtp.tp_code;
        topic = (activeAtp.material_scope || activeAtp.tp_code || block.subject_name).slice(0, 250);
        const meetingHint =
          alloc > block.jpCount
            ? ` (akumulasi ${Math.min(nextUsed, alloc)}/${alloc} JP)`
            : "";
        activities = `Pembelajaran ${activeAtp.tp_code}${meetingHint}: ${activeAtp.description} (Memahami, Mengaplikasikan, Merefleksi).`;

        if (isTpEnding && cur.idx < atpList.length - 1) {
          cur.idx += 1;
          cur.usedJp = 0;
        } else {
          cur.usedJp = Math.min(nextUsed, alloc);
        }
      }

      const rf = includeDraftReflection
        ? buildAutoReflectionAndFollowUp({
            tpCode,
            isTpEnding,
            isAssessmentDay: false,
            attendance: attSnap,
          })
        : { reflection: "", follow_up: "" };

      drafts.push({
        rowKey: `${iso}-${block.subject_id}-${block.lessonHours}`,
        journal_date: iso,
        dayLabel: JS_DAY_LABELS_ID[jsDow] ?? "",
        subject_id: block.subject_id,
        subjectName: block.subject_name,
        lesson_hours: block.lessonHours,
        jpCount: block.jpCount,
        tp_id: tpId,
        tp_code: tpCode,
        topic,
        activities_summary: activities,
        reflection: rf.reflection,
        follow_up: rf.follow_up,
        attendance_snapshot: attSnap,
        isDuplicate,
        isAssessmentDay: false,
        warning,
        selected: !(skipDuplicates && isDuplicate),
      });
    }
  }

  return {
    drafts,
    skippedHolidayDays,
    skippedNoScheduleDays,
    duplicateCount,
    missingAtpSubjects: Array.from(missingAtpSet),
  };
}

export function mapDraftsToJournalInputs(
  drafts: TeachingJournalDraftRow[],
  academicYearId: string,
  classGroupId: string
): TeachingJournalInput[] {
  return drafts
    .filter((d) => d.selected && d.topic.trim().length > 0)
    .map((d) => ({
      academic_year_id: academicYearId,
      class_group_id: classGroupId,
      subject_id: d.subject_id,
      tp_id: d.tp_id,
      journal_date: d.journal_date,
      lesson_hours: d.lesson_hours,
      topic: d.topic.trim().slice(0, 250),
      activities_summary: d.activities_summary.trim() || null,
      learning_media: null,
      reflection: d.reflection.trim() || null,
      follow_up: d.follow_up.trim() || null,
      attendance_snapshot: d.attendance_snapshot,
    }));
}
