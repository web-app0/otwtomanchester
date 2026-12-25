'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PaginatedResult, Profile, SessionMode, VoiceMessage, VoiceSession } from '@/types/app';
import { getCachedValue, invalidateCachePrefix, setCachedValue } from '@/lib/client-cache';
import { ConfirmModal } from './ConfirmModal';
import { RefreshIcon, SearchIcon } from './Icons';

interface HistoryViewProps {
  profile: Profile | null;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onDataMutated: (updatedProfile?: Profile) => void;
}

const PAGE_LIMIT = 6;

export function HistoryView({ profile, onNotify, onDataMutated }: HistoryViewProps) {
  const [nameInput, setNameInput] = useState(profile?.name || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | SessionMode>('all');
  const [offset, setOffset] = useState(0);

  const [sessions, setSessions] = useState<VoiceSession[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [sessionMessages, setSessionMessages] = useState<Record<string, VoiceMessage[]>>({});

  useEffect(() => {
    if (profile?.name) {
      setNameInput(profile.name);
    }
  }, [profile?.name]);

  const cacheKey = 'sessions:' + appliedSearch + ':' + modeFilter + ':' + String(offset);

  const loadSessions = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = getCachedValue<PaginatedResult<VoiceSession>>(cacheKey);
        if (cached) {
          setSessions(cached.items);
          setTotal(cached.total);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        const params = new URLSearchParams({
          search: appliedSearch,
          mode: modeFilter,
          limit: String(PAGE_LIMIT),
          offset: String(offset),
        });
        const res = await fetch('/api/sessions?' + params.toString());
        const data = (await res.json()) as PaginatedResult<VoiceSession> & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat riwayat sesi.');
        }

        setCachedValue(cacheKey, data);
        setSessions(data.items);
        setTotal(data.total);
      } catch (err) {
        onNotify('error', err instanceof Error ? err.message : 'Gagal memuat riwayat.');
      } finally {
        setLoading(false);
      }
    },
    [appliedSearch, cacheKey, modeFilter, offset, onNotify]
  );

  useEffect(() => {
    void loadSessions(false);
  }, [loadSessions]);

  async function handleSaveName(event: React.FormEvent) {
    event.preventDefault();
    const clean = nameInput.trim();
    if (!clean) {
      onNotify('error', 'Nama panggilan tidak boleh kosong.');
      return;
    }

    setSavingProfile(true);
    try {
      const res = await fetch('/api/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan nama.');
      }
      invalidateCachePrefix('dashboard');
      onDataMutated(data.profile);
      onNotify('success', 'Nama profil berhasil diperbarui.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleResetAssessment() {
    setResetting(true);
    try {
      const res = await fetch('/api/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetAssessment: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mereset tes awal.');
      }
      invalidateCachePrefix('dashboard');
      onDataMutated(data.profile);
      setConfirmResetOpen(false);
      onNotify('info', 'Status Tes Suara Awal direset. Silakan uji ulang dari awal.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mereset tes.');
    } finally {
      setResetting(false);
    }
  }

  async function handleToggleExpand(sessionId: string) {
    if (expandedSessionId === sessionId) {
      setExpandedSessionId(null);
      return;
    }

    setExpandedSessionId(sessionId);
    if (!sessionMessages[sessionId]) {
      try {
        const res = await fetch('/api/sessions?sessionId=' + encodeURIComponent(sessionId));
        const data = await res.json();
        if (res.ok && Array.isArray(data.messages)) {
          setSessionMessages((prev) => ({ ...prev, [sessionId]: data.messages }));
        }
      } catch {
        onNotify('error', 'Gagal memuat detail percakapan.');
      }
    }
  }

  return (
    <div className="space-y-5">
      {/* Pengaturan Profil Pribadi */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-soft">
        <h2 className="text-base font-semibold text-slate-900">Pengaturan Profil Belajar</h2>
        <div className="mt-3 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <form onSubmit={handleSaveName} className="flex-1 flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Nama Panggilan (dipakai AI Mentor saat menyapa)
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Contoh: Rois"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 self-start sm:self-end"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Nama'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-100 self-start sm:self-end"
          >
            Reset Tes Suara Awal
          </button>
        </div>
      </section>

      {/* Riwayat Sesi Suara */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-soft space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Riwayat Sesi Suara</h2>
            <p className="text-xs text-slate-500">
              Klik salah satu sesi untuk melihat ringkasan dan koreksi percakapan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadSessions(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshIcon className={'w-3.5 h-3.5 ' + (loading ? 'animate-spin' : '')} />
            <span>Sinkronkan</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setOffset(0);
              setAppliedSearch(searchInput.trim());
            }}
            className="flex-1 flex gap-2"
          >
            <div className="relative flex-1">
              <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari kode sesi atau catatan..."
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
                { key: 'assessment', label: 'Tes Awal' },
                { key: 'coaching', label: 'Latihan' },
                { key: 'manchester', label: 'Manchester' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setOffset(0);
                  setModeFilter(tab.key);
                }}
                className={
                  'rounded-xl px-3 py-2 text-xs font-semibold transition-all duration-200 ' +
                  (modeFilter === tab.key
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50')
                }
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Belum ada riwayat sesi suara.
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((ses) => {
              const isOpen = expandedSessionId === ses.id;
              const msgs = sessionMessages[ses.id] || [];
              return (
                <div
                  key={ses.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleExpand(ses.id)}
                    className="w-full p-4 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-100/60 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {ses.code}
                        </span>
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white uppercase">
                          {ses.mode}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900">{ses.summary}</p>
                    </div>
                    <div className="text-xs text-slate-500 shrink-0">
                      {ses.turncount} giliran • +{ses.scoreearned} poin
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-200 bg-white p-4 space-y-2">
                      {msgs.length === 0 ? (
                        <p className="text-xs text-slate-400">Memuat percakapan...</p>
                      ) : (
                        msgs.map((m) => (
                          <div key={m.id} className="text-xs sm:text-sm border-l-2 border-slate-200 pl-3 py-1">
                            <span className="font-semibold text-slate-700">
                              {m.speaker === 'ai' ? 'Coach Manchester: ' : 'Anda: '}
                            </span>
                            <span className="text-slate-800">{m.transcript}</span>
                            {m.correction && (
                              <p className="mt-0.5 text-xs text-amber-700">
                                Koreksi: {m.correction}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {total > PAGE_LIMIT && (
          <div className="flex items-center justify-between pt-2 text-xs text-slate-600">
            <span>Total {total} sesi</span>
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
      </section>

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset Status Tes Suara Awal?"
        description="Status asesmen akan dikembalikan ke awal (A0) agar Anda bisa mengetes ulang kemampuan bicara dari nol. Riwayat sesi dan kosakata Anda tidak dihapus."
        confirmLabel="Ya, Reset Tes"
        loading={resetting}
        onConfirm={() => void handleResetAssessment()}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
