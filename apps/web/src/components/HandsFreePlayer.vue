<script setup lang="ts">
import {
  Headphones,
  Pause,
  Play,
  Repeat,
  SkipBack,
  SkipForward,
  Snail,
} from 'lucide-vue-next';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { api, type WordItem } from '@/api/client';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';

const { speak, stop } = useSpeech();

const source = ref<'mixed' | 'hard' | '1' | '2' | '3' | 'custom'>('mixed');
const pauseSec = ref<2 | 3 | 4>(3);
const repeatSlow = ref(true);
const loopQueue = ref(true);

const loading = ref(true);
const words = ref<WordItem[]>([]);
const currentIndex = ref(0);
const isPlaying = ref(false);
const revealed = ref(false);
const phaseLabel = ref('Нажми Play — слова пойдут по очереди с паузой');

let runToken = 0;

const currentWord = computed(() => words.value[currentIndex.value] ?? null);

async function loadPlaylist() {
  stopPlaylist();
  loading.value = true;
  try {
    if (source.value === 'mixed' || source.value === 'hard') {
      const res = await api.getQueue({ mode: source.value, limit: 25 });
      words.value = res.cards;
    } else {
      const res = await api.getWords({ hsk: source.value });
      words.value = res.words.slice(0, 30);
    }
    currentIndex.value = 0;
    revealed.value = false;
    phaseLabel.value =
      words.value.length > 0
        ? 'Нажми Play — слова пойдут по очереди с паузой'
        : 'В этой подборке пока нет слов';
  } finally {
    loading.value = false;
  }
}

function wait(ms: number, token: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(token === runToken), ms);
    // Keep reference clean; token check handles cancellation immediately on resume
    void t;
  });
}

function stopPlaylist() {
  runToken += 1;
  isPlaying.value = false;
  stop();
}

async function runPlaybackLoop() {
  const token = ++runToken;
  isPlaying.value = true;

  while (token === runToken && words.value.length > 0) {
    const word = words.value[currentIndex.value];
    if (!word) break;

    // 1. Speak Chinese at normal speed (hidden translation so user recalls!)
    revealed.value = false;
    phaseLabel.value = 'Слушай и вспоминай значение...';
    await speak(word.hanzi, 'normal');
    if (token !== runToken) break;

    // 2. Recall pause
    phaseLabel.value = `Пауза ${pauseSec.value} сек — вспомни перевод`;
    if (!(await wait(pauseSec.value * 1000, token))) break;

    // 3. Reveal translation & pinyin + optional slow repeat
    revealed.value = true;
    if (repeatSlow.value) {
      phaseLabel.value = 'Медленный повтор 0.7×';
      await speak(word.hanzi, 'slow');
      if (token !== runToken) break;
    } else {
      phaseLabel.value = 'Проверь перевод';
    }

    // 4. Short beat before next word
    if (!(await wait(1600, token))) break;

    if (currentIndex.value + 1 < words.value.length) {
      currentIndex.value += 1;
    } else if (loopQueue.value) {
      currentIndex.value = 0;
    } else {
      phaseLabel.value = 'Плейлист завершён';
      isPlaying.value = false;
      break;
    }
  }
}

function togglePlay() {
  if (words.value.length === 0) return;
  if (isPlaying.value) {
    stopPlaylist();
    phaseLabel.value = 'На паузе';
  } else {
    runPlaybackLoop();
  }
}

function jumpTo(idx: number) {
  if (words.value.length === 0) return;
  const wrapped = (idx + words.value.length) % words.value.length;
  const wasPlaying = isPlaying.value;
  stopPlaylist();
  currentIndex.value = wrapped;
  revealed.value = false;
  if (wasPlaying) {
    runPlaybackLoop();
  } else {
    const w = words.value[wrapped];
    if (w) speak(w.hanzi, 'normal');
  }
}

watch(source, () => {
  loadPlaylist();
});

onMounted(() => {
  loadPlaylist();
});

onBeforeUnmount(() => {
  stopPlaylist();
});
</script>

