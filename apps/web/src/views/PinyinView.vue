<script setup lang="ts">
import { AudioLines, Check, RotateCw, Volume2, X } from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import { useSpeech } from '@/composables/useSpeech';
import { useAppStore } from '@/stores/app';
import {
  BEGINNER_PINYIN_GROUPS,
  TONE_QUIZ_POOL,
  type PinyinGroupItem,
  type ToneQuizItem,
} from '@/utils/pinyin';

const route = useRoute();
const store = useAppStore();
const { speak } = useSpeech();

const activeTab = ref<'chart' | 'quiz'>(route.query.tab === 'quiz' ? 'quiz' : 'chart');
const selectedSyllable = ref<PinyinGroupItem>(BEGINNER_PINYIN_GROUPS[0]!.items[0]!);

// Tone quiz state
const currentQuiz = ref<ToneQuizItem>(pickRandomQuiz());
const pickedTone = ref<number | null>(null);
const quizStreak = ref(0);
const quizCorrect = ref(0);
const quizTotal = ref(0);

const TONE_INFO = [
  { num: 1 as const, mark: 'ˉ', name: '1-й тон', desc: 'Высокий ровный', path: 'M 10 14 L 54 14' },
  { num: 2 as const, mark: 'ˊ', name: '2-й тон', desc: 'Восходящий (как вопрос «да?»)', path: 'M 10 32 L 54 12' },
  { num: 3 as const, mark: 'ˇ', name: '3-й тон', desc: 'Низкий, ныряет вниз и вверх', path: 'M 10 24 Q 30 42 54 18' },
  { num: 4 as const, mark: 'ˋ', name: '4-й тон', desc: 'Резко падающий вниз', path: 'M 10 12 L 54 34' },
];

function pickRandomQuiz(exclude?: string): ToneQuizItem {
  const candidates = TONE_QUIZ_POOL.filter((item) => item.char !== exclude);
  return candidates[Math.floor(Math.random() * candidates.length)] ?? TONE_QUIZ_POOL[0]!;
}

function selectSyllable(item: PinyinGroupItem) {
  selectedSyllable.value = item;
  speak(item.chars[0], 'normal');
}

function playQuizAudio(rate: 'normal' | 'slow' = 'normal') {
  speak(currentQuiz.value.char, rate);
}

async function guessTone(toneNum: 1 | 2 | 3 | 4) {
  if (pickedTone.value !== null) return;
  pickedTone.value = toneNum;
  const isRight = toneNum === currentQuiz.value.tone;
  quizTotal.value += 1;
  if (isRight) {
    quizCorrect.value += 1;
    quizStreak.value += 1;
  } else {
    quizStreak.value = 0;
  }

  try {
    await api.submitTone(isRight);
    store.loadToday();
  } catch {
    // non-fatal offline
  }
}

function nextQuiz() {
  pickedTone.value = null;
  currentQuiz.value = pickRandomQuiz(currentQuiz.value.char);
  playQuizAudio('normal');
}

onMounted(() => {
  if (route.query.tab === 'quiz') {
    activeTab.value = 'quiz';
  }
});
</script>

