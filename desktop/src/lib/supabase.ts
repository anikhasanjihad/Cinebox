import {createClient} from '@supabase/supabase-js';

// Same public (publishable) project the mobile app uses.
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://brggwbhrdxozibqesbpu.supabase.co';
export const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_miJxKvI3j4onueq7LX5R7g_bdrgDlFl';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce'},
});

export interface ServerRow {
  id: string;
  label: string;
  source_url: string;
  manifest_url: string | null;
  provider_value: string | null;
  logo_url?: string | null;
  position: number;
  hidden_providers?: string[] | null;
}
