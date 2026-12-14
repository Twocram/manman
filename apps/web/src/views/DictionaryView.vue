<script setup lang="ts">
import {
  BookOpen,
  Camera,
  Layers,
  Loader2,
  PenTool,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api, type LessonSummary, type WordItem } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import HanziCanvas from '@/components/HanziCanvas.vue';
import PhotoImportModal from '@/components/PhotoImportModal.vue';
import PronunciationChecker from '@/components/PronunciationChecker.vue';
import RadicalsExplorer from '@/components/RadicalsExplorer.vue';
import ToneText from '@/components/ToneText.vue';
import WordExplainBox from '@/components/WordExplainBox.vue';
import { useBodyScrollLock } from '@/composables/useBodyScrollLock';
import { extractChineseChars } from '@/utils/pinyin';

const router = useRouter();

const dictTab = ref<'words' | 'radicals'>('words');
const lessons = ref<LessonSummary[]>([]);
const words = ref<WordItem[]>([]);
const selectedHsk = ref<string>('1');
const selectedLesson = ref('all');
const search = ref('');
const loading = ref(true);

// Word detail modal
const activeWord = ref<WordItem | null>(null);
const activeCharIdx = ref(0);
const editingMnemonic = ref('');
const savingMnemonic = ref(false);

// Add word modal & Photo import modal
const showAddModal = ref(false);
const showPhotoModal = ref(false);
const addError = ref('');
const adding = ref(false);
const aiPrompt = ref('');
const enriching = ref(false);
const newWord = ref({
  hanzi: '',
  pinyin: '',
  translation: '',
  deckName: '',
  radicals: '',
  mnemonic: '',
  example_zh: '',
  example_pinyin: '',
  example_ru: '',
});

const activeWordChars = computed(() =>
  activeWord.value ? extractChineseChars(activeWord.value.hanzi) : []
);

const isModalOpen = computed(() => Boolean(activeWord.value || showAddModal.value));
useBodyScrollLock(isModalOpen);

async function loadLessons() {
  const res = await api.getLessons(selectedHsk.value);
  lessons.value = res.lessons;
}

async function loadWords() {
  loading.value = true;
  try {
    const res = await api.getWords({
      hsk: selectedHsk.value,
      lesson: selectedLesson.value,
      q: search.value.trim() || undefined,
    });
    words.value = res.words;
  } finally {
    loading.value = false;
  }
}

function selectHsk(level: string) {
  selectedHsk.value = level;
  selectedLesson.value = 'all';
}

function openWord(word: WordItem) {
  activeWord.value = word;
  activeCharIdx.value = 0;
  editingMnemonic.value = word.mnemonic || '';
}

async function saveMnemonic() {
  if (!activeWord.value) return;
  savingMnemonic.value = true;
  try {
    const res = await api.updateWord(activeWord.value.id, {
      mnemonic: editingMnemonic.value,
    });
    activeWord.value = res.word;
    const idx = words.value.findIndex((w) => w.id === res.word.id);
    if (idx !== -1) words.value[idx] = res.word;
  } finally {
    savingMnemonic.value = false;
  }
}

async function handleDelete(word: WordItem) {
  if (!confirm(`Удалить слово «${word.hanzi}»?`)) return;
  await api.deleteWord(word.id);
  activeWord.value = null;
  await Promise.all([loadLessons(), loadWords()]);
}

async function handleEnrichWord() {
  const input =
    aiPrompt.value.trim() ||
    newWord.value.hanzi.trim() ||
    newWord.value.translation.trim() ||
    newWord.value.pinyin.trim();
  if (!input || enriching.value) return;

  enriching.value = true;
  addError.value = '';
  try {
    const res = await api.enrichWord(input);
    newWord.value = {
      ...newWord.value,
      hanzi: res.word.hanzi,
      pinyin: res.word.pinyin,
      translation: res.word.translation,
      radicals: res.word.radicals,
      mnemonic: res.word.mnemonic,
      example_zh: res.word.example_zh,
      example_pinyin: res.word.example_pinyin,
      example_ru: res.word.example_ru,
    };
  } catch (err) {
    addError.value = err instanceof Error ? err.message : 'Не удалось заполнить через AI';
  } finally {
    enriching.value = false;
  }
}

async function handleCreateWord() {
  addError.value = '';
  adding.value = true;
  try {
    const created = await api.createWord({
      ...newWord.value,
      deckName: newWord.value.deckName.trim() || undefined,
    });
    showAddModal.value = false;
    aiPrompt.value = '';
    newWord.value = {
      hanzi: '',
      pinyin: '',
      translation: '',
      deckName: '',
      radicals: '',
      mnemonic: '',
      example_zh: '',
      example_pinyin: '',
      example_ru: '',
    };
    selectedHsk.value = 'custom';
    selectedLesson.value = created.word.lesson_slug;
    await Promise.all([loadLessons(), loadWords()]);
  } catch (err) {
    addError.value = err instanceof Error ? err.message : 'Не удалось добавить слово';
  } finally {
    adding.value = false;
  }
}

