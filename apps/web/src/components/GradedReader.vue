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
  Sparkles,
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
  <div class="space-y-4">
    <!-- LIST & GENERATOR VIEW -->
    <template v-if="!activeStory">
      <!-- AI Story Generator Card -->
      <section class="cozy-card p-5 space-y-3 border-[var(--accent)]/30 bg-[var(--accent-soft)]/25">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-bold flex items-center gap-1.5">
              <Sparkles class="w-4 h-4 text-[var(--accent)]" />
              Придумать мини-историю из твоих слов
            </h2>
            <p class="text-xs text-[var(--text-secondary)]">
              ИИ составит короткий рассказ на 5–6 предложений — на любое слово можно нажать для перевода
            </p>
          </div>

          <div class="flex items-center gap-1 bg-[var(--bg-surface)] p-1 rounded-xl border border-[var(--border-subtle)]">
            <button
              v-for="lvl in ([1, 2, 3] as const)"
              :key="lvl"
              type="button"
              class="px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer"
              :class="
                genHsk === lvl
                  ? 'bg-[var(--accent)] text-[#fffdf9]'
                  : 'text-[var(--text-secondary)]'
              "
              @click="genHsk = lvl"
            >
              HSK {{ lvl }}
            </button>
          </div>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="topic in QUICK_TOPICS"
            :key="topic"
            type="button"
            class="px-2.5 py-1 rounded-full text-xs border transition cursor-pointer"
            :class="
              genTopic === topic
                ? 'bg-[var(--accent)] text-[#fffdf9] border-[var(--accent)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
            "
            @click="genTopic = genTopic === topic ? '' : topic"
          >
            {{ topic }}
          </button>
        </div>

        <div class="flex gap-2">
          <input
            v-model="genTopic"
            placeholder="Своя тема (необязательно, напр. «прогулка под дождём»)"
            class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            :disabled="generating"
            class="cozy-btn cozy-btn-primary px-4 py-2 text-xs shrink-0 disabled:opacity-50"
            @click="handleGenerate"
          >
            <Loader2 v-if="generating" class="w-3.5 h-3.5 animate-spin" />
            <Sparkles v-else class="w-3.5 h-3.5" />
            <span>{{ generating ? 'Пишу...' : 'Создать' }}</span>
          </button>
        </div>

        <p v-if="genError" class="text-xs text-[var(--tone-1)]">{{ genError }}</p>
      </section>

      <!-- Stories List -->
      <div v-if="loading" class="cozy-card p-10 text-center text-sm text-[var(--text-secondary)]">
        Загружаю истории...
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          v-for="story in stories"
          :key="story.slug"
          class="cozy-card p-5 text-left hover:border-[var(--accent)] transition cursor-pointer space-y-2 relative"
          @click="openStory(story)"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
              <span
                class="px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                :class="
                  story.hskLevel === 1
                    ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
                    : story.hskLevel === 2
                      ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
                      : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                "
              >
                HSK {{ story.hskLevel }}
              </span>
              <span
                v-if="story.isCustom"
                class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bg-soft)] text-[var(--accent)]"
              >
                AI
              </span>
            </div>

            <div class="flex items-center gap-1.5">
              <span class="text-[11px] text-[var(--text-muted)]">
                {{ story.sentences.length }} предл.
              </span>
              <button
                v-if="story.isCustom"
                type="button"
                class="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--tone-1)] cursor-pointer"
                title="Удалить"
                @click="handleDelete(story, $event)"
              >
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <h3 class="font-hanzi text-lg font-medium">{{ story.title_zh }}</h3>
            <p class="text-xs font-semibold text-[var(--text-secondary)]">{{ story.title_ru }}</p>
          </div>
        </div>
      </div>
    </template>

    <!-- ACTIVE STORY READER -->
    <template v-else>
      <div class="flex items-center justify-between gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft px-3 py-2 text-xs"
          @click="closeStory"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Все истории
        </button>

        <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-[var(--bg-soft)] text-[var(--text-secondary)]">
          HSK {{ activeStory.hskLevel }}
        </span>
      </div>

      <!-- Story Header & Controls -->
      <section class="cozy-card p-5 space-y-4">
        <div>
          <h1 class="font-hanzi text-2xl font-medium">{{ activeStory.title_zh }}</h1>
          <p v-if="showPinyin" class="text-xs font-semibold mt-0.5">
            <ToneText :pinyin="activeStory.title_pinyin" />
          </p>
          <p class="text-sm text-[var(--text-secondary)] mt-0.5">{{ activeStory.title_ru }}</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="cozy-btn px-4 py-2 text-xs sm:text-sm"
            :class="playingAll ? 'bg-[var(--text-primary)] text-[var(--bg-page)]' : 'cozy-btn-primary'"
            @click="playWholeStory"
          >
            <Square v-if="playingAll" class="w-3.5 h-3.5" />
            <Play v-else class="w-3.5 h-3.5" />
            {{ playingAll ? 'Остановить' : 'Слушать рассказ' }}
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

        <p class="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
          <BookOpen class="w-3.5 h-3.5" />
          Нажми на любое китайское слово в тексте, чтобы увидеть перевод и озвучку
        </p>
      </section>

      <!-- Sticky Inspected Word Popover -->
      <section
        v-if="inspectedToken"
        class="cozy-card p-4 border-[var(--accent)] bg-[var(--accent-soft)]/35 sticky top-14 md:top-4 z-20 flex items-center justify-between gap-3"
      >
        <div class="min-w-0">
          <div class="flex items-baseline gap-2.5">
            <span class="font-hanzi text-2xl font-medium">{{ inspectedToken.text }}</span>
            <span class="text-sm font-semibold">
              <ToneText :pinyin="inspectedToken.pinyin" />
            </span>
          </div>
          <p class="text-xs sm:text-sm text-[var(--text-primary)] mt-0.5">
            {{ inspectedToken.ru }}
          </p>
        </div>

        <div class="flex items-center gap-1.5 shrink-0">
          <AudioButton :text="inspectedToken.text" compact />
          <button
            type="button"
            :disabled="savingWord || savedTokens.has(inspectedToken.text)"
            class="cozy-btn px-2.5 py-1.5 text-xs"
            :class="
              savedTokens.has(inspectedToken.text)
                ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
                : 'cozy-btn-primary'
            "
            @click="addInspectedWord"
          >
            <Check v-if="savedTokens.has(inspectedToken.text)" class="w-3.5 h-3.5" />
            <Plus v-else class="w-3.5 h-3.5" />
            <span>{{ savedTokens.has(inspectedToken.text) ? 'В словаре' : 'В словарь' }}</span>
          </button>
          <button
            type="button"
            class="p-1.5 rounded-lg text-[var(--text-muted)] cursor-pointer"
            @click="inspectedToken = null"
          >
            <X class="w-4 h-4" />
          </button>
        </div>
      </section>

      <!-- Story Sentences -->
      <section class="cozy-card p-5 sm:p-6 space-y-4">
        <div
          v-for="(s, idx) in activeStory.sentences"
          :key="idx"
          class="rounded-2xl p-3.5 border transition space-y-1.5"
          :class="
            activeSentenceIdx === idx
              ? 'border-[var(--accent)] bg-[var(--accent-soft)]/25'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
          "
        >
          <div class="flex items-start justify-between gap-2">
            <div class="font-hanzi text-xl sm:text-2xl leading-relaxed flex flex-wrap items-baseline">
              <template v-if="s.tokens && s.tokens.length > 0">
                <button
                  v-for="(tok, tIdx) in s.tokens"
                  :key="tIdx"
                  type="button"
                  :disabled="tok.isPunctuation"
                  class="rounded-md transition"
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
              class="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent)] shrink-0 cursor-pointer"
              title="Озвучить предложение"
              @click="playSentence(idx)"
            >
              <Volume2
                class="w-4 h-4"
                :class="activeSentenceIdx === idx ? 'text-[var(--accent)] animate-pulse' : ''"
              />
            </button>
          </div>

          <p v-if="showPinyin" class="text-xs sm:text-sm font-medium">
            <ToneText :pinyin="s.pinyin" />
          </p>

          <p v-if="showTranslation" class="text-xs sm:text-sm text-[var(--text-secondary)]">
            {{ s.ru }}
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
