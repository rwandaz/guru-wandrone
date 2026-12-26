-- 030_atp_one_to_many_and_source_tag.sql
-- Additive, idempotent migration enabling:
--   1. One-to-many relation: 1 TP (tujuan_pembelajaran) -> N ATP (alur_tujuan_pembelajaran)
--   2. Human-readable atp_code (e.g. ATP.PPKN.5.1.a)
--   3. Honest source_type tag ('pedoman' | 'developer' | 'manual')

BEGIN;

-- Drop 1-to-1 UNIQUE constraint on (school_id, academic_year_id, tp_id)
ALTER TABLE public.alur_tujuan_pembelajaran
  DROP CONSTRAINT IF EXISTS alur_tujuan_pembelajaran_school_id_academic_year_id_tp_id_key;

ALTER TABLE public.alur_tujuan_pembelajaran
  ADD COLUMN IF NOT EXISTS atp_code text;

ALTER TABLE public.alur_tujuan_pembelajaran
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'pedoman';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'alur_tujuan_pembelajaran_source_type_check'
  ) THEN
    ALTER TABLE public.alur_tujuan_pembelajaran
      ADD CONSTRAINT alur_tujuan_pembelajaran_source_type_check
      CHECK (source_type IN ('pedoman', 'developer', 'manual'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_atp_school_year_tp
  ON public.alur_tujuan_pembelajaran (school_id, academic_year_id, tp_id, atp_order);

COMMIT;
