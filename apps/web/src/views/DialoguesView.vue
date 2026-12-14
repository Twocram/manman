<script setup lang="ts">
import {
  ArrowLeft,
  Eye,
  EyeOff,
  MessageCircle,
  Play,
  Snail,
  Sparkles,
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
  <div class="space-y-4">
    <!-- Top Section Switcher (Ready-made Dialogues vs Reading Stories vs AI Partner) -->
    <div
      v-if="!activeDialogue"
      class="flex flex-wrap items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)] w-fit"
    >
      <button
        type="button"
        class="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
        :class="
          sectionTab === 'presets'
            ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
            : 'text-[var(--text-secondary)]'
        "
        @click="sectionTab = 'presets'"
      >
        Диалоги
      </button>
      <button
        type="button"
        class="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer"
        :class="
          sectionTab === 'reading'
            ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
            : 'text-[var(--text-secondary)]'
        "
        @click="sectionTab = 'reading'"
      >
        Чтение
      </button>
      <button
        type="button"
        class="px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer flex items-center gap-1.5"
        :class="
          sectionTab === 'ai'
            ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
            : 'text-[var(--text-secondary)]'
        "
        @click="sectionTab = 'ai'"
      >
        <Sparkles class="w-3.5 h-3.5" />
        AI-чат
      </button>
    </div>

    <!-- GRADED READER STORIES TAB -->
    <GradedReader v-if="!activeDialogue && sectionTab === 'reading'" />

    <!-- AI DIALOGUE PRACTICE TAB -->
    <AiDialogueChat v-else-if="!activeDialogue && sectionTab === 'ai'" />

    <!-- LIST VIEW -->
    <template v-else-if="!activeDialogue">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 class="text-xl font-bold">Диалоги</h1>
          <p class="text-xs text-[var(--text-secondary)]">
            Короткие жизненные сценки с озвучкой, пиньинем и скрытием перевода
          </p>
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
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            :class="
              selectedHsk === lvl.id
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            "
            @click="selectedHsk = lvl.id"
          >
            {{ lvl.label }}
          </button>
        </div>
      </div>

      <div v-if="loading" class="cozy-card p-10 text-center text-sm text-[var(--text-secondary)]">
        Загружаю диалоги...
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          v-for="item in dialogues"
          :key="item.slug"
          type="button"
          class="cozy-card p-5 text-left hover:border-[var(--accent)] transition active:scale-[0.99] cursor-pointer space-y-2.5"
          @click="openDialogue(item)"
        >
          <div class="flex items-center justify-between gap-2">
            <span
              class="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
              :class="
                item.hskLevel === 1
                  ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
                  : item.hskLevel === 2
                    ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                    : 'bg-[var(--accent-soft)] text-[var(--accent)]'
              "
            >
              HSK {{ item.hskLevel }}
            </span>
            <span class="text-[11px] text-[var(--text-muted)]">
              {{ item.lines.length }} реплик
            </span>
          </div>

          <div>
            <h2 class="text-base font-bold">{{ item.title }}</h2>
            <p class="text-xs text-[var(--text-secondary)] mt-0.5">{{ item.subtitle }}</p>
          </div>

          <p class="font-hanzi text-sm text-[var(--text-muted)] truncate pt-1 border-t border-[var(--border-subtle)]">
            «{{ item.lines[0]?.zh }}»
          </p>
        </button>
      </div>

      <!-- Quick jump to AI dialogue -->
      <button
        type="button"
        class="cozy-card w-full p-4 text-left border-dashed border-[var(--accent)]/40 bg-[var(--accent-soft)]/35 hover:bg-[var(--accent-soft)]/60 transition flex items-start gap-3 cursor-pointer"
        @click="sectionTab = 'ai'"
      >
        <span class="w-9 h-9 rounded-xl bg-[var(--accent)] text-[#fffdf9] flex items-center justify-center shrink-0">
          <Sparkles class="w-4 h-4" />
        </span>
        <div>
          <p class="text-xs sm:text-sm font-bold">Попробовать живой диалог с AI-собеседником →</p>
          <p class="text-xs text-[var(--text-secondary)] mt-0.5">
            Выбирай сценку, отвечай голосом или текстом — ИИ подскажет идеи для ответа и мягко поправит, если нужно.
          </p>
        </div>
      </button>
    </template>

    <!-- ACTIVE DIALOGUE PLAYER -->
    <template v-else>
      <!-- Top bar -->
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft px-3 py-2 text-xs"
          @click="closeDialogue"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Все диалоги
        </button>

        <span
          class="px-2.5 py-1 rounded-full text-xs font-bold"
          :class="
            activeDialogue.hskLevel === 1
              ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
              : activeDialogue.hskLevel === 2
                ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                : 'bg-[var(--accent-soft)] text-[var(--accent)]'
          "
        >
          HSK {{ activeDialogue.hskLevel }}
        </span>
      </div>

      <!-- Header & Player Controls -->
      <section class="cozy-card p-5 space-y-4">
        <div>
          <h1 class="text-xl font-bold">{{ activeDialogue.title }}</h1>
          <p class="text-xs text-[var(--text-secondary)] mt-0.5">{{ activeDialogue.subtitle }}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="cozy-btn px-4 py-2 text-xs sm:text-sm"
            :class="playingAll ? 'bg-[var(--text-primary)] text-[var(--bg-page)]' : 'cozy-btn-primary'"
            @click="playWholeDialogue"
          >
            <Square v-if="playingAll" class="w-3.5 h-3.5" />
            <Play v-else class="w-3.5 h-3.5" />
            {{ playingAll ? 'Остановить' : 'Слушать весь диалог' }}
          </button>

          <button
            type="button"
            class="cozy-btn px-3 py-2 text-xs"
            :class="
              slowMode
                ? 'bg-[var(--amber-soft)] text-[var(--amber)] border border-[var(--amber)]/50'
                : 'cozy-btn-soft'
            "
            @click="slowMode = !slowMode"
          >
            <Snail class="w-3.5 h-3.5" />
            0.7×
          </button>

          <button
            type="button"
            class="cozy-btn cozy-btn-soft px-3 py-2 text-xs"
            @click="showPinyin = !showPinyin"
          >
            <Eye v-if="showPinyin" class="w-3.5 h-3.5" />
            <EyeOff v-else class="w-3.5 h-3.5" />
            Пиньинь
          </button>

          <button
            type="button"
            class="cozy-btn cozy-btn-soft px-3 py-2 text-xs"
            @click="showTranslation = !showTranslation"
          >
            <Eye v-if="showTranslation" class="w-3.5 h-3.5" />
            <EyeOff v-else class="w-3.5 h-3.5" />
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
            class="w-full max-w-[92%] sm:max-w-[82%] rounded-2xl p-4 border transition cursor-pointer"
            :class="[
              activeLineIdx === idx
                ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/20'
                : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]',
              line.speaker === 'B'
                ? 'bg-[var(--accent-soft)]/45 rounded-br-md'
                : 'bg-[var(--bg-surface)] rounded-bl-md',
            ]"
            @click="playSingleLine(idx)"
          >
            <div class="flex items-center justify-between gap-2 mb-1.5">
              <span class="text-[11px] font-semibold text-[var(--text-muted)] flex items-center gap-1.5">
                <MessageCircle class="w-3 h-3" />
                {{ line.name }}
              </span>

              <div class="flex items-center gap-1" @click.stop>
                <button
                  type="button"
                  class="p-1.5 rounded-lg bg-[var(--bg-surface)]/80 border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                  title="Озвучить реплику"
                  @click="playSingleLine(idx)"
                >
                  <Volume2
                    class="w-3.5 h-3.5"
                    :class="activeLineIdx === idx ? 'text-[var(--accent)] animate-pulse' : ''"
                  />
                </button>
              </div>
            </div>

            <p class="font-hanzi text-lg sm:text-xl font-medium leading-relaxed">
              {{ line.zh }}
            </p>

            <p v-if="showPinyin" class="text-xs sm:text-sm font-medium mt-1">
              <ToneText :pinyin="line.pinyin" />
            </p>

            <p
              v-if="showTranslation"
              class="text-xs sm:text-sm text-[var(--text-secondary)] mt-1.5 pt-1.5 border-t border-[var(--border-subtle)]/70"
            >
              {{ line.ru }}
            </p>

            <div class="mt-2 pt-2 border-t border-[var(--border-subtle)]/50 flex justify-start" @click.stop>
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
      <section v-if="activeDialogue.vocab.length > 0" class="cozy-card p-5 space-y-3">
        <h2 class="text-sm font-bold">Полезные слова из диалога</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div
            v-for="v in activeDialogue.vocab"
            :key="v.hanzi"
            class="flex items-center justify-between gap-2 p-3 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)]"
          >
            <div class="min-w-0">
              <div class="flex items-baseline gap-2">
                <span class="font-hanzi text-lg font-medium">{{ v.hanzi }}</span>
                <span class="text-xs font-semibold">
                  <ToneText :pinyin="v.pinyin" />
                </span>
              </div>
              <p class="text-xs text-[var(--text-secondary)] truncate">{{ v.ru }}</p>
            </div>
            <AudioButton :text="v.hanzi" compact />
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
