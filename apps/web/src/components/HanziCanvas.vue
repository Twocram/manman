<script setup lang="ts">
import HanziWriter from 'hanzi-writer';
import { Eye, Play, RotateCcw } from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useAppStore } from '@/stores/app';

export type WritingMode = 'animate' | 'trace' | 'quiz';

const props = withDefaults(
  defineProps<{
    character: string;
    mode?: WritingMode;
    size?: number;
    showControls?: boolean;
  }>(),
  {
    mode: 'trace',
    size: 260,
    showControls: true,
  }
);

const emit = defineEmits<{
  complete: [payload: { character: string; mistakes: number; totalStrokes: number }];
  stroke: [payload: { strokeNum: number; strokesRemaining: number }];
}>();

const store = useAppStore();
const containerRef = ref<HTMLDivElement | null>(null);
const loading = ref(false);
const errorMsg = ref('');
const statusText = ref('');
const mistakesCount = ref(0);
const strokeCount = ref(0);
const finished = ref(false);

let writer: HanziWriter | null = null;
let mountToken = 0;

function getColors() {
  const isDark = store.settings.theme === 'dark';
  return {
    strokeColor: isDark ? '#EAF3F1' : '#06525C',
    outlineColor: isDark ? '#27464C' : '#D0DFDC',
    drawingColor: isDark ? '#4EC4B9' : '#C94A38',
    highlightColor: isDark ? '#DBA04B' : '#B06B1C',
    radicalColor: isDark ? '#58B88D' : '#1D7A58',
  };
}

