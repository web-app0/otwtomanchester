import { NextRequest, NextResponse } from 'next/server';
import { getEnvStatus, getSupabaseServerClient } from '@/lib/supabase';
import { getOrCreatePrimaryProfile } from '@/lib/profile-service';
import { PaginatedResult, VoiceMessage, VoiceSession } from '@/types/app';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const env = getEnvStatus();
  if (!env.supabaseConfigured) {
    return NextResponse.json({ items: [], total: 0, limit: 10, offset: 0 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('sessionId');

    const supabase = getSupabaseServerClient();

    if (sessionId) {
      const { data: messages, error } = await supabase
        .from('messages')
        .select('*')
        .eq('sessionid', sessionId)
        .order('createdat', { ascending: true });

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ messages: (messages || []) as VoiceMessage[] });
    }

    const search = (searchParams.get('search') || '').trim().replace(/[%_,]/g, ' ');
    const mode = searchParams.get('mode') || 'all';
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10) || 0);

    const profile = await getOrCreatePrimaryProfile(supabase);

    let query = supabase
      .from('sessions')
      .select('*', { count: 'exact' })
      .eq('profileid', profile.id)
      .order('createdat', { ascending: false })
      .range(offset, offset + limit - 1);

    if (mode !== 'all') {
      query = query.eq('mode', mode);
    }

    if (search) {
      query = query.or('code.ilike.%' + search + '%,summary.ilike.%' + search + '%');
    }

    const { data, count, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const result: PaginatedResult<VoiceSession> = {
      items: (data || []) as VoiceSession[],
      total: count || 0,
      limit,
      offset,
    };
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat riwayat sesi';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