<template>
  <div class="space-y-5">
    <!-- Source Filter Chips -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="chip-row">
        <button
          v-for="item in [
            { id: 'mixed' as const, label: 'Сегодняшние' },
            { id: 'hard' as const, label: 'Сложные' },
            { id: '1' as const, label: 'HSK 1' },
            { id: '2' as const, label: 'HSK 2' },
            { id: '3' as const, label: 'HSK 3' },
            { id: 'custom' as const, label: 'Мои слова' },
          ]"
          :key="item.id"
          type="button"
          class="chip"
          :class="source === item.id ? 'is-active' : ''"
          @click="source = item.id"
        >
          {{ item.label }}
        </button>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          v-for="sec in ([2, 3, 4] as const)"
          :key="sec"
          type="button"
          class="chip font-mono-num"
          :class="pauseSec === sec ? 'is-active' : ''"
          title="Пауза для вспоминания"
          @click="pauseSec = sec"
        >
          {{ sec }}с
        </button>
      </div>
    </div>

    <div v-if="loading" class="surface p-12 text-center text-[15px] text-[var(--text-secondary)]">
      Собираю аудио-плейлист...
    </div>

    <div v-else-if="words.length === 0" class="surface p-10 text-center space-y-2">
      <Headphones class="w-8 h-8 mx-auto text-[var(--text-muted)]" :stroke-width="1.5" />
      <p class="text-[16px] font-medium">В этой подборке пока нет слов</p>
      <p class="text-[14px] text-[var(--text-secondary)]">
        Выбери другой уровень HSK или начни с «Сегодняшних».
      </p>
    </div>

    <!-- Main Inverted Celadon Audio Player -->
    <template v-else-if="currentWord">
      <section class="celadon-stage p-7 sm:p-9 space-y-7 text-center relative overflow-hidden">
        <div class="flex items-center justify-between text-[13px] text-[var(--stage-muted)]">
          <span class="inline-flex items-center gap-1.5">
            <Headphones class="w-4 h-4" :stroke-width="1.65" />
            <span>Режим наушников</span>
          </span>
          <span class="font-mono-num">
            {{ currentIndex + 1 }} / {{ words.length }}
          </span>
        </div>

        <!-- Word display -->
        <div class="py-4 space-y-3 min-h-[168px] flex flex-col items-center justify-center">
          <div class="font-hanzi-serif text-[64px] sm:text-[78px] leading-none text-[var(--stage-fg)]">
            {{ currentWord.hanzi }}
          </div>

          <div
            class="transition-opacity duration-300 space-y-1"
            :class="revealed || !isPlaying ? 'opacity-100' : 'opacity-0'"
          >
            <p class="text-[20px] font-medium text-[#9fe6de]">{{ currentWord.pinyin }}</p>
            <p class="text-[17px] text-[var(--stage-fg)]">{{ currentWord.translation }}</p>
          </div>
        </div>

        <p class="text-[13px] text-[var(--stage-muted)] min-h-[1.25rem]">
          {{ phaseLabel }}
        </p>

        <!-- Transport Controls -->
        <div class="flex items-center justify-center gap-3">
          <button
            type="button"
            class="cozy-btn cozy-btn-stage-ghost w-11 h-11 p-0"
            aria-label="Предыдущее слово"
            @click="jumpTo(currentIndex - 1)"
          >
            <SkipBack class="w-4 h-4" :stroke-width="1.75" />
          </button>

          <button
            type="button"
            class="cozy-btn cozy-btn-porcelain h-12 px-7 text-[15px]"
            @click="togglePlay"
          >
            <Pause v-if="isPlaying" class="w-4 h-4" :stroke-width="2" />
            <Play v-else class="w-4 h-4" :stroke-width="2" />
            <span>{{ isPlaying ? 'Пауза' : 'Слушать плейлист' }}</span>
          </button>

          <button
            type="button"
            class="cozy-btn cozy-btn-stage-ghost w-11 h-11 p-0"
            aria-label="Следующее слово"
            @click="jumpTo(currentIndex + 1)"
          >
            <SkipForward class="w-4 h-4" :stroke-width="1.75" />
          </button>
        </div>

        <!-- Playback options -->
        <div class="flex flex-wrap items-center justify-center gap-2 pt-3 border-t border-[var(--stage-border)]">
          <button
            type="button"
            class="cozy-btn h-8 px-3 text-[12px]"
            :class="repeatSlow ? 'cozy-btn-porcelain' : 'cozy-btn-stage-ghost'"
            @click="repeatSlow = !repeatSlow"
          >
            <Snail class="w-3.5 h-3.5" :stroke-width="1.65" />
            <span>Повторять медленно 0.7×</span>
          </button>

          <button
            type="button"
            class="cozy-btn h-8 px-3 text-[12px]"
            :class="loopQueue ? 'cozy-btn-porcelain' : 'cozy-btn-stage-ghost'"
            @click="loopQueue = !loopQueue"
          >
            <Repeat class="w-3.5 h-3.5" :stroke-width="1.65" />
            <span>По кругу</span>
          </button>
        </div>
      </section>

      <!-- Up Next Playlist Strip -->
      <section class="surface p-5 space-y-2">
        <p class="text-[13px] font-medium text-[var(--text-muted)]">Список в очереди</p>
        <div class="ruled-list max-h-[260px] overflow-y-auto">
          <button
            v-for="(w, idx) in words"
            :key="w.id"
            type="button"
            class="ruled-row py-2.5"
            :class="idx === currentIndex ? 'bg-[var(--accent-soft)]' : ''"
            @click="jumpTo(idx)"
          >
            <div class="flex items-baseline gap-3 min-w-0">
              <span class="font-mono-num text-[12px] text-[var(--text-muted)] w-5 shrink-0">
                {{ idx + 1 }}
              </span>
              <span class="font-hanzi-serif text-[20px] text-[var(--text-primary)] shrink-0">
                {{ w.hanzi }}
              </span>
              <span class="text-[13px] font-medium shrink-0">
                <ToneText :pinyin="w.pinyin" />
              </span>
              <span class="text-[13px] text-[var(--text-secondary)] truncate">
                {{ w.translation }}
              </span>
            </div>
            <span
              v-if="idx === currentIndex"
              class="text-[12px] font-medium text-[var(--accent)] shrink-0"
            >
              сейчас
            </span>
          </button>
        </div>
      </section>
    </template>
  </div>
</template>
