import { NextRequest, NextResponse } from 'next/server';
import { getEnvStatus, getSupabaseServerClient } from '@/lib/supabase';
import { getOrCreatePrimaryProfile } from '@/lib/profile-service';
import { DashboardPayload, Mission } from '@/types/app';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse> {
  const env = getEnvStatus();
  if (!env.supabaseConfigured) {
    const unconfigured: DashboardPayload = {
      configured: false,
      missingEnv: env.missing,
      profile: null,
      activeMissions: [],
      stats: {
        totalVocabs: 0,
        masteredVocabs: 0,
        totalSessions: 0,
        completedMissions: 0,
      },
    };
    return NextResponse.json(unconfigured);
  }

  try {
    const supabase = getSupabaseServerClient();
    const profile = await getOrCreatePrimaryProfile(supabase);

    const [missionsRes, totalVocabRes, masteredVocabRes, totalSessionsRes, completedMissionsRes] =
      await Promise.all([
        supabase
          .from('missions')
          .select('*')
          .eq('profileid', profile.id)
          .in('status', ['inprogress', 'pending'])
          .order('createdat', { ascending: false })
          .limit(6),
        supabase
          .from('vocabularies')
          .select('id', { count: 'exact', head: true })
          .eq('profileid', profile.id),
        supabase
          .from('vocabularies')
          .select('id', { count: 'exact', head: true })
          .eq('profileid', profile.id)
          .eq('mastered', true),
        supabase
          .from('sessions')
          .select('id', { count: 'exact', head: true })
          .eq('profileid', profile.id),
        supabase
          .from('missions')
          .select('id', { count: 'exact', head: true })
          .eq('profileid', profile.id)
          .eq('status', 'completed'),
      ]);

    const payload: DashboardPayload = {
      configured: env.geminiConfigured,
      missingEnv: env.missing,
      profile,
      activeMissions: (missionsRes.data || []) as Mission[],
      stats: {
        totalVocabs: totalVocabRes.count || 0,
        masteredVocabs: masteredVocabRes.count || 0,
        totalSessions: totalSessionsRes.count || 0,
        completedMissions: completedMissionsRes.count || 0,
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat dashboard';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const env = getEnvStatus();
  if (!env.supabaseConfigured) {
    return NextResponse.json({ error: 'Supabase belum dikonfigurasi.' }, { status: 400 });
  }

  try {
    const body = (await req.json()) as {
      name?: string;
      resetAssessment?: boolean;
    };

    const supabase = getSupabaseServerClient();
    const profile = await getOrCreatePrimaryProfile(supabase);

    const updates: Record<string, unknown> = {
      updatedat: new Date().toISOString(),
    };

    if (typeof body.name === 'string') {
      const cleanName = body.name.trim().slice(0, 50);
      if (!cleanName) {
        return NextResponse.json({ error: 'Nama panggilan tidak boleh kosong.' }, { status: 400 });
      }
      updates.name = cleanName;
    }

    if (body.resetAssessment === true) {
      updates.assessmentdone = false;
      updates.level = 'A0';
      updates.focusnote =
        'Tes Suara Awal direset. Silakan lakukan tes suara ulang agar AI memetakan ulang level Anda.';
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', profile.id)
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ profile: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memperbarui profil';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
