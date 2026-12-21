-- StudyMind AI — Supabase Postgres Schema & Storage Setup
-- Run this entire script once in the Supabase Dashboard -> SQL Editor.
-- Auth stays in Firebase Auth; FastAPI verifies Firebase ID tokens and accesses
-- Supabase strictly server-side using SUPABASE_SERVICE_ROLE_KEY.
-- Row Level Security (RLS) is enabled on every table with no anon/public policies
-- so clients cannot bypass FastAPI.

-- Helper trigger to keep updated_at fresh
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Macro-style table creation for each StudyMind AI collection
DO $$
DECLARE
  tbl TEXT;
  all_tables TEXT[] := ARRAY[
    'users',
    'subjects',
    'topics',
    'syllabuses',
    'semester_plans',
    'study_sessions',
    'notes',
    'study_rooms',
    'room_members',
    'room_goals',
    'concept_maps',
    'coding_challenges',
    'coding_submissions',
    'learning_resources',
    'portfolios',
    'certificates',
    'question_papers',
    'question_analysis',
    'study_partner_profiles',
    'study_matches',
    'academic_reports',
    'ai_conversations',
    'ai_messages',
    'ai_guardrail_logs',
    'learning_profiles',
    'notifications',
    'background_jobs'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_tables LOOP
    EXECUTE format(
      $sql$
      CREATE TABLE IF NOT EXISTS public.%I (
        id TEXT PRIMARY KEY,
        owner_id TEXT,
        data JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS %I ON public.%I (owner_id);
      CREATE INDEX IF NOT EXISTS %I ON public.%I (created_at DESC);
      CREATE INDEX IF NOT EXISTS %I ON public.%I USING GIN (data);
      ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;
      DROP TRIGGER IF EXISTS %I ON public.%I;
      CREATE TRIGGER %I
        BEFORE UPDATE ON public.%I
        FOR EACH ROW EXECUTE FUNCTION set_updated_at();
      $sql$,
      tbl,
      'idx_' || tbl || '_owner_id', tbl,
      'idx_' || tbl || '_created_at', tbl,
      'idx_' || tbl || '_data_gin', tbl,
      tbl,
      'trg_' || tbl || '_updated_at', tbl,
      'trg_' || tbl || '_updated_at', tbl
    );
  END LOOP;
END $$;

-- Helpful targeted JSONB expression indexes for high-frequency queries
CREATE INDEX IF NOT EXISTS idx_semester_plans_current
  ON public.semester_plans (owner_id, ((data->>'is_current')::boolean), ((data->>'version')::int) DESC);

CREATE INDEX IF NOT EXISTS idx_study_sessions_plan_date
  ON public.study_sessions (owner_id, (data->>'plan_id'), (data->>'scheduled_date'));

CREATE INDEX IF NOT EXISTS idx_study_rooms_invite_code
  ON public.study_rooms ((data->>'invite_code'));

CREATE INDEX IF NOT EXISTS idx_room_members_room_user
  ON public.room_members ((data->>'room_id'), (data->>'user_id'));

CREATE INDEX IF NOT EXISTS idx_room_goals_room_id
  ON public.room_goals ((data->>'room_id'), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_question_analysis_paper
  ON public.question_analysis (owner_id, (data->>'paper_id'), created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conv
  ON public.ai_messages (owner_id, (data->>'conversation_id'), created_at ASC);

CREATE INDEX IF NOT EXISTS idx_partner_profiles_active
  ON public.study_partner_profiles (((data->>'active')::boolean));

CREATE INDEX IF NOT EXISTS idx_background_jobs_status
  ON public.background_jobs ((data->>'status'), created_at ASC);

-- Private Storage bucket for PDFs, syllabus files, question papers, and certificates
INSERT INTO storage.buckets (id, name, public)
VALUES ('studymind-files', 'studymind-files', false)
ON CONFLICT (id) DO NOTHING;

-- Explicit server-side grants for the Supabase service_role (used strictly by FastAPI)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
