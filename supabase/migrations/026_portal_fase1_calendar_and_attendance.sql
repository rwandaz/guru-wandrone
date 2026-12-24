-- ============================================================================
-- MIGRATION 026: PORTAL PEMBELAJARAN TERPADU FASE 1
-- (KALENDER PENDIDIKAN, ABSENSI HARIAN, & EKSTENSI KOLOM ATP PADA TP)
-- Idempoten & additive: aman dijalankan ulang tanpa merusak tabel/alur existing.
-- ============================================================================

-- 1. Ekstensi kolom opsional ATP pada public.tujuan_pembelajaran
ALTER TABLE public.tujuan_pembelajaran
    ADD COLUMN IF NOT EXISTS atp_order INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS material_scope TEXT,
    ADD COLUMN IF NOT EXISTS jp_allocation SMALLINT,
    ADD COLUMN IF NOT EXISTS planned_month SMALLINT,
    ADD COLUMN IF NOT EXISTS planned_week SMALLINT,
    ADD COLUMN IF NOT EXISTS taxonomy_level VARCHAR(40),
    ADD COLUMN IF NOT EXISTS kktp_criteria TEXT,
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'PLANNED';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'tujuan_pembelajaran_jp_allocation_check'
          AND conrelid = 'public.tujuan_pembelajaran'::regclass
    ) THEN
        ALTER TABLE public.tujuan_pembelajaran
            ADD CONSTRAINT tujuan_pembelajaran_jp_allocation_check
            CHECK (jp_allocation IS NULL OR jp_allocation BETWEEN 1 AND 200);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'tujuan_pembelajaran_planned_month_check'
          AND conrelid = 'public.tujuan_pembelajaran'::regclass
    ) THEN
        ALTER TABLE public.tujuan_pembelajaran
            ADD CONSTRAINT tujuan_pembelajaran_planned_month_check
            CHECK (planned_month IS NULL OR planned_month BETWEEN 1 AND 12);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'tujuan_pembelajaran_planned_week_check'
          AND conrelid = 'public.tujuan_pembelajaran'::regclass
    ) THEN
        ALTER TABLE public.tujuan_pembelajaran
            ADD CONSTRAINT tujuan_pembelajaran_planned_week_check
            CHECK (planned_week IS NULL OR planned_week BETWEEN 1 AND 6);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'tujuan_pembelajaran_status_check'
          AND conrelid = 'public.tujuan_pembelajaran'::regclass
    ) THEN
        ALTER TABLE public.tujuan_pembelajaran
            ADD CONSTRAINT tujuan_pembelajaran_status_check
            CHECK (status IN ('PLANNED', 'IN_PROGRESS', 'COMPLETED'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_tp_atp_order
    ON public.tujuan_pembelajaran (school_id, academic_year_id, subject_id, grade_level_id, atp_order);

-- 2. Tabel Kalender Pendidikan Sekolah per Tahun Ajaran / Semester
CREATE TABLE IF NOT EXISTS public.academic_calendar_events (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id          UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_year_id   UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    event_date         DATE NOT NULL,
    end_date           DATE,
    title              VARCHAR(160) NOT NULL,
    event_type         VARCHAR(30) NOT NULL DEFAULT 'KEGIATAN_SEKOLAH'
                       CHECK (event_type IN (
                           'LIBUR_NASIONAL',
                           'LIBUR_SEMESTER',
                           'CUTI_BERSAMA',
                           'UJIAN_ASESMEN',
                           'PEMBAGIAN_RAPOR',
                           'KEGIATAN_SEKOLAH',
                           'HARI_EFEKTIF_KHUSUS'
                       )),
    is_effective_day   BOOLEAN NOT NULL DEFAULT TRUE,
    notes              TEXT,
    created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_date IS NULL OR end_date >= event_date),
    UNIQUE (school_id, academic_year_id, event_date, title)
);

CREATE INDEX IF NOT EXISTS idx_cal_events_lookup
    ON public.academic_calendar_events (school_id, academic_year_id, event_date);

CREATE INDEX IF NOT EXISTS idx_cal_events_type
    ON public.academic_calendar_events (school_id, academic_year_id, event_type);

-- 3. Tabel Absensi Harian Siswa (H/S/I/A/T)
CREATE TABLE IF NOT EXISTS public.daily_attendance_entries (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id             UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_year_id      UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    class_group_id        UUID NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
    student_enrollment_id UUID NOT NULL REFERENCES public.student_enrollments(id) ON DELETE CASCADE,
    attendance_date       DATE NOT NULL,
    status                VARCHAR(5) NOT NULL DEFAULT 'H'
                          CHECK (status IN ('H', 'S', 'I', 'A', 'T')),
    note                  TEXT,
    recorded_by_user_id   UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_enrollment_id, attendance_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_att_class_date
    ON public.daily_attendance_entries (school_id, academic_year_id, class_group_id, attendance_date);

CREATE INDEX IF NOT EXISTS idx_daily_att_enr_date
    ON public.daily_attendance_entries (student_enrollment_id, attendance_date);

-- 4. Row Level Security (RLS) Multi-Tenant & Hak Akses API Supabase
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'academic_calendar_events',
        'daily_attendance_entries'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_select ON public.%I', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_insert ON public.%I', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_update ON public.%I', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_delete ON public.%I', tbl);

        EXECUTE format(
            'CREATE POLICY tenant_select ON public.%I FOR SELECT TO authenticated USING (private.user_has_school_access(school_id))',
            tbl
        );
        EXECUTE format(
            'CREATE POLICY tenant_insert ON public.%I FOR INSERT TO authenticated WITH CHECK (private.user_has_school_access(school_id))',
            tbl
        );
        EXECUTE format(
            'CREATE POLICY tenant_update ON public.%I FOR UPDATE TO authenticated USING (private.user_has_school_access(school_id)) WITH CHECK (private.user_has_school_access(school_id))',
            tbl
        );
        EXECUTE format(
            'CREATE POLICY tenant_delete ON public.%I FOR DELETE TO authenticated USING (private.user_has_school_access(school_id))',
            tbl
        );
    END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.academic_calendar_events,
    public.daily_attendance_entries
TO authenticated;

GRANT ALL PRIVILEGES ON
    public.academic_calendar_events,
    public.daily_attendance_entries
TO service_role;

-- 5. Trigger updated_at, Isolasi Tenant, & Gembok Semester Terkunci
CREATE OR REPLACE FUNCTION private.touch_portal_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_cal_events_updated_at ON public.academic_calendar_events;
CREATE TRIGGER trg_touch_cal_events_updated_at
    BEFORE UPDATE ON public.academic_calendar_events
    FOR EACH ROW EXECUTE FUNCTION private.touch_portal_updated_at();

DROP TRIGGER IF EXISTS trg_touch_daily_att_updated_at ON public.daily_attendance_entries;
CREATE TRIGGER trg_touch_daily_att_updated_at
    BEFORE UPDATE ON public.daily_attendance_entries
    FOR EACH ROW EXECUTE FUNCTION private.touch_portal_updated_at();

CREATE OR REPLACE FUNCTION private.enforce_portal_fase1_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    jwt_role TEXT := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
BEGIN
    IF jwt_role = 'service_role' OR (jwt_role = '' AND current_user NOT IN ('authenticated', 'anon')) THEN
        RETURN NEW;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.academic_years ay
        WHERE ay.id = NEW.academic_year_id
          AND ay.school_id = NEW.school_id
    ) THEN
        RAISE EXCEPTION 'Pelanggaran isolasi tenant: academic_year_id bukan milik sekolah ini.';
    END IF;

    IF TG_TABLE_NAME = 'daily_attendance_entries' THEN
        IF NOT EXISTS (
            SELECT 1
            FROM public.class_groups cg
            WHERE cg.id = NEW.class_group_id
              AND cg.school_id = NEW.school_id
              AND cg.academic_year_id = NEW.academic_year_id
        ) THEN
            RAISE EXCEPTION 'Pelanggaran isolasi tenant: class_group_id bukan milik sekolah atau tahun ajaran ini.';
        END IF;

        IF NOT EXISTS (
            SELECT 1
            FROM public.student_enrollments se
            WHERE se.id = NEW.student_enrollment_id
              AND se.school_id = NEW.school_id
              AND se.academic_year_id = NEW.academic_year_id
              AND se.class_group_id = NEW.class_group_id
        ) THEN
            RAISE EXCEPTION 'Pelanggaran isolasi tenant: student_enrollment_id tidak sesuai dengan sekolah, tahun ajaran, atau kelas ini.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_cal_events_ownership ON public.academic_calendar_events;
