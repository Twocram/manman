import {
  cacheGet,
  cacheSet,
  outboxEnqueue,
  outboxList,
  outboxRemove,
} from '@/utils/offline';

export type Rating = 'again' | 'hard' | 'good' | 'easy';

export interface WordItem {
  id: number;
  hanzi: string;
  pinyin: string;
  translation: string;
  lesson_slug: string;
  lesson_title: string;
  lesson_order: number;
  hsk_level: number | null;
  radicals: string;
  mnemonic: string;
  example_zh: string;
  example_pinyin: string;
  example_ru: string;
  is_custom: number;
  reps: number;
  interval_days: number;
  ease_factor: number;
  lapses: number;
  next_review_at: string | null;
  writing_reps: number;
  writing_mastery: number;
  intervalPreview?: Record<Rating, string>;
}

export interface LessonSummary {
  slug: string;
  title: string;
  hsk_level: number | null;
  lesson_order: number;
  total: number;
  learned: number;
  due: number;
  writing_mastered: number;
}

export interface TodayStats {
  totalWords: number;
  dueCount: number;
  newCount: number;
  learnedCount: number;
  writingMastered: number;
  hardCount?: number;
  todayReviews: number;
  dailyGoal: number;
  streakDays: number;
  activity14d: { date: string; count: number }[];
  toneAccuracy: number | null;
  toneTotal: number;
  byLevel: { level: number; total: number; learned: number }[];
}

export interface DailyPhrase {
  id: number;
  zh: string;
  pinyin: string;
  ru: string;
  note: string;
  author: string;
  target_date: string | null;
  is_custom: number;
  created_at: string;
}

export interface DialogueLine {
  speaker: 'A' | 'B';
  name: string;
  zh: string;
  pinyin: string;
  ru: string;
}

export interface DialogueVocab {
  hanzi: string;
  pinyin: string;
  ru: string;
}

export interface DialogueItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  hskLevel: number;
  isCustom: boolean;
  lines: DialogueLine[];
  vocab: DialogueVocab[];
}

export interface StoryToken {
  text: string;
  pinyin: string;
  ru: string;
  isPunctuation?: boolean;
}

export interface StorySentence {
  zh: string;
  pinyin: string;
  ru: string;
  tokens: StoryToken[];
}

export interface StoryItem {
  id: number;
  slug: string;
  title_zh: string;
  title_pinyin: string;
  title_ru: string;
  hskLevel: number;
  isCustom: boolean;
  sentences: StorySentence[];
  createdAt?: string;
}

export interface AiStatus {
  configured: boolean;
  model: string;
  whisperModel?: string;
}

export interface ExtractedWord {
  hanzi: string;
  pinyin: string;
  translation: string;
  radicals: string;
  mnemonic: string;
  example_zh: string;
  example_pinyin: string;
  example_ru: string;
  alreadyExists?: boolean;
}

export interface WordExplanation {
  summary: string;
  usageTip: string;
  commonMistake: string;
  extraExample: {
    zh: string;
    pinyin: string;
    ru: string;
  };
  cached?: boolean;
}

export interface PronunciationResult {
  transcript: string;
  matched: boolean;
  score: number;
  feedback: string;
}

export interface AiChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiChatReply {
  reply_zh: string;
  reply_pinyin: string;
  reply_ru: string;
  feedback_ru: string | null;
  suggestions: { zh: string; pinyin: string; ru: string }[];
}

export interface UserSettings {
  dailyGoal: number;
  ttsEngine: 'server' | 'browser';
  speechRate: 'normal' | 'slow';
  theme: 'light' | 'dark';
  showToneColors: boolean;
  autoPlayAudio: boolean;
  pinEnabled: boolean;
}

function isNetworkFailure(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message : '';
  return /failed to fetch|networkerror|load failed|network request failed/i.test(msg);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent('manman:unauthorized'));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string; message?: string }).error ||
        (data as { message?: string }).message ||
        `HTTP ${res.status}`
    );
  }
  return data as T;
}

/**
 * Network-first GET with seamless IndexedDB fallback when offline (subway / flight).
 */
async function cachedGet<T>(path: string): Promise<T> {
  try {
    const data = await request<T>(path);
    await cacheSet(path, data);
    return data;
  } catch (err) {
    if (isNetworkFailure(err)) {
      const cached = await cacheGet<T>(path);
      if (cached !== null) {
        return cached;
      }
    }
    throw err;
  }
}

let flushingPromise: Promise<number> | null = null;

