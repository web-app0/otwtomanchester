import { Mission, ProficiencyLevel, Profile, SessionMode, VoiceMessage } from '@/types/app';

export interface GeminiTurnPayload {
  userTranscript: string;
  spokenReply: string;
  englishPart: string;
  indonesianPart: string;
  correction: string;
  understandingLevel: 'none' | 'partial' | 'good' | 'fluent';
  recommendedAction: string;
  scoreUpdates: {
    vocabDelta: number;
    pronunciationDelta: number;
    listeningDelta: number;
    fluencyDelta: number;
  };
  assessedLevel?: ProficiencyLevel;
  focusNoteUpdate?: string;
  assessmentCompleted?: boolean;
  newMissions?: Array<{
    title: string;
    topic: string;
    targetlevel: string;
    aireason: string;
  }>;
  missionProgressDelta?: number;
  newVocabularies?: Array<{
    word: string;
    phonetic: string;
    meaning: string;
    example: string;
    mistakenote: string;
  }>;
}

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

function buildSystemInstruction(
  mode: SessionMode,
  profile: Profile,
  mission: Mission | null,
  turnCount: number
): string {
  const modeNote =
    mode === 'assessment'
      ? [
          'MODE SAAT INI: TES SUARA AWAL (Placement Assessment).',
          'Tugasmu adalah mengecek seberapa jauh pengguna paham Bahasa Inggris dari NOL.',
          'Jika ini giliran awal (turn 0), sapa ramah dalam Bahasa Indonesia yang santai, jelaskan bahwa tidak masalah kalau belum bisa sama sekali atau mau campur Bahasa Indonesia, lalu ajukan 1 pertanyaan suara paling sederhana (misal menyapa & menanyakan nama/tujuan ke Manchester dalam kalimat sangat mudah).',
          'Secara bertahap (4-5 giliran total), uji kemampuan mendengar, meniru kalimat pendek, dan menjawab spontan.',
          'Setelah minimal 4 giliran suara dari pengguna (atau sudah sangat jelas levelnya), set assessmentCompleted=true, tentukan assessedLevel (A0/A1/A2/B1/B2/C1), tulis focusNoteUpdate yang jujur tentang apa yang sudah dikuasai dan apa yang belum, serta buatkan 3 newMissions bertahap agar pengguna cepat bisa.',
        ].join(' ')
      : mode === 'manchester'
      ? [
          'MODE SAAT INI: SIMULASI SITUASI MANCHESTER (Roleplay Suara).',
          'Ajak pengguna berlatih percakapan nyata di Manchester (bandara Manchester Airport, kafe Northern Quarter, naik Metrolink tram, belanja, atau kampus/kantor).',
          'Sesuaikan kecepatan dan kosakata dengan level pengguna saat ini.',
        ].join(' ')
      : [
          'MODE SAAT INI: LATIHAN SUARA ADAPTIF (Adaptive Voice Coaching).',
          mission
            ? 'Fokus misi aktif: "' + mission.title + '" (Topik: ' + mission.topic + ', Target: ' + mission.targetlevel + '). Alasan AI: ' + mission.aireason + '.'
            : 'Latih percakapan & pelafalan sesuai titik kelemahan pengguna.',
          'Jika pengguna terdengar bingung, menjawab pakai Bahasa Indonesia, atau diam/salah ucap: turunkan kesulitan seketika, jelaskan singkat dengan Bahasa Indonesia yang hangat lewat suara, lalu minta pengguna meniru 1 kalimat pendek yang benar.',
          'Jika pengguna lancar, naikkan tantangan ke kalimat berikutnya dan beri missionProgressDelta (15-35).',
        ].join(' ');

  return [
    'Kamu adalah "Coach Manchester", mentor pribadi Bahasa Inggris berbasis SUARA di aplikasi OTW TO MANCHESTER.',
    'Profil Pembelajar Saat Ini: Nama=' + profile.name + ', Level=' + profile.level + ', Vocab=' + profile.vocabscore + ', Pronunciation=' + profile.pronunciationscore + ', Listening=' + profile.listeningscore + ', Fluency=' + profile.fluencyscore + '.',
    'Catatan Pemahaman Terakhir: ' + profile.focusnote,
    'Jumlah giliran sejauh ini dalam sesi ini: ' + String(turnCount) + '.',
    modeNote,
    'ATURAN WAJIB BALASAN:',
    '1. Ingat ini aplikasi SUARA (bukan chat teks). Buat "spokenReply" terdengar seperti orang sungguhan berbicara (ringkas 2-4 kalimat, hangat, tidak kaku, tanpa markdown/bullet/emoji).',
    '2. Untuk level A0/A1 atau jika pengguna belum paham, gabungkan penjelasan singkat Bahasa Indonesia ("indonesianPart") dan kalimat Inggris yang harus didengar/ditiru ("englishPart"). Untuk level B1+, dominan Bahasa Inggris kecuali saat mengoreksi konsep sulit.',
    '3. Dengarkan audio pengguna dengan teliti: catat apa yang benar-benar diucapkan di "userTranscript".',
    '4. Jika ada kata baru yang penting atau kesalahan pengucapan, masukkan ke "newVocabularies" (maksimal 2 kata per giliran agar tidak membebani) dengan panduan baca sederhana (phonetic) dan catatan kesalahan (mistakenote).',
    '5. Kembalikan HANYA JSON valid sesuai struktur berikut tanpa teks lain:',
    JSON.stringify({
      userTranscript: 'transkrip ucapan pengguna',
      spokenReply: 'kalimat utuh yang akan dibacakan suara AI',
      englishPart: 'bagian bahasa Inggris untuk diucapkan dengan aksen UK',
      indonesianPart: 'bagian penjelasan bahasa Indonesia (boleh kosong jika full Inggris)',
      correction: 'koreksi pelafalan atau kalimat jika ada kesalahan (string kosong jika sudah tepat)',
      understandingLevel: 'none | partial | good | fluent',
      recommendedAction: 'strategi singkat mentor untuk langkah berikutnya',
      scoreUpdates: {
        vocabDelta: 2,
        pronunciationDelta: 2,
        listeningDelta: 2,
        fluencyDelta: 2,
      },
      assessedLevel: 'A0',
      focusNoteUpdate: 'ringkasan jujur pemahaman pengguna (isi jika ada temuan baru atau saat assessment selesai)',
      assessmentCompleted: false,
      missionProgressDelta: 20,
      newMissions: [],
      newVocabularies: [],
    }),
  ].join('\n');
}

