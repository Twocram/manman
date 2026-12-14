<script setup lang="ts">
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-vue-next';
import { nextTick, ref } from 'vue';
import { api, type AiChatReply, type AiChatTurn, type PronunciationResult } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import PronunciationChecker from '@/components/PronunciationChecker.vue';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';

const { speak } = useSpeech();

const SCENARIOS = [
  { id: 'cafe', title: 'В кофейне и чайной', desc: 'Заказать чай, кофе или десерт' },
  { id: 'greeting', title: 'Знакомство', desc: 'Имя, хобби и изучение китайского' },
  { id: 'shop', title: 'В магазине', desc: 'Спросить цены и купить фрукты' },
  { id: 'directions', title: 'Как пройти к метро', desc: 'Уточнить дорогу на улице' },
  { id: 'free', title: 'Свободная беседа', desc: 'Повседневные темы, погода и планы' },
];

interface ChatBubble {
  role: 'user' | 'assistant';
  zh: string;
  pinyin?: string;
  ru?: string;
  feedback?: string | null;
}

const selectedHsk = ref<1 | 2 | 3>(1);
const activeScenario = ref<string | null>(null);
const messages = ref<ChatBubble[]>([]);
const suggestions = ref<AiChatReply['suggestions']>([]);
const draft = ref('');
const loading = ref(false);
const errorMsg = ref('');
const showPinyin = ref(true);
const showTranslation = ref(true);
const bottomAnchorRef = ref<HTMLDivElement | null>(null);

function scrollToBottom() {
  nextTick(() => {
    bottomAnchorRef.value?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  });
}

function buildHistory(): AiChatTurn[] {
  return messages.value.map((m) => ({
    role: m.role,
    text: m.zh,
  }));
}

async function startScenario(scenarioId: string) {
  activeScenario.value = scenarioId;
  messages.value = [];
  suggestions.value = [];
  errorMsg.value = '';
  draft.value = '';
  loading.value = true;

  try {
    const res = await api.aiChat({
      scenario: scenarioId,
      hskLevel: selectedHsk.value,
      history: [],
    });
    messages.value.push({
      role: 'assistant',
      zh: res.reply.reply_zh,
      pinyin: res.reply.reply_pinyin,
      ru: res.reply.reply_ru,
      feedback: null,
    });
    suggestions.value = res.reply.suggestions;
    scrollToBottom();
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Не удалось начать диалог';
  } finally {
    loading.value = false;
  }
}

async function sendMessage(textOverride?: string) {
  const text = (textOverride ?? draft.value).trim();
  if (!text || !activeScenario.value || loading.value) return;

  const historyBefore = buildHistory();
  messages.value.push({ role: 'user', zh: text });
  draft.value = '';
  errorMsg.value = '';
  loading.value = true;
  scrollToBottom();

  try {
    const res = await api.aiChat({
      scenario: activeScenario.value,
      hskLevel: selectedHsk.value,
      history: historyBefore,
      userMessage: text,
    });
    messages.value.push({
      role: 'assistant',
      zh: res.reply.reply_zh,
      pinyin: res.reply.reply_pinyin,
      ru: res.reply.reply_ru,
      feedback: res.reply.feedback_ru,
    });
    suggestions.value = res.reply.suggestions;
    scrollToBottom();
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Не удалось получить ответ';
  } finally {
    loading.value = false;
  }
}

function handleVoiceInput(result: PronunciationResult) {
  if (result.transcript.trim()) {
    sendMessage(result.transcript.trim());
  }
}

function activeScenarioTitle() {
  return SCENARIOS.find((s) => s.id === activeScenario.value)?.title ?? 'AI-диалог';
}
</script>

