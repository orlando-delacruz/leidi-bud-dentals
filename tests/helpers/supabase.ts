import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { loadEnv } from 'vite';

const env = loadEnv('test', process.cwd(), '');
const url = env.PUBLIC_SUPABASE_URL;
const publishableKey = env.PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secretKey = env.SUPABASE_SECRET_KEY;

export const hasSupabaseEnv = Boolean(url && publishableKey && secretKey);

export function createAnonClient(): SupabaseClient {
  if (!url || !publishableKey) throw new Error('Supabase test environment is missing.');

  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function createAdminClient(): SupabaseClient {
  if (!url || !secretKey) throw new Error('Supabase test environment is missing.');

  return createClient(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}