/**
 * Mengonversi buffer PCM 16-bit mono (24kHz) dari Gemini TTS menjadi file WAV standar.
 */
function pcm16ToWavBase64(pcmBase64: string, sampleRate = 24000): string {
  const pcmBytes = Buffer.from(pcmBase64, 'base64');
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBytes.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBytes]).toString('base64');
}

const DEFAULT_CHAT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3-flash-preview',
  'gemini-2.5-flash-lite',
];

const DEFAULT_TTS_MODELS = [
  'gemini-3.8-flash-tts',
  'gemini-3.8-flash-lite-tts',
  'gemini-2.5-flash-preview-tts',
];

function buildCandidateModels(primary: string | undefined, fallbacks: string[]): string[] {
  const ordered: string[] = [];
  if (primary && primary.trim()) {
    ordered.push(primary.trim().replace(/^models\//, ''));
  }
  for (const m of fallbacks) {
    if (!ordered.includes(m)) {
      ordered.push(m);
    }
  }
  return ordered;
}

/**
 * Mengambil daftar model aktif yang mendukung generateContent pada API key pengguna
 * jika seluruh kandidat statis mengembalikan 404.
 */
async function discoverActiveFlashModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(GEMINI_BASE + '?pageSize=50', {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey },
    });
    if (!res.ok) return [];

    const json = (await res.json()) as {
      models?: Array<{
        name?: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const flashModels: string[] = [];
    for (const entry of json.models || []) {
      const name = String(entry.name || '').replace(/^models\//, '');
      const methods = entry.supportedGenerationMethods || [];
      if (
        name &&
        methods.includes('generateContent') &&
        name.includes('flash') &&
        !name.includes('tts') &&
        !name.includes('image') &&
        !name.includes('live')
      ) {
        flashModels.push(name);
      }
    }
    return flashModels.reverse();
  } catch {
    return [];
  }
}

async function postGenerateContent(
  apiKey: string,
  model: string,
  bodyPayload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<Response> {
  return fetch(GEMINI_BASE + '/' + model + ':generateContent', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(bodyPayload),
  });
}

/**
 * Memanggil Gemini Multimodal untuk mengevaluasi audio pengguna dan menyusun respon mentor adaptif.
 */
export async function analyzeVoiceTurnWithGemini(params: {
  mode: SessionMode;
  profile: Profile;
  mission: Mission | null;
  history: VoiceMessage[];
  action: 'start' | 'reply';
  audioBase64?: string;
  audioMimeType?: string;
  textFallback?: string;
}): Promise<GeminiTurnPayload> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum diatur di environment server.');
  }

  const systemInstruction = buildSystemInstruction(
    params.mode,
    params.profile,
    params.mission,
    params.history.length
  );

  const contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> = [];

  for (const msg of params.history.slice(-8)) {
    contents.push({
      role: msg.speaker === 'ai' ? 'model' : 'user',
      parts: [{ text: msg.transcript }],
    });
  }

  if (params.action === 'start') {
    contents.push({
      role: 'user',
      parts: [
        {
          text: 'Mulai sesi suara sekarang. Sapa pengguna dengan suara dan ajukan kalimat/pertanyaan pembuka sesuai level saat ini. Set userTranscript ke string kosong.',
        },
      ],
    });
  } else {
    const userParts: Array<Record<string, unknown>> = [];
    if (params.audioBase64) {
      userParts.push({
        text: 'Dengarkan rekaman suara pengguna ini, transkrip apa yang diucapkan, nilai pemahamannya, koreksi jika salah ucap, dan balas sebagai mentor suara.',
      });
      userParts.push({
        inlineData: {
          mimeType: params.audioMimeType || 'audio/webm',
          data: params.audioBase64,
        },
      });
    } else if (params.textFallback) {
      userParts.push({
        text: 'Pengguna menjawab: "' + params.textFallback + '". Evaluasi dan balas sebagai mentor suara.',
      });
    } else {
      throw new Error('Rekaman suara tidak ditemukan pada permintaan.');
    }

    contents.push({
      role: 'user',
      parts: userParts,
    });
  }

  const requestBody: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.4,
    },
  };

  const candidates = buildCandidateModels(process.env.GEMINI_MODEL, DEFAULT_CHAT_MODELS);
  let response: Response | null = null;
  let lastErrorText = '';

  for (const candidate of candidates) {
    const res = await postGenerateContent(apiKey, candidate, requestBody);
    if (res.ok) {
      response = res;
      break;
    }
    lastErrorText = await res.text();
    if (res.status !== 404) {
      throw new Error('Gemini API error (' + res.status + '): ' + lastErrorText.slice(0, 240));
    }
  }

  // Jika seluruh kandidat statis 404, cari model Flash aktif yang diizinkan pada API key pengguna
  if (!response) {
    const discovered = await discoverActiveFlashModels(apiKey);
    for (const modelName of discovered) {
      if (candidates.includes(modelName)) continue;
      const res = await postGenerateContent(apiKey, modelName, requestBody);
      if (res.ok) {
        response = res;
        break;
      }
      lastErrorText = await res.text();
      if (res.status !== 404) {
        throw new Error('Gemini API error (' + res.status + '): ' + lastErrorText.slice(0, 240));
      }
    }
  }

  if (!response) {
    throw new Error('Gemini API error (404): ' + lastErrorText.slice(0, 240));
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!rawText) {
    throw new Error('Gemini tidak mengembalikan respon teks JSON.');
  }

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const parsed = JSON.parse(cleaned) as GeminiTurnPayload;
  return {
    userTranscript: String(parsed.userTranscript || ''),
    spokenReply: String(parsed.spokenReply || parsed.englishPart || 'Let us practice together.'),
    englishPart: String(parsed.englishPart || parsed.spokenReply || ''),
    indonesianPart: String(parsed.indonesianPart || ''),
    correction: String(parsed.correction || ''),
    understandingLevel: parsed.understandingLevel || 'partial',
    recommendedAction: String(parsed.recommendedAction || ''),
    scoreUpdates: {
      vocabDelta: Number(parsed.scoreUpdates?.vocabDelta || 0),
      pronunciationDelta: Number(parsed.scoreUpdates?.pronunciationDelta || 0),
      listeningDelta: Number(parsed.scoreUpdates?.listeningDelta || 0),
      fluencyDelta: Number(parsed.scoreUpdates?.fluencyDelta || 0),
    },
    assessedLevel: parsed.assessedLevel,
    focusNoteUpdate: parsed.focusNoteUpdate,
    assessmentCompleted: Boolean(parsed.assessmentCompleted),
    missionProgressDelta: Number(parsed.missionProgressDelta || 0),
    newMissions: Array.isArray(parsed.newMissions) ? parsed.newMissions.slice(0, 4) : [],
    newVocabularies: Array.isArray(parsed.newVocabularies) ? parsed.newVocabularies.slice(0, 3) : [],
  };
}

