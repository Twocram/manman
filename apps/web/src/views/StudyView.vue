<script setup lang="ts">
import {
  ArrowRight,
  CheckCircle2,
  Ear,
  HelpCircle,
  Languages,
  PenTool,
  RotateCw,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, type Rating, type WordItem } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import HandsFreePlayer from '@/components/HandsFreePlayer.vue';
import MeasureWordsTrainer from '@/components/MeasureWordsTrainer.vue';
import PronunciationChecker from '@/components/PronunciationChecker.vue';
import SentenceBuilder from '@/components/SentenceBuilder.vue';
import ToneText from '@/components/ToneText.vue';
import WordExplainBox from '@/components/WordExplainBox.vue';
import { useSpeech } from '@/composables/useSpeech';
import { useAppStore } from '@/stores/app';

const route = useRoute();
const router = useRouter();
const store = useAppStore();
const { speak } = useSpeech();

type StudyTab = 'cards' | 'builder' | 'classifiers' | 'handsfree';

function resolveTab(raw: unknown): StudyTab {
  if (raw === 'builder' || raw === 'sentences') return 'builder';
  if (raw === 'classifiers') return 'classifiers';
  if (raw === 'handsfree') return 'handsfree';
  return 'cards';
}

const studyTab = ref<StudyTab>(resolveTab(route.query.tab));
const cardStyle = ref<'hanzi' | 'audio' | 'ru'>('hanzi');
const mode = ref<string>((route.query.mode as string) || 'mixed');
const lessonSlug = ref<string>((route.query.lesson as string) || '');
const selectedHsk = ref<string>((route.query.hsk as string) || 'all');

const cards = ref<WordItem[]>([]);
const currentIndex = ref(0);
const revealed = ref(false);
const loading = ref(true);
const submitting = ref(false);
const completedCount = ref(0);
const showSrsHint = ref(false);

// Touch swipe state for one-handed iPhone card review
const swipeDx = ref(0);
const swipeDragging = ref(false);
let touchStartX = 0;
let touchStartY = 0;
let swipeAxis: 'none' | 'x' | 'y' = 'none';
const SWIPE_THRESHOLD = 82;

function onCardTouchStart(e: TouchEvent) {
  if (!revealed.value || submitting.value || e.touches.length !== 1) return;
  const t = e.touches[0]!;
  touchStartX = t.clientX;
  touchStartY = t.clientY;
  swipeAxis = 'none';
  swipeDx.value = 0;
}

function onCardTouchMove(e: TouchEvent) {
  if (!revealed.value || submitting.value || e.touches.length !== 1) return;
  const t = e.touches[0]!;
  const dx = t.clientX - touchStartX;
  const dy = t.clientY - touchStartY;

  if (swipeAxis === 'none') {
    if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swipeAxis = 'x';
      swipeDragging.value = true;
    } else if (Math.abs(dy) > 14) {
      swipeAxis = 'y';
      return;
    } else {
      return;
    }
  }

  if (swipeAxis === 'x') {
    e.preventDefault();
    swipeDx.value = Math.max(-160, Math.min(160, dx));
  }
}

function onCardTouchEnd() {
  if (swipeAxis !== 'x') {
    swipeDx.value = 0;
    swipeDragging.value = false;
    return;
  }
  const dx = swipeDx.value;
  swipeDragging.value = false;
  swipeDx.value = 0;
  swipeAxis = 'none';

  if (dx >= SWIPE_THRESHOLD) {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(12);
    }
    rateCard('good');
  } else if (dx <= -SWIPE_THRESHOLD) {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(18);
    }
    rateCard('again');
  }
}

function toggleAutoPlay() {
  store.updateSettings({ autoPlayAudio: !store.settings.autoPlayAudio });
}

function skipCard() {
  if (!currentCard.value || submitting.value) return;
  currentIndex.value += 1;
  revealed.value = false;
}

const currentCard = computed(() => cards.value[currentIndex.value] ?? null);
const isDone = computed(() => !loading.value && cards.value.length > 0 && currentIndex.value >= cards.value.length);

