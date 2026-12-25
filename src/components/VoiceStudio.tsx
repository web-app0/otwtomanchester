'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Mission, Profile, SessionMode, VocabularyItem } from '@/types/app';
import { GeminiTurnPayload } from '@/lib/gemini';
import { playAudioBase64, speakWithBrowserFallback, stopAllAiSpeech } from '@/lib/speech';
import { EyeIcon, MicIcon, PlaneIcon, StopIcon, VolumeIcon } from './Icons';

interface VoiceStudioProps {
  profile: Profile | null;
  initialMode: SessionMode;
  initialMission: Mission | null;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onDataMutated: (updatedProfile?: Profile) => void;
}

interface TurnDisplayItem {
  id: string;
  speaker: 'user' | 'ai';
  text: string;
  correction?: string;
  indonesianPart?: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const commaIndex = result.indexOf(',');
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca rekaman suara.'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

export function VoiceStudio({
  profile,
  initialMode,
  initialMission,
  onNotify,
  onDataMutated,
}: VoiceStudioProps) {
  const [mode, setMode] = useState<SessionMode>(initialMode);
  const [activeMission, setActiveMission] = useState<Mission | null>(initialMission);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionCode, setSessionCode] = useState<string | null>(null);

  const [status, setStatus] = useState<'idle' | 'ai_thinking' | 'ai_speaking' | 'recording'>('idle');
  const [showSubtitle, setShowSubtitle] = useState<boolean>(false);
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [micLevel, setMicLevel] = useState<number>(0);

