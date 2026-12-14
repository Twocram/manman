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
          <h2 class="text-[20px] font-semibold">Слова из фото</h2>
          <p class="text-[14px] text-[var(--text-secondary)] mt-0.5">
            Сфотографируй учебник, конспект или скриншот — слова подтянутся сами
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
          class="border-l-2 border-[var(--amber)] pl-4 py-1 text-[14px] text-[var(--text-secondary)] leading-relaxed"
        >
          На сервере ещё не задан ключ Groq (<code>AI_API_KEY</code> в <code>.env</code>). Как только ключ будет добавлен, распознавание фото заработает сразу.
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            class="cozy-btn cozy-btn-primary py-4 px-4 rounded-[var(--r-md)] flex-col gap-2"
            :disabled="aiStatus !== null && !aiStatus.configured"
            @click="cameraInputRef?.click()"
          >
            <Camera class="w-5 h-5" :stroke-width="1.65" />
            <span class="text-[14px]">Снять фото</span>
          </button>

          <button
            type="button"
            class="cozy-btn cozy-btn-soft py-4 px-4 rounded-[var(--r-md)] flex-col gap-2"
            :disabled="aiStatus !== null && !aiStatus.configured"
            @click="fileInputRef?.click()"
          >
            <ImagePlus class="w-5 h-5 text-[var(--accent)]" :stroke-width="1.65" />
            <span class="text-[14px]">Выбрать из галереи</span>
          </button>
        </div>

        <p v-if="errorMsg" class="text-[13px] text-[var(--tone-1)] border-l-2 border-[var(--tone-1)] pl-3 py-1">
          {{ errorMsg }}
        </p>

        <p
          v-if="aiStatus && aiStatus.configured"
          class="text-[13px] text-[var(--text-muted)]"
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
            class="w-full max-h-52 object-contain rounded-[var(--r-md)] border border-[var(--border-subtle)] bg-[var(--bg-page)]"
          />
          <div class="flex flex-col items-center gap-2">
            <Loader2 class="w-6 h-6 text-[var(--accent)] animate-spin" :stroke-width="1.65" />
            <p class="text-[15px] font-medium">Распознаю иероглифы...</p>
            <p class="text-[13px] text-[var(--text-secondary)]">
              Подбираю пиньинь с тонами, перевод, мнемоники и примеры
            </p>
          </div>
        </div>
      </template>

      <!-- PHASE 3: REVIEW & SELECT -->
      <template v-else-if="phase === 'review'">
        <div class="flex items-center justify-between gap-2">
          <p class="text-[13px] text-[var(--text-secondary)]">
            Найдено слов: <strong class="font-mono-num text-[var(--text-primary)]">{{ extractedWords.length }}</strong> · отметь нужные
          </p>
          <button
            type="button"
            class="text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1 cursor-pointer"
            @click="resetState"
          >
            <RefreshCw class="w-3.5 h-3.5" :stroke-width="1.65" />
            Другое фото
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
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] opacity-65'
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
                      ? 'bg-[var(--accent)] border-[var(--accent)] text-[#fffdf9]'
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
                  <p v-if="word.mnemonic" class="text-[13px] text-[var(--text-secondary)] mt-0.5">
                    {{ word.mnemonic }}
                  </p>
                </div>
              </button>

              <AudioButton :text="word.hanzi" compact />
            </div>

            <!-- Quick inline edit when selected -->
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

        <div class="space-y-1.5">
          <label class="block text-[13px] font-medium text-[var(--text-secondary)]">
            Папка / набор (необязательно)
          </label>
          <input
            v-model="deckName"
            list="manman-custom-decks"
            placeholder="Мои слова (или напр. «Урок 4», «Меню в кафе»)"
            class="w-full h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <datalist id="manman-custom-decks">
            <option v-for="d in existingDecks" :key="d" :value="d" />
          </datalist>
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
              Сохранено в «{{ savedDeckTitle }}» — с озвучкой, карточками и прописями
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
