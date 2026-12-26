-- 029_separate_atp_table.sql
-- Additive, idempotent migration separating ATP from TP into a dedicated 3-tier schema:
--   CP (capaian_pembelajaran) -> TP (tujuan_pembelajaran) -> ATP (alur_tujuan_pembelajaran)
--
-- Notes:
-- - Old raw ATP columns on tujuan_pembelajaran are NOT copied into this table (clean start).
-- - Existing columns on tujuan_pembelajaran are NOT dropped (zero breaking changes).
-- - Deleting an ATP row NEVER deletes its parent TP row.

BEGIN;

CREATE TABLE IF NOT EXISTS public.alur_tujuan_pembelajaran (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  grade_level_id integer NOT NULL REFERENCES public.grade_levels(id) ON DELETE RESTRICT,
  tp_id uuid NOT NULL REFERENCES public.tujuan_pembelajaran(id) ON DELETE CASCADE,
  target_semester smallint NOT NULL DEFAULT 1 CHECK (target_semester IN (1, 2)),
  atp_order integer NOT NULL DEFAULT 0 CHECK (atp_order >= 0),
  material_scope text,
  jp_allocation integer CHECK (jp_allocation IS NULL OR (jp_allocation >= 1 AND jp_allocation <= 200)),
  planned_month smallint CHECK (planned_month IS NULL OR (planned_month >= 1 AND planned_month <= 12)),
  planned_week smallint CHECK (planned_week IS NULL OR (planned_week >= 1 AND planned_week <= 6)),
  taxonomy_level text,
  kktp_criteria text,
  custom_rubric_json jsonb,
  status text NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, academic_year_id, tp_id)
);

CREATE INDEX IF NOT EXISTS idx_atp_lookup
  ON public.alur_tujuan_pembelajaran (school_id, academic_year_id, subject_id, grade_level_id, target_semester, atp_order);

CREATE INDEX IF NOT EXISTS idx_atp_tp_id
  ON public.alur_tujuan_pembelajaran (tp_id);

ALTER TABLE public.alur_tujuan_pembelajaran ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS alur_tujuan_pembelajaran_school_access ON public.alur_tujuan_pembelajaran;
CREATE POLICY alur_tujuan_pembelajaran_school_access
  ON public.alur_tujuan_pembelajaran
  FOR ALL
  TO authenticated
  USING (private.user_has_school_access(school_id))
  WITH CHECK (private.user_has_school_access(school_id));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.alur_tujuan_pembelajaran TO authenticated;

COMMIT;