async function loadQueue() {
  loading.value = true;
  revealed.value = false;
  currentIndex.value = 0;
  completedCount.value = 0;
  try {
    const res = await api.getQueue({
      mode: lessonSlug.value ? 'lesson' : mode.value,
      lesson: lessonSlug.value || undefined,
      hsk: lessonSlug.value ? undefined : selectedHsk.value,
      limit: 15,
    });
    cards.value = res.cards;
  } finally {
    loading.value = false;
  }
}

function selectMode(newMode: string) {
  lessonSlug.value = '';
  mode.value = newMode;
  router.replace({ query: { mode: newMode, hsk: selectedHsk.value } });
  loadQueue();
}

function selectHsk(level: string) {
  lessonSlug.value = '';
  selectedHsk.value = level;
  router.replace({ query: { mode: mode.value, hsk: level } });
  loadQueue();
}

function revealCard() {
  if (!currentCard.value) return;
  revealed.value = true;
  if (store.settings.autoPlayAudio && cardStyle.value === 'ru') {
    speak(currentCard.value.hanzi, store.settings.speechRate);
  }
}

async function rateCard(rating: Rating) {
  if (!currentCard.value || submitting.value) return;
  submitting.value = true;
  const card = currentCard.value;

  try {
    await api.submitReview(card.id, rating);
    completedCount.value += 1;

    if (rating === 'again' && cards.value.length < 30) {
      cards.value.push({ ...card, reps: 0 });
    }

    currentIndex.value += 1;
    revealed.value = false;
    store.loadToday();
  } finally {
    submitting.value = false;
  }
}

function onKeyDown(e: KeyboardEvent) {
  if (studyTab.value !== 'cards') return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (!currentCard.value) return;

  if (e.code === 'Space') {
    e.preventDefault();
    if (!revealed.value) revealCard();
  } else if (e.key.toLowerCase() === 'r') {
    speak(currentCard.value.hanzi, 'normal');
  } else if (e.key.toLowerCase() === 's') {
    speak(currentCard.value.hanzi, 'slow');
  } else if (revealed.value) {
    if (e.key === '1') rateCard('again');
    else if (e.key === '2') rateCard('hard');
    else if (e.key === '3') rateCard('good');
    else if (e.key === '4') rateCard('easy');
  }
}

watch(
  () => [currentCard.value?.id, cardStyle.value, studyTab.value],
  ([id, style, tab]) => {
    if (tab !== 'cards' || !id || !currentCard.value || revealed.value) return;
    if (style === 'audio') {
      speak(currentCard.value.hanzi, 'normal');
    } else if (store.settings.autoPlayAudio && style === 'hanzi') {
      speak(currentCard.value.hanzi, store.settings.speechRate);
    }
  }
);

watch(
  () => [route.query.mode, route.query.lesson, route.query.tab],
  ([newMode, newLesson, newTab]) => {
    if (newTab) {
      studyTab.value = resolveTab(newTab);
      if (studyTab.value !== 'cards') return;
    }
    if (typeof newLesson === 'string' && newLesson) {
      lessonSlug.value = newLesson;
      mode.value = 'lesson';
      loadQueue();
    } else if (typeof newMode === 'string' && newMode && newMode !== mode.value) {
      lessonSlug.value = '';
      mode.value = newMode;
      loadQueue();
    }
  }
);

onMounted(() => {
  loadQueue();
  window.addEventListener('keydown', onKeyDown);
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
});
</script>