<template>
  <div class="space-y-6">
    <!-- SCENARIO PICKER -->
    <template v-if="!activeScenario">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="font-display font-semibold text-[34px] leading-tight">Выбери сценку</h2>
          <p class="text-[14px] text-[var(--text-secondary)] mt-0.5">
            Отвечай иероглифами, пиньинем, голосом или спроси по-русски
          </p>
        </div>

        <div class="chip-row">
          <button
            v-for="lvl in ([1, 2, 3] as const)"
            :key="lvl"
            type="button"
            class="chip"
            :class="selectedHsk === lvl ? 'is-active' : ''"
            @click="selectedHsk = lvl"
          >
            HSK {{ lvl }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <button
          v-for="sc in SCENARIOS"
          :key="sc.id"
          type="button"
          class="studio-card p-6 text-left cursor-pointer flex flex-col justify-between gap-5 min-h-[140px]"
          @click="startScenario(sc.id)"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono-num text-[12px] text-[var(--text-secondary)] bg-[var(--bg-soft)] px-2.5 py-0.5 rounded-full">
              HSK {{ selectedHsk }}
            </span>
            <span class="studio-arrow text-lg" aria-hidden="true">→</span>
          </div>
          <div>
            <div class="text-[18px] font-semibold text-[var(--text-primary)]">{{ sc.title }}</div>
            <p class="text-[14px] text-[var(--text-secondary)] mt-1">{{ sc.desc }}</p>
          </div>
        </button>
      </div>
    </template>

    <!-- ACTIVE CHAT -->
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-9 px-3.5 text-[13px]"
          @click="activeScenario = null"
        >
          <ArrowLeft class="w-3.5 h-3.5" :stroke-width="1.65" />
          Все темы
        </button>

        <div class="flex items-center gap-1.5">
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
          <button
            type="button"
            class="cozy-btn cozy-btn-soft h-9 w-9 p-0"
            title="Начать заново"
            @click="startScenario(activeScenario)"
          >
            <RotateCcw class="w-3.5 h-3.5" :stroke-width="1.65" />
          </button>
        </div>
      </div>

      <div class="surface p-5 sm:p-6 space-y-5">
        <div class="pb-3 border-b border-[var(--border-subtle)] flex items-baseline justify-between gap-2">
          <h2 class="text-[18px] font-semibold">{{ activeScenarioTitle() }}</h2>
          <span class="font-mono-num text-[13px] text-[var(--text-muted)]">HSK {{ selectedHsk }}</span>
        </div>

        <!-- Messages -->
        <div class="space-y-4 max-h-[52dvh] overflow-y-auto pr-1">
          <div
            v-for="(m, idx) in messages"
            :key="idx"
            class="space-y-2"
          >
            <!-- Gentle teacher feedback on user's previous reply (editorial left border, no pastel pill) -->
            <div
              v-if="m.role === 'assistant' && m.feedback"
              class="border-l-2 border-[var(--sage)] pl-3 py-0.5 text-[13px] text-[var(--text-secondary)]"
            >
              {{ m.feedback }}
            </div>

            <div class="flex" :class="m.role === 'user' ? 'justify-end' : 'justify-start'">
              <div
                class="max-w-[90%] sm:max-w-[82%] rounded-[var(--r-md)] p-4 border"
                :class="
                  m.role === 'user'
                    ? 'bg-[var(--bg-soft)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-page)] border-[var(--border-subtle)]'
                "
              >
                <div class="flex items-start justify-between gap-2.5">
                  <p class="font-hanzi text-[19px] leading-relaxed text-[var(--text-primary)]">
                    {{ m.zh }}
                  </p>
                  <div v-if="m.role === 'assistant'" class="flex items-center gap-1 shrink-0">
                    <AudioButton :text="m.zh" compact />
                    <AudioButton :text="m.zh" rate="slow" compact />
                  </div>
                </div>

                <p v-if="m.pinyin && showPinyin" class="text-[14px] font-medium mt-1">
                  <ToneText :pinyin="m.pinyin" />
                </p>

                <p
                  v-if="m.ru && showTranslation"
                  class="text-[14px] text-[var(--text-secondary)] mt-1.5 pt-1.5 border-t border-[var(--border-subtle)]"
                >
                  {{ m.ru }}
                </p>
              </div>
            </div>
          </div>

          <div v-if="loading" class="flex items-center gap-2 text-[13px] text-[var(--text-muted)] py-2">
            <Loader2 class="w-4 h-4 animate-spin text-[var(--accent)]" :stroke-width="1.65" />
            <span>Собеседник печатает...</span>
          </div>

          <div ref="bottomAnchorRef" />
        </div>

        <p v-if="errorMsg" class="text-[13px] text-[var(--tone-1)] border-l-2 border-[var(--tone-1)] pl-3 py-1">
          {{ errorMsg }}
        </p>

        <!-- Helpful Beginner Reply Suggestions -->
        <div v-if="suggestions.length > 0 && !loading" class="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
          <p class="text-[13px] text-[var(--text-muted)]">Варианты ответа</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="(s, i) in suggestions"
              :key="i"
              type="button"
              class="text-left px-3.5 py-2 rounded-[var(--r-btn)] bg-[var(--bg-page)] hover:border-[var(--border-strong)] border border-[var(--border-subtle)] transition-colors cursor-pointer"
              @click="
                () => {
                  speak(s.zh, 'normal');
                  sendMessage(s.zh);
                }
              "
            >
              <div class="font-hanzi text-[16px] text-[var(--text-primary)]">{{ s.zh }}</div>
              <div class="text-[13px] text-[var(--text-secondary)]">
                <ToneText v-if="showPinyin" :pinyin="s.pinyin" />
                <span v-if="showPinyin && showTranslation"> · </span>
                <span v-if="showTranslation">{{ s.ru }}</span>
              </div>
            </button>
          </div>
        </div>

        <!-- Input Bar: Text + Voice Mic -->
        <form class="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]" @submit.prevent="sendMessage()">
          <div class="flex gap-2">
            <input
              v-model="draft"
              :disabled="loading"
              placeholder="Напиши ответ (китайский, пиньинь или вопрос)..."
              class="flex-1 min-w-0 h-11 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              :disabled="loading || !draft.trim()"
              class="cozy-btn cozy-btn-primary h-11 px-4 text-[14px] shrink-0 disabled:opacity-50"
              aria-label="Отправить"
            >
              <Send class="w-4 h-4" :stroke-width="1.65" />
            </button>
          </div>

          <PronunciationChecker
            compact
            label="Ответить голосом"
            @result="handleVoiceInput"
          />
        </form>
      </div>
    </template>
  </div>
</template>
