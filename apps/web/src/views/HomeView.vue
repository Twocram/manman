<script setup lang="ts">
import {
  AudioLines,
  BookOpen,
  Camera,
  Flame,
  Heart,
  Layers,
  MessageCircle,
  PenTool,
  Sparkles,
} from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AudioButton from '@/components/AudioButton.vue';
import PhotoImportModal from '@/components/PhotoImportModal.vue';
import ToneText from '@/components/ToneText.vue';
import { useAppStore } from '@/stores/app';

const router = useRouter();
const store = useAppStore();
const showPhotoModal = ref(false);

const greeting = computed(() => {
  const h = new Date().getHours();
  if (h < 12) return { ru: 'Доброе утро', zh: '早安', py: 'zǎo\'ān' };
  if (h < 18) return { ru: 'Добрый день', zh: '你好', py: 'nǐ hǎo' };
  return { ru: 'Добрый вечер', zh: '晚上好', py: 'wǎnshang hǎo' };
});

const goalPercent = computed(() => {
  const t = store.today;
  if (!t || t.dailyGoal <= 0) return 0;
  return Math.min(100, Math.round((t.todayReviews / t.dailyGoal) * 100));
});

const maxDayActivity = computed(() => {
  const days = store.today?.activity14d ?? [];
  return Math.max(5, ...days.map((d) => d.count));
});

