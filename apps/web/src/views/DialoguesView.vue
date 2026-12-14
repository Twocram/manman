<script setup lang="ts">
import {
  ArrowLeft,
  Eye,
  EyeOff,
  MessageCircle,
  Play,
  Snail,
  Square,
  Volume2,
} from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { api, type DialogueItem } from '@/api/client';
import AiDialogueChat from '@/components/AiDialogueChat.vue';
import AudioButton from '@/components/AudioButton.vue';
import GradedReader from '@/components/GradedReader.vue';
import PronunciationChecker from '@/components/PronunciationChecker.vue';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';
import { useRoute } from 'vue-router';

const route = useRoute();
const { speak, stop } = useSpeech();

const sectionTab = ref<'presets' | 'reading' | 'ai'>(
  route.query.tab === 'reading' ? 'reading' : route.query.tab === 'ai' ? 'ai' : 'presets'
);
const selectedHsk = ref('all');
const dialogues = ref<DialogueItem[]>([]);
const activeDialogue = ref<DialogueItem | null>(null);
const loading = ref(true);

// Playback & study toggles
const showPinyin = ref(true);
const showTranslation = ref(true);
const slowMode = ref(false);
const playingAll = ref(false);
const activeLineIdx = ref<number | null>(null);
let playbackRunId = 0;

async function loadDialogues() {
  loading.value = true;
  try {
    const res = await api.getDialogues(selectedHsk.value);
    dialogues.value = res.dialogues;
  } finally {
    loading.value = false;
  }
}

function openDialogue(item: DialogueItem) {
  stopPlayback();
  activeDialogue.value = item;
}

function closeDialogue() {
  stopPlayback();
  activeDialogue.value = null;
}

function stopPlayback() {
  playbackRunId += 1;
  playingAll.value = false;
  activeLineIdx.value = null;
  stop();
}

async function playSingleLine(idx: number) {
  if (!activeDialogue.value) return;
  const line = activeDialogue.value.lines[idx];
  if (!line) return;

  stopPlayback();
  const runId = ++playbackRunId;
  activeLineIdx.value = idx;
  await speak(line.zh, slowMode.value ? 'slow' : 'normal');
  if (runId === playbackRunId) {
    activeLineIdx.value = null;
  }
}

async function playWholeDialogue() {
  if (!activeDialogue.value) return;
  if (playingAll.value) {
    stopPlayback();
    return;
  }

  stopPlayback();
  const runId = ++playbackRunId;
  playingAll.value = true;

  for (let i = 0; i < activeDialogue.value.lines.length; i++) {
    if (runId !== playbackRunId) break;
    activeLineIdx.value = i;
    const line = activeDialogue.value.lines[i]!;
    await speak(line.zh, slowMode.value ? 'slow' : 'normal');
    if (runId !== playbackRunId) break;
    // Short natural pause between lines
    await new Promise((r) => setTimeout(r, 380));
  }

  if (runId === playbackRunId) {
    playingAll.value = false;
    activeLineIdx.value = null;
  }
}

watch(selectedHsk, () => {
  loadDialogues();
});

onMounted(() => {
  loadDialogues();
});

onBeforeUnmount(() => {
  stopPlayback();
});
</script>

