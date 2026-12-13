<script setup lang="ts">
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { api, type LessonSummary, type WordItem } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import HanziCanvas, { type WritingMode } from '@/components/HanziCanvas.vue';
import ToneText from '@/components/ToneText.vue';
import { useAppStore } from '@/stores/app';
import { extractChineseChars } from '@/utils/pinyin';

const route = useRoute();
const store = useAppStore();

const lessons = ref<LessonSummary[]>([]);
const words = ref<WordItem[]>([]);
const selectedHsk = ref<string>('1');
const selectedLesson = ref<string>((route.query.lesson as string) || 'greetings');
const wordIndex = ref(0);
const charIndex = ref(0);
const mode = ref<WritingMode>('trace');
const loading = ref(true);

const lastFeedback = ref<{ accuracy: number; mastery: number } | null>(null);
const canvasSize = computed(() => (typeof window !== 'undefined' && window.innerWidth < 400 ? 250 : 280));

const currentWord = computed(() => words.value[wordIndex.value] ?? null);
const chars = computed(() =>
  currentWord.value ? extractChineseChars(currentWord.value.hanzi) : []
);
const currentChar = computed(() => chars.value[charIndex.value] ?? '');

async function loadLessons() {
  const res = await api.getLessons(selectedHsk.value);
  lessons.value = res.lessons;
}

async function selectHsk(level: string) {
  selectedHsk.value = level;
  await loadLessons();
  selectedLesson.value = lessons.value[0]?.slug ?? 'all';
  await loadWords();
}

async function loadWords(targetWordId?: number) {
  loading.value = true;
  lastFeedback.value = null;
  try {
    const res = await api.getWords({
      hsk: targetWordId ? undefined : selectedHsk.value,
      lesson: targetWordId ? 'all' : selectedLesson.value,
    });
    words.value = res.words.filter((w) => extractChineseChars(w.hanzi).length > 0);
    if (targetWordId) {
      const idx = words.value.findIndex((w) => w.id === targetWordId);
      wordIndex.value = idx >= 0 ? idx : 0;
      const found = words.value[wordIndex.value];
      if (found) {
        selectedHsk.value = found.hsk_level ? String(found.hsk_level) : 'custom';
        await loadLessons();
        selectedLesson.value = found.lesson_slug;
      }
    } else {
      wordIndex.value = 0;
    }
    charIndex.value = 0;
  } finally {
    loading.value = false;
  }
}

async function handleComplete(payload: { mistakes: number; totalStrokes: number }) {
  if (!currentWord.value) return;
  const res = await api.submitWriting(
    currentWord.value.id,
    payload.mistakes,
    payload.totalStrokes
  );
  lastFeedback.value = { accuracy: res.accuracy, mastery: res.writingMastery };
  currentWord.value.writing_mastery = res.writingMastery;
  store.loadToday();
}

function nextTarget() {
  lastFeedback.value = null;
  if (charIndex.value + 1 < chars.value.length) {
    charIndex.value += 1;
  } else if (wordIndex.value + 1 < words.value.length) {
    wordIndex.value += 1;
    charIndex.value = 0;
  } else {
    wordIndex.value = 0;
    charIndex.value = 0;
  }
}

function prevTarget() {
  lastFeedback.value = null;
  if (charIndex.value > 0) {
    charIndex.value -= 1;
  } else if (wordIndex.value > 0) {
    wordIndex.value -= 1;
    charIndex.value = 0;
  }
}

watch(
  () => route.query.wordId,
  (val) => {
    if (typeof val === 'string' && Number(val)) {
      loadWords(Number(val));
    }
  }
);

onMounted(async () => {
  await loadLessons();
  const queryWordId = Number(route.query.wordId);
  if (queryWordId) {
    await loadWords(queryWordId);
  } else {
    await loadWords();
  }
});
</script>