function formatShortDay(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00`);
  return d.toLocaleDateString('ru-RU', { weekday: 'short' }).slice(0, 2);
}

onMounted(() => {
  store.loadToday();
  store.loadTodayPhrase();
});
</script>

<template>
  <div class="space-y-5">
    <!-- Hero greeting -->
    <section class="cozy-card p-5 sm:p-6 relative overflow-hidden">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-xs uppercase tracking-widest text-[var(--text-muted)] mb-1">
            {{ greeting.ru }} · {{ greeting.py }}
          </p>
          <h1 class="text-2xl sm:text-3xl font-bold flex items-baseline gap-2.5">
            <span class="font-hanzi-serif text-[var(--accent)]">{{ greeting.zh }}!</span>
            <span>Учим не спеша</span>
          </h1>
          <p class="text-sm text-[var(--text-secondary)] mt-1.5 max-w-md">
            Даже 5 минут в день с тонами и парой иероглифов дают отличный прогресс.
          </p>
        </div>

        <div
          v-if="store.today"
          class="shrink-0 flex flex-col items-center px-3.5 py-2.5 rounded-2xl bg-[var(--amber-soft)] text-[var(--amber)]"
        >
          <div class="flex items-center gap-1 font-bold text-lg">
            <Flame class="w-4 h-4" />
            <span>{{ store.today.streakDays }}</span>
          </div>
          <span class="text-[11px] font-medium opacity-90">дн. подряд</span>
        </div>
      </div>

      <!-- Daily goal progress -->
      <div v-if="store.today" class="mt-5 pt-4 border-t border-[var(--border-subtle)]">
        <div class="flex items-center justify-between text-xs sm:text-sm mb-2">
          <span class="font-medium text-[var(--text-secondary)]">Цель на сегодня</span>
          <span class="font-semibold">
            {{ store.today.todayReviews }} / {{ store.today.dailyGoal }} повторений
          </span>
        </div>
        <div class="h-2.5 rounded-full bg-[var(--bg-soft)] overflow-hidden">
          <div
            class="h-full rounded-full transition-all duration-500"
            :style="{
              width: `${goalPercent}%`,
              backgroundColor: goalPercent >= 100 ? 'var(--sage)' : 'var(--accent)',
            }"
          />
        </div>
        <p v-if="goalPercent >= 100" class="text-xs text-[var(--sage)] font-medium mt-2">
          Дневная цель выполнена — ты молодец!
        </p>
      </div>
    </section>

    <!-- Warm Daily Phrase / Personal Note -->
    <section
      v-if="store.todayPhrase"
      class="cozy-card p-5 relative overflow-hidden"
      :class="
        store.todayPhrase.is_custom
          ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)]/25'
          : ''
      "
    >
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-1 min-w-0">
          <p class="text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 text-[var(--accent)]">
            <Heart v-if="store.todayPhrase.is_custom" class="w-3.5 h-3.5 fill-current" />
            <Sparkles v-else class="w-3.5 h-3.5" />
            <span>
              {{
                store.todayPhrase.is_custom && store.todayPhrase.author
                  ? `Послание дня · ${store.todayPhrase.author}`
                  : 'Фраза дня'
              }}
            </span>
          </p>

          <p class="font-hanzi text-xl sm:text-2xl font-medium leading-snug pt-0.5">
            {{ store.todayPhrase.zh }}
          </p>

          <p v-if="store.todayPhrase.pinyin" class="text-xs sm:text-sm font-semibold">
            <ToneText :pinyin="store.todayPhrase.pinyin" />
          </p>

          <p class="text-sm text-[var(--text-primary)] pt-0.5">
            {{ store.todayPhrase.ru }}
          </p>

          <p v-if="store.todayPhrase.note" class="text-xs text-[var(--text-secondary)] pt-1">
            {{ store.todayPhrase.note }}
          </p>
        </div>

        <div class="flex flex-col gap-1.5 shrink-0">
          <AudioButton :text="store.todayPhrase.zh" compact />
          <AudioButton :text="store.todayPhrase.zh" rate="slow" compact />
        </div>
      </div>
    </section>

    <!-- Primary Actions -->
    <section class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <button
        type="button"
        class="cozy-card p-5 text-left transition hover:border-[var(--accent)] active:scale-[0.99] cursor-pointer group"
        @click="router.push({ name: 'study', query: { mode: store.today?.dueCount ? 'review' : 'mixed' } })"
      >
        <div class="flex items-center justify-between mb-3">
          <span class="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Layers class="w-5 h-5" />
          </span>
          <span
            v-if="store.today && store.today.dueCount > 0"
            class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[var(--accent)] text-[#fffdf9]"
          >
            {{ store.today.dueCount }} на повтор
          </span>
          <span
            v-else
            class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--sage-soft)] text-[var(--sage)]"
          >
            Всё повторено
          </span>
        </div>
        <h2 class="text-base font-bold group-hover:text-[var(--accent)] transition-colors">
          {{ store.today?.dueCount ? 'Повторить карточки' : 'Учить новые слова' }}
        </h2>
        <p class="text-xs text-[var(--text-secondary)] mt-1">
          Интервальное повторение с озвучкой, тонами и примерами
        </p>
      </button>

      <button
        type="button"
        class="cozy-card p-5 text-left transition hover:border-[var(--sage)] active:scale-[0.99] cursor-pointer group"
        @click="router.push({ name: 'writing' })"
      >
        <div class="flex items-center justify-between mb-3">
          <span class="w-10 h-10 rounded-xl bg-[var(--sage-soft)] text-[var(--sage)] flex items-center justify-center">
            <PenTool class="w-5 h-5" />
          </span>
          <span class="text-xs font-medium text-[var(--text-muted)]">
            {{ store.today?.writingMastered ?? 0 }} освоено
          </span>
        </div>
        <h2 class="text-base font-bold group-hover:text-[var(--sage)] transition-colors">
          Прописи и черты
        </h2>
        <p class="text-xs text-[var(--text-secondary)] mt-1">
          Порядок черт, обводка пальцем и проверка по памяти
        </p>
      </button>

      <button
        type="button"
        class="cozy-card p-5 text-left transition hover:border-[var(--amber)] active:scale-[0.99] cursor-pointer group"
        @click="router.push({ name: 'pinyin', query: { tab: 'quiz' } })"
      >
        <div class="flex items-center justify-between mb-3">
          <span class="w-10 h-10 rounded-xl bg-[var(--amber-soft)] text-[var(--amber)] flex items-center justify-center">
            <AudioLines class="w-5 h-5" />
          </span>
          <span v-if="store.today?.toneAccuracy !== null && store.today?.toneAccuracy !== undefined" class="text-xs font-medium text-[var(--text-muted)]">
            точность {{ store.today.toneAccuracy }}%
          </span>
        </div>
        <h2 class="text-base font-bold group-hover:text-[var(--amber)] transition-colors">
          Тренажёр тонов
        </h2>
        <p class="text-xs text-[var(--text-secondary)] mt-1">
          Учимся различать 4 тона на слух и разбираем пиньинь
        </p>
      </button>

      <button
        type="button"
        class="cozy-card p-5 text-left transition hover:border-[var(--accent)] active:scale-[0.99] cursor-pointer group"
        @click="router.push({ name: 'dialogues', query: { tab: 'reading' } })"
      >
        <div class="flex items-center justify-between mb-3">
          <span class="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <MessageCircle class="w-5 h-5" />
          </span>
          <span class="text-xs font-medium text-[var(--text-muted)]">
            HSK 1–3 · AI
          </span>
        </div>
        <h2 class="text-base font-bold group-hover:text-[var(--accent)] transition-colors">
          Диалоги, чтение и AI-чат
        </h2>
        <p class="text-xs text-[var(--text-secondary)] mt-1">
          Мини-истории с переводом по тапу, сценки и живой AI-собеседник
        </p>
      </button>

      <button
        type="button"
        class="cozy-card p-5 text-left transition hover:border-[var(--accent)] active:scale-[0.99] cursor-pointer group"
        @click="showPhotoModal = true"
      >
        <div class="flex items-center justify-between mb-3">
          <span class="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Camera class="w-5 h-5" />
          </span>
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--accent-soft)] text-[var(--accent)]">
            AI
          </span>
        </div>
        <h2 class="text-base font-bold group-hover:text-[var(--accent)] transition-colors">
          Слова из фото
        </h2>
        <p class="text-xs text-[var(--text-secondary)] mt-1">
          Сфоткай учебник или конспект — иероглифы добавятся в словарь
        </p>
      </button>

      <button
        type="button"
        class="cozy-card p-5 text-left transition hover:border-[var(--border-strong)] active:scale-[0.99] cursor-pointer group"
        @click="router.push({ name: 'dictionary' })"
      >
        <div class="flex items-center justify-between mb-3">
          <span class="w-10 h-10 rounded-xl bg-[var(--bg-soft)] text-[var(--text-primary)] flex items-center justify-center">
            <BookOpen class="w-5 h-5" />
          </span>
          <span class="text-xs font-medium text-[var(--text-muted)]">
            {{ store.today?.learnedCount ?? 0 }} / {{ store.today?.totalWords ?? 0 }} слов
          </span>
        </div>
        <h2 class="text-base font-bold">Словарь HSK 1–3 и мои слова</h2>
        <p class="text-xs text-[var(--text-secondary)] mt-1">
          Тематические уроки по уровням + добавление собственных слов
        </p>

        <div
          v-if="store.today?.byLevel?.length"
          class="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-[var(--border-subtle)]"
        >
          <div
            v-for="lvl in store.today.byLevel"
            :key="lvl.level"
            class="rounded-xl bg-[var(--bg-page)] px-3 py-2"
          >
            <div class="flex items-center justify-between text-xs font-bold">
              <span>HSK {{ lvl.level }}</span>
              <span class="text-[var(--text-muted)] font-medium">{{ lvl.learned }}/{{ lvl.total }}</span>
            </div>
            <div class="h-1.5 rounded-full bg-[var(--bg-soft)] mt-1.5 overflow-hidden">
              <div
                class="h-full rounded-full bg-[var(--sage)]"
                :style="{ width: `${lvl.total ? Math.round((lvl.learned / lvl.total) * 100) : 0}%` }"
              />
            </div>
          </div>
        </div>
      </button>
    </section>

    <!-- 14-day gentle activity chart -->
    <section v-if="store.today" class="cozy-card p-5">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h3 class="text-sm font-bold">Активность за 2 недели</h3>
          <p class="text-xs text-[var(--text-muted)]">Карточки, прописи и тоны</p>
        </div>
        <div class="text-xs text-[var(--text-secondary)] flex items-center gap-1.5">
          <Sparkles class="w-3.5 h-3.5 text-[var(--accent)]" />
          <span>Новых в запасе: {{ store.today.newCount }}</span>
        </div>
      </div>

      <div class="grid grid-cols-14 gap-1.5 items-end h-20">
        <div
          v-for="day in store.today.activity14d"
          :key="day.date"
          class="flex flex-col items-center gap-1 h-full justify-end"
          :title="`${day.date}: ${day.count}`"
        >
          <div
            class="w-full rounded-md transition-all"
            :style="{
              height: day.count > 0 ? `${Math.max(18, Math.round((day.count / maxDayActivity) * 100))}%` : '8%',
              backgroundColor: day.count > 0 ? 'var(--accent)' : 'var(--bg-soft)',
              opacity: day.count > 0 ? 0.85 : 1,
            }"
          />
          <span class="text-[10px] text-[var(--text-muted)] leading-none">
            {{ formatShortDay(day.date) }}
          </span>
        </div>
      </div>
    </section>

    <PhotoImportModal
      :open="showPhotoModal"
      @close="showPhotoModal = false"
      @imported="store.loadToday()"
    />
  </div>
</template>
