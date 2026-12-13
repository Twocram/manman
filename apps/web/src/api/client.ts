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
  todayReviews: number;
  dailyGoal: number;
  streakDays: number;
  activity14d: { date: string; count: number }[];
  toneAccuracy: number | null;
  toneTotal: number;
  byLevel: { level: number; total: number; learned: number }[];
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

export interface AiFeatureQuota {
  usedToday: number;
  dailyLimit: number;
  remainingToday: number;
}

export interface AiStatus {
  configured: boolean;
  model: string;
  whisperModel?: string;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  features?: {
    photo_scan: AiFeatureQuota;
    enrich: AiFeatureQuota;
    explain: AiFeatureQuota;
    pronunciation: AiFeatureQuota;
    chat: AiFeatureQuota;
  };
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
  pinEnabled: boolean;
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

  getToday: () => request<TodayStats>('/api/study/today'),
  getQueue: (params: { mode?: string; lesson?: string; hsk?: string; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.mode) qs.set('mode', params.mode);
    if (params.lesson) qs.set('lesson', params.lesson);
    if (params.hsk && params.hsk !== 'all') qs.set('hsk', params.hsk);
    if (params.limit) qs.set('limit', String(params.limit));
    return request<{ cards: WordItem[] }>(`/api/study/queue?${qs.toString()}`);
  },
  submitReview: (wordId: number, rating: Rating) =>
    request<{ ok: boolean }>('/api/study/review', {
      method: 'POST',
      body: JSON.stringify({ wordId, rating }),
    }),
  submitWriting: (wordId: number, mistakes: number, totalStrokes: number) =>
    request<{ ok: boolean; accuracy: number; writingMastery: number; writingReps: number }>(
      '/api/study/writing',
      {
        method: 'POST',
        body: JSON.stringify({ wordId, mistakes, totalStrokes }),
      }
    ),
  submitTone: (correct: boolean) =>
    request<{ ok: boolean }>('/api/study/tone', {
      method: 'POST',
      body: JSON.stringify({ correct }),
    }),

  getLessons: (hsk?: string) => {
    const qs = new URLSearchParams();
    if (hsk && hsk !== 'all') qs.set('hsk', hsk);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ lessons: LessonSummary[] }>(`/api/lessons${suffix}`);
  },
  getWords: (params: { lesson?: string; hsk?: string; q?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.lesson) qs.set('lesson', params.lesson);
    if (params.hsk && params.hsk !== 'all') qs.set('hsk', params.hsk);
    if (params.q) qs.set('q', params.q);
    return request<{ words: WordItem[] }>(`/api/words?${qs.toString()}`);
  },
  createWord: (payload: {
    hanzi: string;
    pinyin: string;
    translation: string;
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
  createWordsBatch: (words: ExtractedWord[]) =>
    request<{ ok: boolean; addedCount: number; skippedCount: number }>('/api/words/batch', {
      method: 'POST',
      body: JSON.stringify({ words }),
    }),
  getAiStatus: () => request<AiStatus>('/api/ai/status'),
  extractPhoto: (imageDataUrl: string) =>
    request<{ words: ExtractedWord[]; quota: AiStatus }>('/api/ai/extract-photo', {
      method: 'POST',
      body: JSON.stringify({ imageDataUrl }),
    }),
  enrichWord: (input: string) =>
    request<{ word: ExtractedWord; quota: AiStatus }>('/api/ai/enrich-word', {
      method: 'POST',
      body: JSON.stringify({ input }),
    }),
  explainWord: (wordId: number) =>
    request<{ explanation: WordExplanation; quota: AiStatus }>('/api/ai/explain', {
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
    return data as { result: PronunciationResult; quota: AiStatus };
  },
  aiChat: (payload: {
    scenario: string;
    hskLevel: number;
    history: AiChatTurn[];
    userMessage?: string;
  }) =>
    request<{ reply: AiChatReply; quota: AiStatus }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify(payload),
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
    return request<{ dialogues: DialogueItem[] }>(`/api/dialogues${suffix}`);
  },
  getDialogue: (slug: string) =>
    request<{ dialogue: DialogueItem }>(`/api/dialogues/${encodeURIComponent(slug)}`),

  getSettings: () => request<UserSettings>('/api/settings'),
  updateSettings: (payload: Partial<Omit<UserSettings, 'pinEnabled'>>) =>
    request<{ ok: boolean }>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
