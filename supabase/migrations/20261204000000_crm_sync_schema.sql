-- ==============================================================================
-- ASKARI TRAVELS & TOURS CRM - LIVE CROSS-BROWSER SUPABASE SYNC SCHEMA
-- Run this script in Supabase Dashboard -> SQL Editor
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.crm_records (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  PRIMARY KEY (collection, id)
);

CREATE INDEX IF NOT EXISTS idx_crm_records_collection ON public.crm_records(collection);
CREATE INDEX IF NOT EXISTS idx_crm_records_updated_at ON public.crm_records(updated_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.crm_records TO anon, authenticated;

ALTER TABLE public.crm_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS crm_records_rw_policy ON public.crm_records;
CREATE POLICY crm_records_rw_policy ON public.crm_records
  FOR ALL
  USING (true)
  WITH CHECK (true);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'crm_records'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.crm_records;
  END IF;
EXCEPTION
  WHEN OTHERS THEN NULL;
END $$;
