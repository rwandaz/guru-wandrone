-- ============================================================================
-- MIGRATION 027: PORTAL PEMBELAJARAN TERPADU FASE 3
-- (JADWAL PELAJARAN, JURNAL MENGAJAR HARIAN, & CATATAN ANEKDOT SISWA)
-- Idempoten & additive: aman dijalankan ulang tanpa merusak tabel/alur existing.
-- ============================================================================

-- 1. Jadwal Pelajaran Mingguan
CREATE TABLE IF NOT EXISTS public.lesson_schedules (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id          UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_year_id   UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    class_group_id     UUID NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
    subject_id         UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
    day_of_week        SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 6), -- 1=Senin .. 6=Sabtu
    lesson_slot        SMALLINT NOT NULL CHECK (lesson_slot BETWEEN 1 AND 12),
    start_time         VARCHAR(10),
    end_time           VARCHAR(10),
    jp_count           SMALLINT NOT NULL DEFAULT 1 CHECK (jp_count BETWEEN 1 AND 8),
    notes              TEXT,
    created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (class_group_id, day_of_week, lesson_slot)
);

CREATE INDEX IF NOT EXISTS idx_lesson_schedules_lookup
    ON public.lesson_schedules (school_id, academic_year_id, class_group_id, day_of_week, lesson_slot);

-- 2. Jurnal Mengajar Harian
CREATE TABLE IF NOT EXISTS public.teaching_journals (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id          UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_year_id   UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    class_group_id     UUID NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
    subject_id         UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
    tp_id              UUID REFERENCES public.tujuan_pembelajaran(id) ON DELETE SET NULL,
    journal_date       DATE NOT NULL,
    lesson_hours       VARCHAR(30),
    topic              VARCHAR(250) NOT NULL,
    activities_summary TEXT,
    learning_media     TEXT,
    reflection         TEXT,
    follow_up          TEXT,
    attendance_snapshot JSONB,
    teacher_user_id    UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_teaching_journals_lookup
    ON public.teaching_journals (school_id, academic_year_id, class_group_id, journal_date DESC);

CREATE INDEX IF NOT EXISTS idx_teaching_journals_tp
    ON public.teaching_journals (tp_id);

-- 3. Catatan Perkembangan / Anekdot Siswa
CREATE TABLE IF NOT EXISTS public.student_anecdote_notes (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    school_id             UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
    academic_year_id      UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
    class_group_id        UUID NOT NULL REFERENCES public.class_groups(id) ON DELETE CASCADE,
    student_enrollment_id UUID NOT NULL REFERENCES public.student_enrollments(id) ON DELETE CASCADE,
    note_date             DATE NOT NULL,
    category              VARCHAR(30) NOT NULL DEFAULT 'SIKAP'
                          CHECK (category IN ('AKADEMIK', 'SIKAP', 'PRESTASI', 'PEMBINAAN', 'KESEHATAN', 'KOMUNIKASI_ORTU')),
    sentiment             VARCHAR(25) NOT NULL DEFAULT 'POSITIF'
                          CHECK (sentiment IN ('POSITIF', 'NETRAL', 'PERLU_PENDAMPINGAN')),
    content               TEXT NOT NULL,
    follow_up             TEXT,
    created_by_user_id    UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_anecdotes_lookup
    ON public.student_anecdote_notes (school_id, academic_year_id, class_group_id, note_date DESC);

CREATE INDEX IF NOT EXISTS idx_student_anecdotes_enr
    ON public.student_anecdote_notes (student_enrollment_id, note_date DESC);

-- 4. Aktifkan Row Level Security (RLS) Multi-Tenant
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'lesson_schedules',
        'teaching_journals',
        'student_anecdote_notes'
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

-- 5. Hak Akses API Supabase
GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.lesson_schedules,
    public.teaching_journals,
    public.student_anecdote_notes
TO authenticated;

GRANT ALL PRIVILEGES ON
    public.lesson_schedules,
    public.teaching_journals,
    public.student_anecdote_notes
TO service_role;

-- Segarkan schema cache PostgREST
NOTIFY pgrst, 'reload schema';
