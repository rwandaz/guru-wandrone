-- 028_portal_complete_admin.sql
-- Additive, idempotent migration for complete Guru Kelas SD administration:
-- 1. schools.school_days_per_week (persistent 5 vs 6 school days across devices)
-- 2. tujuan_pembelajaran.custom_rubric_json (editable custom 4-level KKTP rubric)
-- 3. lesson_schedules.slot_kind (PELAJARAN / UPACARA / ISTIRAHAT / PEMBIASAAN / KOKURIKULER)
-- 4. classroom_admin_records (struktur kelas, jadwal piket, denah duduk, inventaris, penghubung ortu)
-- 5. remedial_enrichment_records (program remedial & pengayaan per siswa/mapel)

BEGIN;

-- 1. Persistent 5/6 school days per school
ALTER TABLE public.schools
  ADD COLUMN IF NOT EXISTS school_days_per_week smallint NOT NULL DEFAULT 5;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'schools_school_days_per_week_check'
  ) THEN
    ALTER TABLE public.schools
      ADD CONSTRAINT schools_school_days_per_week_check
      CHECK (school_days_per_week IN (5, 6));
  END IF;
END $$;

-- 2. Editable custom KKTP rubric per TP
ALTER TABLE public.tujuan_pembelajaran
  ADD COLUMN IF NOT EXISTS custom_rubric_json jsonb;

-- 3. Non-lesson slot kinds in weekly schedule
ALTER TABLE public.lesson_schedules
  ADD COLUMN IF NOT EXISTS slot_kind text NOT NULL DEFAULT 'PELAJARAN';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'lesson_schedules_slot_kind_check'
  ) THEN
    ALTER TABLE public.lesson_schedules
      ADD CONSTRAINT lesson_schedules_slot_kind_check
      CHECK (slot_kind IN ('PELAJARAN', 'UPACARA', 'ISTIRAHAT', 'PEMBIASAAN', 'KOKURIKULER'));
  END IF;
END $$;

-- 4. Classroom administration records (struktur, piket, denah, inventaris, penghubung ortu)
CREATE TABLE IF NOT EXISTS public.classroom_admin_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  class_group_id uuid NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
  record_type text NOT NULL CHECK (record_type IN ('STRUKTUR', 'PIKET', 'DENAH', 'INVENTARIS', 'ORANG_TUA')),
  payload_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, academic_year_id, class_group_id, record_type)
);

CREATE INDEX IF NOT EXISTS idx_classroom_admin_lookup
  ON public.classroom_admin_records (school_id, academic_year_id, class_group_id, record_type);

ALTER TABLE public.classroom_admin_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS classroom_admin_school_access ON public.classroom_admin_records;
CREATE POLICY classroom_admin_school_access
  ON public.classroom_admin_records
  FOR ALL
  TO authenticated
  USING (private.user_has_school_access(school_id))
  WITH CHECK (private.user_has_school_access(school_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.classroom_admin_records TO authenticated;

-- 5. Remedial & enrichment follow-up records
CREATE TABLE IF NOT EXISTS public.remedial_enrichment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  class_group_id uuid NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  student_enrollment_id uuid NOT NULL REFERENCES public.student_enrollments(id) ON DELETE CASCADE,
  program_type text NOT NULL CHECK (program_type IN ('REMEDIAL', 'PENGAYAAN')),
  original_score numeric(5,2),
  follow_up_score numeric(5,2),
  activity_note text,
  activity_date date,
  updated_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, academic_year_id, subject_id, student_enrollment_id)
);

CREATE INDEX IF NOT EXISTS idx_remedial_enrichment_lookup
  ON public.remedial_enrichment_records (school_id, academic_year_id, class_group_id, subject_id);

ALTER TABLE public.remedial_enrichment_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS remedial_enrichment_school_access ON public.remedial_enrichment_records;
CREATE POLICY remedial_enrichment_school_access
  ON public.remedial_enrichment_records
  FOR ALL
  TO authenticated
  USING (private.user_has_school_access(school_id))
  WITH CHECK (private.user_has_school_access(school_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.remedial_enrichment_records TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