<template>
  <div class="max-w-[780px] mx-auto space-y-6">
    <!-- Editorial Underline Tabs -->
    <div class="editorial-tabs">
      <button
        type="button"
        class="editorial-tab"
        :class="studyTab === 'cards' ? 'is-active' : ''"
        @click="studyTab = 'cards'"
      >
        Карточки
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="studyTab === 'builder' ? 'is-active' : ''"
        @click="studyTab = 'builder'"
      >
        Собери фразу
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="studyTab === 'classifiers' ? 'is-active' : ''"
        @click="studyTab = 'classifiers'"
      >
        Счётные слова
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="studyTab === 'handsfree' ? 'is-active' : ''"
        @click="studyTab = 'handsfree'"
      >
        Наушники
      </button>
    </div>

    <!-- SENTENCE BUILDER -->
    <SentenceBuilder v-if="studyTab === 'builder'" />

    <!-- MEASURE WORDS TRAINER -->
    <MeasureWordsTrainer v-else-if="studyTab === 'classifiers'" />

    <!-- HANDS-FREE AUDIO PLAYLIST -->
    <HandsFreePlayer v-else-if="studyTab === 'handsfree'" />

    <!-- FLASHCARDS -->
    <template v-else>
      <!-- Prompt style chips + quick auto-play toggle -->
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="chip-row">
          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="cardStyle === 'hanzi' ? 'is-active' : ''"
            @click="cardStyle = 'hanzi'"
          >
            <Type class="w-3.5 h-3.5" :stroke-width="1.65" />
            <span>Иероглиф</span>
          </button>
          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="cardStyle === 'audio' ? 'is-active' : ''"
            @click="cardStyle = 'audio'"
          >
            <Ear class="w-3.5 h-3.5" :stroke-width="1.65" />
            <span>На слух</span>
          </button>
          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="cardStyle === 'ru' ? 'is-active' : ''"
            @click="cardStyle = 'ru'"
          >
            <Languages class="w-3.5 h-3.5" :stroke-width="1.65" />
            <span>RU → ZH</span>
          </button>
        </div>

        <button
          type="button"
          class="chip inline-flex items-center gap-1.5"
          :class="store.settings.autoPlayAudio ? 'is-active' : ''"
          title="Автоозвучка при открытии карточки"
          @click="toggleAutoPlay"
        >
          <Volume2 v-if="store.settings.autoPlayAudio" class="w-3.5 h-3.5" :stroke-width="1.65" />
          <VolumeX v-else class="w-3.5 h-3.5" :stroke-width="1.65" />
          <span>Автозвук</span>
        </button>
      </div>

      <!-- Queue filters & counter -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2">
          <div class="chip-row">
            <button
              v-for="item in [
                { id: 'mixed', label: 'Микс' },
                { id: 'review', label: 'Повтор' },
                { id: 'new', label: 'Новые' },
                { id: 'hard', label: store.today?.hardCount ? `Сложные (${store.today.hardCount})` : 'Сложные' },
              ]"
              :key="item.id"
              type="button"
              class="chip"
              :class="!lessonSlug && mode === item.id ? 'is-active' : ''"
              @click="selectMode(item.id)"
            >
              {{ item.label }}
            </button>
          </div>

          <span class="h-4 w-px bg-[var(--border-subtle)] hidden sm:inline-block" />

          <div class="chip-row">
            <button
              v-for="lvl in [
                { id: 'all', label: 'Все' },
                { id: '1', label: 'HSK 1' },
                { id: '2', label: 'HSK 2' },
                { id: '3', label: 'HSK 3' },
              ]"
              :key="lvl.id"
              type="button"
              class="chip"
              :class="!lessonSlug && selectedHsk === lvl.id ? 'is-active' : ''"
              @click="selectHsk(lvl.id)"
            >
              {{ lvl.label }}
            </button>
          </div>
        </div>

        <div v-if="cards.length > 0 && !isDone" class="font-mono-num text-[13px] text-[var(--text-muted)]">
          {{ Math.min(currentIndex + 1, cards.length) }} / {{ cards.length }}
        </div>
      </div>

      <!-- Loading -->
      <div v-if="loading" class="surface p-12 text-center text-[15px] text-[var(--text-secondary)]">
        Собираю карточки...
      </div>

      <!-- Empty queue -->
      <div v-else-if="cards.length === 0" class="surface p-8 sm:p-10 text-center space-y-5">
        <CheckCircle2 class="w-8 h-8 mx-auto text-[var(--sage)]" :stroke-width="1.6" />
        <div class="space-y-1.5">
          <h2 class="text-xl font-semibold">
            {{ mode === 'review' ? 'На сейчас всё повторено' : 'Карточек в этом режиме пока нет' }}
          </h2>
          <p class="text-[15px] text-[var(--text-secondary)] max-w-md mx-auto">
            Можно открыть порцию новых слов или порисовать иероглифы в прописях.
          </p>
        </div>
        <div class="flex flex-wrap justify-center gap-2.5 pt-1">
          <button type="button" class="cozy-btn cozy-btn-primary h-11 px-5 text-[15px]" @click="selectMode('new')">
            Учить новые слова
          </button>
          <button type="button" class="cozy-btn cozy-btn-soft h-11 px-5 text-[15px]" @click="router.push({ name: 'writing' })">
            <PenTool class="w-4 h-4" :stroke-width="1.65" />
            Открыть прописи
          </button>
        </div>
      </div>

      <!-- Session completed -->
      <div v-else-if="isDone" class="surface p-8 sm:p-10 text-center space-y-5">
        <div class="font-hanzi-serif text-5xl text-[var(--sage)]">好</div>
        <div class="space-y-1">
          <h2 class="text-xl font-semibold">Сессия завершена</h2>
          <p class="text-[15px] text-[var(--text-secondary)]">
            Пройдено карточек: <strong class="font-mono-num text-[var(--text-primary)]">{{ completedCount }}</strong>
          </p>
        </div>
        <div class="flex flex-wrap justify-center gap-2.5 pt-1">
          <button type="button" class="cozy-btn cozy-btn-primary h-11 px-5 text-[15px]" @click="loadQueue">
            <RotateCw class="w-4 h-4" :stroke-width="1.65" />
            Ещё порцию
          </button>
          <button type="button" class="cozy-btn cozy-btn-soft h-11 px-5 text-[15px]" @click="router.push({ name: 'home' })">
            На главную
          </button>
        </div>
      </div>

      <!-- Active Archival Index Card -->
      <template v-else-if="currentCard">
        <div class="h-[2px] bg-[var(--border-subtle)] overflow-hidden">
          <div
            class="h-full bg-[var(--accent)] transition-all duration-300"
            :style="{ width: `${Math.round((currentIndex / cards.length) * 100)}%` }"
          />
        </div>

        <article
          class="surface relative p-6 sm:p-9 min-h-[360px] flex flex-col justify-between select-none"
          :class="[
            !revealed ? 'cursor-pointer' : '',
            swipeDragging ? '' : 'transition-transform duration-200',
          ]"
          :style="
            swipeDx !== 0
              ? { transform: `translateX(${swipeDx}px) rotate(${(swipeDx * 0.03).toFixed(2)}deg)` }
              : undefined
          "
          @click="!revealed && revealCard()"
          @touchstart.passive="onCardTouchStart"
          @touchmove="onCardTouchMove"
          @touchend="onCardTouchEnd"
          @touchcancel="onCardTouchEnd"
        >
          <!-- Live swipe indicator badges (mobile one-hand review) -->
          <div
            v-if="revealed && swipeDx > 24"
            class="pointer-events-none absolute top-4 right-5 px-3 py-1 rounded-full text-[13px] font-semibold bg-[var(--sage-soft)] text-[var(--sage)] border border-[var(--sage)]"
            :style="{ opacity: Math.min(1, swipeDx / SWIPE_THRESHOLD) }"
          >
            Помню →
          </div>
          <div
            v-if="revealed && swipeDx < -24"
            class="pointer-events-none absolute top-4 left-5 px-3 py-1 rounded-full text-[13px] font-semibold bg-[var(--seal-soft)] text-[var(--tone-1)] border border-[var(--tone-1)]"
            :style="{ opacity: Math.min(1, Math.abs(swipeDx) / SWIPE_THRESHOLD) }"
          >
            ← Не помню
          </div>
          <!-- Card meta row -->
          <div class="flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
            <div class="flex items-center gap-2 min-w-0">
              <span v-if="currentCard.hsk_level" class="font-mono-num text-[var(--text-primary)] font-medium">
                HSK {{ currentCard.hsk_level }}
              </span>
              <span v-if="currentCard.hsk_level">·</span>
              <span class="truncate">{{ currentCard.lesson_title }}</span>
            </div>
            <span class="font-mono-num shrink-0">
              {{ currentCard.reps === 0 ? 'новое' : `повторов: ${currentCard.reps}` }}
            </span>
          </div>

          <!-- Front Prompt -->
          <div class="my-8 text-center space-y-5">
            <template v-if="cardStyle === 'hanzi' || revealed">
              <div class="font-hanzi-serif text-[68px] sm:text-[84px] leading-none tracking-wide select-text">
                {{ currentCard.hanzi }}
              </div>
              <div class="flex items-center justify-center gap-2">
                <AudioButton :text="currentCard.hanzi" rate="normal" label="Озвучить" />
                <AudioButton :text="currentCard.hanzi" rate="slow" label="0.7×" />
              </div>
            </template>

            <template v-else-if="cardStyle === 'audio'">
              <button
                type="button"
                class="w-20 h-20 mx-auto rounded-full border border-[var(--border-strong)] bg-[var(--bg-page)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition flex items-center justify-center cursor-pointer"
                @click.stop="speak(currentCard.hanzi, 'normal')"
              >
                <Volume2 class="w-8 h-8" :stroke-width="1.6" />
              </button>
              <p class="text-[15px] text-[var(--text-secondary)]">
                Послушай и вспомни значение слова
              </p>
              <div class="flex items-center justify-center gap-2">
                <AudioButton :text="currentCard.hanzi" rate="normal" label="Ещё раз" />
                <AudioButton :text="currentCard.hanzi" rate="slow" label="0.7×" />
              </div>
            </template>

            <template v-else>
              <p class="text-[13px] text-[var(--text-muted)]">Как сказать по-китайски?</p>
              <div class="text-2xl sm:text-3xl font-semibold text-[var(--text-primary)] px-2">
                {{ currentCard.translation }}
              </div>
              <p class="text-[14px] text-[var(--text-secondary)]">
                Вспомни пиньинь, тон и иероглиф
              </p>
            </template>
          </div>

          <!-- Back: Clean hairline sections (no nested boxes inside boxes) -->
          <div v-if="revealed" class="space-y-5 pt-6 border-t border-[var(--border-subtle)]">
            <div class="text-center space-y-1">
              <div class="text-2xl font-medium">
                <ToneText :pinyin="currentCard.pinyin" />
              </div>
              <div class="text-[18px] text-[var(--text-primary)]">
                {{ currentCard.translation }}
              </div>
            </div>

            <div
              v-if="currentCard.radicals || currentCard.mnemonic"
              class="border-l-2 border-[var(--amber)] pl-4 space-y-1.5 text-[14px]"
            >
              <p v-if="currentCard.radicals" class="text-[var(--text-secondary)]">
                <span class="font-medium text-[var(--text-primary)]">Ключи:</span> {{ currentCard.radicals }}
              </p>
              <p v-if="currentCard.mnemonic" class="text-[var(--text-primary)]">
                {{ currentCard.mnemonic }}
              </p>
            </div>

            <div
              v-if="currentCard.example_zh"
              class="pt-4 border-t border-[var(--border-subtle)] space-y-1"
            >
              <div class="flex items-start justify-between gap-3">
                <p class="font-hanzi text-[18px]">{{ currentCard.example_zh }}</p>
                <AudioButton :text="currentCard.example_zh" compact />
              </div>
              <p class="text-[14px]">
                <ToneText :pinyin="currentCard.example_pinyin" />
              </p>
              <p class="text-[14px] text-[var(--text-secondary)]">{{ currentCard.example_ru }}</p>
            </div>

            <div class="pt-4 border-t border-[var(--border-subtle)] space-y-3">
              <div class="flex flex-wrap items-center justify-center gap-2">
                <PronunciationChecker :target-hanzi="currentCard.hanzi" compact />
                <button
                  type="button"
                  class="cozy-btn cozy-btn-soft px-3 py-1.5 text-[13px]"
                  @click="router.push({ name: 'writing', query: { wordId: String(currentCard.id) } })"
                >
                  <PenTool class="w-3.5 h-3.5" :stroke-width="1.65" />
                  Пропись
                </button>
              </div>
              <WordExplainBox :word-id="currentCard.id" />
            </div>
          </div>

          <!-- Reveal action -->
          <div v-else class="text-center pt-4">
            <button
              type="button"
              class="cozy-btn cozy-btn-primary w-full sm:w-auto h-11 px-8 text-[15px]"
              @click.stop="revealCard"
            >
              Показать перевод и пиньинь
            </button>
            <p class="hidden sm:block text-[13px] text-[var(--text-muted)] mt-2.5">
              Пробел — открыть · R — звук · S — медленно
            </p>
          </div>
        </article>

        <!-- SRS Rating Strip (clean architectural buttons, top 2px indicator) -->
        <div v-if="revealed" class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <p class="text-[14px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5">
              <span>
                {{
                  currentCard.reps === 0
                    ? 'Оцени слово — и откроется следующая карточка'
                    : 'Насколько легко вспомнилось?'
                }}
              </span>
              <ArrowRight class="w-3.5 h-3.5 text-[var(--accent)]" :stroke-width="1.8" />
            </p>

            <button
              type="button"
              class="text-[13px] text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              @click="showSrsHint = !showSrsHint"
            >
              <HelpCircle class="w-3.5 h-3.5" :stroke-width="1.65" />
              <span class="hidden sm:inline">Зачем время?</span>
            </button>
          </div>

          <p
            v-if="showSrsHint"
            class="text-[13px] text-[var(--text-secondary)] border-l-2 border-[var(--border-strong)] pl-3.5 py-1"
          >
            Подпись под кнопкой показывает, когда мы снова напомним это слово. Сложные вернутся быстрее, знакомые — позже.
          </p>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              :disabled="submitting"
              class="cozy-btn flex-col py-3.5 px-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-t-2 border-t-[var(--tone-1)] hover:border-[var(--tone-1)]"
              @click="rateCard('again')"
            >
              <span class="text-[15px] font-semibold text-[var(--tone-1)]">Не помню</span>
              <span class="font-mono-num text-[12px] text-[var(--text-muted)]">
                {{ currentCard.intervalPreview?.again ?? 'через 10 мин' }}
              </span>
            </button>

            <button
              type="button"
              :disabled="submitting"
              class="cozy-btn flex-col py-3.5 px-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-t-2 border-t-[var(--amber)] hover:border-[var(--amber)]"
              @click="rateCard('hard')"
            >
              <span class="text-[15px] font-semibold text-[var(--amber)]">Сложно</span>
              <span class="font-mono-num text-[12px] text-[var(--text-muted)]">
                {{ currentCard.intervalPreview?.hard ?? 'через 12 часов' }}
              </span>
            </button>

            <button
              type="button"
              :disabled="submitting"
              class="cozy-btn flex-col py-3.5 px-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-t-2 border-t-[var(--sage)] hover:border-[var(--sage)]"
              @click="rateCard('good')"
            >
              <span class="text-[15px] font-semibold text-[var(--sage)]">Помню</span>
              <span class="font-mono-num text-[12px] text-[var(--text-muted)]">
                {{ currentCard.intervalPreview?.good ?? 'через 1 день' }}
              </span>
            </button>

            <button
              type="button"
              :disabled="submitting"
              class="cozy-btn flex-col py-3.5 px-3 bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-t-2 border-t-[var(--tone-3)] hover:border-[var(--tone-3)]"
              @click="rateCard('easy')"
            >
              <span class="text-[15px] font-semibold text-[var(--tone-3)]">Легко</span>
              <span class="font-mono-num text-[12px] text-[var(--text-muted)]">
                {{ currentCard.intervalPreview?.easy ?? 'через 3 дня' }}
              </span>
            </button>
          </div>

          <div class="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
            <span class="hidden sm:inline">Клавиши 1–4 для быстрой оценки</span>
            <span class="sm:hidden">Свайп: ← не помню · помню →</span>
            <button
              type="button"
              class="ml-auto hover:text-[var(--text-primary)] transition cursor-pointer"
              @click="skipCard"
            >
              Пропустить без оценки →
            </button>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>