async function loadCharacterData(char: string) {
  const res = await fetch(`/api/hanzi/${encodeURIComponent(char)}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Нет данных черт для этого символа');
  }
  const data = await res.json();
  strokeCount.value = Array.isArray(data?.strokes) ? data.strokes.length : 1;
  return data;
}

async function initWriter() {
  if (!containerRef.value || !props.character) return;
  const currentToken = ++mountToken;

  containerRef.value.innerHTML = '';
  writer = null;
  loading.value = true;
  errorMsg.value = '';
  finished.value = false;
  mistakesCount.value = 0;
  statusText.value = '';

  const colors = getColors();

  try {
    const data = await loadCharacterData(props.character);
    if (currentToken !== mountToken || !containerRef.value) return;

    writer = HanziWriter.create(containerRef.value, props.character, {
      width: props.size,
      height: props.size,
      padding: 18,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 260,
      showOutline: props.mode !== 'quiz',
      showCharacter: props.mode === 'animate',
      strokeColor: colors.strokeColor,
      outlineColor: colors.outlineColor,
      drawingColor: colors.drawingColor,
      highlightColor: colors.highlightColor,
      radicalColor: colors.radicalColor,
      drawingWidth: 16,
      showHintAfterMisses: props.mode === 'quiz' ? 2 : 1,
      highlightOnComplete: true,
      charDataLoader: () => data,
    });

    loading.value = false;

    if (props.mode === 'animate') {
      statusText.value = `Черт: ${strokeCount.value}`;
      writer.animateCharacter();
    } else {
      startQuiz();
    }
  } catch (err) {
    if (currentToken !== mountToken) return;
    loading.value = false;
    errorMsg.value = err instanceof Error ? err.message : 'Не удалось загрузить иероглиф';
  }
}

function startQuiz() {
  if (!writer) return;
  finished.value = false;
  mistakesCount.value = 0;
  statusText.value =
    props.mode === 'trace'
      ? 'Обводи черты по порядку'
      : 'Нарисуй иероглиф по памяти';

  if (props.mode === 'quiz') {
    writer.hideOutline();
  } else {
    writer.showOutline();
  }
  writer.hideCharacter();

  writer.quiz({
    onMistake: (strokeData) => {
      mistakesCount.value = strokeData.totalMistakes;
      statusText.value = 'Попробуй ещё раз — посмотри направление черты';
    },
    onCorrectStroke: (strokeData) => {
      emit('stroke', {
        strokeNum: strokeData.strokeNum,
        strokesRemaining: strokeData.strokesRemaining,
      });
      if (strokeData.strokesRemaining > 0) {
        statusText.value = `Отлично! Осталось черт: ${strokeData.strokesRemaining}`;
      }
    },
    onComplete: (summaryData) => {
      finished.value = true;
      mistakesCount.value = summaryData.totalMistakes;
      statusText.value =
        summaryData.totalMistakes === 0
          ? 'Идеально, без единой ошибки!'
          : `Готово! Ошибок: ${summaryData.totalMistakes}`;
      emit('complete', {
        character: props.character,
        mistakes: summaryData.totalMistakes,
        totalStrokes: strokeCount.value,
      });
    },
  });
}

function replayAnimation() {
  if (!writer) return;
  writer.showOutline();
  writer.animateCharacter({
    onComplete: () => {
      if (props.mode !== 'animate' && !finished.value) {
        startQuiz();
      }
    },
  });
}

function peekOutline() {
  if (!writer) return;
  writer.showOutline();
  setTimeout(() => {
    if (props.mode === 'quiz' && !finished.value) {
      writer?.hideOutline();
    }
  }, 1500);
}

function reset() {
  if (!writer) {
    initWriter();
    return;
  }
  if (props.mode === 'animate') {
    writer.animateCharacter();
  } else {
    startQuiz();
  }
}

watch(
  () => [props.character, props.mode, props.size, store.settings.theme],
  () => {
    initWriter();
  }
);

onMounted(() => {
  initWriter();
});

onBeforeUnmount(() => {
  mountToken++;
  writer = null;
});

defineExpose({ reset, replayAnimation });
</script>

<template>
  <div class="flex flex-col items-center gap-3">
    <div
      class="relative rounded-[var(--r-md)] border border-[var(--border-strong)] tian-zi-ge overflow-hidden select-none"
      :style="{
        width: `${size}px`,
        height: `${size}px`,
        touchAction: mode === 'animate' ? 'pan-y' : 'none',
      }"
    >
      <div ref="containerRef" class="w-full h-full" />

      <div
        v-if="loading"
        class="absolute inset-0 flex items-center justify-center bg-[var(--bg-surface)]/80 text-sm text-[var(--text-secondary)]"
      >
        Загружаю черты...
      </div>

      <div
        v-if="errorMsg"
        class="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-[var(--bg-surface)] text-sm text-[var(--text-secondary)]"
      >
        <span class="font-hanzi text-5xl mb-2 text-[var(--text-primary)]">{{ character }}</span>
        <span>{{ errorMsg }}</span>
      </div>
    </div>

    <p
      v-if="statusText"
      class="text-[13px] sm:text-[14px] font-medium text-center min-h-[1.25rem]"
      :class="finished ? 'text-[var(--sage)]' : 'text-[var(--text-secondary)]'"
    >
      {{ statusText }}
    </p>

    <div v-if="showControls && !errorMsg" class="flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        class="cozy-btn cozy-btn-soft h-9 px-3 text-[13px]"
        @click="replayAnimation"
      >
        <Play class="w-3.5 h-3.5" :stroke-width="1.65" />
        Порядок черт
      </button>

      <button
        v-if="mode === 'quiz'"
        type="button"
        class="cozy-btn cozy-btn-soft h-9 px-3 text-[13px]"
        @click="peekOutline"
      >
        <Eye class="w-3.5 h-3.5" :stroke-width="1.65" />
        Подсмотреть
      </button>

      <button
        type="button"
        class="cozy-btn cozy-btn-soft h-9 px-3 text-[13px]"
        @click="reset"
      >
        <RotateCcw class="w-3.5 h-3.5" :stroke-width="1.65" />
        Заново
      </button>
    </div>
  </div>
</template>