<template>
  <div class="space-y-6">
    <!-- Top Editorial Underline Tabs -->
    <div v-if="!activeDialogue" class="editorial-tabs">
      <button
        type="button"
        class="editorial-tab"
        :class="sectionTab === 'presets' ? 'is-active' : ''"
        @click="sectionTab = 'presets'"
      >
        Диалоги
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="sectionTab === 'reading' ? 'is-active' : ''"
        @click="sectionTab = 'reading'"
      >
        Чтение
      </button>
      <button
        type="button"
        class="editorial-tab"
        :class="sectionTab === 'ai' ? 'is-active' : ''"
        @click="sectionTab = 'ai'"
      >
        AI-собеседник
      </button>
    </div>

    <!-- GRADED READER STORIES TAB -->
    <GradedReader v-if="!activeDialogue && sectionTab === 'reading'" />

    <!-- AI DIALOGUE PRACTICE TAB -->
    <AiDialogueChat v-else-if="!activeDialogue && sectionTab === 'ai'" />

    <!-- LIST VIEW -->
    <template v-else-if="!activeDialogue">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="font-display font-semibold text-[36px] leading-tight">Диалоги</h1>
          <p class="text-[14px] text-[var(--text-secondary)] mt-0.5">
            Короткие жизненные сценки с озвучкой, повторением вслух и скрытием перевода
          </p>
        </div>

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
            :class="selectedHsk === lvl.id ? 'is-active' : ''"
            @click="selectedHsk = lvl.id"
          >
            {{ lvl.label }}
          </button>
        </div>
      </div>

      <div v-if="loading" class="py-12 text-center text-[15px] text-[var(--text-secondary)]">
        Загружаю диалоги...
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          v-for="item in dialogues"
          :key="item.slug"
          type="button"
          class="studio-card p-6 text-left cursor-pointer flex flex-col justify-between gap-4"
          @click="openDialogue(item)"
        >
          <div class="flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
            <div class="flex items-center gap-2">
              <span class="font-mono-num font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] px-2.5 py-0.5 rounded-full">
                HSK {{ item.hskLevel }}
              </span>
              <span class="font-mono-num">{{ item.lines.length }} реплик</span>
            </div>
            <span class="studio-arrow text-lg" aria-hidden="true">→</span>
          </div>

          <div class="space-y-1.5">
            <div class="text-[18px] font-semibold text-[var(--text-primary)]">{{ item.title }}</div>
            <p class="text-[14px] text-[var(--text-secondary)]">{{ item.subtitle }}</p>
            <p class="font-hanzi-serif text-[16px] text-[var(--text-muted)] pt-1 truncate">
              «{{ item.lines[0]?.zh }}»
            </p>
          </div>
        </button>
      </div>

      <!-- Inverted celadon jump to AI dialogue -->
      <button
        type="button"
        class="celadon-stage w-full p-6 text-left flex items-center justify-between gap-4 cursor-pointer group"
        @click="sectionTab = 'ai'"
      >
        <div class="space-y-1">
          <p class="font-display font-semibold text-[24px] leading-tight text-[var(--stage-fg)]">
            Попробовать живой диалог с AI-собеседником
          </p>
          <p class="text-[14px] text-[var(--stage-muted)]">
            Выбирай сценку, отвечай голосом или текстом — помощник предложит варианты и мягко поправит.
          </p>
        </div>
        <span class="text-[22px] text-[var(--stage-fg)] shrink-0 transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
      </button>
    </template>

    <!-- ACTIVE DIALOGUE PLAYER -->
    <template v-else>
      <!-- Top bar -->
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-9 px-3.5 text-[13px]"
          @click="closeDialogue"
        >
          <ArrowLeft class="w-3.5 h-3.5" :stroke-width="1.65" />
          Все диалоги
        </button>

        <span class="font-mono-num text-[13px] font-medium text-[var(--text-secondary)]">
          HSK {{ activeDialogue.hskLevel }}
        </span>
      </div>

      <!-- Header & Player Controls -->
      <section class="surface p-6 space-y-4">
        <div>
          <h1 class="text-[22px] font-semibold leading-tight">{{ activeDialogue.title }}</h1>
          <p class="text-[14px] text-[var(--text-secondary)] mt-1">{{ activeDialogue.subtitle }}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="cozy-btn h-10 px-4 text-[14px]"
            :class="playingAll ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]' : 'cozy-btn-primary'"
            @click="playWholeDialogue"
          >
            <Square v-if="playingAll" class="w-3.5 h-3.5" :stroke-width="1.65" />
            <Play v-else class="w-3.5 h-3.5" :stroke-width="1.65" />
            {{ playingAll ? 'Остановить' : 'Слушать весь диалог' }}
          </button>

          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="slowMode ? 'is-active' : ''"
            @click="slowMode = !slowMode"
          >
            <Snail class="w-3.5 h-3.5" :stroke-width="1.65" />
            0.7×
          </button>

          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="showPinyin ? 'is-active' : ''"
            @click="showPinyin = !showPinyin"
          >
            <Eye v-if="showPinyin" class="w-3.5 h-3.5" :stroke-width="1.65" />
            <EyeOff v-else class="w-3.5 h-3.5" :stroke-width="1.65" />
            Пиньинь
          </button>

          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="showTranslation ? 'is-active' : ''"
            @click="showTranslation = !showTranslation"
          >
            <Eye v-if="showTranslation" class="w-3.5 h-3.5" :stroke-width="1.65" />
            <EyeOff v-else class="w-3.5 h-3.5" :stroke-width="1.65" />
            Перевод
          </button>
        </div>
      </section>

      <!-- Chat Bubbles -->
      <section class="space-y-3">
        <div
          v-for="(line, idx) in activeDialogue.lines"
          :key="idx"
          class="flex"
          :class="line.speaker === 'B' ? 'justify-end' : 'justify-start'"
        >
          <div
            class="w-full max-w-[92%] sm:max-w-[82%] rounded-[var(--r-lg)] p-4 sm:p-5 border transition-colors cursor-pointer"
            :class="[
              activeLineIdx === idx
                ? 'border-[var(--accent)]'
                : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
              line.speaker === 'B'
                ? 'bg-[var(--bg-soft)]'
                : 'bg-[var(--bg-surface)]',
            ]"
            @click="playSingleLine(idx)"
          >
            <div class="flex items-center justify-between gap-2 mb-2">
              <span class="text-[13px] font-medium text-[var(--text-muted)] flex items-center gap-1.5">
                <MessageCircle class="w-3.5 h-3.5" :stroke-width="1.65" />
                {{ line.name }}
              </span>

              <div class="flex items-center gap-1" @click.stop>
                <button
                  type="button"
                  class="w-8 h-8 rounded-[var(--r-btn)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer"
                  title="Озвучить реплику"
                  @click="playSingleLine(idx)"
                >
                  <Volume2
                    class="w-3.5 h-3.5"
                    :stroke-width="1.65"
                    :class="activeLineIdx === idx ? 'text-[var(--accent)]' : ''"
                  />
                </button>
              </div>
            </div>

            <p class="font-hanzi text-[20px] leading-relaxed text-[var(--text-primary)]">
              {{ line.zh }}
            </p>

            <p v-if="showPinyin" class="text-[14px] font-medium mt-1">
              <ToneText :pinyin="line.pinyin" />
            </p>

            <p
              v-if="showTranslation"
              class="text-[14px] text-[var(--text-secondary)] mt-2 pt-2 border-t border-[var(--border-subtle)]"
            >
              {{ line.ru }}
            </p>

            <div class="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] flex justify-start" @click.stop>
              <PronunciationChecker
                :target-hanzi="line.zh"
                compact
                label="Повторить вслух"
              />
            </div>
          </div>
        </div>
      </section>

      <!-- Key Vocab from Dialogue -->
      <section v-if="activeDialogue.vocab.length > 0" class="pt-4 space-y-3">
        <h2 class="text-[14px] font-medium text-[var(--text-secondary)]">Слова из диалога</h2>
        <div class="ruled-list">
          <div
            v-for="v in activeDialogue.vocab"
            :key="v.hanzi"
            class="ruled-row cursor-default"
          >
            <div class="min-w-0 flex items-baseline gap-3 flex-wrap">
              <span class="font-hanzi-serif text-[22px] text-[var(--text-primary)]">{{ v.hanzi }}</span>
              <span class="text-[14px] font-medium">
                <ToneText :pinyin="v.pinyin" />
              </span>
              <span class="text-[14px] text-[var(--text-secondary)]">{{ v.ru }}</span>
            </div>
            <AudioButton :text="v.hanzi" compact />
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
