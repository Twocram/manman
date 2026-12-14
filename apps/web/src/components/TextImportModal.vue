<script setup lang="ts">
import {
  Check,
  CheckCircle2,
  FileText,
  Layers,
  Loader2,
  PenTool,
  RefreshCw,
  X,
} from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api, type ExtractedWord } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';
import { useBodyScrollLock } from '@/composables/useBodyScrollLock';
import { useAppStore } from '@/stores/app';

const props = defineProps<{
  open: boolean;
}>();

const emit = defineEmits<{
  close: [];
  imported: [payload: { count: number; deckSlug: string }];
}>();

const router = useRouter();
const store = useAppStore();

const isOpen = computed(() => props.open);
useBodyScrollLock(isOpen);

interface SelectableWord extends ExtractedWord {
  selected: boolean;
}

const rawText = ref('');
const phase = ref<'input' | 'parsing' | 'review' | 'done'>('input');
const errorMsg = ref('');
const extractedWords = ref<SelectableWord[]>([]);
const deckName = ref('');
const existingDecks = ref<string[]>([]);
const saving = ref(false);
const savedCount = ref(0);
const savedDeckSlug = ref('custom');
const savedDeckTitle = ref('Мои слова');

const selectedCount = computed(() => extractedWords.value.filter((w) => w.selected).length);

async function loadDecks() {
  try {
    const res = await api.getLessons('custom');
    existingDecks.value = res.lessons.map((l) => l.title);
  } catch {
    existingDecks.value = [];
  }
}

function resetState() {
  rawText.value = '';
  phase.value = 'input';
  errorMsg.value = '';
  extractedWords.value = [];
  savedCount.value = 0;
  savedDeckSlug.value = 'custom';
  savedDeckTitle.value = 'Мои слова';
}

async function handleParse() {
  if (!rawText.value.trim()) return;
  errorMsg.value = '';
  phase.value = 'parsing';
  try {
    const res = await api.extractText(rawText.value);
    if (res.words.length === 0) {
      errorMsg.value = 'Не удалось выделить слова из текста. Попробуй вставить список построчно.';
      phase.value = 'input';
      return;
    }
    extractedWords.value = res.words.map((w) => ({
      ...w,
      selected: !w.alreadyExists,
    }));
    phase.value = 'review';
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Не удалось разобрать список';
    phase.value = 'input';
  }
}

async function saveSelected() {
  const chosen = extractedWords.value.filter((w) => w.selected);
  if (chosen.length === 0 || saving.value) return;

  saving.value = true;
  errorMsg.value = '';
  try {
    const res = await api.createWordsBatch(chosen, deckName.value.trim() || undefined);
    savedCount.value = res.addedCount;
    savedDeckSlug.value = res.deckSlug;
    savedDeckTitle.value = res.deckTitle;
    phase.value = 'done';
    store.loadToday();
    emit('imported', { count: res.addedCount, deckSlug: res.deckSlug });
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Не удалось сохранить слова';
  } finally {
    saving.value = false;
  }
}

function close() {
  emit('close');
}

