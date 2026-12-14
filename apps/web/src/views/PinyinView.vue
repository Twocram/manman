<script setup lang="ts">
import { AudioLines, Check, RotateCw, Volume2, X } from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { api } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';
import { useAppStore } from '@/stores/app';
import {
  BEGINNER_PINYIN_GROUPS,
  TONE_PAIR_QUIZ_POOL,
  TONE_QUIZ_POOL,
  type PinyinGroupItem,
  type TonePairQuizItem,
  type ToneQuizItem,
} from '@/utils/pinyin';

const route = useRoute();
const store = useAppStore();
const { speak } = useSpeech();

const activeTab = ref<'chart' | 'quiz'>(route.query.tab === 'quiz' ? 'quiz' : 'chart');
const selectedSyllable = ref<PinyinGroupItem>(BEGINNER_PINYIN_GROUPS[0]!.items[0]!);

// Tone quiz state (single syllable vs tone pairs)
const quizMode = ref<'single' | 'pair'>('single');
const currentQuiz = ref<ToneQuizItem>(pickRandomQuiz());
const pickedTone = ref<number | null>(null);

const currentPair = ref<TonePairQuizItem>(pickRandomPair());
const pickedPair = ref<[number | null, number | null]>([null, null]);
const pairEvaluated = ref(false);
const pairCorrect = ref(false);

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

function pickRandomPair(exclude?: string): TonePairQuizItem {
  const candidates = TONE_PAIR_QUIZ_POOL.filter((item) => item.word !== exclude);
  return candidates[Math.floor(Math.random() * candidates.length)] ?? TONE_PAIR_QUIZ_POOL[0]!;
}

