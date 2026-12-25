import { SupabaseClient } from '@supabase/supabase-js';

export type CodeTable = 'profiles' | 'missions' | 'sessions' | 'vocabularies';

/**
 * Menghasilkan periode YYYYMM berdasarkan zona waktu Asia/Jakarta.
 */
export function getJakartaYearMonth(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  return year + month;
}

/**
 * Menghasilkan tanggal YYYY-MM-DD berdasarkan zona waktu Asia/Jakarta.
 */
export function getJakartaDateString(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/**
 * Incremental Unique ID Generator (MAX + 1 pada periode berjalan)
 * Format: PREFIX-YYYYMM-XXX (contoh: OTW-202612-001).
 */
export async function generateNextSequentialCode(
  supabase: SupabaseClient,
  table: CodeTable,
  prefix: 'OTW' | 'MIS' | 'SES' | 'VOC'
): Promise<string> {
  const yyyymm = getJakartaYearMonth();
  const pattern = prefix + '-' + yyyymm + '-%';

  const { data, error } = await supabase
    .from(table)
    .select('code')
    .like('code', pattern)
    .order('code', { ascending: false })
    .limit(20);

  if (error) {
    throw new Error('Gagal membuat kode unik pada tabel ' + table + ': ' + error.message);
  }

  let maxNum = 0;
  if (data && data.length > 0) {
    for (const row of data) {
      const codeStr = String(row.code || '');
      const segments = codeStr.split('-');
      const lastSeg = segments[segments.length - 1];
      const parsed = parseInt(lastSeg, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  const nextNum = String(maxNum + 1).padStart(3, '0');
  return prefix + '-' + yyyymm + '-' + nextNum;
}
