<script setup lang="ts">
import {
  BookOpen,
  Camera,
  Check,
  FileText,
  Layers,
  Loader2,
  PenTool,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-vue-next';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, type ExtractedWord, type LessonSummary, type WordItem } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import HanziCanvas from '@/components/HanziCanvas.vue';
import LookalikesExplorer from '@/components/LookalikesExplorer.vue';
import PhotoImportModal from '@/components/PhotoImportModal.vue';
import PronunciationChecker from '@/components/PronunciationChecker.vue';
import RadicalsExplorer from '@/components/RadicalsExplorer.vue';
import TextImportModal from '@/components/TextImportModal.vue';
import ToneText from '@/components/ToneText.vue';
import WordExplainBox from '@/components/WordExplainBox.vue';
import { useBodyScrollLock } from '@/composables/useBodyScrollLock';
import { useAppStore } from '@/stores/app';
import { extractChineseChars } from '@/utils/pinyin';

const route = useRoute();
const router = useRouter();
const store = useAppStore();

const dictTab = ref<'words' | 'radicals' | 'lookalikes'>(
  route.query.tab === 'radicals'
    ? 'radicals'
    : route.query.tab === 'lookalikes'
      ? 'lookalikes'
      : 'words'
);
const lessons = ref<LessonSummary[]>([]);
const words = ref<WordItem[]>([]);
const selectedHsk = ref<string>(
  typeof route.query.hsk === 'string' && route.query.hsk ? route.query.hsk : '1'
);
const selectedLesson = ref('all');
const search = ref('');
const loading = ref(true);

// Instant AI lookup from search bar
const instantWord = ref<ExtractedWord | null>(null);
const instantLoading = ref(false);
const instantError = ref('');
const instantSaving = ref(false);
const instantSaved = ref(false);

// Word detail modal
const activeWord = ref<WordItem | null>(null);
const activeCharIdx = ref(0);
const editingMnemonic = ref('');
const savingMnemonic = ref(false);

// Add word modal, Photo import modal & Text import modal
const showAddModal = ref(false);
const showPhotoModal = ref(false);
const showTextImportModal = ref(false);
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
  if (selectedHsk.value === 'hard') {
    lessons.value = [];
    return;
  }
  const res = await api.getLessons(selectedHsk.value);
  lessons.value = res.lessons;
}

async function handleInstantLookup() {
  const q = search.value.trim();
  if (!q || instantLoading.value) return;
  instantLoading.value = true;
  instantError.value = '';
  instantWord.value = null;
  instantSaved.value = false;
  try {
    const res = await api.enrichWord(q);
    instantWord.value = res.word;
  } catch (err) {
    instantError.value = err instanceof Error ? err.message : 'Не удалось перевести через AI';
  } finally {
    instantLoading.value = false;
  }
}

