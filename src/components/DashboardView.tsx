'use client';

import React from 'react';
import { DashboardPayload, Mission, SessionMode } from '@/types/app';
import { BookIcon, CheckIcon, MicIcon, PlaneIcon, RefreshIcon } from './Icons';

interface DashboardViewProps {
  data: DashboardPayload | null;
  loading: boolean;
  onRefresh: () => void;
  onStartVoice: (mode: SessionMode, mission?: Mission | null) => void;
  onOpenTab: (tab: 'missions' | 'vocab' | 'history') => void;
}

const LEVEL_LABEL: Record<string, string> = {
  A0: 'Pemula Nol',
  A1: 'Dasar Awal',
  A2: 'Dasar Aktif',
  B1: 'Menengah',
  B2: 'Menengah Atas',
  C1: 'Mahir',
};

export function DashboardView({
  data,
  loading,
  onRefresh,
  onStartVoice,
  onOpenTab,
}: DashboardViewProps) {
  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-32 rounded-2xl bg-slate-200/80" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="h-24 rounded-2xl bg-slate-200/80" />
          <div className="h-24 rounded-2xl bg-slate-200/80" />
          <div className="h-24 rounded-2xl bg-slate-200/80" />
          <div className="h-24 rounded-2xl bg-slate-200/80" />
        </div>
      </div>
    );
  }

  const profile = data?.profile;
  const stats = data?.stats;
  const avgScore = profile
    ? Math.round(
        (profile.vocabscore +
          profile.pronunciationscore +
          profile.listeningscore +
          profile.fluencyscore) /
          4
      )
    : 0;

  return (
    <div className="space-y-5">
      {/* Peringatan Konfigurasi Environment jika Supabase / Gemini belum diisi */}
      {data && !data.configured && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 text-amber-950 shadow-soft">
          <h2 className="text-sm sm:text-base font-semibold">
            Koneksi Supabase atau Gemini AI Belum Lengkap
          </h2>
          <p className="mt-1 text-xs sm:text-sm leading-relaxed text-amber-900">
            Aplikasi sudah siap dipakai, namun variabel berikut perlu diisi di{' '}
            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">.env.local</code>{' '}
            atau Environment Variables Vercel agar data dan suara AI aktif:
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {data.missingEnv.map((envName) => (
              <span
                key={envName}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-mono text-xs font-medium text-amber-900"
              >
                {envName}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Hero Card Aksi Suara Utama */}
      <section className="rounded-2xl bg-slate-900 p-5 sm:p-6 text-white shadow-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-emerald-300">
              <PlaneIcon className="w-3.5 h-3.5" />
              <span>Target: Siap Bicara Bahasa Inggris ke Manchester</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Halo, {profile?.name || 'Learner'}
            </h1>
            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              {profile?.assessmentdone
                ? 'AI Mentor terus memantau kemampuan bicara dan mendengarmu. Pilih latihan suara atau simulasi Manchester di bawah ini.'
                : 'Belum pernah tes suara? Mulai Tes Suara Awal sekarang agar AI tahu batas pemahamanmu dan menyusun jalur belajar paling cepat.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onStartVoice(profile?.assessmentdone ? 'coaching' : 'assessment', data?.activeMissions?.[0] || null)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition-all duration-200"
            >
              <MicIcon className="w-4 h-4" />
              <span>{profile?.assessmentdone ? 'Lanjut Latihan Suara' : 'Mulai Tes Suara Awal'}</span>
            </button>

            <button
              type="button"
              onClick={() => onStartVoice('manchester', null)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 transition-all duration-200"
            >
              <PlaneIcon className="w-4 h-4" />
              <span>Simulasi Manchester</span>
            </button>
          </div>
        </div>
      </section>

      {/* Grid Metrik 2–4 Kolom (Anti-Tumpuk Vertikal) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="interactive-card rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-slate-500">Level Saat Ini</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{profile?.level || 'A0'}</span>
            <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              {LEVEL_LABEL[profile?.level || 'A0'] || 'Pemula'}
            </span>
          </div>
        </div>

        <div className="interactive-card rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-slate-500">Skor Rata-Rata</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900">{avgScore}</span>
            <span className="text-xs text-slate-400">/ 100</span>
          </div>
        </div>

        <div className="interactive-card rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-slate-500">Kosakata Dikuasai</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold text-slate-900">
              {stats?.masteredVocabs ?? 0}
            </span>
            <span className="text-xs text-slate-400">/ {stats?.totalVocabs ?? 0} kata</span>
          </div>
        </div>

        <div className="interactive-card rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
          <p className="text-xs font-medium text-slate-500">Streak & Sesi</p>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {profile?.streakdays ?? 0} hr
            </span>
            <span className="text-xs text-slate-500">({stats?.totalSessions ?? 0} sesi)</span>
          </div>
        </div>
      </section>

      {/* Panel 2 Kolom: Catatan AI Mentor + Pilar Skor */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Diagnosis Pemahaman AI Mentor
              </h2>
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50 transition-all duration-200"
              >
                <RefreshIcon className={'w-3.5 h-3.5 ' + (loading ? 'animate-spin' : '')} />
                <span>Sinkronkan</span>
              </button>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700 bg-slate-50 rounded-xl p-3.5 border border-slate-100">
              {profile?.focusnote ||
                'Mulai Tes Suara Awal agar AI memetakan kekuatan dan bagian yang masih perlu dilatih.'}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Kosakata', val: profile?.vocabscore ?? 0 },
              { label: 'Pelafalan', val: profile?.pronunciationscore ?? 0 },
              { label: 'Mendengar', val: profile?.listeningscore ?? 0 },
              { label: 'Kelancaran', val: profile?.fluencyscore ?? 0 },
            ].map((bar) => (
              <div key={bar.label} className="rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600">{bar.label}</span>
                  <span className="font-semibold text-slate-900">{bar.val}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-slate-900 transition-all duration-300"
                    style={{ width: String(bar.val) + '%' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Kartu Ringkasan Akses Cepat */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft flex flex-col justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Akses Cepat</h2>
            <p className="mt-1 text-xs text-slate-500">
              Pantau jalur belajar, kosakata salah ucap, dan riwayat latihanmu.
            </p>
          </div>
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onOpenTab('missions')}
              className="w-full flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all duration-200"
            >
              <span>Peta Misi Adaptif</span>
              <span className="text-xs font-semibold text-emerald-700">
                {stats?.completedMissions ?? 0} selesai
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenTab('vocab')}
              className="w-full flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all duration-200"
            >
              <span className="inline-flex items-center gap-2">
                <BookIcon className="w-4 h-4 text-slate-500" />
                <span>Buku Kosakata</span>
              </span>
              <span className="text-xs font-semibold text-slate-500">
                {stats?.totalVocabs ?? 0} kata
              </span>
            </button>
            <button
              type="button"
              onClick={() => onStartVoice('assessment', null)}
              className="w-full flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-all duration-200"
            >
              <span>Ulangi Tes Suara Awal</span>
              <CheckIcon className="w-4 h-4 text-slate-400" />
            </button>
          </div>
        </div>
      </section>

      {/* Rekomendasi Misi Aktif dari Supabase */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Misi Belajar yang Disarankan AI
            </h2>
            <p className="text-xs text-slate-500">
              Dipilih otomatis sesuai pemahamanmu saat ini agar progres terasa cepat.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenTab('missions')}
            className="text-xs font-semibold text-slate-700 hover:text-slate-950"
          >
            Lihat Semua
          </button>
        </div>

        {!data?.activeMissions || data.activeMissions.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-sm text-slate-600">
              Belum ada misi aktif. Jalankan <strong>Tes Suara Awal</strong> agar AI menyusun
              kurikulum personal langsung untukmu.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.activeMissions.map((mission) => (
              <div
                key={mission.id}
                className="interactive-card rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono font-semibold text-slate-500">
                      {mission.code}
                    </span>
                    <span className="rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-semibold text-white">
                      {mission.targetlevel}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">{mission.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{mission.aireason}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Progres</span>
                    <span className="font-semibold text-slate-800">{mission.progresspct}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: String(mission.progresspct) + '%' }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartVoice('coaching', mission)}
                    className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-all duration-200"
                  >
                    Latih Misi via Suara
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