CREATE TRIGGER trg_enforce_cal_events_ownership
    BEFORE INSERT OR UPDATE ON public.academic_calendar_events
    FOR EACH ROW EXECUTE FUNCTION private.enforce_portal_fase1_ownership();

DROP TRIGGER IF EXISTS trg_enforce_daily_att_ownership ON public.daily_attendance_entries;
CREATE TRIGGER trg_enforce_daily_att_ownership
    BEFORE INSERT OR UPDATE ON public.daily_attendance_entries
    FOR EACH ROW EXECUTE FUNCTION private.enforce_portal_fase1_ownership();

CREATE OR REPLACE FUNCTION private.enforce_portal_fase1_unlocked()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    jwt_role  TEXT := COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), '');
    v_year_id UUID;
    v_locked  BOOLEAN := FALSE;
    v_label   TEXT;
    v_sem     SMALLINT;
BEGIN
    IF jwt_role = 'service_role' OR (jwt_role = '' AND current_user NOT IN ('authenticated', 'anon')) THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    v_year_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.academic_year_id ELSE NEW.academic_year_id END;

    IF v_year_id IS NOT NULL THEN
        SELECT is_final_locked, year_label, semester
        INTO v_locked, v_label, v_sem
        FROM public.academic_years
        WHERE id = v_year_id;

        IF COALESCE(v_locked, FALSE) THEN
            RAISE EXCEPTION 'Tahun Ajaran % Semester % berstatus TERKUNCI. Buka kunci nilai di menu Tahun Ajaran terlebih dahulu.',
                COALESCE(v_label, '-'), COALESCE(v_sem::TEXT, '-');
        END IF;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_semester_lock ON public.academic_calendar_events;
