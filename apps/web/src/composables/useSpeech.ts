import { ref } from 'vue';
import { useAppStore } from '@/stores/app';

const isSpeaking = ref(false);
let activeAudio: HTMLAudioElement | null = null;
const blobCache = new Map<string, string>();
let serverTtsCooldownUntil = 0;

function pickBestChineseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const zhVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('zh'));
  if (zhVoices.length === 0) return null;

  // Prefer Apple's high quality Mandarin voices on iPhone / MacBook
  const preferred = ['tingting', 'ting-ting', 'meijia', 'sinji', 'xiaoxiao', 'zh-cn'];
  for (const name of preferred) {
    const found = zhVoices.find(
      (v) => v.name.toLowerCase().includes(name) || v.lang.toLowerCase() === name
    );
    if (found) return found;
  }
  return zhVoices[0] ?? null;
}

function speakWithBrowser(text: string, rate: 'normal' | 'slow'): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = rate === 'slow' ? 0.68 : 0.95;
    const voice = pickBestChineseVoice();
    if (voice) utterance.voice = voice;

    isSpeaking.value = true;
    utterance.onend = () => {
      isSpeaking.value = false;
      resolve();
    };
    utterance.onerror = () => {
      isSpeaking.value = false;
      resolve();
    };
    window.speechSynthesis.speak(utterance);
  });
}

export function useSpeech() {
  const store = useAppStore();

  function stop() {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
      activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    isSpeaking.value = false;
  }

  async function speak(text: string, customRate?: 'normal' | 'slow') {
    const clean = text.trim();
    if (!clean) return;
    stop();

    const rate = customRate ?? store.settings.speechRate;
    const engine = store.settings.ttsEngine;

    if (engine === 'browser' || Date.now() < serverTtsCooldownUntil) {
      await speakWithBrowser(clean, rate);
      return;
    }

    // Try server TTS (cached on disk & SW), fallback seamlessly to Apple Web Speech API
    const cacheKey = clean;
    try {
      isSpeaking.value = true;
      let objectUrl = blobCache.get(cacheKey);
      if (!objectUrl) {
        const url = `/api/tts?text=${encodeURIComponent(clean)}`;
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const res = await fetch(url, { credentials: 'include', signal: controller.signal });
          if (!res.ok) {
            throw new Error(`TTS HTTP ${res.status}`);
          }
          const blob = await res.blob();
          objectUrl = URL.createObjectURL(blob);
          blobCache.set(cacheKey, objectUrl);
        } finally {
          clearTimeout(timer);
        }
      }

      const audio = new Audio(objectUrl);
      const pitchAudio = audio as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
      };
      pitchAudio.preservesPitch = true;
      pitchAudio.webkitPreservesPitch = true;
      audio.playbackRate = rate === 'slow' ? 0.72 : 1.0;

      activeAudio = audio;
      await new Promise<void>((resolve, reject) => {
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error('Audio playback failed'));
        audio.play().catch(reject);
      });
      isSpeaking.value = false;
    } catch {
      serverTtsCooldownUntil = Date.now() + 60_000;
      isSpeaking.value = false;
      await speakWithBrowser(clean, rate);
    }
  }

  return {
    isSpeaking,
    speak,
    stop,
  };
}
