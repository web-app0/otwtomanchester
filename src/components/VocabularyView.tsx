'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PaginatedResult, VocabularyItem } from '@/types/app';
import { getCachedValue, invalidateCachePrefix, setCachedValue } from '@/lib/client-cache';
import { speakSingleWordBritish } from '@/lib/speech';
import { CheckIcon, RefreshIcon, SearchIcon, VolumeIcon } from './Icons';

interface VocabularyViewProps {
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onDataMutated: () => void;
}

const PAGE_LIMIT = 8;

export function VocabularyView({ onNotify, onDataMutated }: VocabularyViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'learning' | 'mastered'>('all');
  const [offset, setOffset] = useState(0);

  const [items, setItems] = useState<VocabularyItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const cacheKey =
    'vocab:' + appliedSearch + ':' + statusFilter + ':' + String(offset);

  const loadVocab = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = getCachedValue<PaginatedResult<VocabularyItem>>(cacheKey);
        if (cached) {
          setItems(cached.items);
          setTotal(cached.total);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        const params = new URLSearchParams({
          search: appliedSearch,
          status: statusFilter,
          limit: String(PAGE_LIMIT),
          offset: String(offset),
        });
        const res = await fetch('/api/vocabularies?' + params.toString());
        const data = (await res.json()) as PaginatedResult<VocabularyItem> & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat buku kosakata.');
        }

        setCachedValue(cacheKey, data);
        setItems(data.items);
        setTotal(data.total);
      } catch (err) {
        onNotify('error', err instanceof Error ? err.message : 'Gagal memuat kosakata.');
      } finally {
        setLoading(false);
      }
    },
    [appliedSearch, cacheKey, offset, onNotify, statusFilter]
  );

  useEffect(() => {
    void loadVocab(false);
  }, [loadVocab]);

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setOffset(0);
    setAppliedSearch(searchInput.trim());
  }

  async function handleToggleMastered(item: VocabularyItem) {
    const nextMastered = !item.mastered;
    const prevItems = items;

    // Optimistic UI update
    setItems((curr) =>
      curr.map((v) => (v.id === item.id ? { ...v, mastered: nextMastered } : v))
    );
    setMutatingId(item.id);

    try {
      const res = await fetch('/api/vocabularies', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, mastered: nextMastered }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengubah status kosakata.');
      }

      invalidateCachePrefix('vocab:');
      invalidateCachePrefix('dashboard');
      onDataMutated();
    } catch (err) {
      setItems(prevItems);
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui kosakata.');
    } finally {
      setMutatingId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));
  const currentPage = Math.floor(offset / PAGE_LIMIT) + 1;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-soft space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Buku Kosakata & Koreksi Suara</h1>
            <p className="text-xs text-slate-500">
              Kata baru dan catatan kesalahan pengucapan dari obrolan AI tersimpan otomatis di sini.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadVocab(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshIcon className={'w-3.5 h-3.5 ' + (loading ? 'animate-spin' : '')} />
            <span>Sinkronkan</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kata, arti, atau catatan koreksi..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800"
            >
              Cari
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'learning', label: 'Perlu Dilatih' },
                { key: 'mastered', label: 'Sudah Hafal' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setOffset(0);
                  setStatusFilter(tab.key);
                }}
                className={
                  'rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200 ' +
                  (statusFilter === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50')
                }
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <div className="space-y-2.5 animate-pulse">
          <div className="h-24 rounded-2xl bg-slate-200/80" />
          <div className="h-24 rounded-2xl bg-slate-200/80" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">Belum ada kosakata yang tercatat.</p>
          <p className="mt-1 text-xs text-slate-500">
            Mulai berbicara dengan Coach Manchester agar AI otomatis mencatat kosakata pentingmu.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] sm:text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-3 px-3 sm:px-4">Kata & Cara Baca</th>
                  <th className="py-3 px-3 sm:px-4">Arti & Contoh Kalimat</th>
                  <th className="py-3 px-3 sm:px-4">Catatan Koreksi</th>
                  <th className="py-3 px-3 sm:px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-3 sm:px-4 align-top">
                      <div className="font-mono text-[10px] text-slate-400">{item.code}</div>
                      <div className="font-semibold text-slate-900 break-words">{item.word}</div>
                      {item.phonetic && (
                        <div className="mt-0.5 text-xs text-slate-500 break-words">
                          {item.phonetic}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 sm:px-4 align-top">
                      <div className="font-medium text-slate-800 break-words">{item.meaning}</div>
                      {item.example && (
                        <div className="mt-1 text-xs text-slate-500 italic break-words">
                          {item.example}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 sm:px-4 align-top">
                      {item.mistakenote ? (
                        <span className="inline-block rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-900 break-words">
                          {item.mistakenote}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Kosakata baru</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 sm:px-4 align-top text-right">
                      <div className="inline-flex flex-col sm:flex-row items-end sm:items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            speakSingleWordBritish(
                              item.example ? item.word + '. ' + item.example : item.word
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <VolumeIcon className="w-3.5 h-3.5" />
                          <span>Dengar</span>
                        </button>
                        <button
                          type="button"
                          disabled={mutatingId === item.id}
                          onClick={() => void handleToggleMastered(item)}
                          className={
                            'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50 ' +
                            (item.mastered
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')
                          }
                        >
                          <CheckIcon className="w-3.5 h-3.5" />
                          <span>{item.mastered ? 'Hafal' : 'Tandai'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {total > PAGE_LIMIT && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Halaman {currentPage} dari {totalPages} ({total} kosakata)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={offset === 0 || loading}
              onClick={() => setOffset((prev) => Math.max(0, prev - PAGE_LIMIT))}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={offset + PAGE_LIMIT >= total || loading}
              onClick={() => setOffset((prev) => prev + PAGE_LIMIT)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Berikutnya
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