watch(
  () => props.open,
  (val) => {
    if (val) {
      resetState();
      loadDecks();
    }
  }
);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
      @click.self="close"
    >
    <div
      class="surface w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-b-none rounded-t-[var(--r-lg)] sm:rounded-[var(--r-lg)] p-6 pb-8 sm:pb-6 space-y-5"
      style="-webkit-overflow-scrolling: touch"
    >
      <!-- Header -->
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="text-[20px] font-semibold">Импорт списком</h2>
          <p class="text-[14px] text-[var(--text-secondary)] mt-0.5">
            Вставь слова от репетитора, из учебника или таблицы — AI подтянет пиньинь, перевод и примеры
          </p>
        </div>

        <button
          type="button"
          class="w-9 h-9 rounded-[var(--r-btn)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer shrink-0"
          aria-label="Закрыть"
          @click="close"
        >
          <X class="w-4 h-4" :stroke-width="1.65" />
        </button>
      </div>

      <!-- PHASE 1: PASTE TEXT -->
      <template v-if="phase === 'input'">
        <div class="space-y-3">
          <textarea
            v-model="rawText"
            rows="7"
            placeholder="Например:&#10;草莓 - клубника&#10;抹茶&#10;круассан&#10;书店 — книжный магазин&#10;(до 25 слов за раз, в любом формате)"
            class="w-full p-3.5 rounded-[var(--r-md)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] leading-relaxed"
          />

          <div class="space-y-1">
            <label class="block text-[13px] font-medium text-[var(--text-secondary)]">
              Папка / набор (необязательно)
            </label>
            <input
              v-model="deckName"
              list="manman-text-import-decks"
              placeholder="Мои слова (или напр. «Урок с репетитором»)"
              class="w-full h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <datalist id="manman-text-import-decks">
              <option v-for="d in existingDecks" :key="d" :value="d" />
            </datalist>
          </div>

          <p v-if="errorMsg" class="text-[13px] text-[var(--tone-1)] border-l-2 border-[var(--tone-1)] pl-3 py-1">
            {{ errorMsg }}
          </p>

          <button
            type="button"
            :disabled="!rawText.trim()"
            class="cozy-btn cozy-btn-primary w-full h-11 text-[14px] disabled:opacity-45"
            @click="handleParse"
          >
            <FileText class="w-4 h-4" :stroke-width="1.65" />
            <span>Разобрать список</span>
          </button>
        </div>
      </template>

      <!-- PHASE 2: PARSING -->
      <template v-else-if="phase === 'parsing'">
        <div class="py-10 text-center space-y-2.5">
          <Loader2 class="w-7 h-7 mx-auto text-[var(--accent)] animate-spin" :stroke-width="1.65" />
          <p class="text-[15px] font-medium">Разбираю список слов...</p>
          <p class="text-[13px] text-[var(--text-secondary)]">
            Подбираю иероглифы, тоны пиньиня, ключи и примеры фраз
          </p>
        </div>
      </template>

      <!-- PHASE 3: REVIEW -->
      <template v-else-if="phase === 'review'">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[13px] text-[var(--text-secondary)]">
            Распознано: <strong class="font-mono-num text-[var(--text-primary)]">{{ extractedWords.length }}</strong> · отметь нужные
          </p>
          <button
            type="button"
            class="text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
            @click="phase = 'input'"
          >
            <RefreshCw class="w-3.5 h-3.5" :stroke-width="1.65" />
            Изменить текст
          </button>
        </div>

        <div class="space-y-2.5">
          <div
            v-for="(word, idx) in extractedWords"
            :key="idx"
            class="rounded-[var(--r-md)] border p-3.5 transition-colors space-y-2"
            :class="
              word.selected
                ? 'bg-[var(--bg-page)] border-[var(--border-strong)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] opacity-60'
            "
          >
            <div class="flex items-start justify-between gap-2.5">
              <button
                type="button"
                class="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                @click="word.selected = !word.selected"
              >
                <span
                  class="mt-1 w-5 h-5 rounded-[5px] border flex items-center justify-center shrink-0 transition-colors"
                  :class="
                    word.selected
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-[#f7f9f8]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                  "
                >
                  <Check v-if="word.selected" class="w-3.5 h-3.5" :stroke-width="2" />
                </span>

                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-baseline gap-2">
                    <span class="font-hanzi-serif text-[24px] leading-none">{{ word.hanzi }}</span>
                    <span class="text-[14px] font-medium">
                      <ToneText :pinyin="word.pinyin" />
                    </span>
                    <span
                      v-if="word.alreadyExists"
                      class="text-[12px] font-medium text-[var(--sage)]"
                    >
                      · уже в словаре
                    </span>
                  </div>
                  <p class="text-[14px] text-[var(--text-primary)] mt-1">{{ word.translation }}</p>
                </div>
              </button>

              <AudioButton :text="word.hanzi" compact />
            </div>

            <div v-if="word.selected" class="grid grid-cols-2 gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
              <input
                v-model="word.pinyin"
                placeholder="Пиньинь"
                class="h-9 px-2.5 rounded-[var(--r-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
              <input
                v-model="word.translation"
                placeholder="Перевод"
                class="h-9 px-2.5 rounded-[var(--r-sm)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        <p v-if="errorMsg" class="text-[13px] text-[var(--tone-1)]">{{ errorMsg }}</p>

        <div class="sticky bottom-0 pt-2 bg-[var(--bg-surface)]">
          <button
            type="button"
            :disabled="selectedCount === 0 || saving"
            class="cozy-btn cozy-btn-primary w-full h-11 text-[14px] disabled:opacity-50"
            @click="saveSelected"
          >
            {{
              saving
                ? 'Сохраняю...'
                : `Добавить в «${deckName.trim() || 'Мои слова'}» (${selectedCount})`
            }}
          </button>
        </div>
      </template>

      <!-- PHASE 4: DONE -->
      <template v-else-if="phase === 'done'">
        <div class="py-4 text-center space-y-4">
          <CheckCircle2 class="w-10 h-10 mx-auto text-[var(--sage)]" :stroke-width="1.65" />
          <div>
            <h3 class="text-[20px] font-semibold">Добавлено слов: {{ savedCount }}</h3>
            <p class="text-[14px] text-[var(--text-secondary)] mt-1">
              Сохранено в «{{ savedDeckTitle }}» — карточки и прописи уже готовы
            </p>
          </div>
          <div class="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              class="cozy-btn cozy-btn-primary h-10 px-4 text-[14px]"
              @click="
                () => {
                  const slug = savedDeckSlug;
                  close();
                  router.push({ name: 'study', query: { mode: 'lesson', lesson: slug } });
                }
              "
            >
              <Layers class="w-4 h-4" :stroke-width="1.65" />
              Учить карточки
            </button>
            <button
              type="button"
              class="cozy-btn cozy-btn-soft h-10 px-4 text-[14px]"
              @click="
                () => {
                  const slug = savedDeckSlug;
                  close();
                  router.push({ name: 'writing', query: { lesson: slug } });
                }
              "
            >
              <PenTool class="w-4 h-4" :stroke-width="1.65" />
              Прописи
            </button>
          </div>
        </div>
      </template>
    </div>
    </div>
  </Teleport>
</template>
