<script setup lang="ts">
import {
  Camera,
  Check,
  CheckCircle2,
  ImagePlus,
  Layers,
  Loader2,
  PenTool,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { api, type AiStatus, type ExtractedWord } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';
import { useBodyScrollLock } from '@/composables/useBodyScrollLock';
import { useAppStore } from '@/stores/app';
import { compressImageToDataUrl } from '@/utils/image';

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

const fileInputRef = ref<HTMLInputElement | null>(null);
const cameraInputRef = ref<HTMLInputElement | null>(null);

const aiStatus = ref<AiStatus | null>(null);
const previewUrl = ref('');
const phase = ref<'pick' | 'scanning' | 'review' | 'done'>('pick');
const errorMsg = ref('');

interface SelectableWord extends ExtractedWord {
  selected: boolean;
}

const extractedWords = ref<SelectableWord[]>([]);
const deckName = ref('');
const existingDecks = ref<string[]>([]);
const saving = ref(false);
const savedCount = ref(0);
const savedDeckSlug = ref('custom');
const savedDeckTitle = ref('Мои слова');

const selectedCount = computed(() => extractedWords.value.filter((w) => w.selected).length);

async function loadStatus() {
  try {
    const [status, customLessons] = await Promise.all([
      api.getAiStatus(),
      api.getLessons('custom').catch(() => ({ lessons: [] })),
    ]);
    aiStatus.value = status;
    existingDecks.value = customLessons.lessons.map((l) => l.title);
  } catch {
    aiStatus.value = null;
  }
}

function resetState() {
  previewUrl.value = '';
  extractedWords.value = [];
  errorMsg.value = '';
  phase.value = 'pick';
  savedCount.value = 0;
  savedDeckSlug.value = 'custom';
  savedDeckTitle.value = 'Мои слова';
  if (fileInputRef.value) fileInputRef.value.value = '';
  if (cameraInputRef.value) cameraInputRef.value.value = '';
}

async function handleFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  errorMsg.value = '';
  phase.value = 'scanning';

  try {
    const dataUrl = await compressImageToDataUrl(file, 1400, 0.82);
    previewUrl.value = dataUrl;

    const res = await api.extractPhoto(dataUrl);

    if (res.words.length === 0) {
      errorMsg.value =
        'На этом фото не нашлось китайских иероглифов. Попробуйте сделать фото поближе и чётче!';
      phase.value = 'pick';
      return;
    }

    extractedWords.value = res.words.map((w) => ({
      ...w,
      selected: !w.alreadyExists,
    }));
    phase.value = 'review';
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Не удалось распознать фото';
    phase.value = 'pick';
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
      loadStatus();
    }
  }
);
</script>