<template>
  <div class="space-y-4">
    <!-- HSK level pills -->
    <div class="flex items-center gap-1.5 overflow-x-auto">
      <button
        v-for="lvl in [
          { id: '1', label: 'HSK 1' },
          { id: '2', label: 'HSK 2' },
          { id: '3', label: 'HSK 3' },
          { id: 'custom', label: 'Мои слова' },
          { id: 'all', label: 'Все' },
        ]"
        :key="lvl.id"
        type="button"
        class="shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer"
        :class="
          selectedHsk === lvl.id
            ? 'bg-[var(--text-primary)] text-[var(--bg-page)] border-[var(--text-primary)]'
            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
        "
        @click="selectHsk(lvl.id)"
      >
        {{ lvl.label }}
      </button>
    </div>

    <!-- Controls bar -->
    <div class="flex flex-wrap items-center justify-between gap-2.5">
      <select
        v-model="selectedLesson"
        class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent)] max-w-full"
        @change="loadWords()"
      >
        <option value="all">Все уроки уровня</option>
        <option v-for="l in lessons" :key="l.slug" :value="l.slug">
          {{ l.title }}
        </option>
      </select>

      <div class="flex items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]">
        <button
          v-for="m in [
            { id: 'trace', label: 'Обводка' },
            { id: 'quiz', label: 'По памяти' },
            { id: 'animate', label: 'Анимация' },
          ] as const"
          :key="m.id"
          type="button"
          class="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
          :class="
            mode === m.id
              ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          "
          @click="
            () => {
              mode = m.id;
              lastFeedback = null;
            }
          "
        >
          {{ m.label }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="cozy-card p-10 text-center text-sm text-[var(--text-secondary)]">
      Готовлю прописи...
    </div>

    <div v-else-if="currentWord && currentChar" class="cozy-card p-5 sm:p-6 space-y-5">
      <!-- Word header -->
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs text-[var(--text-muted)]">
            Слово {{ wordIndex + 1 }} из {{ words.length }}
            <span v-if="currentWord.writing_mastery > 0">
              · освоение {{ currentWord.writing_mastery }}%
            </span>
          </p>
          <div class="flex items-baseline gap-2.5 mt-0.5">
            <span class="text-xl font-bold">
              <ToneText :pinyin="currentWord.pinyin" />
            </span>
            <span class="text-sm text-[var(--text-secondary)]">{{ currentWord.translation }}</span>
          </div>
          <p v-if="currentWord.radicals" class="text-xs text-[var(--text-muted)] mt-1">
            {{ currentWord.radicals }}
          </p>
        </div>

        <AudioButton :text="currentWord.hanzi" compact />
      </div>

      <!-- Multi-character selector -->
      <div v-if="chars.length > 1" class="flex items-center justify-center gap-2">
        <button
          v-for="(ch, idx) in chars"
          :key="idx"
          type="button"
          class="w-11 h-11 rounded-xl font-hanzi text-2xl border transition cursor-pointer"
          :class="
            charIndex === idx
              ? 'bg-[var(--accent)] text-[#fffdf9] border-[var(--accent)] shadow-sm'
              : 'bg-[var(--bg-soft)] border-[var(--border-subtle)] text-[var(--text-primary)]'
          "
          @click="
            () => {
              charIndex = idx;
              lastFeedback = null;
            }
          "
        >
          {{ mode === 'quiz' && charIndex === idx ? '?' : ch }}
        </button>
      </div>

      <!-- Hanzi Writer Canvas -->
      <div class="flex justify-center">
        <HanziCanvas
          :character="currentChar"
          :mode="mode"
          :size="canvasSize"
          @complete="handleComplete"
        />
      </div>

      <!-- Completion banner -->
      <div
        v-if="lastFeedback"
        class="rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] p-3.5 flex items-center justify-between gap-3"
      >
        <div class="flex items-center gap-2 text-xs sm:text-sm font-semibold">
          <CheckCircle2 class="w-4 h-4 shrink-0" />
          <span>Точность {{ lastFeedback.accuracy }}% · прогресс сохранён</span>
        </div>
        <button
          type="button"
          class="cozy-btn cozy-btn-primary px-3.5 py-1.5 text-xs shrink-0"
          @click="nextTarget"
        >
          Дальше
          <ArrowRight class="w-3.5 h-3.5" />
        </button>
      </div>

      <!-- Mnemonic hint -->
      <p
        v-if="currentWord.mnemonic"
        class="text-xs text-center text-[var(--text-secondary)] bg-[var(--bg-soft)] rounded-xl p-3"
      >
        {{ currentWord.mnemonic }}
      </p>

      <!-- Prev / Next navigation -->
      <div class="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft px-3.5 py-2 text-xs"
          :disabled="wordIndex === 0 && charIndex === 0"
          @click="prevTarget"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Назад
        </button>

        <button
          type="button"
          class="cozy-btn cozy-btn-soft px-3.5 py-2 text-xs"
          @click="nextTarget"
        >
          Следующий
          <ArrowRight class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </div>
</template>
