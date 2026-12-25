/**
 * Utilitas pemutaran suara AI (Audio Base64 dari Gemini TTS + fallback Web Speech en-GB/id-ID).
 */

let currentAudioElement: HTMLAudioElement | null = null;

export function stopAllAiSpeech(): void {
  if (currentAudioElement) {
    currentAudioElement.pause();
    currentAudioElement.currentTime = 0;
    currentAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function playAudioBase64(
  base64: string,
  mimeType: string,
  playbackRate = 1
): Promise<void> {
  return new Promise((resolve, reject) => {
    stopAllAiSpeech();
    const audio = new Audio('data:' + mimeType + ';base64,' + base64);
    audio.playbackRate = playbackRate;
    currentAudioElement = audio;

    audio.onended = () => {
      currentAudioElement = null;
      resolve();
    };
    audio.onerror = () => {
      currentAudioElement = null;
      reject(new Error('Gagal memutar audio AI.'));
    };

    audio.play().catch((err) => {
      currentAudioElement = null;
      reject(err);
    });
  });
}

function speakUtterance(text: string, lang: string, rate: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) {
      resolve();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
    if (preferred) {
      utterance.voice = preferred;
    }

    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

export async function speakWithBrowserFallback(params: {
  spokenReply: string;
  englishPart?: string;
  indonesianPart?: string;
  rate?: number;
}): Promise<void> {
  stopAllAiSpeech();
  const rate = params.rate || 1;

  if (params.indonesianPart && params.englishPart) {
    await speakUtterance(params.indonesianPart, 'id-ID', rate);
    await speakUtterance(params.englishPart, 'en-GB', rate);
    return;
  }

  if (params.englishPart) {
    await speakUtterance(params.englishPart, 'en-GB', rate);
    return;
  }

  await speakUtterance(params.spokenReply, 'en-GB', rate);
}

export function speakSingleWordBritish(text: string, rate = 0.92): void {
  stopAllAiSpeech();
  void speakUtterance(text, 'en-GB', rate);
}