<template>
  <div
    v-if="open"
    class="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
    @click.self="close"
  >
    <div
      class="cozy-card w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain rounded-b-none sm:rounded-3xl p-5 sm:p-6 pb-8 sm:pb-6 space-y-4"
      style="-webkit-overflow-scrolling: touch"
    >
      <!-- Header -->
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="text-lg font-bold flex items-center gap-2">
            <Sparkles class="w-4 h-4 text-[var(--accent)]" />
            <span>Слова из фото</span>
          </h2>
          <p class="text-xs text-[var(--text-secondary)] mt-0.5">
            Сфотографируй учебник, конспект или скриншот — слова подтянутся сами
          </p>
        </div>

        <button
          type="button"
          class="p-2 rounded-xl bg-[var(--bg-soft)] text-[var(--text-secondary)] cursor-pointer shrink-0"
          @click="close"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Hidden file inputs -->
      <input
        ref="cameraInputRef"
        type="file"
        accept="image/*"
        capture="environment"
        class="hidden"
        @change="handleFileChange"
      />
      <input
        ref="fileInputRef"
        type="file"
        accept="image/*"
        class="hidden"
        @change="handleFileChange"
      />

      <!-- PHASE 1: PICK PHOTO -->
      <template v-if="phase === 'pick'">
        <div
          v-if="aiStatus && !aiStatus.configured"
          class="rounded-2xl bg-[var(--amber-soft)] text-[var(--amber)] p-4 text-xs leading-relaxed"
        >
          На сервере ещё не задан ключ Groq (<code>AI_API_KEY</code> в <code>.env</code>). Как только ключ будет добавлен, распознавание фото заработает сразу!
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            class="cozy-btn cozy-btn-primary py-4 px-4 rounded-2xl flex-col gap-2"
            :disabled="aiStatus !== null && !aiStatus.configured"
            @click="cameraInputRef?.click()"
          >
            <Camera class="w-6 h-6" />
            <span class="text-sm">Снять фото</span>
          </button>

          <button
            type="button"
            class="cozy-btn cozy-btn-soft py-4 px-4 rounded-2xl flex-col gap-2"
            :disabled="aiStatus !== null && !aiStatus.configured"
            @click="fileInputRef?.click()"
          >
            <ImagePlus class="w-6 h-6 text-[var(--accent)]" />
            <span class="text-sm">Выбрать из галереи</span>
          </button>
        </div>

        <p v-if="errorMsg" class="text-xs text-[var(--tone-1)] bg-[var(--accent-soft)] rounded-xl p-3">
          {{ errorMsg }}
        </p>

        <p
          v-if="aiStatus && aiStatus.configured"
          class="text-xs text-[var(--text-muted)] pt-1"
        >
          Поддерживаются печатный текст, скриншоты и аккуратный почерк
        </p>
      </template>

      <!-- PHASE 2: SCANNING -->
      <template v-else-if="phase === 'scanning'">
        <div class="space-y-4 py-4 text-center">
          <img
            v-if="previewUrl"
            :src="previewUrl"
            alt="Фото"
            class="w-full max-h-52 object-contain rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-soft)]"
          />
          <div class="flex flex-col items-center gap-2">
            <Loader2 class="w-7 h-7 text-[var(--accent)] animate-spin" />
            <p class="text-sm font-semibold">Распознаю иероглифы...</p>
            <p class="text-xs text-[var(--text-secondary)]">
              Подбираю пиньинь с тонами, перевод, мнемоники и примеры
            </p>
          </div>
        </div>
      </template>

      <!-- PHASE 3: REVIEW & SELECT -->
      <template v-else-if="phase === 'review'">
        <div class="flex items-center justify-between gap-2">
          <p class="text-xs text-[var(--text-secondary)]">
            Найдено слов: <strong>{{ extractedWords.length }}</strong> · отметь нужные
          </p>
          <button
            type="button"
            class="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
            @click="resetState"
          >
            <RefreshCw class="w-3.5 h-3.5" />
            Другое фото
          </button>
        </div>

        <div class="space-y-2.5">
          <div
            v-for="(word, idx) in extractedWords"
            :key="idx"
            class="rounded-2xl border p-3.5 transition space-y-2"
            :class="
              word.selected
                ? 'bg-[var(--bg-page)] border-[var(--accent)]/60'
                : 'bg-[var(--bg-soft)]/50 border-[var(--border-subtle)] opacity-75'
            "
          >
            <div class="flex items-start justify-between gap-2.5">
              <button
                type="button"
                class="flex items-start gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                @click="word.selected = !word.selected"
              >
                <span
                  class="mt-1 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition"
                  :class="
                    word.selected
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-[#fffdf9]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                  "
                >
                  <Check v-if="word.selected" class="w-3.5 h-3.5" />
                </span>

                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-baseline gap-2">
                    <span class="font-hanzi text-2xl font-medium">{{ word.hanzi }}</span>
                    <span class="text-sm font-semibold">
                      <ToneText :pinyin="word.pinyin" />
                    </span>
                    <span
                      v-if="word.alreadyExists"
                      class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[var(--sage-soft)] text-[var(--sage)]"
                    >
                      Уже в словаре
                    </span>
                  </div>
                  <p class="text-sm text-[var(--text-primary)] mt-0.5">{{ word.translation }}</p>
                  <p v-if="word.mnemonic" class="text-xs text-[var(--text-secondary)] mt-1">
                    {{ word.mnemonic }}
                  </p>
                </div>
              </button>

              <AudioButton :text="word.hanzi" compact />
            </div>

            <!-- Quick inline edit when selected -->
            <div v-if="word.selected" class="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[var(--border-subtle)]/70">
              <input
                v-model="word.pinyin"
                placeholder="Пиньинь"
                class="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
              />
              <input
                v-model="word.translation"
                placeholder="Перевод"
                class="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="block text-xs font-semibold text-[var(--text-secondary)]">
            Папка / набор (необязательно)
          </label>
          <input
            v-model="deckName"
            list="manman-custom-decks"
            placeholder="Мои слова (или напр. «Урок 4», «Меню в кафе»)"
            class="w-full px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
          />
          <datalist id="manman-custom-decks">
            <option v-for="d in existingDecks" :key="d" :value="d" />
          </datalist>
        </div>

        <p v-if="errorMsg" class="text-xs text-[var(--tone-1)]">{{ errorMsg }}</p>

        <div class="sticky bottom-0 pt-2 bg-[var(--bg-surface)]">
          <button
            type="button"
            :disabled="selectedCount === 0 || saving"
            class="cozy-btn cozy-btn-primary w-full py-3 text-sm disabled:opacity-50"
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
          <div class="w-14 h-14 mx-auto rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] flex items-center justify-center">
            <CheckCircle2 class="w-7 h-7" />
          </div>
          <div>
            <h3 class="text-lg font-bold">Добавлено слов: {{ savedCount }}</h3>
            <p class="text-xs text-[var(--text-secondary)] mt-1">
              Сохранено в «{{ savedDeckTitle }}» — с озвучкой, карточками и прописями!
            </p>
          </div>
          <div class="flex flex-wrap justify-center gap-2 pt-1">
            <button
              type="button"
              class="cozy-btn cozy-btn-primary px-4 py-2.5 text-xs sm:text-sm"
              @click="
                () => {
                  const slug = savedDeckSlug;
                  close();
                  router.push({ name: 'study', query: { mode: 'lesson', lesson: slug } });
                }
              "
            >
              <Layers class="w-4 h-4" />
              Учить карточки
            </button>
            <button
              type="button"
              class="cozy-btn cozy-btn-soft px-4 py-2.5 text-xs sm:text-sm"
              @click="
                () => {
                  const slug = savedDeckSlug;
                  close();
                  router.push({ name: 'writing', query: { lesson: slug } });
                }
              "
            >
              <PenTool class="w-4 h-4" />
              Прописи
            </button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