async function selectPairTone(slot: 0 | 1, toneNum: 1 | 2 | 3 | 4) {
  if (pairEvaluated.value) return;
  const next: [number | null, number | null] = [...pickedPair.value];
  next[slot] = toneNum;
  pickedPair.value = next;

  if (next[0] !== null && next[1] !== null) {
    pairEvaluated.value = true;
    const target = currentPair.value.tones;
    const spoken = currentPair.value.spokenTones;
    const matchesLexical = next[0] === target[0] && next[1] === target[1];
    const matchesSpoken = spoken ? next[0] === spoken[0] && next[1] === spoken[1] : false;
    const isRight = matchesLexical || matchesSpoken;
    pairCorrect.value = isRight;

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
}

function nextPair() {
  pickedPair.value = [null, null];
  pairEvaluated.value = false;
  pairCorrect.value = false;
  currentPair.value = pickRandomPair(currentPair.value.word);
  speak(currentPair.value.word, 'normal');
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
  <div class="space-y-6">
    <!-- Editorial Underline Tabs -->
    <div class="editorial-tabs">
      <button
        type="button"
        class="editorial-tab"
        :class="activeTab === 'chart' ? 'is-active' : ''"
        @click="activeTab = 'chart'"
      >
        Таблица и 4 тона
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="activeTab === 'quiz' ? 'is-active' : ''"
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
          class="surface p-4 space-y-1.5"
        >
          <div class="flex items-center justify-between">
            <span class="text-[14px] font-semibold" :class="`tone-${t.num}`">{{ t.name }}</span>
            <svg viewBox="0 0 64 44" class="w-11 h-7" :class="`tone-${t.num}`">
              <path
                :d="t.path"
                fill="none"
                stroke="currentColor"
                stroke-width="3.5"
                stroke-linecap="round"
              />
            </svg>
          </div>
          <p class="text-[13px] text-[var(--text-secondary)] leading-snug">{{ t.desc }}</p>
        </div>
      </section>

      <!-- Active syllable 4-tone player (Inverted Deep-Jade Celadon Stage) -->
      <section class="celadon-stage p-6 sm:p-7 space-y-5">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <div class="flex items-baseline gap-3">
            <span class="text-[13px] text-[var(--stage-muted)]">Выбранный слог</span>
            <h2 class="font-display font-semibold text-[32px] leading-none text-[var(--stage-fg)]">
              {{ selectedSyllable.base }}
            </h2>
          </div>
          <p class="text-[14px] text-[var(--stage-muted)]">{{ selectedSyllable.hint }}</p>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            v-for="(toneLabel, idx) in selectedSyllable.tones"
            :key="idx"
            type="button"
            class="cozy-btn cozy-btn-porcelain flex-col py-4 px-2 rounded-[var(--r-md)]"
            @click="speak(selectedSyllable.chars[idx]!, 'normal')"
          >
            <span class="text-[22px] font-semibold" :class="`tone-${idx + 1}`">{{ toneLabel }}</span>
            <span class="font-hanzi-serif text-[17px] text-[#2d666f]">{{ selectedSyllable.chars[idx] }}</span>
          </button>
        </div>
      </section>

      <!-- Grouped beginner syllables -->
      <section
        v-for="group in BEGINNER_PINYIN_GROUPS"
        :key="group.title"
        class="pt-2 space-y-3"
      >
        <div>
          <h3 class="text-[16px] font-semibold text-[var(--text-primary)]">{{ group.title }}</h3>
          <p class="text-[14px] text-[var(--text-secondary)]">{{ group.subtitle }}</p>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            v-for="item in group.items"
            :key="item.base"
            type="button"
            class="p-3.5 rounded-[var(--r-md)] border text-left transition-colors cursor-pointer"
            :class="
              selectedSyllable.base === item.base
                ? 'bg-[var(--bg-surface)] border-[var(--accent)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            "
            @click="selectSyllable(item)"
          >
            <div class="flex items-center justify-between">
              <span class="font-semibold text-[16px]" :class="selectedSyllable.base === item.base ? 'text-[var(--accent)]' : ''">
                {{ item.base }}
              </span>
              <Volume2 class="w-3.5 h-3.5 text-[var(--text-muted)]" :stroke-width="1.65" />
            </div>
            <p class="text-[13px] text-[var(--text-secondary)] mt-1 line-clamp-2 leading-snug">
              {{ item.hint }}
            </p>
          </button>
        </div>
      </section>
    </template>

    <!-- TAB 2: Tone Listening Quiz -->
    <template v-else>
      <div class="chip-row">
        <button
          type="button"
          class="chip"
          :class="quizMode === 'single' ? 'is-active' : ''"
          @click="quizMode = 'single'"
        >
          1 слог
        </button>
        <button
          type="button"
          class="chip"
          :class="quizMode === 'pair' ? 'is-active' : ''"
          @click="quizMode = 'pair'"
        >
          Пары тонов (2 слога)
        </button>
      </div>

      <!-- SINGLE SYLLABLE QUIZ -->
      <section v-if="quizMode === 'single'" class="surface p-6 sm:p-8 text-center space-y-6">
        <div class="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
          <span>Серия: <strong class="font-mono-num text-[var(--text-primary)]">{{ quizStreak }}</strong></span>
          <span v-if="quizTotal > 0" class="font-mono-num">
            Верно: {{ quizCorrect }} / {{ quizTotal }} ({{ Math.round((quizCorrect / quizTotal) * 100) }}%)
          </span>
        </div>

        <div class="space-y-4 py-2">
          <div class="w-20 h-20 mx-auto rounded-[var(--r-lg)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center">
            <span v-if="pickedTone !== null" class="font-hanzi-serif text-[44px] leading-none">
              {{ currentQuiz.char }}
            </span>
            <AudioLines v-else class="w-8 h-8 text-[var(--accent)]" :stroke-width="1.65" />
          </div>

          <div v-if="pickedTone !== null" class="space-y-1">
            <div class="text-[24px] font-semibold" :class="`tone-${currentQuiz.tone}`">
              {{ currentQuiz.pinyin }}
            </div>
            <p class="text-[15px] text-[var(--text-secondary)]">
              {{ currentQuiz.char }} — {{ currentQuiz.meaning }} ({{ currentQuiz.tone }}-й тон)
            </p>
          </div>
          <div v-else>
            <p class="text-[17px] font-semibold">Какой тон ты слышишь?</p>
            <p class="text-[14px] text-[var(--text-secondary)] mt-1">
              Слог <strong class="text-[var(--text-primary)]">{{ currentQuiz.base }}</strong> — послушай и выбери контур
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
            class="cozy-btn flex-col py-4 px-3 rounded-[var(--r-md)] border transition-colors"
            :class="
              pickedTone === null
                ? 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                : t.num === currentQuiz.tone
                  ? 'bg-[var(--sage-soft)] border-[var(--sage)]'
                  : pickedTone === t.num
                    ? 'bg-[var(--accent-soft)] border-[var(--tone-1)]'
                    : 'bg-[var(--bg-page)] border-[var(--border-subtle)] opacity-45'
            "
            @click="guessTone(t.num)"
          >
            <svg viewBox="0 0 64 44" class="w-12 h-8" :class="`tone-${t.num}`">
              <path
                :d="t.path"
                fill="none"
                stroke="currentColor"
                stroke-width="3.75"
                stroke-linecap="round"
              />
            </svg>
            <span class="text-[14px] font-semibold flex items-center gap-1" :class="`tone-${t.num}`">
              <Check v-if="pickedTone !== null && t.num === currentQuiz.tone" class="w-3.5 h-3.5" :stroke-width="2" />
              <X v-else-if="pickedTone === t.num && t.num !== currentQuiz.tone" class="w-3.5 h-3.5" :stroke-width="2" />
              {{ t.name }}
            </span>
          </button>
        </div>

        <div v-if="pickedTone !== null" class="pt-1">
          <button
            type="button"
            class="cozy-btn cozy-btn-primary h-11 px-6 text-[14px]"
            @click="nextQuiz"
          >
            <RotateCw class="w-4 h-4" :stroke-width="1.65" />
            Следующий звук
          </button>
        </div>
      </section>

      <!-- TWO-SYLLABLE TONE PAIR QUIZ -->
      <section v-else class="surface p-6 sm:p-8 text-center space-y-6">
        <div class="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
          <span>Серия: <strong class="font-mono-num text-[var(--text-primary)]">{{ quizStreak }}</strong></span>
          <span v-if="quizTotal > 0" class="font-mono-num">
            Верно: {{ quizCorrect }} / {{ quizTotal }} ({{ Math.round((quizCorrect / quizTotal) * 100) }}%)
          </span>
        </div>

        <div class="space-y-4 py-1">
          <div class="w-28 h-20 mx-auto rounded-[var(--r-lg)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center">
            <span v-if="pairEvaluated" class="font-hanzi-serif text-[40px] leading-none">
              {{ currentPair.word }}
            </span>
            <AudioLines v-else class="w-8 h-8 text-[var(--accent)]" :stroke-width="1.65" />
          </div>

          <div v-if="pairEvaluated" class="space-y-1.5">
            <div class="text-[24px] font-semibold">
              <ToneText :pinyin="currentPair.pinyin" />
            </div>
            <p class="text-[15px] text-[var(--text-secondary)]">
              {{ currentPair.word }} — {{ currentPair.meaning }}
              ({{ currentPair.tones[0] }}-й + {{ currentPair.tones[1] }}-й тон)
            </p>
            <p
              v-if="currentPair.sandhiNote"
              class="text-[13px] text-left border-l-2 border-[var(--amber)] pl-3 py-1 text-[var(--text-secondary)] max-w-md mx-auto mt-2"
            >
              {{ currentPair.sandhiNote }}
            </p>
          </div>
          <div v-else>
            <p class="text-[17px] font-semibold">Угадай оба тона в слове</p>
            <p class="text-[14px] text-[var(--text-secondary)] mt-1">
              Слоги <strong class="text-[var(--text-primary)]">{{ currentPair.base }}</strong> — выбери 1-й и 2-й тон
            </p>
          </div>

          <div class="flex items-center justify-center gap-2">
            <AudioButton :text="currentPair.word" rate="normal" label="Послушать" />
            <AudioButton :text="currentPair.word" rate="slow" label="Медленно 0.7×" />
          </div>
        </div>

        <!-- Two-slot Tone Selectors -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left pt-2 border-t border-[var(--border-subtle)]">
          <div
            v-for="slot in ([0, 1] as const)"
            :key="slot"
            class="space-y-2.5 pt-2"
          >
            <p class="text-[13px] font-medium text-center text-[var(--text-secondary)]">
              {{ slot === 0 ? '1-й слог' : '2-й слог' }}
              <span class="text-[var(--text-primary)] font-semibold">({{ currentPair.base.split(' ')[slot] }})</span>
            </p>

            <div class="grid grid-cols-4 gap-1.5">
              <button
                v-for="t in TONE_INFO"
                :key="t.num"
                type="button"
                :disabled="pairEvaluated"
                class="cozy-btn flex-col py-2.5 px-1 rounded-[var(--r-btn)] border transition-colors"
                :class="
                  !pairEvaluated
                    ? pickedPair[slot] === t.num
                      ? 'bg-[var(--bg-soft)] border-[var(--accent)]'
                      : 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    : t.num === currentPair.tones[slot] || t.num === currentPair.spokenTones?.[slot]
                      ? 'bg-[var(--sage-soft)] border-[var(--sage)]'
                      : pickedPair[slot] === t.num
                        ? 'bg-[var(--accent-soft)] border-[var(--tone-1)]'
                        : 'bg-[var(--bg-page)] border-[var(--border-subtle)] opacity-40'
                "
                @click="selectPairTone(slot, t.num)"
              >
                <svg viewBox="0 0 64 44" class="w-9 h-6" :class="`tone-${t.num}`">
                  <path
                    :d="t.path"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="3.75"
                    stroke-linecap="round"
                  />
                </svg>
                <span class="font-mono-num text-[13px] font-semibold" :class="`tone-${t.num}`">{{ t.num }}</span>
              </button>
            </div>
          </div>
        </div>

        <div v-if="pairEvaluated" class="space-y-3 pt-1">
          <p
            class="text-[15px] font-medium"
            :class="pairCorrect ? 'text-[var(--sage)]' : 'text-[var(--tone-1)]'"
          >
            {{ pairCorrect ? 'Точно в цель!' : 'Почти — послушай пару ещё раз на 0.7×' }}
          </p>
          <button
            type="button"
            class="cozy-btn cozy-btn-primary h-11 px-6 text-[14px]"
            @click="nextPair"
          >
            <RotateCw class="w-4 h-4" :stroke-width="1.65" />
            Следующая пара
          </button>
        </div>
      </section>
    </template>
  </div>
</template>
