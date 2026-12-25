'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Mission, MissionStatus, PaginatedResult } from '@/types/app';
import { getCachedValue, invalidateCachePrefix, setCachedValue } from '@/lib/client-cache';
import { CheckIcon, MicIcon, RefreshIcon, SearchIcon } from './Icons';

interface MissionsViewProps {
  onStartMissionVoice: (mission: Mission) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onDataMutated: () => void;
}

const PAGE_LIMIT = 6;

export function MissionsView({
  onStartMissionVoice,
  onNotify,
  onDataMutated,
}: MissionsViewProps) {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | MissionStatus>('all');
  const [offset, setOffset] = useState(0);

  const [items, setItems] = useState<Mission[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [mutatingId, setMutatingId] = useState<string | null>(null);

  const cacheKey =
    'missions:' + appliedSearch + ':' + statusFilter + ':' + String(offset);

  const loadMissions = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = getCachedValue<PaginatedResult<Mission>>(cacheKey);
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
        const res = await fetch('/api/missions?' + params.toString());
        const data = (await res.json()) as PaginatedResult<Mission> & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat daftar misi.');
        }

        setCachedValue(cacheKey, data);
        setItems(data.items);
        setTotal(data.total);
      } catch (err) {
        onNotify('error', err instanceof Error ? err.message : 'Gagal memuat misi.');
      } finally {
        setLoading(false);
      }
    },
    [appliedSearch, cacheKey, offset, onNotify, statusFilter]
  );

  useEffect(() => {
    void loadMissions(false);
  }, [loadMissions]);

  function handleSearchSubmit(event: React.FormEvent) {
    event.preventDefault();
    setOffset(0);
    setAppliedSearch(searchInput.trim());
  }

  async function handleToggleComplete(mission: Mission) {
    const nextStatus: MissionStatus = mission.status === 'completed' ? 'inprogress' : 'completed';
    const nextProgress = nextStatus === 'completed' ? 100 : Math.min(90, mission.progresspct);

    // Optimistic UI update
    const prevItems = items;
    setItems((curr) =>
      curr.map((m) =>
        m.id === mission.id ? { ...m, status: nextStatus, progresspct: nextProgress } : m
      )
    );
    setMutatingId(mission.id);

    try {
      const res = await fetch('/api/missions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: mission.id,
          status: nextStatus,
          progresspct: nextProgress,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui status misi.');
      }

      invalidateCachePrefix('missions:');
      invalidateCachePrefix('dashboard');
      onDataMutated();
      onNotify(
        'success',
        nextStatus === 'completed' ? 'Misi ditandai selesai.' : 'Misi dibuka kembali.'
      );
    } catch (err) {
      setItems(prevItems);
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui misi.');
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
            <h1 className="text-lg font-bold text-slate-900">Peta Misi Belajar Adaptif</h1>
            <p className="text-xs text-slate-500">
              Jalur belajar disusun AI sesuai titik pemahaman Anda saat ini.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadMissions(true)}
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
                placeholder="Cari judul atau topik misi..."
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
                { key: 'inprogress', label: 'Berjalan' },
                { key: 'pending', label: 'Menunggu' },
                { key: 'completed', label: 'Selesai' },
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-pulse">
          <div className="h-40 rounded-2xl bg-slate-200/80" />
          <div className="h-40 rounded-2xl bg-slate-200/80" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">Belum ada misi belajar yang cocok.</p>
          <p className="mt-1 text-xs text-slate-500">
            Jalankan Tes Suara Awal agar AI otomatis membuatkan rencana misi untuk Anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((mission) => (
            <article
              key={mission.id}
              className="interactive-card rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-soft flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-500">
                    {mission.code}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {mission.topic}
                    </span>
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {mission.targetlevel}
                    </span>
                  </div>
                </div>
                <h2 className="mt-2 text-base font-semibold text-slate-900">{mission.title}</h2>
                <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-600">
                  {mission.aireason}
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Progres Misi</span>
                    <span className="font-semibold text-slate-900">{mission.progresspct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={
                        'h-full rounded-full transition-all duration-300 ' +
                        (mission.status === 'completed' ? 'bg-emerald-500' : 'bg-slate-900')
                      }
                      style={{ width: String(mission.progresspct) + '%' }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onStartMissionVoice(mission)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-all duration-200"
                  >
                    <MicIcon className="w-3.5 h-3.5" />
                    <span>Latih Suara</span>
                  </button>
                  <button
                    type="button"
                    disabled={mutatingId === mission.id}
                    onClick={() => void handleToggleComplete(mission)}
                    className={
                      'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all duration-200 disabled:opacity-50 ' +
                      (mission.status === 'completed'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')
                    }
                  >
                    <CheckIcon className="w-3.5 h-3.5" />
                    <span>{mission.status === 'completed' ? 'Selesai' : 'Tandai Selesai'}</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {total > PAGE_LIMIT && (
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          <span>
            Halaman {currentPage} dari {totalPages} ({total} misi)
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
