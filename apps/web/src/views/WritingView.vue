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
const canvasSize = computed(() => (typeof window !== 'undefined' && window.innerWidth < 400 ? 250 : 284));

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
  <div class="space-y-6">
    <!-- Mode Underline Tabs -->
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)]">
      <div class="flex items-center gap-6">
        <button
          v-for="m in [
            { id: 'trace', label: 'Обводка' },
            { id: 'quiz', label: 'По памяти' },
            { id: 'animate', label: 'Анимация' },
          ] as const"
          :key="m.id"
          type="button"
          class="editorial-tab"
          :class="mode === m.id ? 'is-active' : ''"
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

    <!-- Level chips + Lesson dropdown -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="chip-row">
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
          class="chip"
          :class="selectedHsk === lvl.id ? 'is-active' : ''"
          @click="selectHsk(lvl.id)"
        >
          {{ lvl.label }}
        </button>
      </div>

      <select
        v-model="selectedLesson"
        aria-label="Урок для прописей"
        class="h-9 px-3 rounded-[var(--r-sm)] text-[14px] bg-[var(--bg-surface)] border border-[var(--border-strong)] focus:outline-none focus:border-[var(--accent)] max-w-full"
        @change="loadWords()"
      >
        <option value="all">Все уроки уровня</option>
        <option v-for="l in lessons" :key="l.slug" :value="l.slug">
          {{ l.title }}
        </option>
      </select>
    </div>

    <div v-if="loading" class="surface p-12 text-center text-[15px] text-[var(--text-secondary)]">
      Готовлю прописи...
    </div>

    <article
      v-else-if="currentWord && currentChar"
      class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
    >
      <!-- Left: Porcelain Calligraphy Board (7 cols) -->
      <div class="lg:col-span-7 surface p-6 sm:p-9 flex flex-col items-center justify-center gap-6">
        <div v-if="chars.length > 1" class="flex items-center justify-center gap-2">
          <button
            v-for="(ch, idx) in chars"
            :key="idx"
            type="button"
            class="w-11 h-11 rounded-[var(--r-btn)] font-hanzi-serif text-2xl border transition-colors cursor-pointer"
            :class="
              charIndex === idx
                ? 'bg-[var(--accent)] text-[#f7f9f8] border-[var(--accent)]'
                : 'bg-[var(--bg-page)] border-[var(--border-strong)] text-[var(--text-primary)]'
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

        <HanziCanvas
          :character="currentChar"
          :mode="mode"
          :size="canvasSize"
          @complete="handleComplete"
        />

        <!-- Completion bar -->
        <div
          v-if="lastFeedback"
          class="w-full max-w-sm border-l-2 border-[var(--sage)] pl-4 py-1 flex items-center justify-between gap-3"
        >
          <div class="flex items-center gap-2 text-[14px] font-medium text-[var(--sage)]">
            <CheckCircle2 class="w-4 h-4 shrink-0" :stroke-width="1.75" />
            <span>Точность {{ lastFeedback.accuracy }}% · сохранено</span>
          </div>
          <button
            type="button"
            class="cozy-btn cozy-btn-primary h-9 px-4 text-[13px] shrink-0"
            @click="nextTarget"
          >
            Дальше
            <ArrowRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- Right: Word Metadata, Notes & Navigation (5 cols) -->
      <div class="lg:col-span-5 surface p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div class="space-y-5">
          <div class="flex items-start justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <p class="font-mono-num text-[13px] text-[var(--text-muted)]">
                {{ wordIndex + 1 }} / {{ words.length }}
                <span v-if="currentWord.writing_mastery > 0">
                  · освоено {{ currentWord.writing_mastery }}%
                </span>
              </p>
              <div class="text-[26px] font-semibold mt-1">
                <ToneText :pinyin="currentWord.pinyin" />
              </div>
              <p class="text-[17px] text-[var(--text-primary)] mt-1">
                {{ currentWord.translation }}
              </p>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <AudioButton :text="currentWord.hanzi" compact />
              <AudioButton :text="currentWord.hanzi" rate="slow" compact />
            </div>
          </div>

          <div v-if="currentWord.radicals" class="space-y-1">
            <p class="text-[12px] text-[var(--text-muted)]">Ключи</p>
            <p class="font-hanzi text-[15px] text-[var(--text-primary)]">{{ currentWord.radicals }}</p>
          </div>

          <div
            v-if="currentWord.mnemonic"
            class="border-l-2 border-[var(--amber)] pl-4 py-0.5 space-y-1"
          >
            <p class="text-[12px] text-[var(--text-muted)]">Ассоциация</p>
            <p class="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              {{ currentWord.mnemonic }}
            </p>
          </div>
        </div>

        <!-- Prev / Next -->
        <div class="flex items-center justify-between gap-2 pt-5 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            class="cozy-btn cozy-btn-soft h-10 px-4 text-[14px] disabled:opacity-40"
            :disabled="wordIndex === 0 && charIndex === 0"
            @click="prevTarget"
          >
            <ArrowLeft class="w-4 h-4" :stroke-width="1.65" />
            Назад
          </button>

          <button
            type="button"
            class="cozy-btn cozy-btn-primary h-10 px-5 text-[14px]"
            @click="nextTarget"
          >
            Следующий
            <ArrowRight class="w-4 h-4" :stroke-width="1.65" />
          </button>
        </div>
      </div>
    </article>
  </div>
</template>