async function saveInstantWord() {
  if (!instantWord.value || instantSaving.value || instantSaved.value) return;
  instantSaving.value = true;
  instantError.value = '';
  try {
    await api.createWord({
      hanzi: instantWord.value.hanzi,
      pinyin: instantWord.value.pinyin,
      translation: instantWord.value.translation,
      radicals: instantWord.value.radicals,
      mnemonic: instantWord.value.mnemonic,
      example_zh: instantWord.value.example_zh,
      example_pinyin: instantWord.value.example_pinyin,
      example_ru: instantWord.value.example_ru,
    });
    instantSaved.value = true;
    store.loadToday();
    await loadWords();
  } catch (err) {
    instantError.value = err instanceof Error ? err.message : 'Не удалось сохранить слово';
  } finally {
    instantSaving.value = false;
  }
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
  instantWord.value = null;
  instantError.value = '';
  instantSaved.value = false;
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
  <div class="space-y-6">
    <!-- Editorial Underline Tabs -->
    <div class="editorial-tabs">
      <button
        type="button"
        class="editorial-tab"
        :class="dictTab === 'words' ? 'is-active' : ''"
        @click="dictTab = 'words'"
      >
        Словарь и уроки
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="dictTab === 'radicals' ? 'is-active' : ''"
        @click="dictTab = 'radicals'"
      >
        Ключи · 32
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="dictTab === 'lookalikes' ? 'is-active' : ''"
        @click="dictTab = 'lookalikes'"
      >
        Близнецы · 16
      </button>
    </div>

    <RadicalsExplorer v-if="dictTab === 'radicals'" />
    <LookalikesExplorer v-else-if="dictTab === 'lookalikes'" />

    <template v-else>
    <!-- Top bar: search + actions -->
    <div class="flex flex-wrap sm:flex-nowrap items-center gap-2">
      <div class="relative flex-1 min-w-[200px]">
        <Search class="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" :stroke-width="1.65" />
        <input
          v-model="search"
          type="search"
          placeholder="Поиск: иероглиф, пиньинь или перевод"
          class="w-full h-11 pl-10 pr-4 rounded-[var(--r-btn)] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[15px] focus:outline-none focus:border-[var(--accent)]"
        />
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-11 px-3.5 text-[14px]"
          title="Импортировать список слов текстом"
          @click="showTextImportModal = true"
        >
          <FileText class="w-4 h-4" :stroke-width="1.65" />
          <span class="hidden sm:inline">Списком</span>
        </button>

        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-11 px-3.5 text-[14px]"
          title="Распознать слова с фото"
          @click="showPhotoModal = true"
        >
          <Camera class="w-4 h-4" :stroke-width="1.65" />
          <span class="hidden sm:inline">Из фото</span>
        </button>

        <button
          type="button"
          class="cozy-btn cozy-btn-primary h-11 px-4 text-[14px]"
          @click="showAddModal = true"
        >
          <Plus class="w-4 h-4" :stroke-width="1.75" />
          <span class="hidden sm:inline">Добавить</span>
        </button>
      </div>
    </div>

    <!-- HSK Level Chips -->
    <div class="space-y-2.5">
      <div class="chip-row">
        <button
          v-for="tab in [
            { id: '1', label: 'HSK 1' },
            { id: '2', label: 'HSK 2' },
            { id: '3', label: 'HSK 3' },
            { id: 'hard', label: store.today?.hardCount ? `Сложные (${store.today.hardCount})` : 'Сложные' },
            { id: 'custom', label: 'Мои слова' },
            { id: 'all', label: 'Все' },
          ]"
          :key="tab.id"
          type="button"
          class="chip"
          :class="selectedHsk === tab.id ? 'is-active' : ''"
          @click="selectHsk(tab.id)"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Lesson chips -->
      <div v-if="lessons.length > 0" class="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          class="chip shrink-0"
          :class="selectedLesson === 'all' ? 'is-active' : ''"
          @click="selectedLesson = 'all'"
        >
          Все уроки
        </button>

        <button
          v-for="lesson in lessons"
          :key="lesson.slug"
          type="button"
          class="chip shrink-0 inline-flex items-center gap-1.5"
          :class="selectedLesson === lesson.slug ? 'is-active' : ''"
          @click="selectedLesson = lesson.slug"
        >
          <span>{{ lesson.title }}</span>
          <span class="font-mono-num text-[12px] opacity-70">{{ lesson.learned }}/{{ lesson.total }}</span>
        </button>
      </div>
    </div>

    <!-- Quick action for selected lesson -->
    <div
      v-if="selectedLesson !== 'all' && words.length > 0"
      class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]"
    >
      <span class="text-[14px] text-[var(--text-secondary)]">
        Слов в уроке: <strong class="font-mono-num text-[var(--text-primary)]">{{ words.length }}</strong>
      </span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-primary h-9 px-3.5 text-[13px]"
          @click="router.push({ name: 'study', query: { mode: 'lesson', lesson: selectedLesson } })"
        >
          <Layers class="w-3.5 h-3.5" :stroke-width="1.65" />
          Учить урок
        </button>
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-9 px-3.5 text-[13px]"
          @click="router.push({ name: 'writing', query: { lesson: selectedLesson } })"
        >
          <PenTool class="w-3.5 h-3.5" :stroke-width="1.65" />
          Прописи
        </button>
      </div>
    </div>

    <!-- Words list (clean ruled rows, not bloated nested cards) -->
    <div v-if="loading" class="py-12 text-center text-[15px] text-[var(--text-secondary)]">
      Загружаю словарь...
    </div>

    <div v-else-if="words.length === 0" class="surface p-8 text-center space-y-4">
      <BookOpen class="w-7 h-7 mx-auto text-[var(--text-muted)]" :stroke-width="1.5" />
      <div class="space-y-1">
        <p class="text-[16px] font-medium text-[var(--text-primary)]">
          {{
            selectedHsk === 'hard' && !search.trim()
              ? 'Сложных слов пока нет'
              : search.trim()
                ? `«${search.trim()}» нет в этом разделе`
                : 'Ничего не найдено'
          }}
        </p>
        <p class="text-[14px] text-[var(--text-secondary)]">
          {{
            selectedHsk === 'hard' && !search.trim()
              ? 'Сюда автоматически попадут слова с ошибками в карточках и прописях.'
              : search.trim()
                ? 'Можно сразу перевести это слово через AI и добавить в «Мои слова» в один тап.'
                : 'Попробуй другой фильтр или добавь слово вручную.'
          }}
        </p>
      </div>

      <!-- Instant AI Search-to-Add -->
      <div v-if="search.trim().length >= 1" class="pt-1 space-y-4">
        <div v-if="!instantWord" class="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            :disabled="instantLoading"
            class="cozy-btn cozy-btn-primary h-10 px-5 text-[14px] disabled:opacity-50"
            @click="handleInstantLookup"
          >
            <Loader2 v-if="instantLoading" class="w-4 h-4 animate-spin" :stroke-width="1.65" />
            <span>{{ instantLoading ? 'Ищу перевод...' : `Найти «${search.trim()}» через AI` }}</span>
          </button>

          <button
            v-if="selectedHsk !== 'all'"
            type="button"
            class="cozy-btn cozy-btn-soft h-10 px-4 text-[14px]"
            @click="selectHsk('all')"
          >
            Искать по всем уровням
          </button>
        </div>

        <p v-if="instantError" class="text-[13px] text-[var(--tone-1)]">{{ instantError }}</p>

        <!-- Instant AI Result Preview Card -->
        <div
          v-if="instantWord"
          class="max-w-md mx-auto text-left p-5 rounded-[var(--r-md)] bg-[var(--bg-page)] border border-[var(--border-strong)] space-y-3"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="flex items-baseline gap-2.5">
                <span class="font-hanzi-serif text-[32px] leading-none text-[var(--text-primary)]">
                  {{ instantWord.hanzi }}
                </span>
                <span class="text-[16px] font-medium">
                  <ToneText :pinyin="instantWord.pinyin" />
                </span>
              </div>
              <p class="text-[16px] text-[var(--text-primary)] mt-1">{{ instantWord.translation }}</p>
            </div>
            <AudioButton :text="instantWord.hanzi" compact />
          </div>

          <p v-if="instantWord.mnemonic" class="text-[13px] text-[var(--text-secondary)]">
            {{ instantWord.mnemonic }}
          </p>

          <div v-if="instantWord.example_zh" class="pt-2 border-t border-[var(--border-subtle)] space-y-0.5 text-[13px]">
            <p class="font-hanzi text-[15px] text-[var(--text-primary)]">{{ instantWord.example_zh }}</p>
            <p class="text-[var(--text-secondary)]">{{ instantWord.example_ru }}</p>
          </div>

          <button
            type="button"
            :disabled="instantSaving || instantSaved"
            class="cozy-btn w-full h-10 text-[14px]"
            :class="instantSaved ? 'cozy-btn-soft text-[var(--sage)]' : 'cozy-btn-primary'"
            @click="saveInstantWord"
          >
            <Check v-if="instantSaved" class="w-4 h-4" :stroke-width="2" />
            <Plus v-else class="w-4 h-4" :stroke-width="1.75" />
            <span>{{ instantSaved ? 'Добавлено в «Мои слова»' : instantSaving ? 'Сохраняю...' : 'Добавить в словарь' }}</span>
          </button>
        </div>
      </div>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div
        v-for="word in words"
        :key="word.id"
        class="studio-card p-4 sm:p-5 flex items-center justify-between gap-4 cursor-pointer"
        @click="openWord(word)"
      >
        <div class="min-w-0 flex items-baseline gap-4 flex-wrap sm:flex-nowrap">
          <span class="font-hanzi-serif text-[28px] leading-none text-[var(--text-primary)] shrink-0 min-w-[3.4rem]">
            {{ word.hanzi }}
          </span>
          <div class="min-w-0">
            <div class="text-[15px] font-medium">
              <ToneText :pinyin="word.pinyin" />
            </div>
            <p class="text-[14px] text-[var(--text-secondary)] truncate">
              {{ word.translation }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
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
    <Teleport to="body">
      <div
        v-if="activeWord"
        class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
        @click.self="activeWord = null"
      >
      <div
        class="surface w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-b-none rounded-t-[var(--r-lg)] sm:rounded-[var(--r-lg)] p-6 pb-8 sm:pb-6 space-y-5"
        style="-webkit-overflow-scrolling: touch"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-[13px] text-[var(--text-muted)]">{{ activeWord.lesson_title }}</p>
            <div class="flex items-baseline gap-3 mt-1">
              <h2 class="font-hanzi-serif text-4xl leading-none text-[var(--text-primary)]">{{ activeWord.hanzi }}</h2>
              <span class="text-[18px] font-medium">
                <ToneText :pinyin="activeWord.pinyin" />
              </span>
            </div>
            <p class="text-[16px] text-[var(--text-primary)] mt-1.5">{{ activeWord.translation }}</p>
          </div>

          <button
            type="button"
            class="w-9 h-9 rounded-[var(--r-btn)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Закрыть"
            @click="activeWord = null"
          >
            <X class="w-4 h-4" :stroke-width="1.65" />
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <AudioButton :text="activeWord.hanzi" label="Озвучить" />
          <AudioButton :text="activeWord.hanzi" rate="slow" label="Медленно" />
          <button
            type="button"
            class="cozy-btn cozy-btn-primary h-9 px-3.5 text-[13px]"
            @click="
              () => {
                const id = activeWord!.id;
                activeWord = null;
                router.push({ name: 'writing', query: { wordId: String(id) } });
              }
            "
          >
            <PenTool class="w-3.5 h-3.5" :stroke-width="1.65" />
            Прописи
          </button>
        </div>

        <!-- Inline stroke order animation -->
        <div
          v-if="activeWordChars.length > 0"
          class="pt-4 border-t border-[var(--border-subtle)] flex flex-col items-center gap-3"
        >
          <div v-if="activeWordChars.length > 1" class="flex gap-1.5">
            <button
              v-for="(ch, idx) in activeWordChars"
              :key="idx"
              type="button"
              class="w-9 h-9 rounded-[var(--r-btn)] font-hanzi-serif text-[18px] border transition-colors cursor-pointer"
              :class="
                activeCharIdx === idx
                  ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)]'
                  : 'bg-[var(--bg-page)] border-[var(--border-subtle)] text-[var(--text-primary)]'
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

        <div v-if="activeWord.radicals" class="text-[13px] text-[var(--text-secondary)]">
          <span class="font-medium text-[var(--text-primary)]">Ключи:</span> {{ activeWord.radicals }}
        </div>

        <!-- Editable personal mnemonic -->
        <div class="space-y-1.5 pt-4 border-t border-[var(--border-subtle)]">
          <label class="text-[13px] font-medium text-[var(--text-secondary)]">
            Ассоциация или заметка
          </label>
          <textarea
            v-model="editingMnemonic"
            rows="2"
            placeholder="Добавь свою ассоциацию, чтобы легче запомнить..."
            class="w-full rounded-[var(--r-md)] p-3 text-[14px] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            v-if="editingMnemonic !== (activeWord.mnemonic || '')"
            type="button"
            :disabled="savingMnemonic"
            class="cozy-btn cozy-btn-soft h-9 px-3.5 text-[13px]"
            @click="saveMnemonic"
          >
            {{ savingMnemonic ? 'Сохраняю...' : 'Сохранить заметку' }}
          </button>
        </div>

        <!-- Example sentence -->
        <div v-if="activeWord.example_zh" class="pt-4 border-t border-[var(--border-subtle)] space-y-1">
          <div class="flex items-start justify-between gap-2">
            <p class="font-hanzi text-[17px] text-[var(--text-primary)]">{{ activeWord.example_zh }}</p>
            <AudioButton :text="activeWord.example_zh" compact />
          </div>
          <p class="text-[14px]"><ToneText :pinyin="activeWord.example_pinyin" /></p>
          <p class="text-[14px] text-[var(--text-secondary)]">{{ activeWord.example_ru }}</p>
        </div>

        <div class="pt-4 border-t border-[var(--border-subtle)] space-y-3">
          <PronunciationChecker :target-hanzi="activeWord.hanzi" compact />
          <WordExplainBox :word-id="activeWord.id" />
        </div>

        <div v-if="activeWord.is_custom" class="pt-3 border-t border-[var(--border-subtle)] flex justify-end">
          <button
            type="button"
            class="cozy-btn cozy-btn-ghost h-9 px-3 text-[13px] text-[var(--tone-1)]"
            @click="handleDelete(activeWord)"
          >
            <Trash2 class="w-3.5 h-3.5" :stroke-width="1.65" />
            Удалить слово
          </button>
        </div>
      </div>
      </div>
    </Teleport>

    <!-- Add Custom Word Modal -->
    <Teleport to="body">
      <div
        v-if="showAddModal"
        class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
        @click.self="showAddModal = false"
      >
      <div
        class="surface w-full sm:max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain rounded-b-none rounded-t-[var(--r-lg)] sm:rounded-[var(--r-lg)] p-6 pb-8 sm:pb-6 space-y-5"
        style="-webkit-overflow-scrolling: touch"
      >
        <div class="flex items-center justify-between">
          <h2 class="text-[19px] font-semibold">Добавить своё слово</h2>
          <button
            type="button"
            class="w-9 h-9 rounded-[var(--r-btn)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
            aria-label="Закрыть"
            @click="showAddModal = false"
          >
            <X class="w-4 h-4" :stroke-width="1.65" />
          </button>
        </div>

        <!-- AI Auto-fill bar -->
        <div class="pb-4 border-b border-[var(--border-subtle)] space-y-2">
          <p class="text-[13px] font-medium text-[var(--text-secondary)]">
            Автозаполнение через AI
          </p>
          <div class="flex gap-2">
            <input
              v-model="aiPrompt"
              placeholder="Напиши слово (напр. «клубника» или «草莓»)"
              class="flex-1 min-w-0 h-10 px-3 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              @keydown.enter.prevent="handleEnrichWord"
            />
            <button
              type="button"
              :disabled="enriching"
              class="cozy-btn cozy-btn-soft h-10 px-3.5 text-[13px] shrink-0 disabled:opacity-50"
              @click="handleEnrichWord"
            >
              <Loader2 v-if="enriching" class="w-3.5 h-3.5 animate-spin" :stroke-width="1.65" />
              <span>{{ enriching ? '...' : 'Заполнить' }}</span>
            </button>
          </div>
        </div>

        <form class="space-y-3.5" @submit.prevent="handleCreateWord">
          <div>
            <label class="block text-[13px] font-medium text-[var(--text-secondary)] mb-1">Иероглифы *</label>
            <input
              v-model="newWord.hanzi"
              required
              placeholder="например: 咖啡"
              class="w-full h-11 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] font-hanzi text-[18px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-[13px] font-medium text-[var(--text-secondary)] mb-1">Пиньинь *</label>
            <input
              v-model="newWord.pinyin"
              required
              placeholder="например: kāfēi"
              class="w-full h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-[13px] font-medium text-[var(--text-secondary)] mb-1">Перевод на русский *</label>
            <input
              v-model="newWord.translation"
              required
              placeholder="например: кофе"
              class="w-full h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-[13px] font-medium text-[var(--text-secondary)] mb-1">Папка / набор (необязательно)</label>
            <input
              v-model="newWord.deckName"
              placeholder="Мои слова (или напр. «Урок 3»)"
              class="w-full h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-[13px] font-medium text-[var(--text-secondary)] mb-1">Ассоциация (необязательно)</label>
            <textarea
              v-model="newWord.mnemonic"
              rows="2"
              placeholder="Подсказка для запоминания..."
              class="w-full p-3 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label class="block text-[13px] font-medium text-[var(--text-secondary)] mb-1">Пример фразы (необязательно)</label>
            <input
              v-model="newWord.example_zh"
              placeholder="我要一杯咖啡。"
              class="w-full h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] font-hanzi text-[var(--text-primary)] mb-2 focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              v-model="newWord.example_ru"
              placeholder="Перевод примера..."
              class="w-full h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <p v-if="addError" class="text-[13px] text-[var(--tone-1)]">{{ addError }}</p>

          <button
            type="submit"
            :disabled="adding"
            class="cozy-btn cozy-btn-primary w-full h-11 text-[14px] mt-1 disabled:opacity-50"
          >
            {{ adding ? 'Сохраняю...' : 'Сохранить в «Мои слова»' }}
          </button>
        </form>
      </div>
      </div>
    </Teleport>

    <PhotoImportModal
      :open="showPhotoModal"
      @close="showPhotoModal = false"
      @imported="handlePhotoImported"
    />

    <TextImportModal
      :open="showTextImportModal"
      @close="showTextImportModal = false"
      @imported="handlePhotoImported"
    />
    </template>
  </div>
</template>
