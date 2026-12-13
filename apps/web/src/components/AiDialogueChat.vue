<script setup lang="ts">
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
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
  <div class="space-y-4">
    <!-- SCENARIO PICKER -->
    <template v-if="!activeScenario">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="text-base font-bold flex items-center gap-1.5">
            <Sparkles class="w-4 h-4 text-[var(--accent)]" />
            Выбери сценку для практики
          </h2>
          <p class="text-xs text-[var(--text-secondary)]">
            Можно отвечать иероглифами, пиньинем, голосом или даже спросить по-русски
          </p>
        </div>

        <div class="flex items-center gap-1 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            v-for="lvl in ([1, 2, 3] as const)"
            :key="lvl"
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
            :class="
              selectedHsk === lvl
                ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            "
            @click="selectedHsk = lvl"
          >
            HSK {{ lvl }}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          v-for="sc in SCENARIOS"
          :key="sc.id"
          type="button"
          class="cozy-card p-5 text-left hover:border-[var(--accent)] transition active:scale-[0.99] cursor-pointer space-y-1.5"
          @click="startScenario(sc.id)"
        >
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-base font-bold">{{ sc.title }}</h3>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--accent-soft)] text-[var(--accent)]">
              HSK {{ selectedHsk }}
            </span>
          </div>
          <p class="text-xs text-[var(--text-secondary)]">{{ sc.desc }}</p>
        </button>
      </div>
    </template>

    <!-- ACTIVE CHAT -->
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft px-3 py-1.5 text-xs"
          @click="activeScenario = null"
        >
          <ArrowLeft class="w-3.5 h-3.5" />
          Все темы
        </button>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="cozy-btn cozy-btn-soft px-2.5 py-1.5 text-xs"
            @click="showPinyin = !showPinyin"
          >
            <Eye v-if="showPinyin" class="w-3.5 h-3.5" />
            <EyeOff v-else class="w-3.5 h-3.5" />
            Пиньинь
          </button>
          <button
            type="button"
            class="cozy-btn cozy-btn-soft px-2.5 py-1.5 text-xs"
            @click="showTranslation = !showTranslation"
          >
            <Eye v-if="showTranslation" class="w-3.5 h-3.5" />
            <EyeOff v-else class="w-3.5 h-3.5" />
            Перевод
          </button>
          <button
            type="button"
            class="cozy-btn cozy-btn-soft px-2.5 py-1.5 text-xs"
            title="Начать заново"
            @click="startScenario(activeScenario)"
          >
            <RotateCcw class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div class="cozy-card p-4 sm:p-5 space-y-4">
        <div class="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h2 class="text-base font-bold">{{ activeScenarioTitle() }}</h2>
            <p class="text-[11px] text-[var(--text-muted)]">AI-собеседник · уровень HSK {{ selectedHsk }}</p>
          </div>
        </div>

        <!-- Messages -->
        <div class="space-y-3 max-h-[52dvh] overflow-y-auto pr-1">
          <div
            v-for="(m, idx) in messages"
            :key="idx"
            class="space-y-1.5"
          >
            <!-- Gentle teacher feedback on user's previous reply -->
            <div
              v-if="m.role === 'assistant' && m.feedback"
              class="rounded-xl bg-[var(--sage-soft)]/75 text-[var(--text-primary)] px-3 py-2 text-xs flex items-start gap-2"
            >
              <Sparkles class="w-3.5 h-3.5 text-[var(--sage)] shrink-0 mt-0.5" />
              <span>{{ m.feedback }}</span>
            </div>

            <div class="flex" :class="m.role === 'user' ? 'justify-end' : 'justify-start'">
              <div
                class="max-w-[90%] sm:max-w-[82%] rounded-2xl p-3.5 border"
                :class="
                  m.role === 'user'
                    ? 'bg-[var(--accent-soft)]/60 border-[var(--accent)]/30 rounded-br-md'
                    : 'bg-[var(--bg-page)] border-[var(--border-subtle)] rounded-bl-md'
                "
              >
                <div class="flex items-start justify-between gap-2.5">
                  <p class="font-hanzi text-base sm:text-lg font-medium leading-relaxed">
                    {{ m.zh }}
                  </p>
                  <div v-if="m.role === 'assistant'" class="flex items-center gap-1 shrink-0">
                    <AudioButton :text="m.zh" compact />
                    <AudioButton :text="m.zh" rate="slow" compact />
                  </div>
                </div>

                <p v-if="m.pinyin && showPinyin" class="text-xs font-semibold mt-1">
                  <ToneText :pinyin="m.pinyin" />
                </p>

                <p
                  v-if="m.ru && showTranslation"
                  class="text-xs text-[var(--text-secondary)] mt-1 pt-1 border-t border-[var(--border-subtle)]/70"
                >
                  {{ m.ru }}
                </p>
              </div>
            </div>
          </div>

          <div v-if="loading" class="flex items-center gap-2 text-xs text-[var(--text-muted)] py-2">
            <Loader2 class="w-4 h-4 animate-spin text-[var(--accent)]" />
            <span>Собеседник печатает...</span>
          </div>

          <div ref="bottomAnchorRef" />
        </div>

        <p v-if="errorMsg" class="text-xs text-[var(--tone-1)] bg-[var(--accent-soft)] rounded-xl p-2.5">
          {{ errorMsg }}
        </p>

        <!-- Helpful Beginner Reply Suggestions -->
        <div v-if="suggestions.length > 0 && !loading" class="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
          <p class="text-[11px] font-semibold text-[var(--text-muted)]">Идеи для ответа (нажми, чтобы отправить):</p>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="(s, i) in suggestions"
              :key="i"
              type="button"
              class="text-left px-3 py-2 rounded-xl bg-[var(--bg-soft)] hover:bg-[var(--bg-muted)] border border-[var(--border-subtle)] transition cursor-pointer"
              @click="
                () => {
                  speak(s.zh, 'normal');
                  sendMessage(s.zh);
                }
              "
            >
              <div class="font-hanzi text-sm font-medium">{{ s.zh }}</div>
              <div class="text-[11px] text-[var(--text-secondary)]">
                <ToneText v-if="showPinyin" :pinyin="s.pinyin" />
                <span v-if="showPinyin && showTranslation"> · </span>
                <span v-if="showTranslation">{{ s.ru }}</span>
              </div>
            </button>
          </div>
        </div>

        <!-- Input Bar: Text + Voice Mic -->
        <form class="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]" @submit.prevent="sendMessage()">
          <div class="flex gap-2">
            <input
              v-model="draft"
              :disabled="loading"
              placeholder="Напиши ответ (китайский, пиньинь или вопрос)..."
              class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="submit"
              :disabled="loading || !draft.trim()"
              class="cozy-btn cozy-btn-primary px-4 py-2.5 text-sm shrink-0 disabled:opacity-50"
              aria-label="Отправить"
            >
              <Send class="w-4 h-4" />
            </button>
          </div>

          <PronunciationChecker
            compact
            label="Ответить голосом (микрофон)"
            @result="handleVoiceInput"
          />
        </form>
      </div>
    </template>
  </div>
</template>
