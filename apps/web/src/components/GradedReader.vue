<script setup lang="ts">
import {
  ArrowLeft,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Play,
  Plus,
  Snail,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { api, type StoryItem, type StoryToken } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';

const { speak, stop } = useSpeech();

const stories = ref<StoryItem[]>([]);
const activeStory = ref<StoryItem | null>(null);
const loading = ref(true);

// AI generation controls
const genHsk = ref<1 | 2 | 3>(1);
const genTopic = ref('');
const generating = ref(false);
const genError = ref('');

// Reader toggles & playback
const showPinyin = ref(false);
const showTranslation = ref(false);
const slowMode = ref(false);
const playingAll = ref(false);
const activeSentenceIdx = ref<number | null>(null);
let playbackRunId = 0;

// Tapped word popover
const inspectedToken = ref<StoryToken | null>(null);
const savingWord = ref(false);
const savedTokens = ref<Set<string>>(new Set());

const QUICK_TOPICS = ['Кофейня', 'Котик', 'Выходные', 'Путешествие', 'Кино'];

async function loadStories() {
  loading.value = true;
  try {
    const res = await api.getStories();
    stories.value = res.stories;
  } finally {
    loading.value = false;
  }
}

async function handleGenerate() {
  if (generating.value) return;
  generating.value = true;
  genError.value = '';
  try {
    const res = await api.generateStory(genHsk.value, genTopic.value.trim() || undefined);
    if (res.story) {
      stories.value.unshift(res.story);
      openStory(res.story);
      genTopic.value = '';
    }
  } catch (err) {
    genError.value = err instanceof Error ? err.message : 'Не удалось создать историю';
  } finally {
    generating.value = false;
  }
}

async function handleDelete(story: StoryItem, e: Event) {
  e.stopPropagation();
  if (!confirm(`Удалить историю «${story.title_ru}»?`)) return;
  await api.deleteStory(story.id);
  stories.value = stories.value.filter((s) => s.id !== story.id);
}

function openStory(story: StoryItem) {
  stopPlayback();
  inspectedToken.value = null;
  activeStory.value = story;
}

function closeStory() {
  stopPlayback();
  inspectedToken.value = null;
  activeStory.value = null;
}

function stopPlayback() {
  playbackRunId += 1;
  playingAll.value = false;
  activeSentenceIdx.value = null;
  stop();
}

async function playSentence(idx: number) {
  if (!activeStory.value) return;
  const s = activeStory.value.sentences[idx];
  if (!s) return;
  stopPlayback();
  const runId = ++playbackRunId;
  activeSentenceIdx.value = idx;
  await speak(s.zh, slowMode.value ? 'slow' : 'normal');
  if (runId === playbackRunId) activeSentenceIdx.value = null;
}

async function playWholeStory() {
  if (!activeStory.value) return;
  if (playingAll.value) {
    stopPlayback();
    return;
  }
  stopPlayback();
  const runId = ++playbackRunId;
  playingAll.value = true;
  for (let i = 0; i < activeStory.value.sentences.length; i++) {
    if (runId !== playbackRunId) break;
    activeSentenceIdx.value = i;
    await speak(activeStory.value.sentences[i]!.zh, slowMode.value ? 'slow' : 'normal');
    if (runId !== playbackRunId) break;
    await new Promise((r) => setTimeout(r, 420));
  }
  if (runId === playbackRunId) {
    playingAll.value = false;
    activeSentenceIdx.value = null;
  }
}

function inspectToken(token: StoryToken) {
  if (token.isPunctuation) return;
  inspectedToken.value = token;
  speak(token.text, 'normal');
}

async function addInspectedWord() {
  const token = inspectedToken.value;
  if (!token || savingWord.value || savedTokens.value.has(token.text)) return;
  savingWord.value = true;
  try {
    await api.createWord({
      hanzi: token.text,
      pinyin: token.pinyin || token.text,
      translation: token.ru || 'слово из истории',
      deckName: activeStory.value ? `Чтение: ${activeStory.value.title_ru}` : 'Из чтения',
    });
    savedTokens.value.add(token.text);
  } catch {
    // Already exists in dictionary
    savedTokens.value.add(token.text);
  } finally {
    savingWord.value = false;
  }
}

onMounted(() => {
  loadStories();
});

onBeforeUnmount(() => {
  stopPlayback();
});
</script>

<template>
  <div class="space-y-6">
    <!-- LIST & GENERATOR VIEW -->
    <template v-if="!activeStory">
      <!-- AI Story Generator -->
      <section class="surface p-6 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-[17px] font-semibold">Придумать историю из твоих слов</h2>
            <p class="text-[14px] text-[var(--text-secondary)] mt-0.5">
              5–6 предложений на твой уровень — на любое слово можно нажать для перевода
            </p>
          </div>

          <div class="chip-row">
            <button
              v-for="lvl in ([1, 2, 3] as const)"
              :key="lvl"
              type="button"
              class="chip"
              :class="genHsk === lvl ? 'is-active' : ''"
              @click="genHsk = lvl"
            >
              HSK {{ lvl }}
            </button>
          </div>
        </div>

        <div class="chip-row">
          <button
            v-for="topic in QUICK_TOPICS"
            :key="topic"
            type="button"
            class="chip"
            :class="genTopic === topic ? 'is-active' : ''"
            @click="genTopic = genTopic === topic ? '' : topic"
          >
            {{ topic }}
          </button>
        </div>

        <div class="flex gap-2">
          <input
            v-model="genTopic"
            placeholder="Своя тема (необязательно, напр. «прогулка под дождём»)"
            class="flex-1 min-w-0 h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            :disabled="generating"
            class="cozy-btn cozy-btn-primary h-10 px-4 text-[13px] shrink-0 disabled:opacity-50"
            @click="handleGenerate"
          >
            <Loader2 v-if="generating" class="w-3.5 h-3.5 animate-spin" :stroke-width="1.65" />
            <span>{{ generating ? 'Пишу...' : 'Создать' }}</span>
          </button>
        </div>

        <p v-if="genError" class="text-[13px] text-[var(--tone-1)]">{{ genError }}</p>
      </section>

      <!-- Stories List -->
      <div v-if="loading" class="py-12 text-center text-[15px] text-[var(--text-secondary)]">
        Загружаю истории...
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          v-for="story in stories"
          :key="story.slug"
          class="studio-card p-6 cursor-pointer flex flex-col justify-between gap-4"
          @click="openStory(story)"
        >
          <div class="flex items-center justify-between gap-2 text-[13px] text-[var(--text-muted)]">
            <div class="flex items-center gap-2">
              <span class="font-mono-num font-medium text-[var(--text-primary)] bg-[var(--bg-soft)] px-2.5 py-0.5 rounded-full">
                HSK {{ story.hskLevel }}
              </span>
              <span v-if="story.isCustom" class="text-[var(--seal)] font-medium">AI</span>
              <span class="font-mono-num">{{ story.sentences.length }} предл.</span>
            </div>

            <div class="flex items-center gap-1.5 shrink-0">
              <button
                v-if="story.isCustom"
                type="button"
                class="w-8 h-8 rounded-[var(--r-btn)] text-[var(--text-muted)] hover:text-[var(--tone-1)] flex items-center justify-center cursor-pointer"
                title="Удалить"
                @click="handleDelete(story, $event)"
              >
                <Trash2 class="w-4 h-4" :stroke-width="1.65" />
              </button>
              <span class="studio-arrow text-lg" aria-hidden="true">→</span>
            </div>
          </div>

          <div class="space-y-1">
            <h3 class="font-hanzi-serif text-[24px] leading-snug text-[var(--text-primary)]">
              {{ story.title_zh }}
            </h3>
            <p class="text-[14px] text-[var(--text-secondary)]">{{ story.title_ru }}</p>
          </div>
        </div>
      </div>
    </template>

    <!-- ACTIVE STORY READER -->
    <template v-else>
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-9 px-3.5 text-[13px]"
          @click="closeStory"
        >
          <ArrowLeft class="w-3.5 h-3.5" :stroke-width="1.65" />
          Все истории
        </button>

        <span class="font-mono-num text-[13px] font-medium text-[var(--text-secondary)]">
          HSK {{ activeStory.hskLevel }}
        </span>
      </div>

      <!-- Story Header & Controls -->
      <section class="surface p-6 space-y-4">
        <div>
          <h1 class="font-hanzi-serif text-[28px] leading-tight text-[var(--text-primary)]">
            {{ activeStory.title_zh }}
          </h1>
          <p v-if="showPinyin" class="text-[14px] font-medium mt-1">
            <ToneText :pinyin="activeStory.title_pinyin" />
          </p>
          <p class="text-[15px] text-[var(--text-secondary)] mt-1">{{ activeStory.title_ru }}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="cozy-btn h-10 px-4 text-[14px]"
            :class="playingAll ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]' : 'cozy-btn-primary'"
            @click="playWholeStory"
          >
            <Square v-if="playingAll" class="w-3.5 h-3.5" :stroke-width="1.65" />
            <Play v-else class="w-3.5 h-3.5" :stroke-width="1.65" />
            {{ playingAll ? 'Остановить' : 'Слушать рассказ' }}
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

        <p class="text-[13px] text-[var(--text-muted)] flex items-center gap-1.5">
          <BookOpen class="w-3.5 h-3.5" :stroke-width="1.65" />
          Нажми на любое китайское слово в тексте, чтобы увидеть перевод и озвучку
        </p>
      </section>

      <!-- Sticky Inspected Word Popover -->
      <section
        v-if="inspectedToken"
        class="surface p-4 border-[var(--accent)] sticky top-14 md:top-4 z-20 flex items-center justify-between gap-3"
      >
        <div class="min-w-0">
          <div class="flex items-baseline gap-2.5">
            <span class="font-hanzi-serif text-[26px] leading-none">{{ inspectedToken.text }}</span>
            <span class="text-[15px] font-medium">
              <ToneText :pinyin="inspectedToken.pinyin" />
            </span>
          </div>
          <p class="text-[14px] text-[var(--text-primary)] mt-1">
            {{ inspectedToken.ru }}
          </p>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <AudioButton :text="inspectedToken.text" compact />
          <button
            type="button"
            :disabled="savingWord || savedTokens.has(inspectedToken.text)"
            class="cozy-btn h-9 px-3 text-[13px]"
            :class="
              savedTokens.has(inspectedToken.text)
                ? 'cozy-btn-soft text-[var(--sage)]'
                : 'cozy-btn-primary'
            "
            @click="addInspectedWord"
          >
            <Check v-if="savedTokens.has(inspectedToken.text)" class="w-3.5 h-3.5" :stroke-width="1.65" />
            <Plus v-else class="w-3.5 h-3.5" :stroke-width="1.65" />
            <span>{{ savedTokens.has(inspectedToken.text) ? 'В словаре' : 'В словарь' }}</span>
          </button>
          <button
            type="button"
            class="w-8 h-8 rounded-[var(--r-btn)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
            aria-label="Закрыть"
            @click="inspectedToken = null"
          >
            <X class="w-4 h-4" :stroke-width="1.65" />
          </button>
        </div>
      </section>

      <!-- Story Sentences (editorial reading sheet, hairline-separated paragraphs) -->
      <section class="surface p-6 sm:p-8 divide-y divide-[var(--border-subtle)]">
        <div
          v-for="(s, idx) in activeStory.sentences"
          :key="idx"
          class="py-4 first:pt-0 last:pb-0 space-y-2 transition-colors"
          :class="activeSentenceIdx === idx ? 'border-l-2 border-[var(--accent)] pl-4 -ml-4' : ''"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="font-hanzi text-[22px] sm:text-[24px] leading-relaxed flex flex-wrap items-baseline">
              <template v-if="s.tokens && s.tokens.length > 0">
                <button
                  v-for="(tok, tIdx) in s.tokens"
                  :key="tIdx"
                  type="button"
                  :disabled="tok.isPunctuation"
                  class="rounded-[4px] transition-colors"
                  :class="
                    tok.isPunctuation
                      ? 'cursor-default'
                      : inspectedToken?.text === tok.text
                        ? 'bg-[var(--accent)] text-[#fffdf9] px-1'
                        : 'hover:bg-[var(--accent-soft)] px-0.5 cursor-pointer underline decoration-dotted decoration-[var(--border-strong)] underline-offset-4'
                  "
                  @click="inspectToken(tok)"
                >
                  {{ tok.text }}
                </button>
              </template>
              <span v-else>{{ s.zh }}</span>
            </div>

            <button
              type="button"
              class="w-9 h-9 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center shrink-0 cursor-pointer"
              title="Озвучить предложение"
              @click="playSentence(idx)"
            >
              <Volume2
                class="w-4 h-4"
                :stroke-width="1.65"
                :class="activeSentenceIdx === idx ? 'text-[var(--accent)]' : ''"
              />
            </button>
          </div>

          <p v-if="showPinyin" class="text-[14px] font-medium">
            <ToneText :pinyin="s.pinyin" />
          </p>

          <p v-if="showTranslation" class="text-[14px] text-[var(--text-secondary)]">
            {{ s.ru }}
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