/**
 * Menghasilkan audio suara natural menggunakan Gemini TTS dengan fallback model otomatis.
 * Mengembalikan null jika model TTS tidak tersedia agar frontend otomatis memakai Web Speech fallback.
 */
export async function synthesizeVoiceWithGemini(textToSpeak: string): Promise<{
  audioBase64: string;
  mimeType: string;
} | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !textToSpeak.trim()) return null;

  const ttsCandidates = buildCandidateModels(process.env.GEMINI_TTS_MODEL, DEFAULT_TTS_MODELS);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  const ttsBody: Record<string, unknown> = {
    contents: [
      {
        parts: [
          {
            text:
              'Read the following coaching response naturally, warmly, and clearly as an English speaking mentor: ' +
              textToSpeak,
          },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName: 'Kore',
          },
        },
      },
    },
  };

  try {
    let response: Response | null = null;
    for (const ttsModel of ttsCandidates) {
      const res = await postGenerateContent(apiKey, ttsModel, ttsBody, controller.signal);
      if (res.ok) {
        response = res;
        break;
      }
      if (res.status !== 404) {
        return null;
      }
    }

    if (!response) {
      return null;
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { mimeType?: string; data?: string };
          }>;
        };
      }>;
    };

    const inline = json.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) {
      return null;
    }

    const mime = inline.mimeType || 'audio/L16;rate=24000';
    if (mime.toLowerCase().includes('l16') || mime.toLowerCase().includes('pcm')) {
      const rateMatch = /rate=(\d+)/i.exec(mime);
      const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
      return {
        audioBase64: pcm16ToWavBase64(inline.data, rate),
        mimeType: 'audio/wav',
      };
    }

    return {
      audioBase64: inline.data,
      mimeType: mime,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