async function handlePhotoImported(payload: { count: number; deckSlug: string }) {
  selectedHsk.value = 'custom';
  selectedLesson.value = payload.deckSlug;
  await Promise.all([loadLessons(), loadWords()]);
}

let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(search, () => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(loadWords, 180);
});

watch(selectedHsk, async () => {
  await Promise.all([loadLessons(), loadWords()]);
});

watch(selectedLesson, () => {
  loadWords();
});

onMounted(async () => {
  await Promise.all([loadLessons(), loadWords()]);
});
</script>

<template>
  <div class="space-y-4">
    <!-- Top Section Tabs: Dictionary vs Radicals -->
    <div class="flex items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)] w-fit">
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
        :class="
          dictTab === 'words'
            ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
            : 'text-[var(--text-secondary)]'
        "
        @click="dictTab = 'words'"
      >
        Словарь и уроки
      </button>
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
        :class="
          dictTab === 'radicals'
            ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
            : 'text-[var(--text-secondary)]'
        "
        @click="dictTab = 'radicals'"
      >
        Ключи (32)
      </button>
    </div>

    <RadicalsExplorer v-if="dictTab === 'radicals'" />

    <template v-else>
    <!-- Top bar: search + add button -->
    <div class="flex items-center gap-2.5">
      <div class="relative flex-1">
        <Search class="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          v-model="search"
          type="search"
          placeholder="Поиск: иероглиф, пиньинь или перевод..."
          class="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
        />
      </div>

      <button
        type="button"
        class="cozy-btn cozy-btn-soft px-3 py-2.5 text-xs sm:text-sm shrink-0"
        title="Распознать слова с фото"
        @click="showPhotoModal = true"
      >
        <Camera class="w-4 h-4 text-[var(--accent)]" />
        <span>Из фото</span>
      </button>

      <button
        type="button"
        class="cozy-btn cozy-btn-primary px-3.5 py-2.5 text-xs sm:text-sm shrink-0"
        @click="showAddModal = true"
      >
        <Plus class="w-4 h-4" />
        <span class="hidden sm:inline">Добавить</span>
      </button>
    </div>

    <!-- HSK Level Tabs -->
    <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5">
      <button
        v-for="tab in [
          { id: '1', label: 'HSK 1' },
          { id: '2', label: 'HSK 2' },
          { id: '3', label: 'HSK 3' },
          { id: 'custom', label: 'Мои слова' },
          { id: 'all', label: 'Все' },
        ]"
        :key="tab.id"
        type="button"
        class="shrink-0 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer"
        :class="
          selectedHsk === tab.id
            ? 'bg-[var(--text-primary)] text-[var(--bg-page)] border-[var(--text-primary)]'
            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
        "
        @click="selectHsk(tab.id)"
      >
        {{ tab.label }}
      </button>
    </div>

    <!-- Lesson filter pills -->
    <div v-if="lessons.length > 0" class="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
      <button
        type="button"
        class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer"
        :class="
          selectedLesson === 'all'
            ? 'bg-[var(--accent)] text-[#fffdf9] border-[var(--accent)]'
            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
        "
        @click="selectedLesson = 'all'"
      >
        Все уроки
      </button>

      <button
        v-for="lesson in lessons"
        :key="lesson.slug"
        type="button"
        class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer flex items-center gap-1.5"
        :class="
          selectedLesson === lesson.slug
            ? 'bg-[var(--accent)] text-[#fffdf9] border-[var(--accent)]'
            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
        "
        @click="selectedLesson = lesson.slug"
      >
        <span>{{ lesson.title }}</span>
        <span class="opacity-75">{{ lesson.learned }}/{{ lesson.total }}</span>
      </button>
    </div>

    <!-- Quick action for selected lesson -->
    <div
      v-if="selectedLesson !== 'all' && words.length > 0"
      class="flex flex-wrap items-center justify-between gap-2 cozy-card px-4 py-3"
    >
      <span class="text-xs text-[var(--text-secondary)]">
        В уроке слов: <strong>{{ words.length }}</strong>
      </span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-primary px-3 py-1.5 text-xs"
          @click="router.push({ name: 'study', query: { mode: 'lesson', lesson: selectedLesson } })"
        >
          <Layers class="w-3.5 h-3.5" />
          Учить урок
        </button>
        <button
          type="button"
          class="cozy-btn cozy-btn-soft px-3 py-1.5 text-xs"
          @click="router.push({ name: 'writing', query: { lesson: selectedLesson } })"
        >
          <PenTool class="w-3.5 h-3.5" />
          Прописи
        </button>
      </div>
    </div>

    <!-- Words list -->
    <div v-if="loading" class="cozy-card p-10 text-center text-sm text-[var(--text-secondary)]">
      Загружаю словарь...
    </div>

    <div v-else-if="words.length === 0" class="cozy-card p-10 text-center space-y-2">
      <BookOpen class="w-8 h-8 mx-auto text-[var(--text-muted)]" />
      <p class="text-sm text-[var(--text-secondary)]">Ничего не найдено</p>
    </div>

    <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <div
        v-for="word in words"
        :key="word.id"
        class="cozy-card p-4 flex items-center justify-between gap-3 cursor-pointer hover:border-[var(--border-strong)] transition"
        @click="openWord(word)"
      >
        <div class="min-w-0">
          <div class="flex items-baseline gap-2.5">
            <span class="font-hanzi text-2xl font-medium shrink-0">{{ word.hanzi }}</span>
            <span class="text-sm font-medium truncate">
              <ToneText :pinyin="word.pinyin" />
            </span>
          </div>
          <p class="text-xs text-[var(--text-secondary)] mt-0.5 truncate">
            {{ word.translation }}
          </p>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <span
            class="w-2 h-2 rounded-full"
            :title="word.reps > 0 ? `Изучено (${word.reps})` : 'Новое'"
            :style="{ backgroundColor: word.reps > 0 ? 'var(--sage)' : 'var(--border-strong)' }"
          />
          <AudioButton :text="word.hanzi" compact />
        </div>
      </div>
    </div>

    <!-- Word Detail Modal -->
    <div
      v-if="activeWord"
      class="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
      @click.self="activeWord = null"
    >
      <div
        class="cozy-card w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-b-none sm:rounded-3xl p-5 sm:p-6 pb-8 sm:pb-6 space-y-4"
        style="-webkit-overflow-scrolling: touch"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-xs text-[var(--text-muted)]">{{ activeWord.lesson_title }}</p>
            <div class="flex items-baseline gap-3 mt-0.5">
              <h2 class="font-hanzi text-4xl font-medium">{{ activeWord.hanzi }}</h2>
              <span class="text-lg font-semibold">
                <ToneText :pinyin="activeWord.pinyin" />
              </span>
            </div>
            <p class="text-base text-[var(--text-primary)] mt-1">{{ activeWord.translation }}</p>
          </div>

          <button
            type="button"
            class="p-2 rounded-xl bg-[var(--bg-soft)] text-[var(--text-secondary)] cursor-pointer"
            @click="activeWord = null"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <AudioButton :text="activeWord.hanzi" label="Озвучить" />
          <AudioButton :text="activeWord.hanzi" rate="slow" label="Медленно" />
          <button
            type="button"
            class="cozy-btn cozy-btn-primary px-3.5 py-2 text-sm"
            @click="
              () => {
                const id = activeWord!.id;
                activeWord = null;
                router.push({ name: 'writing', query: { wordId: String(id) } });
              }
            "
          >
            <PenTool class="w-4 h-4" />
            Прописи
          </button>
        </div>

        <!-- Inline stroke order animation -->
        <div
          v-if="activeWordChars.length > 0"
          class="rounded-2xl bg-[var(--bg-soft)]/70 p-4 flex flex-col items-center gap-3"
        >
          <div v-if="activeWordChars.length > 1" class="flex gap-1.5">
            <button
              v-for="(ch, idx) in activeWordChars"
              :key="idx"
              type="button"
              class="w-9 h-9 rounded-lg font-hanzi text-lg border transition cursor-pointer"
              :class="
                activeCharIdx === idx
                  ? 'bg-[var(--accent)] text-[#fffdf9] border-[var(--accent)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
              "
              @click="activeCharIdx = idx"
            >
              {{ ch }}
            </button>
          </div>
          <HanziCanvas
            :character="activeWordChars[activeCharIdx]!"
            mode="animate"
            :size="176"
          />
        </div>

        <div v-if="activeWord.radicals" class="text-xs text-[var(--text-secondary)]">
          <strong class="text-[var(--text-primary)]">Ключи:</strong> {{ activeWord.radicals }}
        </div>

        <!-- Editable personal mnemonic -->
        <div class="space-y-1.5">
          <label class="text-xs font-semibold text-[var(--text-secondary)]">
            Ассоциация / заметка
          </label>
          <textarea
            v-model="editingMnemonic"
            rows="2"
            placeholder="Добавь свою ассоциацию, чтобы легче запомнить..."
            class="w-full rounded-xl p-3 text-sm bg-[var(--bg-page)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            v-if="editingMnemonic !== (activeWord.mnemonic || '')"
            type="button"
            :disabled="savingMnemonic"
            class="cozy-btn cozy-btn-soft px-3 py-1.5 text-xs"
            @click="saveMnemonic"
          >
            {{ savingMnemonic ? 'Сохраняю...' : 'Сохранить заметку' }}
          </button>
        </div>

        <!-- Example sentence -->
        <div v-if="activeWord.example_zh" class="rounded-xl bg-[var(--bg-soft)] p-3.5 space-y-1">
          <div class="flex items-start justify-between gap-2">
            <p class="font-hanzi text-base">{{ activeWord.example_zh }}</p>
            <AudioButton :text="activeWord.example_zh" compact />
          </div>
          <p class="text-xs"><ToneText :pinyin="activeWord.example_pinyin" /></p>
          <p class="text-xs text-[var(--text-secondary)]">{{ activeWord.example_ru }}</p>
        </div>

        <PronunciationChecker :target-hanzi="activeWord.hanzi" compact />
        <WordExplainBox :word-id="activeWord.id" />

        <div v-if="activeWord.is_custom" class="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
          <button
            type="button"
            class="cozy-btn px-3 py-1.5 text-xs text-[var(--tone-1)] hover:bg-[var(--accent-soft)]"
            @click="handleDelete(activeWord)"
          >
            <Trash2 class="w-3.5 h-3.5" />
            Удалить слово
          </button>
        </div>
      </div>
    </div>

    <!-- Add Custom Word Modal -->
    <div
      v-if="showAddModal"
      class="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
      @click.self="showAddModal = false"
    >
      <div
        class="cozy-card w-full sm:max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-b-none sm:rounded-3xl p-5 sm:p-6 pb-8 sm:pb-6"
        style="-webkit-overflow-scrolling: touch"
      >
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-lg font-bold">Добавить своё слово</h2>
          <button
            type="button"
            class="p-2 rounded-xl bg-[var(--bg-soft)] text-[var(--text-secondary)] cursor-pointer"
            @click="showAddModal = false"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- AI Auto-fill bar -->
        <div class="rounded-2xl bg-[var(--accent-soft)]/55 border border-[var(--accent)]/25 p-3 mb-4 space-y-2">
          <p class="text-xs font-semibold text-[var(--accent)] flex items-center gap-1.5">
            <Sparkles class="w-3.5 h-3.5" />
            Быстрое заполнение через AI
          </p>
          <div class="flex gap-2">
            <input
              v-model="aiPrompt"
              placeholder="Напиши слово (напр. «клубника» или «草莓»)"
              class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
              @keydown.enter.prevent="handleEnrichWord"
            />
            <button
              type="button"
              :disabled="enriching"
              class="cozy-btn cozy-btn-primary px-3 py-2 text-xs shrink-0 disabled:opacity-50"
              @click="handleEnrichWord"
            >
              <Loader2 v-if="enriching" class="w-3.5 h-3.5 animate-spin" />
              <Sparkles v-else class="w-3.5 h-3.5" />
              <span>{{ enriching ? '...' : 'Заполнить' }}</span>
            </button>
          </div>
        </div>

        <form class="space-y-3" @submit.prevent="handleCreateWord">
          <div>
            <label class="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Иероглифы *</label>
            <input
              v-model="newWord.hanzi"
              required
              placeholder="например: 咖啡"
              class="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] font-hanzi text-lg focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Пиньинь *</label>
            <input
              v-model="newWord.pinyin"
              required
              placeholder="например: kāfēi"
              class="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Перевод на русский *</label>
            <input
              v-model="newWord.translation"
              required
              placeholder="например: кофе"
              class="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Папка / набор (необязательно)</label>
            <input
              v-model="newWord.deckName"
              placeholder="Мои слова (или напр. «Урок 3»)"
              class="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Ассоциация (необязательно)</label>
            <textarea
              v-model="newWord.mnemonic"
              rows="2"
              placeholder="Подсказка для запоминания..."
              class="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-xs font-semibold text-[var(--text-secondary)] mb-1">Пример фразы (необязательно)</label>
            <input
              v-model="newWord.example_zh"
              placeholder="我要一杯咖啡。"
              class="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm font-hanzi mb-2 focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              v-model="newWord.example_ru"
              placeholder="Перевод примера..."
              class="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <p v-if="addError" class="text-xs text-[var(--tone-1)]">{{ addError }}</p>

          <button
            type="submit"
            :disabled="adding"
            class="cozy-btn cozy-btn-primary w-full py-3 text-sm mt-2 disabled:opacity-50"
          >
            {{ adding ? 'Сохраняю...' : 'Сохранить в «Мои слова»' }}
          </button>
        </form>
      </div>
    </div>

    <PhotoImportModal
      :open="showPhotoModal"
      @close="showPhotoModal = false"
      @imported="handlePhotoImported"
    />
    </template>
  </div>
</template>
