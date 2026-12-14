<script setup lang="ts">
import {
  ArrowRight,
  CheckCircle2,
  Ear,
  HelpCircle,
  Languages,
  Lightbulb,
  PenTool,
  RotateCw,
  Sparkles,
  Type,
  Volume2,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, type Rating, type WordItem } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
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

const studyTab = ref<'cards' | 'builder'>(route.query.tab === 'builder' ? 'builder' : 'cards');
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
}

async function rateCard(rating: Rating) {
  if (!currentCard.value || submitting.value) return;
  submitting.value = true;
  const card = currentCard.value;

  try {
    await api.submitReview(card.id, rating);
    completedCount.value += 1;

    // If "again", gently re-queue the card near the end of this session so it sticks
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
    if (tab === 'cards' && style === 'audio' && id && currentCard.value && !revealed.value) {
      speak(currentCard.value.hanzi, 'normal');
    }
  }
);

watch(
  () => [route.query.mode, route.query.lesson, route.query.tab],
  ([newMode, newLesson, newTab]) => {
    if (newTab === 'builder') {
      studyTab.value = 'builder';
      return;
    }
    if (newTab === 'cards') {
      studyTab.value = 'cards';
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
  <div class="space-y-4">
    <!-- Top Section Tabs: Flashcards vs Sentence Builder -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]">
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
          :class="
            studyTab === 'cards'
              ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          "
          @click="studyTab = 'cards'"
        >
          Карточки
        </button>
        <button
          type="button"
          class="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
          :class="
            studyTab === 'builder'
              ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          "
          @click="studyTab = 'builder'"
        >
          Собери фразу
        </button>
      </div>

      <!-- Card prompt style selector (Hanzi / Listening / RU -> ZH) -->
      <div
        v-if="studyTab === 'cards'"
        class="flex items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]"
      >
        <button
          type="button"
          class="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
          :class="
            cardStyle === 'hanzi'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          "
          title="Показывать иероглиф"
          @click="cardStyle = 'hanzi'"
        >
          <Type class="w-3.5 h-3.5" />
          <span>Иероглиф</span>
        </button>
        <button
          type="button"
          class="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
          :class="
            cardStyle === 'audio'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          "
          title="Угадывать слово на слух"
          @click="cardStyle = 'audio'"
        >
          <Ear class="w-3.5 h-3.5" />
          <span>На слух</span>
        </button>
        <button
          type="button"
          class="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
          :class="
            cardStyle === 'ru'
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          "
          title="Вспоминать китайское слово по-русскому"
          @click="cardStyle = 'ru'"
        >
          <Languages class="w-3.5 h-3.5" />
          <span>RU → ZH</span>
        </button>
      </div>
    </div>

    <!-- SENTENCE BUILDER TAB -->
    <SentenceBuilder v-if="studyTab === 'builder'" />

    <!-- FLASHCARDS TAB -->
    <template v-else>
    <!-- Mode + HSK selector & progress -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            v-for="item in [
              { id: 'mixed', label: 'Микс' },
              { id: 'review', label: 'Повтор' },
              { id: 'new', label: 'Новые' },
            ]"
            :key="item.id"
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            :class="
              !lessonSlug && mode === item.id
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            "
            @click="selectMode(item.id)"
          >
            {{ item.label }}
          </button>
        </div>

        <div class="flex items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            v-for="lvl in [
              { id: 'all', label: 'Все' },
              { id: '1', label: 'HSK 1' },
              { id: '2', label: 'HSK 2' },
              { id: '3', label: 'HSK 3' },
            ]"
            :key="lvl.id"
            type="button"
            class="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            :class="
              !lessonSlug && selectedHsk === lvl.id
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            "
            @click="selectHsk(lvl.id)"
          >
            {{ lvl.label }}
          </button>
        </div>
      </div>

      <div v-if="cards.length > 0 && !isDone" class="text-xs font-medium text-[var(--text-muted)]">
        {{ Math.min(currentIndex + 1, cards.length) }} / {{ cards.length }}
      </div>
    </div>

    <!-- Loading -->
    <div v-if="loading" class="cozy-card p-12 text-center text-sm text-[var(--text-secondary)]">
      Собираю карточки...
    </div>

    <!-- Empty queue -->
    <div v-else-if="cards.length === 0" class="cozy-card p-8 text-center space-y-4">
      <div class="w-14 h-14 mx-auto rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] flex items-center justify-center">
        <CheckCircle2 class="w-7 h-7" />
      </div>
      <div>
        <h2 class="text-lg font-bold">
          {{ mode === 'review' ? 'На сейчас всё повторено!' : 'Карточек в этом режиме пока нет' }}
        </h2>
        <p class="text-sm text-[var(--text-secondary)] mt-1">
          Можно выучить пару новых слов или порисовать иероглифы в прописях.
        </p>
      </div>
      <div class="flex flex-wrap justify-center gap-2.5 pt-2">
        <button type="button" class="cozy-btn cozy-btn-primary px-4 py-2.5 text-sm" @click="selectMode('new')">
          <Sparkles class="w-4 h-4" />
          Учить новые
        </button>
        <button type="button" class="cozy-btn cozy-btn-soft px-4 py-2.5 text-sm" @click="router.push({ name: 'writing' })">
          <PenTool class="w-4 h-4" />
          Открыть прописи
        </button>
      </div>
    </div>

    <!-- Session completed -->
    <div v-else-if="isDone" class="cozy-card p-8 text-center space-y-4">
      <div class="w-16 h-16 mx-auto rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] flex items-center justify-center font-hanzi-serif text-3xl">
        好
      </div>
      <div>
        <h2 class="text-xl font-bold">Сессия завершена!</h2>
        <p class="text-sm text-[var(--text-secondary)] mt-1">
          Пройдено карточек: <strong>{{ completedCount }}</strong>. Отличный ритм!
        </p>
      </div>
      <div class="flex flex-wrap justify-center gap-2.5 pt-2">
        <button type="button" class="cozy-btn cozy-btn-primary px-5 py-2.5 text-sm" @click="loadQueue">
          <RotateCw class="w-4 h-4" />
          Ещё порцию
        </button>
        <button type="button" class="cozy-btn cozy-btn-soft px-5 py-2.5 text-sm" @click="router.push({ name: 'home' })">
          На главную
        </button>
      </div>
    </div>

    <!-- Active Flashcard -->
    <template v-else-if="currentCard">
      <!-- Progress bar -->
      <div class="h-1.5 rounded-full bg-[var(--bg-soft)] overflow-hidden">
        <div
          class="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
          :style="{ width: `${Math.round((currentIndex / cards.length) * 100)}%` }"
        />
      </div>

      <div
        class="cozy-card p-6 sm:p-8 min-h-[340px] flex flex-col justify-between transition"
        :class="!revealed ? 'cursor-pointer' : ''"
        @click="!revealed && revealCard()"
      >
        <div class="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <div class="flex items-center gap-2">
            <span
              v-if="currentCard.hsk_level"
              class="px-2 py-0.5 rounded-md font-bold bg-[var(--bg-soft)] text-[var(--text-secondary)]"
            >
              HSK {{ currentCard.hsk_level }}
            </span>
            <span>{{ currentCard.lesson_title }}</span>
          </div>
          <span
            class="px-2 py-0.5 rounded-full"
            :class="currentCard.reps === 0 ? 'bg-[var(--amber-soft)] text-[var(--amber)]' : 'bg-[var(--bg-soft)]'"
          >
            {{ currentCard.reps === 0 ? 'Новое слово' : `Повторений: ${currentCard.reps}` }}
          </span>
        </div>

        <!-- Front: adapts to Hanzi / Audio / RU->ZH mode -->
        <div class="my-6 text-center space-y-4">
          <!-- Mode 1: Hanzi (or revealed in any mode) -->
          <template v-if="cardStyle === 'hanzi' || revealed">
            <div class="font-hanzi text-6xl sm:text-7xl font-medium tracking-wide select-text">
              {{ currentCard.hanzi }}
            </div>

            <div class="flex items-center justify-center gap-2">
              <AudioButton :text="currentCard.hanzi" rate="normal" label="Озвучить" />
              <AudioButton :text="currentCard.hanzi" rate="slow" label="0.7×" />
            </div>
          </template>

          <!-- Mode 2: Audio-only listening challenge -->
          <template v-else-if="cardStyle === 'audio'">
            <button
              type="button"
              class="w-24 h-24 mx-auto rounded-3xl bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[#fffdf9] transition flex items-center justify-center shadow-sm cursor-pointer"
              @click.stop="speak(currentCard.hanzi, 'normal')"
            >
              <Volume2 class="w-10 h-10" />
            </button>
            <p class="text-sm font-medium text-[var(--text-secondary)]">
              Послушай и вспомни значение слова
            </p>
            <div class="flex items-center justify-center gap-2">
              <AudioButton :text="currentCard.hanzi" rate="normal" label="Ещё раз" />
              <AudioButton :text="currentCard.hanzi" rate="slow" label="Медленно 0.7×" />
            </div>
          </template>

          <!-- Mode 3: RU -> ZH active recall -->
          <template v-else>
            <p class="text-xs uppercase tracking-widest text-[var(--text-muted)]">Как сказать по-китайски?</p>
            <div class="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] px-2">
              {{ currentCard.translation }}
            </div>
            <p class="text-xs text-[var(--text-secondary)]">
              Вспомни пиньинь, тон и представь иероглиф
            </p>
          </template>
        </div>

        <!-- Back: Reveal details -->
        <div v-if="revealed" class="space-y-4 pt-5 border-t border-[var(--border-subtle)]">
          <div class="text-center space-y-1">
            <div class="text-2xl font-semibold">
              <ToneText :pinyin="currentCard.pinyin" />
            </div>
            <div class="text-lg font-medium text-[var(--text-primary)]">
              {{ currentCard.translation }}
            </div>
          </div>

          <div v-if="currentCard.radicals" class="text-xs text-center text-[var(--text-secondary)]">
            <span class="px-2.5 py-1 rounded-lg bg-[var(--bg-soft)] inline-block">
              Ключи: {{ currentCard.radicals }}
            </span>
          </div>

          <div
            v-if="currentCard.mnemonic"
            class="rounded-xl bg-[var(--amber-soft)]/70 border border-[var(--border-subtle)] p-3.5 flex gap-2.5 text-xs sm:text-sm text-[var(--text-primary)]"
          >
            <Lightbulb class="w-4 h-4 shrink-0 text-[var(--amber)] mt-0.5" />
            <span>{{ currentCard.mnemonic }}</span>
          </div>

          <div
            v-if="currentCard.example_zh"
            class="rounded-xl bg-[var(--bg-soft)] p-3.5 space-y-1.5"
          >
            <div class="flex items-start justify-between gap-2">
              <p class="font-hanzi text-base font-medium">{{ currentCard.example_zh }}</p>
              <AudioButton :text="currentCard.example_zh" compact />
            </div>
            <p class="text-xs">
              <ToneText :pinyin="currentCard.example_pinyin" />
            </p>
            <p class="text-xs text-[var(--text-secondary)]">{{ currentCard.example_ru }}</p>
          </div>

          <div class="space-y-3 pt-1">
            <PronunciationChecker :target-hanzi="currentCard.hanzi" compact />
            <WordExplainBox :word-id="currentCard.id" />
          </div>

          <div class="flex justify-center pt-1">
            <button
              type="button"
              class="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] inline-flex items-center gap-1.5 cursor-pointer"
              @click="router.push({ name: 'writing', query: { wordId: String(currentCard.id) } })"
            >
              <PenTool class="w-3.5 h-3.5" />
              Потренировать написание этого слова
            </button>
          </div>
        </div>

        <!-- Tap hint when hidden -->
        <div v-else class="text-center pt-4">
          <button
            type="button"
            class="cozy-btn cozy-btn-primary w-full sm:w-auto px-8 py-3 text-sm"
            @click.stop="revealCard"
          >
            Показать перевод и пиньинь
          </button>
          <p class="hidden sm:block text-[11px] text-[var(--text-muted)] mt-2">
            Клавиши: Пробел — открыть · R — звук · S — медленно
          </p>
        </div>
      </div>

      <!-- SRS rating panel (advances to next card) -->
      <div v-if="revealed" class="cozy-card p-4 sm:p-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
            <span>
              {{
                currentCard.reps === 0
                  ? 'Оцени слово — и откроется следующая карточка'
                  : 'Насколько легко вспомнилось? Нажми — и пойдём дальше'
              }}
            </span>
            <ArrowRight class="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
          </div>

          <button
            type="button"
            class="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 shrink-0 cursor-pointer"
            title="Как работают интервалы повторения?"
            @click="showSrsHint = !showSrsHint"
          >
            <HelpCircle class="w-3.5 h-3.5" />
            <span class="hidden sm:inline">Зачем время?</span>
          </button>
        </div>

        <p
          v-if="showSrsHint"
          class="text-xs text-[var(--text-secondary)] bg-[var(--bg-soft)] rounded-xl px-3.5 py-2.5 leading-relaxed"
        >
          Подпись под кнопкой показывает, <strong>когда мы снова покажем это слово</strong>.
          Сложные слова вернутся быстро, чтобы закрепиться, а знакомые — позже, чтобы не тратить время на то, что ты уже помнишь.
        </p>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            :disabled="submitting"
            class="cozy-btn flex-col py-3 px-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--accent-soft)]/55 hover:bg-[var(--accent-soft)] hover:border-[var(--tone-1)] shadow-xs"
            @click="rateCard('again')"
          >
            <span class="text-sm font-bold text-[var(--tone-1)]">Не помню</span>
            <span class="text-[11px] text-[var(--text-secondary)]">
              {{ currentCard.intervalPreview?.again ?? 'через 10 мин' }}
            </span>
          </button>

          <button
            type="button"
            :disabled="submitting"
            class="cozy-btn flex-col py-3 px-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--amber-soft)]/60 hover:bg-[var(--amber-soft)] hover:border-[var(--amber)] shadow-xs"
            @click="rateCard('hard')"
          >
            <span class="text-sm font-bold text-[var(--amber)]">Сложно</span>
            <span class="text-[11px] text-[var(--text-secondary)]">
              {{ currentCard.intervalPreview?.hard ?? 'через 12 часов' }}
            </span>
          </button>

          <button
            type="button"
            :disabled="submitting"
            class="cozy-btn flex-col py-3 px-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--sage-soft)]/70 hover:bg-[var(--sage-soft)] hover:border-[var(--sage)] shadow-xs"
            @click="rateCard('good')"
          >
            <span class="text-sm font-bold text-[var(--sage)]">Помню</span>
            <span class="text-[11px] text-[var(--text-secondary)]">
              {{ currentCard.intervalPreview?.good ?? 'через 1 день' }}
            </span>
          </button>

          <button
            type="button"
            :disabled="submitting"
            class="cozy-btn flex-col py-3 px-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-soft)] hover:bg-[var(--bg-muted)] hover:border-[var(--tone-3)] shadow-xs"
            @click="rateCard('easy')"
          >
            <span class="text-sm font-bold text-[var(--tone-3)]">Легко</span>
            <span class="text-[11px] text-[var(--text-secondary)]">
              {{ currentCard.intervalPreview?.easy ?? 'через 3 дня' }}
            </span>
          </button>
        </div>

        <div class="flex items-center justify-between pt-1 text-[11px] text-[var(--text-muted)]">
          <span class="hidden sm:inline">Клавиши 1–4 для быстрой оценки</span>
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
