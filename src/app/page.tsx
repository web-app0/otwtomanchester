'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { DashboardPayload, Mission, Profile, SessionMode } from '@/types/app';
import { getCachedValue, invalidateCachePrefix, setCachedValue } from '@/lib/client-cache';
import {
  BookIcon,
  ClockIcon,
  HomeIcon,
  MapIcon,
  MenuIcon,
  MicIcon,
  PlaneIcon,
} from '@/components/Icons';
import { ToastContainer, ToastItem } from '@/components/Toast';
import { DashboardView } from '@/components/DashboardView';
import { VoiceStudio } from '@/components/VoiceStudio';
import { MissionsView } from '@/components/MissionsView';
import { VocabularyView } from '@/components/VocabularyView';
import { HistoryView } from '@/components/HistoryView';

type ActiveTab = 'home' | 'voice' | 'missions' | 'vocab' | 'history';

export default function OtwToManchesterApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [overflowOpen, setOverflowOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loadingDash, setLoadingDash] = useState(true);

  const [voiceMode, setVoiceMode] = useState<SessionMode>('assessment');
  const [voiceMission, setVoiceMission] = useState<Mission | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((type: 'success' | 'error' | 'info', message: string) => {
    const id = String(Date.now()) + '-' + String(Math.random()).slice(2, 6);
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadDashboard = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = getCachedValue<DashboardPayload>('dashboard:main');
        if (cached) {
          setDashboard(cached);
          setLoadingDash(false);
          return;
        }
      }

      setLoadingDash(true);
      try {
        const res = await fetch('/api/dashboard');
        const data = (await res.json()) as DashboardPayload & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat data utama.');
        }
        setCachedValue('dashboard:main', data);
        setDashboard(data);
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal terhubung ke server.');
      } finally {
        setLoadingDash(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  function handleDataMutated(updatedProfile?: Profile) {
    invalidateCachePrefix('dashboard');
    invalidateCachePrefix('missions:');
    invalidateCachePrefix('vocab:');
    invalidateCachePrefix('sessions:');
    if (updatedProfile && dashboard) {
      setDashboard({ ...dashboard, profile: updatedProfile });
    }
    void loadDashboard(true);
  }

  function handleStartVoice(mode: SessionMode, mission?: Mission | null) {
    setVoiceMode(mode);
    setVoiceMission(mission || null);
    setActiveTab('voice');
    setOverflowOpen(false);
  }

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: (cls: string) => React.ReactNode;
  }> = [
    { id: 'home', label: 'Beranda', icon: (c) => <HomeIcon className={c} /> },
    { id: 'voice', label: 'Bicara AI', icon: (c) => <MicIcon className={c} /> },
    { id: 'missions', label: 'Misi', icon: (c) => <MapIcon className={c} /> },
    { id: 'vocab', label: 'Kosakata', icon: (c) => <BookIcon className={c} /> },
    { id: 'history', label: 'Riwayat', icon: (c) => <ClockIcon className={c} /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 md:pb-0">
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      {/* Mobile Top Header + Overflow Menu "Lainnya" */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
            <PlaneIcon className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-slate-900">OTW TO MANCHESTER</p>
            <p className="text-[11px] text-slate-500">
              Level {dashboard?.profile?.level || 'A0'} • AI Voice Mentor
            </p>
          </div>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setOverflowOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <MenuIcon className="w-4 h-4" />
            <span>Lainnya</span>
          </button>

          {overflowOpen && (
            <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-card z-40">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('history');
                  setOverflowOpen(false);
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Riwayat & Pengaturan
              </button>
              <button
                type="button"
                onClick={() => {
                  void loadDashboard(true);
                  setOverflowOpen(false);
                }}
                className="w-full rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Sinkronkan Data
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200 bg-white px-4 py-6">
          <div className="flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
              <PlaneIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-slate-900">OTW TO MANCHESTER</p>
              <p className="text-xs text-slate-500">AI Voice English</p>
            </div>
          </div>

          <nav className="mt-8 flex-1 space-y-1.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={
                    'w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ' +
                    (isActive
                      ? 'bg-slate-900 text-white shadow-soft'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')
                  }
                >
                  {item.icon('w-4 h-4')}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="font-semibold text-slate-900">Profil Pribadi</p>
            <p className="mt-0.5 text-slate-600">
              {dashboard?.profile?.name || 'Learner'} • Level {dashboard?.profile?.level || 'A0'}
            </p>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 md:pl-64">
          <div className="mx-auto max-w-4xl p-4 sm:p-6">
            {activeTab === 'home' && (
              <DashboardView
                data={dashboard}
                loading={loadingDash}
                onRefresh={() => void loadDashboard(true)}
                onStartVoice={handleStartVoice}
                onOpenTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'voice' && (
              <VoiceStudio
                profile={dashboard?.profile || null}
                initialMode={voiceMode}
                initialMission={voiceMission}
                onNotify={notify}
                onDataMutated={handleDataMutated}
              />
            )}

            {activeTab === 'missions' && (
              <MissionsView
                onStartMissionVoice={(mission) => handleStartVoice('coaching', mission)}
                onNotify={notify}
                onDataMutated={() => handleDataMutated()}
              />
            )}

            {activeTab === 'vocab' && (
              <VocabularyView
                onNotify={notify}
                onDataMutated={() => handleDataMutated()}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                profile={dashboard?.profile || null}
                onNotify={notify}
                onDataMutated={handleDataMutated}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (4 Menu Utama) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
        {navItems.slice(0, 4).map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setOverflowOpen(false);
              }}
              className={
                'flex flex-col items-center justify-center py-2.5 text-[11px] font-semibold transition-colors ' +
                (isActive ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700')
              }
            >
              {item.icon('w-5 h-5 mb-0.5')}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
