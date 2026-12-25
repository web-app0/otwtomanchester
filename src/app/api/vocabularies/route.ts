import { NextRequest, NextResponse } from 'next/server';
import { getEnvStatus, getSupabaseServerClient } from '@/lib/supabase';
import { getOrCreatePrimaryProfile } from '@/lib/profile-service';
import { PaginatedResult, VocabularyItem } from '@/types/app';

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
      .from('vocabularies')
      .select('*', { count: 'exact' })
      .eq('profileid', profile.id)
      .order('createdat', { ascending: false })
      .range(offset, offset + limit - 1);

    if (status === 'mastered') {
      query = query.eq('mastered', true);
    } else if (status === 'learning') {
      query = query.eq('mastered', false);
    }

    if (search) {
      query = query.or(
        'word.ilike.%' + search + '%,meaning.ilike.%' + search + '%,mistakenote.ilike.%' + search + '%'
      );
    }

    const { data, count, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const result: PaginatedResult<VocabularyItem> = {
      items: (data || []) as VocabularyItem[],
      total: count || 0,
      limit,
      offset,
    };
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memuat kosakata';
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
      mastered?: boolean;
    };

    if (!body.id || typeof body.mastered !== 'boolean') {
      return NextResponse.json({ error: 'Parameter id dan mastered wajib diisi.' }, { status: 400 });
    }

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from('vocabularies')
      .update({ mastered: body.mastered })
      .eq('id', body.id)
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ item: data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal mengubah status kosakata';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
