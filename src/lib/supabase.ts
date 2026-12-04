import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const CRM_SYNC_SQL = `CREATE TABLE IF NOT EXISTS public.crm_records (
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
END $$;`;

export type SupabaseCredentialSource = 'env' | 'local' | 'none';

function isValidSupabasePair(url: string, anonKey: string): boolean {
  return Boolean(
    url &&
    anonKey &&
    !url.includes('your-project.supabase.co') &&
    !anonKey.includes('your-anon-public-key') &&
    url.startsWith('https://')
  );
}

// Retrieve credentials from environment or runtime settings
export function getSupabaseCredentials(): {
  url: string;
  anonKey: string;
  isConfigured: boolean;
  source: SupabaseCredentialSource;
} {
  const envUrl = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || '').trim();
  const envKey = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '').trim();

  const localUrl = typeof window !== 'undefined' ? (localStorage.getItem('vcp_supabase_url') || '').trim() : '';
  const localKey = typeof window !== 'undefined' ? (localStorage.getItem('vcp_supabase_key') || '').trim() : '';

  const localValid = isValidSupabasePair(localUrl, localKey);
  const envValid = isValidSupabasePair(envUrl, envKey);

  if (localValid) {
    return {
      url: localUrl,
      anonKey: localKey,
      isConfigured: true,
      source: envValid && localUrl === envUrl && localKey === envKey ? 'env' : 'local',
    };
  }

  if (envValid) {
    return {
      url: envUrl,
      anonKey: envKey,
      isConfigured: true,
      source: 'env',
    };
  }

  return {
    url: localUrl || envUrl,
    anonKey: localKey || envKey,
    isConfigured: false,
    source: 'none',
  };
}

let cachedClient: SupabaseClient | null = null;
let lastUrl = '';
let lastKey = '';

export function saveSupabaseCredentials(url: string, anonKey: string): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('vcp_supabase_url', url.trim());
    localStorage.setItem('vcp_supabase_key', anonKey.trim());
  }
  cachedClient = null;
  lastUrl = '';
  lastKey = '';
}

export function clearSupabaseCredentials(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('vcp_supabase_url');
    localStorage.removeItem('vcp_supabase_key');
  }
  cachedClient = null;
  lastUrl = '';
  lastKey = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const { url, anonKey, isConfigured } = getSupabaseCredentials();

  if (!isConfigured) {
    return null;
  }

  if (cachedClient && lastUrl === url && lastKey === anonKey) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    lastUrl = url;
    lastKey = anonKey;
    return cachedClient;
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    return null;
  }
}

export interface SupabaseTestResult {
  success: boolean;
  tableReady: boolean;
  error?: string;
}

export async function testSupabaseConnection(url: string, key: string): Promise<SupabaseTestResult> {
  const cleanUrl = url.trim();
  const cleanKey = key.trim();

  if (!cleanUrl.startsWith('https://')) {
    return {
      success: false,
      tableReady: false,
      error: 'Supabase Project URL must start with https://',
    };
  }

  if (!cleanKey) {
    return {
      success: false,
      tableReady: false,
      error: 'Please enter your Supabase Public Anon Key.',
    };
  }

  try {
    const tempClient = createClient(cleanUrl, cleanKey);
    const { error } = await tempClient
      .from('crm_records')
      .select('id', { count: 'exact', head: true });

    if (!error) {
      return { success: true, tableReady: true };
    }

    const msg = error.message || '';
    const code = error.code || '';

    if (
      msg.toLowerCase().includes('fetch') ||
      msg.toLowerCase().includes('network')
    ) {
      return {
        success: false,
        tableReady: false,
        error: 'Network error or invalid Supabase URL.',
      };
    }

    if (
      msg.toLowerCase().includes('invalid api key') ||
      msg.toLowerCase().includes('jwt') ||
      code === 'PGRST301'
    ) {
      return {
        success: false,
        tableReady: false,
        error: 'Invalid Supabase Public Anon Key.',
      };
    }

    if (
      code === '42P01' ||
      code === 'PGRST205' ||
      msg.includes('Could not find the table') ||
      msg.includes('does not exist')
    ) {
      return {
        success: true,
        tableReady: false,
        error:
          'Supabase connected, but the "crm_records" table does not exist yet. Copy and run the SQL Setup Script in your Supabase SQL Editor, then click Sync Now.',
      };
    }

    if (
      code === '42501' ||
      msg.toLowerCase().includes('permission denied') ||
      msg.toLowerCase().includes('row-level security')
    ) {
      return {
        success: true,
        tableReady: false,
        error:
          'Supabase connected, but table permissions/RLS blocked access to "crm_records". Run the SQL Setup Script in Supabase SQL Editor.',
      };
    }

    return {
      success: false,
      tableReady: false,
      error: msg || 'Unable to verify Supabase crm_records table.',
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown connection error';
    return { success: false, tableReady: false, error: message };
  }
}
