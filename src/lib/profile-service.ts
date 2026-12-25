import { SupabaseClient } from '@supabase/supabase-js';
import { generateNextSequentialCode, getJakartaDateString } from './id-generator';
import { Profile } from '@/types/app';

const DEFAULT_PROFILE_KEY = 'personal-primary';

export function clampScore(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

/**
 * Mengambil profil pribadi utama atau membuatkan profil baru jika belum ada.
 */
export async function getOrCreatePrimaryProfile(supabase: SupabaseClient): Promise<Profile> {
  const { data: existing, error: fetchError } = await supabase
    .from('profiles')
    .select('*')
    .eq('profilekey', DEFAULT_PROFILE_KEY)
    .maybeSingle();

  if (fetchError) {
    throw new Error('Gagal membaca profil di Supabase: ' + fetchError.message);
  }

  if (existing) {
    return existing as Profile;
  }

  const code = await generateNextSequentialCode(supabase, 'profiles', 'OTW');
  const { data: created, error: insertError } = await supabase
    .from('profiles')
    .insert({
      code,
      profilekey: DEFAULT_PROFILE_KEY,
      name: 'Learner',
      level: 'A0',
      assessmentdone: false,
      vocabscore: 0,
      pronunciationscore: 0,
      listeningscore: 0,
      fluencyscore: 0,
      focusnote:
        'Belum melakukan Tes Suara Awal. Tekan Mulai Tes Suara agar AI memetakan pemahaman Anda dari nol.',
      streakdays: 0,
      lastactivedate: null,
    })
    .select('*')
    .single();

  if (insertError || !created) {
    throw new Error('Gagal membuat profil baru: ' + (insertError?.message || 'Unknown error'));
  }

  return created as Profile;
}

/**
 * Menghitung streak harian berdasarkan tanggal Jakarta terakhir aktif.
 */
export function computeNextStreak(profile: Profile): {
  streakdays: number;
  lastactivedate: string;
} {
  const today = getJakartaDateString();
  if (!profile.lastactivedate) {
    return { streakdays: 1, lastactivedate: today };
  }

  if (profile.lastactivedate === today) {
    return { streakdays: Math.max(1, profile.streakdays), lastactivedate: today };
  }

  const prevMs = Date.parse(profile.lastactivedate + 'T00:00:00Z');
  const todayMs = Date.parse(today + 'T00:00:00Z');
  const diffDays = Math.round((todayMs - prevMs) / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    return { streakdays: profile.streakdays + 1, lastactivedate: today };
  }

  return { streakdays: 1, lastactivedate: today };
}