CREATE TRIGGER trg_enforce_semester_lock
    BEFORE INSERT OR UPDATE OR DELETE ON public.academic_calendar_events
    FOR EACH ROW EXECUTE FUNCTION private.enforce_portal_fase1_unlocked();

DROP TRIGGER IF EXISTS trg_enforce_semester_lock ON public.daily_attendance_entries;
CREATE TRIGGER trg_enforce_semester_lock
    BEFORE INSERT OR UPDATE OR DELETE ON public.daily_attendance_entries
    FOR EACH ROW EXECUTE FUNCTION private.enforce_portal_fase1_unlocked();

-- 6. Fungsi Helper Agregasi Absensi Harian -> student_attendance (E-Rapor)
CREATE OR REPLACE FUNCTION public.sync_daily_attendance_to_student_attendance(
    p_academic_year_id UUID,
    p_class_group_id UUID,
    p_period_type VARCHAR DEFAULT 'AKHIR_SEMESTER'
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_school_id UUID;
    v_locked    BOOLEAN := FALSE;
    v_label     TEXT;
    v_sem       SMALLINT;
    v_count     INTEGER := 0;
BEGIN
    IF p_period_type NOT IN ('TENGAH_SEMESTER', 'AKHIR_SEMESTER') THEN
        RAISE EXCEPTION 'Tipe periode absensi tidak valid: %', p_period_type;
    END IF;

    SELECT ay.school_id, ay.is_final_locked, ay.year_label, ay.semester
    INTO v_school_id, v_locked, v_label, v_sem
    FROM public.academic_years ay
    WHERE ay.id = p_academic_year_id;

    IF v_school_id IS NULL OR NOT private.user_has_school_access(v_school_id) THEN
        RAISE EXCEPTION 'Tahun ajaran tidak ditemukan atau tidak memiliki akses.';
    END IF;

    IF COALESCE(v_locked, FALSE) THEN
        RAISE EXCEPTION 'Tahun Ajaran % Semester % berstatus TERKUNCI. Buka kunci nilai di menu Tahun Ajaran terlebih dahulu.',
            COALESCE(v_label, '-'), COALESCE(v_sem::TEXT, '-');
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.class_groups cg
        WHERE cg.id = p_class_group_id
          AND cg.school_id = v_school_id
          AND cg.academic_year_id = p_academic_year_id
    ) THEN
        RAISE EXCEPTION 'Rombel / kelas tidak ditemukan pada tahun ajaran ini.';
    END IF;

    INSERT INTO public.student_attendance (
        school_id,
        student_enrollment_id,
        period_type,
        sick_days,
        permission_days,
        absent_days,
        updated_at
    )
    SELECT
        v_school_id,
        dae.student_enrollment_id,
        p_period_type,
        COUNT(*) FILTER (WHERE dae.status = 'S')::SMALLINT AS sick_days,
        COUNT(*) FILTER (WHERE dae.status = 'I')::SMALLINT AS permission_days,
        COUNT(*) FILTER (WHERE dae.status = 'A')::SMALLINT AS absent_days,
        NOW()
    FROM public.daily_attendance_entries dae
    WHERE dae.school_id = v_school_id
      AND dae.academic_year_id = p_academic_year_id
      AND dae.class_group_id = p_class_group_id
    GROUP BY dae.student_enrollment_id
    ON CONFLICT (student_enrollment_id, period_type) DO UPDATE
    SET sick_days       = EXCLUDED.sick_days,
        permission_days = EXCLUDED.permission_days,
        absent_days     = EXCLUDED.absent_days,
        updated_at      = NOW();

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_daily_attendance_to_student_attendance(UUID, UUID, VARCHAR) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_daily_attendance_to_student_attendance(UUID, UUID, VARCHAR) TO authenticated, service_role;

-- Segarkan schema cache PostgREST agar tabel & fungsi baru langsung terbaca API
NOTIFY pgrst, 'reload schema';
