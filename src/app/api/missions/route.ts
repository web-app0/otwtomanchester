import { NextRequest, NextResponse } from 'next/server';
import { getEnvStatus, getSupabaseServerClient } from '@/lib/supabase';
import { getOrCreatePrimaryProfile } from '@/lib/profile-service';
import { Mission, MissionStatus, PaginatedResult } from '@/types/app';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest): Promise<NextResponse> {
  const env = getEnvStatus();
  if (!env.supabaseConfigured) {
    return NextResponse.json({ items: [], total: 0, limit: 10, offset: 0 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim().replace(/[%_,]/g, ' ');
    const status = searchParams.get('status') || 'all';
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10', 10) || 10));
    const offset = Math.max(0, parseInt(searchParams.get('offset') || '0', 10) || 0);

    const supabase = getSupabaseServerClient();
    const profile = await getOrCreatePrimaryProfile(supabase);

    let query = supabase
      .from('missions')
      .select('*', { count: 'exact' })
      .eq('profileid', profile.id)
      .order('createdat', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status !== 'all') {
      query = query.eq('status', status);
    }

    if (search) {
      query = query.or(
        'title.ilike.%' + search + '%,topic.ilike.%' + search + '%,aireason.ilike.%' + search + '%'
      );
    }

    const { data, count, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const result: PaginatedResult<Mission> = {
      items: (data || []) as Mission[],
      total: count || 0,
      limit,
      offset,
    };
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat daftar misi';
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
      id?: string;
      status?: MissionStatus;
      progresspct?: number;
    };

    if (!body.id) {
      return NextResponse.json({ error: 'ID misi wajib disertakan.' }, { status: 400 });
    }

    const updates: Record<string, unknown> = {};
    if (body.status && ['pending', 'inprogress', 'completed'].includes(body.status)) {
      updates.status = body.status;
      if (body.status === 'completed') {
        updates.progresspct = 100;
      }
    }
    if (typeof body.progresspct === 'number') {
      updates.progresspct = Math.max(0, Math.min(100, Math.round(body.progresspct)));
    }

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from('missions')
      .update(updates)
      .eq('id', body.id)
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ mission: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memperbarui misi';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