export async function flushOfflineOutbox(): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  if (flushingPromise) return flushingPromise;

  flushingPromise = (async () => {
    const items = await outboxList();
    if (items.length === 0) return 0;

    let flushed = 0;
    for (const item of items) {
      if (!item.id) continue;
      try {
        if (item.kind === 'review') {
          await request('/api/study/review', {
            method: 'POST',
            body: JSON.stringify(item.payload),
          });
        } else if (item.kind === 'writing') {
          await request('/api/study/writing', {
            method: 'POST',
            body: JSON.stringify(item.payload),
          });
        } else if (item.kind === 'tone') {
          await request('/api/study/tone', {
            method: 'POST',
            body: JSON.stringify(item.payload),
          });
        }
        await outboxRemove(item.id);
        flushed += 1;
      } catch (err) {
        if (isNetworkFailure(err)) {
          break; // Stop until network returns
        }
        // Non-network error (e.g. deleted word) — drop item so queue doesn't jam
        await outboxRemove(item.id);
      }
    }
    return flushed;
  })();

  try {
    return await flushingPromise;
  } finally {
    flushingPromise = null;
  }
}

export const api = {
  authStatus: () => request<{ pinEnabled: boolean; authenticated: boolean }>('/api/auth/status'),
  login: (pin: string) =>
    request<{ ok: boolean }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  setPin: (newPin: string) =>
    request<{ ok: boolean; pinEnabled: boolean }>('/api/auth/pin', {
      method: 'POST',
      body: JSON.stringify({ newPin }),
    }),

  getToday: () => cachedGet<TodayStats>('/api/study/today'),
  getQueue: async (params: { mode?: string; lesson?: string; hsk?: string; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.mode) qs.set('mode', params.mode);
    if (params.lesson) qs.set('lesson', params.lesson);
    if (params.hsk && params.hsk !== 'all') qs.set('hsk', params.hsk);
    if (params.limit) qs.set('limit', String(params.limit));
    const path = `/api/study/queue?${qs.toString()}`;
    try {
      return await cachedGet<{ cards: WordItem[] }>(path);
    } catch (err) {
      // If specific queue wasn't cached yet while offline, build queue from cached full word list!
      if (isNetworkFailure(err)) {
        const allWords = await cacheGet<{ words: WordItem[] }>('/api/words?');
        if (allWords?.words?.length) {
          let filtered = allWords.words;
          if (params.lesson) {
            filtered = filtered.filter((w) => w.lesson_slug === params.lesson);
          } else if (params.hsk && ['1', '2', '3'].includes(params.hsk)) {
            filtered = filtered.filter((w) => w.hsk_level === Number(params.hsk));
          }
          return { cards: filtered.slice(0, params.limit ?? 15) };
        }
      }
      throw err;
    }
  },
  submitReview: async (wordId: number, rating: Rating) => {
    try {
      return await request<{ ok: boolean }>('/api/study/review', {
        method: 'POST',
        body: JSON.stringify({ wordId, rating }),
      });
    } catch (err) {
      if (isNetworkFailure(err)) {
        await outboxEnqueue({ kind: 'review', payload: { wordId, rating } });
        return { ok: true };
      }
      throw err;
    }
  },
  submitWriting: async (wordId: number, mistakes: number, totalStrokes: number) => {
    try {
      return await request<{
        ok: boolean;
        accuracy: number;
        writingMastery: number;
        writingReps: number;
      }>('/api/study/writing', {
        method: 'POST',
        body: JSON.stringify({ wordId, mistakes, totalStrokes }),
      });
    } catch (err) {
      if (isNetworkFailure(err)) {
        await outboxEnqueue({ kind: 'writing', payload: { wordId, mistakes, totalStrokes } });
        const total = Math.max(1, totalStrokes);
        const accuracy = Math.max(0, Math.min(100, Math.round(((total - mistakes * 0.5) / total) * 100)));
        return { ok: true, accuracy, writingMastery: accuracy, writingReps: 1 };
      }
      throw err;
    }
  },
  submitTone: async (correct: boolean) => {
    try {
      return await request<{ ok: boolean }>('/api/study/tone', {
        method: 'POST',
        body: JSON.stringify({ correct }),
      });
    } catch (err) {
      if (isNetworkFailure(err)) {
        await outboxEnqueue({ kind: 'tone', payload: { correct } });
        return { ok: true };
      }
      throw err;
    }
  },

  getLessons: (hsk?: string) => {
    const qs = new URLSearchParams();
    if (hsk && hsk !== 'all') qs.set('hsk', hsk);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return cachedGet<{ lessons: LessonSummary[] }>(`/api/lessons${suffix}`);
  },
  getWords: (params: { lesson?: string; hsk?: string; q?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.lesson) qs.set('lesson', params.lesson);
    if (params.hsk && params.hsk !== 'all') qs.set('hsk', params.hsk);
    if (params.q) qs.set('q', params.q);
    return cachedGet<{ words: WordItem[] }>(`/api/words?${qs.toString()}`);
  },
  createWord: (payload: {
    hanzi: string;
    pinyin: string;
    translation: string;
    deckName?: string;
    radicals?: string;
    mnemonic?: string;
    example_zh?: string;
    example_pinyin?: string;
    example_ru?: string;
  }) =>
    request<{ word: WordItem }>('/api/words', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createWordsBatch: (words: ExtractedWord[], deckName?: string) =>
    request<{
      ok: boolean;
      addedCount: number;
      skippedCount: number;
      deckSlug: string;
      deckTitle: string;
    }>('/api/words/batch', {
      method: 'POST',
      body: JSON.stringify({ words, deckName }),
    }),
  updateWord: (id: number, payload: Partial<WordItem>) =>
    request<{ word: WordItem }>(`/api/words/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteWord: (id: number) =>
    request<{ ok: boolean }>(`/api/words/${id}`, { method: 'DELETE' }),

  getDialogues: (hsk?: string) => {
    const qs = new URLSearchParams();
    if (hsk && hsk !== 'all') qs.set('hsk', hsk);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return cachedGet<{ dialogues: DialogueItem[] }>(`/api/dialogues${suffix}`);
  },
  getDialogue: (slug: string) =>
    cachedGet<{ dialogue: DialogueItem }>(`/api/dialogues/${encodeURIComponent(slug)}`),

  getStories: (hsk?: string) => {
    const qs = new URLSearchParams();
    if (hsk && hsk !== 'all') qs.set('hsk', hsk);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return cachedGet<{ stories: StoryItem[] }>(`/api/stories${suffix}`);
  },
  generateStory: (hskLevel: number, topic?: string) =>
    request<{ story: StoryItem }>('/api/stories/generate', {
      method: 'POST',
      body: JSON.stringify({ hskLevel, topic }),
    }),
  deleteStory: (id: number) =>
    request<{ ok: boolean }>(`/api/stories/${id}`, { method: 'DELETE' }),

  getTodayPhrase: () => cachedGet<{ phrase: DailyPhrase | null }>('/api/phrases/today'),
  getPhrases: () => cachedGet<{ phrases: DailyPhrase[] }>('/api/phrases'),
  createPhrase: (payload: {
    zh: string;
    pinyin: string;
    ru: string;
    note?: string;
    author?: string;
    targetDate?: string;
  }) =>
    request<{ phrase: DailyPhrase }>('/api/phrases', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePhrase: (id: number) =>
    request<{ ok: boolean }>(`/api/phrases/${id}`, { method: 'DELETE' }),

  getAiStatus: () => request<AiStatus>('/api/ai/status'),
  extractPhoto: (imageDataUrl: string) =>
    request<{ words: ExtractedWord[] }>('/api/ai/extract-photo', {
      method: 'POST',
      body: JSON.stringify({ imageDataUrl }),
    }),
  extractText: (text: string) =>
    request<{ words: ExtractedWord[]; source: 'ai' | 'local' }>('/api/ai/extract-text', {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  enrichWord: (input: string) =>
    request<{ word: ExtractedWord }>('/api/ai/enrich-word', {
      method: 'POST',
      body: JSON.stringify({ input }),
    }),
  explainWord: (wordId: number) =>
    request<{ explanation: WordExplanation }>('/api/ai/explain', {
      method: 'POST',
      body: JSON.stringify({ wordId }),
    }),
  checkPronunciation: async (audioBlob: Blob, filename: string, targetHanzi?: string) => {
    const form = new FormData();
    form.append('audio', audioBlob, filename);
    if (targetHanzi) form.append('targetHanzi', targetHanzi);

    const res = await fetch('/api/ai/pronunciation', {
      method: 'POST',
      credentials: 'include',
      body: form,
    });
    if (res.status === 401) {
      window.dispatchEvent(new CustomEvent('manman:unauthorized'));
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string; message?: string }).error ||
          (data as { message?: string }).message ||
          `HTTP ${res.status}`
      );
    }
    return data as { result: PronunciationResult };
  },
  aiChat: (payload: {
    scenario: string;
    hskLevel: number;
    history: AiChatTurn[];
    userMessage?: string;
  }) =>
    request<{ reply: AiChatReply }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSettings: () => cachedGet<UserSettings>('/api/settings'),
  updateSettings: (payload: Partial<Omit<UserSettings, 'pinEnabled'>>) =>
    request<{ ok: boolean }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
