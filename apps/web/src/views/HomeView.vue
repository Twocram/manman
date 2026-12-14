<script setup lang="ts">
import { Camera } from 'lucide-vue-next';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AudioButton from '@/components/AudioButton.vue';
import PhotoImportModal from '@/components/PhotoImportModal.vue';
import ToneText from '@/components/ToneText.vue';
import { useAppStore } from '@/stores/app';

const store = useAppStore();
const router = useRouter();
const showPhotoModal = ref(false);

const greeting = computed(() => {
  const hour = new Date().getHours();
  if (hour < 6) return { zh: '夜深了', pinyin: 'yè shēn le', ru: 'Доброй ночи' };
  if (hour < 12) return { zh: '早上好', pinyin: 'zǎoshang hǎo', ru: 'Доброе утро' };
  if (hour < 18) return { zh: '你好', pinyin: 'nǐ hǎo', ru: 'Добрый день' };
  return { zh: '晚上好', pinyin: 'wǎnshang hǎo', ru: 'Добрый вечер' };
});

const todayDateLabel = computed(() =>
  new Intl.DateTimeFormat('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date())
);

const progressPct = computed(() => {
  const goal = store.today?.dailyGoal || store.settings.dailyGoal || 15;
  const done = store.today?.todayReviews || 0;
  return Math.min(100, Math.round((done / goal) * 100));
});

const dailyCount = computed(() => store.today?.todayReviews ?? 0);
const dailyGoal = computed(() => store.today?.dailyGoal ?? store.settings.dailyGoal ?? 15);
const dueCount = computed(() => store.today?.dueCount ?? 0);
const learnedWords = computed(() => store.today?.learnedCount ?? 0);
const totalWords = computed(() => store.today?.totalWords ?? 374);

const maxHistoryCount = computed(() => {
  const hist = store.today?.activity14d ?? [];
  return Math.max(5, ...hist.map((d) => d.count));
});

const primaryStudios = computed(() => [
  {
    num: '一',
    title: 'Прописи и порядок черт',
    desc: 'Обводка по сетке тяньцзыгэ, анимация порядка черт и проверка написания по памяти',
    meta: `${store.today?.writingMastered ?? 0} освоено`,
    action: () => router.push({ name: 'writing' }),
  },
  {
    num: '二',
    title: 'Диалоги, чтение и AI-чат',
    desc: 'Жизненные сценки с озвучкой, мини-истории с переводом по нажатию и живой собеседник',
    meta: 'HSK 1–3',
    action: () => router.push({ name: 'dialogues' }),
  },
]);

const secondaryStudios = computed(() => [
  {
    num: '三',
    title: 'Пиньинь и пары тонов',
    desc: 'Таблица базовых слогов и тренировка слуха на 1 и 2 слога',
    meta: '4 тона',
    action: () => router.push({ name: 'pinyin' }),
  },
  {
    num: '四',
    title: 'Фразы, счётные слова и наушники',
    desc: 'Конструктор предложений, тренажёр классификаторов (量词) и аудио-плейлист',
    meta: '3 режима',
    action: () => router.push({ name: 'study', query: { tab: 'classifiers' } }),
  },
  {
    num: '五',
    title: 'Словарь, ключи и близнецы',
    desc: 'HSK 1–3, сложные слова, 32 радикала и пары похожих иероглифов',
    meta: `${learnedWords.value} / ${totalWords.value}`,
    action: () => router.push({ name: 'dictionary' }),
  },
]);

function handlePhotoImported() {
  store.loadToday();
}

onMounted(() => {
  store.loadToday();
  if (!store.todayPhrase) {
    store.loadTodayPhrase();
  }
});
</script>

<template>
  <div class="space-y-10">
    <!-- 1. Editorial Masthead (12-col split: Bilingual Title + Architectural KPI Strip) -->
    <header class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end pb-7 border-b border-[var(--border-subtle)]">
      <div class="lg:col-span-8 space-y-2">
        <p class="text-[13px] text-[var(--text-muted)] capitalize">
          {{ todayDateLabel }} · <span class="normal-case">{{ greeting.pinyin }}</span>
        </p>
        <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span class="font-hanzi-serif text-[40px] sm:text-[54px] leading-none text-[var(--text-primary)]">
            {{ greeting.zh }}
          </span>
          <h1 class="font-display font-semibold text-[40px] sm:text-[54px] leading-[1.02] text-[var(--text-primary)]">
            {{ greeting.ru }}
          </h1>
        </div>
      </div>

      <div class="lg:col-span-4 flex items-center lg:justify-end gap-6 sm:gap-7">
        <div>
          <div class="font-mono-num text-[24px] font-medium leading-none text-[var(--text-primary)]">
            {{ dailyCount }}<span class="text-[var(--text-muted)] text-[16px]">/{{ dailyGoal }}</span>
          </div>
          <div class="text-[12px] text-[var(--text-muted)] mt-1">сегодня</div>
        </div>

        <div class="h-9 w-[1px] bg-[var(--border-subtle)]" />

        <div>
          <div class="font-mono-num text-[24px] font-medium leading-none text-[var(--text-primary)]">
            {{ store.today?.streakDays ?? 0 }}
          </div>
          <div class="text-[12px] text-[var(--text-muted)] mt-1">дн. подряд</div>
        </div>

        <div class="h-9 w-[1px] bg-[var(--border-subtle)]" />

        <div>
          <div class="font-mono-num text-[24px] font-medium leading-none text-[var(--text-primary)]">
            {{ learnedWords }}
          </div>
          <div class="text-[12px] text-[var(--text-muted)] mt-1">из {{ totalWords }} слов</div>
        </div>
      </div>
    </header>

    <!-- 2. Asymmetric Focal Stage: Inverted Deep-Jade Study Block (7 cols) + Porcelain Daily Phrase (5 cols) -->
    <section class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      <!-- Left: Inverted Deep-Jade Hero Stage -->
      <div class="lg:col-span-7 celadon-stage relative overflow-hidden p-7 sm:p-9 flex flex-col justify-between gap-8">
        <!-- Giant translucent calligraphic watermark -->
        <span
          aria-hidden="true"
          class="font-hanzi-serif text-[210px] sm:text-[260px] leading-none text-[#f7f9f8] opacity-[0.06] pointer-events-none select-none absolute -right-4 -bottom-10"
        >
          慢
        </span>

        <div class="relative z-10 space-y-3 max-w-lg">
          <p class="text-[13px] text-[var(--stage-muted)]">
            {{ dueCount > 0 ? 'Готово к повторению' : 'Сегодняшняя сессия' }}
          </p>

          <h2 class="font-display font-semibold text-[32px] sm:text-[40px] leading-[1.1] text-[var(--stage-fg)]">
            <template v-if="dueCount > 0">
              {{ dueCount }} {{ dueCount === 1 ? 'карточка ждёт' : dueCount < 5 ? 'карточки ждут' : 'карточек ждут' }} повторения
            </template>
            <template v-else>
              Повторение на сегодня закрыто
            </template>
          </h2>

          <p class="text-[15px] text-[var(--stage-muted)] leading-relaxed">
            <template v-if="dueCount > 0">
              Спокойные пять минут с карточками, озвучкой и проверкой произношения закрепят тоны и чтение.
            </template>
            <template v-else>
              Можно открыть новую порцию слов HSK 1–3 или добавить свежие слова прямо с фото учебника.
            </template>
          </p>
        </div>

        <div class="relative z-10 space-y-6">
          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              class="cozy-btn cozy-btn-porcelain h-11 px-5 text-[14px]"
              @click="router.push({ name: 'study', query: { mode: dueCount > 0 ? 'due' : 'new' } })"
            >
              <span>{{ dueCount > 0 ? 'Начать повторение' : 'Учить новые слова' }}</span>
              <span aria-hidden="true">→</span>
            </button>

            <button
              type="button"
              class="cozy-btn cozy-btn-stage-ghost h-11 px-4 text-[14px]"
              @click="showPhotoModal = true"
            >
              <Camera class="w-4 h-4" :stroke-width="1.65" />
              <span>Слова из фото</span>
            </button>
          </div>

          <!-- Integrated Daily Goal Progress Rail -->
          <div class="pt-4 border-t border-[var(--stage-border)] space-y-2">
            <div class="flex items-center justify-between text-[12px] text-[var(--stage-muted)]">
              <span>Дневная цель</span>
              <span class="font-mono-num text-[var(--stage-fg)]">{{ progressPct }}% · {{ dailyCount }} / {{ dailyGoal }}</span>
            </div>
            <div class="h-[4px] w-full rounded-full bg-white/15 overflow-hidden">
              <div
                class="h-full bg-[#f7f9f8] transition-all duration-500"
                :style="{ width: `${progressPct}%` }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Right: Porcelain Daily Phrase Card -->
      <article
        v-if="store.todayPhrase"
        class="lg:col-span-5 surface p-7 sm:p-8 flex flex-col justify-between gap-6"
      >
        <div class="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-[var(--seal)]" />
            <span class="text-[13px] font-medium text-[var(--text-secondary)]">Фраза дня</span>
          </div>
          <div class="flex items-center gap-1.5">
            <AudioButton :text="store.todayPhrase.zh" compact />
            <AudioButton :text="store.todayPhrase.zh" rate="slow" compact />
          </div>
        </div>

        <div class="space-y-3 my-auto">
          <p class="font-hanzi-serif text-[32px] sm:text-[36px] leading-[1.3] text-[var(--text-primary)]">
            {{ store.todayPhrase.zh }}
          </p>
          <p class="text-[15px] font-medium">
            <ToneText :pinyin="store.todayPhrase.pinyin" />
          </p>
          <p class="text-[17px] font-medium text-[var(--text-primary)] pt-1">
            {{ store.todayPhrase.ru }}
          </p>
        </div>

        <div
          v-if="store.todayPhrase.note || store.todayPhrase.author"
          class="pt-4 border-t border-[var(--border-subtle)] flex items-end justify-between gap-3"
        >
          <p v-if="store.todayPhrase.note" class="text-[13px] text-[var(--text-secondary)] leading-relaxed">
            {{ store.todayPhrase.note }}
          </p>
          <span
            v-if="store.todayPhrase.author"
            class="font-display italic text-[16px] text-[var(--text-primary)] shrink-0"
          >
            — {{ store.todayPhrase.author }}
          </span>
        </div>
      </article>
    </section>

    <!-- 3. Practice Studios (Numbered Chinese Index Grid: 2 Primary + 3 Companion) -->
    <section class="space-y-4">
      <div class="flex items-baseline justify-between gap-4">
        <h2 class="font-display font-semibold text-[28px] leading-tight text-[var(--text-primary)]">
          Мастерская занятий
        </h2>
        <span class="text-[13px] text-[var(--text-muted)]">Пять разделов практики</span>
      </div>

      <!-- Row 1: Two Flagship Studios -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          v-for="item in primaryStudios"
          :key="item.num"
          type="button"
          class="studio-card p-6 sm:p-7 text-left cursor-pointer flex flex-col justify-between gap-6 min-h-[164px]"
          @click="item.action"
        >
          <div class="flex items-center justify-between gap-3">
            <span class="font-hanzi-serif text-[26px] leading-none text-[var(--text-muted)]">
              {{ item.num }}
            </span>
            <div class="flex items-center gap-3">
              <span class="font-mono-num text-[13px] text-[var(--text-secondary)] bg-[var(--bg-soft)] px-2.5 py-0.5 rounded-full">
                {{ item.meta }}
              </span>
              <span class="studio-arrow text-[18px]" aria-hidden="true">→</span>
            </div>
          </div>

          <div class="space-y-1.5">
            <h3 class="text-[19px] font-semibold text-[var(--text-primary)]">
              {{ item.title }}
            </h3>
            <p class="text-[14px] text-[var(--text-secondary)] leading-relaxed">
              {{ item.desc }}
            </p>
          </div>
        </button>
      </div>

      <!-- Row 2: Three Companion Studios -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          v-for="item in secondaryStudios"
          :key="item.num"
          type="button"
          class="studio-card p-6 text-left cursor-pointer flex flex-col justify-between gap-5 min-h-[150px]"
          @click="item.action"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-hanzi-serif text-[22px] leading-none text-[var(--text-muted)]">
              {{ item.num }}
            </span>
            <div class="flex items-center gap-2.5">
              <span class="font-mono-num text-[12px] text-[var(--text-muted)]">
                {{ item.meta }}
              </span>
              <span class="studio-arrow text-[17px]" aria-hidden="true">→</span>
            </div>
          </div>

          <div class="space-y-1">
            <h3 class="text-[17px] font-semibold text-[var(--text-primary)]">
              {{ item.title }}
            </h3>
            <p class="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {{ item.desc }}
            </p>
          </div>
        </button>
      </div>
    </section>

    <!-- 4. Progress & Rhythm Split (12-col balanced porcelain cards) -->
    <section
      v-if="(store.today?.byLevel?.length ?? 0) > 0 || (store.today?.activity14d?.length ?? 0) > 0"
      class="grid grid-cols-1 lg:grid-cols-12 gap-6"
    >
      <!-- HSK 1-3 Progress -->
      <div v-if="store.today?.byLevel?.length" class="lg:col-span-6 surface p-6 sm:p-7 space-y-5">
        <div class="flex items-baseline justify-between gap-2">
          <h2 class="text-[16px] font-semibold text-[var(--text-primary)]">Уровни HSK</h2>
          <span class="font-mono-num text-[13px] text-[var(--text-muted)]">
            {{ learnedWords }} / {{ totalWords }} слов
          </span>
        </div>

        <div class="space-y-4">
          <button
            v-for="row in store.today.byLevel"
            :key="row.level"
            type="button"
            class="w-full text-left group cursor-pointer space-y-1.5"
            @click="router.push({ name: 'dictionary', query: { hsk: String(row.level) } })"
          >
            <div class="flex items-baseline justify-between text-[14px]">
              <span class="font-medium text-[var(--text-primary)] group-hover:underline underline-offset-4">
                HSK {{ row.level }}
              </span>
              <span class="font-mono-num text-[13px] text-[var(--text-muted)]">
                {{ row.learned }} / {{ row.total }}
              </span>
            </div>
            <div class="h-[5px] rounded-full bg-[var(--bg-soft)] overflow-hidden">
              <div
                class="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
                :style="{ width: `${row.total ? Math.round((row.learned / row.total) * 100) : 0}%` }"
              />
            </div>
          </button>
        </div>
      </div>

      <!-- 14-day Rhythm -->
      <div v-if="store.today?.activity14d?.length" class="lg:col-span-6 surface p-6 sm:p-7 flex flex-col justify-between gap-5">
        <div class="flex items-baseline justify-between gap-2">
          <h2 class="text-[16px] font-semibold text-[var(--text-primary)]">Ритм за 14 дней</h2>
          <span class="text-[13px] text-[var(--text-muted)]">повторения в день</span>
        </div>

        <div class="flex items-end gap-1.5 h-24 pt-2">
          <div
            v-for="(day, idx) in store.today.activity14d"
            :key="day.date"
            class="flex-1 flex flex-col items-center justify-end h-full"
            :title="`${day.date}: ${day.count}`"
          >
            <div
              class="w-full rounded-t-[3px] transition-all duration-300"
              :style="{
                height: day.count > 0 ? `${Math.max(18, Math.round((day.count / maxHistoryCount) * 100))}%` : '4px',
                backgroundColor:
                  idx === store.today.activity14d.length - 1
                    ? 'var(--seal)'
                    : day.count > 0
                      ? 'var(--accent)'
                      : 'var(--bg-muted)',
              }"
            />
          </div>
        </div>

        <div class="flex items-center justify-between text-[12px] text-[var(--text-muted)] font-mono-num">
          <span>14 дней назад</span>
          <span class="text-[var(--seal)] font-medium">сегодня</span>
        </div>
      </div>
    </section>

    <PhotoImportModal
      :open="showPhotoModal"
      @close="showPhotoModal = false"
      @imported="handlePhotoImported"
    />
  </div>
</template>
