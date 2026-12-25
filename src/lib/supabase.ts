import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Memeriksa kelengkapan environment variable yang dibutuhkan backend.
 */
export function getEnvStatus(): {
  supabaseConfigured: boolean;
  geminiConfigured: boolean;
  missing: string[];
} {
  const missing: string[] = [];
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (!supabaseUrl) missing.push('SUPABASE_URL');
  if (!supabaseKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!geminiKey) missing.push('GEMINI_API_KEY');

  return {
    supabaseConfigured: Boolean(supabaseUrl && supabaseKey),
    geminiConfigured: Boolean(geminiKey),
    missing,
  };
}

/**
 * Membuat Supabase client sisi server agar kredensial tidak bocor ke browser.
 */
export function getSupabaseServerClient(): SupabaseClient {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Konfigurasi Supabase belum lengkap (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).');
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