<template>
  <div class="space-y-4">
    <!-- Tab switcher -->
    <div class="flex items-center gap-1.5 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)] w-fit">
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
        :class="
          activeTab === 'chart'
            ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
            : 'text-[var(--text-secondary)]'
        "
        @click="activeTab = 'chart'"
      >
        Таблица и 4 тона
      </button>
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
        :class="
          activeTab === 'quiz'
            ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
            : 'text-[var(--text-secondary)]'
        "
        @click="activeTab = 'quiz'"
      >
        Тренажёр на слух
      </button>
    </div>

    <!-- TAB 1: Interactive Pinyin Chart -->
    <template v-if="activeTab === 'chart'">
      <!-- 4-tone legend -->
      <section class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div
          v-for="t in TONE_INFO"
          :key="t.num"
          class="cozy-card p-3.5 space-y-1.5"
        >
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold" :class="`tone-${t.num}`">{{ t.name }}</span>
            <svg viewBox="0 0 64 44" class="w-11 h-7" :class="`tone-${t.num}`">
              <path
                :d="t.path"
                fill="none"
                stroke="currentColor"
                stroke-width="4"
                stroke-linecap="round"
              />
            </svg>
          </div>
          <p class="text-[11px] text-[var(--text-secondary)] leading-snug">{{ t.desc }}</p>
        </div>
      </section>

      <!-- Active syllable 4-tone player -->
      <section class="cozy-card p-5 space-y-3 border-[var(--accent)]/40">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <span class="text-xs uppercase tracking-wider text-[var(--text-muted)]">Выбранный слог</span>
            <h2 class="text-xl font-bold">{{ selectedSyllable.base }}</h2>
          </div>
          <p class="text-xs text-[var(--text-secondary)]">{{ selectedSyllable.hint }}</p>
        </div>

        <div class="grid grid-cols-4 gap-2">
          <button
            v-for="(toneLabel, idx) in selectedSyllable.tones"
            :key="idx"
            type="button"
            class="cozy-btn cozy-btn-soft flex-col py-3 px-2 rounded-2xl"
            @click="speak(selectedSyllable.chars[idx]!, 'normal')"
          >
            <span class="text-lg sm:text-xl font-bold" :class="`tone-${idx + 1}`">{{ toneLabel }}</span>
            <span class="font-hanzi text-sm text-[var(--text-muted)]">{{ selectedSyllable.chars[idx] }}</span>
          </button>
        </div>
      </section>

      <!-- Grouped beginner syllables -->
      <section
        v-for="group in BEGINNER_PINYIN_GROUPS"
        :key="group.title"
        class="cozy-card p-5 space-y-3"
      >
        <div>
          <h3 class="text-sm font-bold">{{ group.title }}</h3>
          <p class="text-xs text-[var(--text-secondary)]">{{ group.subtitle }}</p>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            v-for="item in group.items"
            :key="item.base"
            type="button"
            class="p-3 rounded-xl border text-left transition cursor-pointer"
            :class="
              selectedSyllable.base === item.base
                ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                : 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            "
            @click="selectSyllable(item)"
          >
            <div class="flex items-center justify-between">
              <span class="font-bold text-base">{{ item.base }}</span>
              <Volume2 class="w-3.5 h-3.5 text-[var(--text-muted)]" />
            </div>
            <p class="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-2">
              {{ item.hint }}
            </p>
          </button>
        </div>
      </section>
    </template>

    <!-- TAB 2: Tone Listening Quiz -->
    <template v-else>
      <section class="cozy-card p-6 sm:p-8 text-center space-y-6">
        <div class="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>Серия: <strong class="text-[var(--text-primary)]">{{ quizStreak }}</strong></span>
          <span v-if="quizTotal > 0">
            Верно: {{ quizCorrect }} / {{ quizTotal }} ({{ Math.round((quizCorrect / quizTotal) * 100) }}%)
          </span>
        </div>

        <div class="space-y-4 py-2">
          <div class="w-20 h-20 mx-auto rounded-3xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <span v-if="pickedTone !== null" class="font-hanzi text-4xl font-medium">
              {{ currentQuiz.char }}
            </span>
            <AudioLines v-else class="w-9 h-9" />
          </div>

          <div v-if="pickedTone !== null" class="space-y-1">
            <div class="text-2xl font-bold" :class="`tone-${currentQuiz.tone}`">
              {{ currentQuiz.pinyin }}
            </div>
            <p class="text-sm text-[var(--text-secondary)]">
              {{ currentQuiz.char }} — {{ currentQuiz.meaning }} ({{ currentQuiz.tone }}-й тон)
            </p>
          </div>
          <div v-else>
            <p class="text-base font-bold">Какой тон ты слышишь?</p>
            <p class="text-xs text-[var(--text-secondary)] mt-0.5">
              Слог: <strong>{{ currentQuiz.base }}</strong> — послушай и выбери контур
            </p>
          </div>

          <div class="flex items-center justify-center gap-2">
            <AudioButton :text="currentQuiz.char" rate="normal" label="Послушать" />
            <AudioButton :text="currentQuiz.char" rate="slow" label="Медленно" />
          </div>
        </div>

        <!-- 4 Tone Choices -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            v-for="t in TONE_INFO"
            :key="t.num"
            type="button"
            :disabled="pickedTone !== null"
            class="cozy-btn flex-col py-4 px-3 rounded-2xl border-2 transition"
            :class="
              pickedTone === null
                ? 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--accent)]'
                : t.num === currentQuiz.tone
                  ? 'bg-[var(--sage-soft)] border-[var(--sage)]'
                  : pickedTone === t.num
                    ? 'bg-[var(--accent-soft)] border-[var(--tone-1)]'
                    : 'bg-[var(--bg-page)] border-[var(--border-subtle)] opacity-50'
            "
            @click="guessTone(t.num)"
          >
            <svg viewBox="0 0 64 44" class="w-12 h-8" :class="`tone-${t.num}`">
              <path
                :d="t.path"
                fill="none"
                stroke="currentColor"
                stroke-width="4.5"
                stroke-linecap="round"
              />
            </svg>
            <span class="text-sm font-bold flex items-center gap-1" :class="`tone-${t.num}`">
              <Check v-if="pickedTone !== null && t.num === currentQuiz.tone" class="w-3.5 h-3.5" />
              <X v-else-if="pickedTone === t.num && t.num !== currentQuiz.tone" class="w-3.5 h-3.5" />
              {{ t.name }}
            </span>
          </button>
        </div>

        <div v-if="pickedTone !== null" class="pt-2">
          <button
            type="button"
            class="cozy-btn cozy-btn-primary px-6 py-3 text-sm"
            @click="nextQuiz"
          >
            <RotateCw class="w-4 h-4" />
            Следующий звук
          </button>
        </div>
      </section>
    </template>
  </div>
</template>