  const [lastAiReply, setLastAiReply] = useState<GeminiTurnPayload | null>(null);
  const [lastAudio, setLastAudio] = useState<{ base64: string | null; mime: string | null }>({
    base64: null,
    mime: null,
  });
  const [turns, setTurns] = useState<TurnDisplayItem[]>([]);
  const [newlySavedVocabs, setNewlySavedVocabs] = useState<VocabularyItem[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setActiveMission(initialMission);
  }, [initialMode, initialMission]);

  useEffect(() => {
    return () => {
      stopAllAiSpeech();
      cleanupRecordingResources();
    };
  }, []);

  function cleanupRecordingResources() {
    if (analyserRafRef.current !== null) {
      cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }

  async function playAiResponse(
    ai: GeminiTurnPayload,
    audioBase64: string | null,
    audioMimeType: string | null
  ) {
    setStatus('ai_speaking');
    try {
      if (audioBase64 && audioMimeType) {
        await playAudioBase64(audioBase64, audioMimeType, speechRate);
      } else {
        await speakWithBrowserFallback({
          spokenReply: ai.spokenReply,
          englishPart: ai.englishPart,
          indonesianPart: ai.indonesianPart,
          rate: speechRate,
        });
      }
    } catch {
      await speakWithBrowserFallback({
        spokenReply: ai.spokenReply,
        englishPart: ai.englishPart,
        indonesianPart: ai.indonesianPart,
        rate: speechRate,
      });
    } finally {
      setStatus('idle');
    }
  }

  async function handleStartSession(selectedMode?: SessionMode) {
    const targetMode = selectedMode || mode;
    if (selectedMode) setMode(selectedMode);

    stopAllAiSpeech();
    setSessionId(null);
    setSessionCode(null);
    setTurns([]);
    setNewlySavedVocabs([]);
    setStatus('ai_thinking');

    try {
      const res = await fetch('/api/voice/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'start',
          mode: targetMode,
          missionId: targetMode === 'coaching' && activeMission ? activeMission.id : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memulai sesi suara.');
      }

      setSessionId(data.sessionId);
      setSessionCode(data.sessionCode);
      setLastAiReply(data.ai);
      setLastAudio({ base64: data.audioBase64, mime: data.audioMimeType });
      setTurns([
        {
          id: 'ai-' + Date.now(),
          speaker: 'ai',
          text: data.ai.spokenReply,
          indonesianPart: data.ai.indonesianPart,
        },
      ]);

      onDataMutated(data.profile);
      await playAiResponse(data.ai, data.audioBase64, data.audioMimeType);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal terhubung ke AI Mentor.';
      onNotify('error', message);
      setStatus('idle');
    }
  }

  async function startRecording() {
    if (status === 'ai_thinking') return;
    stopAllAiSpeech();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onNotify('error', 'Browser ini tidak mendukung akses mikrofon.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Audio visualizer level
      const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextCtor) {
        const ctx = new AudioContextCtor();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const buffer = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(buffer);
          let sum = 0;
          for (let i = 0; i < buffer.length; i += 1) {
            sum += buffer[i];
          }
          const avg = sum / buffer.length;
          setMicLevel(Math.min(100, Math.round((avg / 90) * 100)));
          analyserRafRef.current = requestAnimationFrame(tick);
        };
        tick();
      }

      const mimeType = pickSupportedAudioMime();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        const audioBlob = new Blob(audioChunksRef.current, { type: actualMime });
        cleanupRecordingResources();
        void sendAudioTurn(audioBlob, actualMime);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setStatus('recording');
    } catch {
      cleanupRecordingResources();
      setStatus('idle');
      onNotify(
        'error',
        'Izin mikrofon ditolak atau tidak tersedia. Aktifkan izin mikrofon di browser Anda.'
      );
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      setStatus('ai_thinking');
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecordingResources();
      setStatus('idle');
    }
  }

  async function sendAudioTurn(blob: Blob, mimeType: string) {
    if (blob.size < 800) {
      setStatus('idle');
      onNotify('info', 'Suara terlalu singkat. Coba tekan mikrofon dan bicara 2–3 detik.');
      return;
    }

    setStatus('ai_thinking');
    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch('/api/voice/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reply',
          mode,
          sessionId,
          missionId: mode === 'coaching' && activeMission ? activeMission.id : null,
          audioBase64,
          audioMimeType: mimeType.split(';')[0],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI gagal memproses suara Anda.');
      }

      setSessionId(data.sessionId);
      setSessionCode(data.sessionCode);
      setLastAiReply(data.ai);
      setLastAudio({ base64: data.audioBase64, mime: data.audioMimeType });

      if (data.mission) {
        setActiveMission(data.mission);
      }

      if (Array.isArray(data.addedVocabs) && data.addedVocabs.length > 0) {
        setNewlySavedVocabs((prev) => [...data.addedVocabs, ...prev].slice(0, 6));
      }

      setTurns((prev) => [
        ...prev,
        {
          id: 'user-' + Date.now(),
          speaker: 'user',
          text: data.ai.userTranscript || '(Rekaman suara)',
          correction: data.ai.correction,
        },
        {
          id: 'ai-' + (Date.now() + 1),
          speaker: 'ai',
          text: data.ai.spokenReply,
          indonesianPart: data.ai.indonesianPart,
        },
      ]);

      onDataMutated(data.profile);

      if (data.ai.assessmentCompleted) {
        onNotify(
          'success',
          'Tes Suara Awal selesai! Level Anda: ' +
            (data.ai.assessedLevel || data.profile?.level || 'A1') +
            '. Kurikulum adaptif sudah dibuat.'
        );
      }

      await playAiResponse(data.ai, data.audioBase64, data.audioMimeType);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses suara.';
      onNotify('error', message);
      setStatus('idle');
    }
  }

  const understandingBadge =
    lastAiReply?.understandingLevel === 'fluent'
      ? { label: 'Sangat Lancar', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
      : lastAiReply?.understandingLevel === 'good'
      ? { label: 'Paham Baik', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : lastAiReply?.understandingLevel === 'partial'
      ? { label: 'Masih Perlu Dibimbing', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
      : lastAiReply?.understandingLevel === 'none'
      ? { label: 'Perlu Penjelasan Dasar', cls: 'bg-rose-50 text-rose-800 border-rose-200' }
      : null;

  return (
    <div className="space-y-4">
      {/* Header Kontrol Mode & Kecepatan Suara */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'assessment' as SessionMode, label: 'Tes Suara Awal' },
            { id: 'coaching' as SessionMode, label: 'Latihan Adaptif' },
            { id: 'manchester' as SessionMode, label: 'Simulasi Manchester' },
          ].map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={status === 'recording' || status === 'ai_thinking'}
                onClick={() => handleStartSession(item.id)}
                className={
                  'rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 disabled:opacity-50 ' +
                  (active
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100')
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSpeechRate((prev) => (prev === 1 ? 0.84 : 1))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-all duration-200"
          >
            Kecepatan: {speechRate === 1 ? 'Normal' : 'Lambat'}
          </button>
          <button
            type="button"
            onClick={() => setShowSubtitle((prev) => !prev)}
            className={
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-all duration-200 ' +
              (showSubtitle
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')
            }
          >
            <EyeIcon className="w-3.5 h-3.5" />
            <span>{showSubtitle ? 'Sembunyikan Teks' : 'Intip Teks'}</span>
          </button>
        </div>
      </div>

      {/* Info Misi Aktif (Jika mode coaching dan ada misi) */}
      {mode === 'coaching' && activeMission && (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-soft flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Misi Aktif ({activeMission.code})
            </p>
            <p className="text-sm font-semibold text-slate-900">{activeMission.title}</p>
          </div>
          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            {activeMission.progresspct}%
          </span>
        </div>
      )}

      {/* Panggung Utama Voice Studio */}
      <section className="rounded-2xl border border-slate-200 bg-slate-900 p-6 sm:p-8 text-white shadow-card flex flex-col items-center text-center">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
          <PlaneIcon className="w-4 h-4 text-emerald-400" />
          <span>
            {sessionCode ? 'Sesi ' + sessionCode : 'Siap Berbicara'} • Level{' '}
            {profile?.level || 'A0'}
          </span>
        </div>

        {/* Visualizer Lingkaran Suara */}
        <div className="relative my-8 flex items-center justify-center">
          {(status === 'ai_speaking' || status === 'recording') && (
            <span
              className={
                'voice-ring absolute h-40 w-40 rounded-full ' +
                (status === 'recording' ? 'bg-rose-500/30' : 'bg-emerald-500/30')
              }
              style={
                status === 'recording'
                  ? { transform: 'scale(' + String(1 + micLevel / 180) + ')' }
                  : undefined
              }
            />
          )}

          <button
            type="button"
            disabled={status === 'ai_thinking'}
            onClick={() => {
              if (!sessionId && status === 'idle') {
                void handleStartSession(mode);
              } else if (status === 'recording') {
                stopRecording();
              } else {
                void startRecording();
              }
            }}
            className={
              'relative z-10 flex h-32 w-32 flex-col items-center justify-center rounded-full shadow-card transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 disabled:opacity-60 ' +
              (status === 'recording'
                ? 'bg-rose-500 text-white hover:bg-rose-600 focus-visible:ring-rose-300'
                : status === 'ai_speaking'
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 focus-visible:ring-emerald-300'
                : 'bg-white text-slate-900 hover:bg-slate-100 focus-visible:ring-slate-300')
            }
          >
            {status === 'recording' ? (
              <>
                <StopIcon className="w-8 h-8" />
                <span className="mt-1.5 text-xs font-bold">Selesai Bicara</span>
              </>
            ) : (
              <>
                <MicIcon className="w-8 h-8" />
                <span className="mt-1.5 text-xs font-bold">
                  {!sessionId
                    ? 'Mulai Suara'
                    : status === 'ai_thinking'
                    ? 'AI Berpikir...'
                    : status === 'ai_speaking'
                    ? 'AI Bicara'
                    : 'Tekan & Bicara'}
                </span>
              </>
            )}
          </button>
        </div>

        {/* Status Verbal & Kontrol Putar Ulang */}
        <div className="space-y-2 max-w-md">
          <p className="text-sm font-medium text-slate-200">
            {status === 'recording'
              ? 'Mikrofon aktif — silakan bicara dalam Bahasa Inggris atau campur Indonesia...'
              : status === 'ai_thinking'
              ? 'Coach Manchester sedang mendengarkan dan menilai pemahamanmu...'
              : status === 'ai_speaking'
              ? 'Dengarkan suara Coach Manchester...'
              : sessionId
              ? 'Giliranmu! Tekan lingkaran mikrofon di atas untuk menjawab lewat suara.'
              : 'Tekan tombol Mulai Suara agar AI menyapamu langsung dengan suara.'}
          </p>

          {lastAiReply && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={status === 'recording' || status === 'ai_thinking'}
                onClick={() =>
                  void playAiResponse(lastAiReply, lastAudio.base64, lastAudio.mime)
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-50 transition-all duration-200"
              >
                <VolumeIcon className="w-4 h-4" />
                <span>Ulangi Suara AI</span>
              </button>

              {understandingBadge && (
                <span
                  className={
                    'rounded-xl border px-3 py-1.5 text-xs font-semibold ' +
                    understandingBadge.cls
                  }
                >
                  {understandingBadge.label}
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Koreksi Pengucapan & Rekomendasi Strategi AI (Selalu ringkas & jelas) */}
      {lastAiReply && (lastAiReply.correction || lastAiReply.recommendedAction) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {lastAiReply.correction && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
              <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                Koreksi Pengucapan / Kalimat
              </p>
              <p className="mt-1 text-sm font-medium leading-relaxed">{lastAiReply.correction}</p>
            </div>
          )}
          {lastAiReply.recommendedAction && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Langkah Adaptif AI Berikutnya
              </p>
              <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                {lastAiReply.recommendedAction}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Kosakata yang Baru Disimpan AI ke Supabase */}
      {newlySavedVocabs.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-semibold text-emerald-900">
            Otomatis Dicatat ke Buku Kosakata Supabase
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {newlySavedVocabs.map((v) => (
              <span
                key={v.id}
                className="rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                <strong>{v.word}</strong> — {v.meaning}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Panel Subtitle Opsional (Tertutup default agar fokus suara) */}
      {showSubtitle && turns.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-soft space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Transkrip Sesi (Mode Intip Teks)</h3>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={
                  'rounded-xl p-3 text-sm ' +
                  (turn.speaker === 'ai'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-900')
                }
              >
                <p className="text-[11px] font-semibold uppercase opacity-65">
                  {turn.speaker === 'ai' ? 'Coach Manchester' : 'Suara Anda'}
                </p>
                <p className="mt-1 leading-relaxed">{turn.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
