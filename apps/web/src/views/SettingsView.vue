<script setup lang="ts">
import {
  ChevronDown,
  Heart,
  Loader2,
  Lock,
  Moon,
  Plus,
  Sun,
  Trash2,
  Unlock,
  Volume2,
} from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import { api, type AiStatus, type DailyPhrase } from '@/api/client';
import { useSpeech } from '@/composables/useSpeech';
import { useAppStore } from '@/stores/app';

const store = useAppStore();
const { speak } = useSpeech();

const newPin = ref('');
const pinMessage = ref('');
const pinError = ref('');
const savingPin = ref(false);
const aiStatus = ref<AiStatus | null>(null);

// Personal Daily Phrases manager
const showPhrasesManager = ref(false);
const customPhrases = ref<DailyPhrase[]>([]);
const phraseForm = ref({
  zh: '',
  pinyin: '',
  ru: '',
  note: '',
  author: 'от Артёма',
  forToday: true,
});
const translatingPhrase = ref(false);
const savingPhrase = ref(false);
const phraseMsg = ref('');
const phraseErr = ref('');

async function loadCustomPhrases() {
  try {
    const res = await api.getPhrases();
    customPhrases.value = res.phrases.filter((p) => p.is_custom === 1);
  } catch {
    customPhrases.value = [];
  }
}

async function translatePhraseWithAi() {
  const input = phraseForm.value.ru.trim() || phraseForm.value.zh.trim();
  if (!input || translatingPhrase.value) return;
  translatingPhrase.value = true;
  phraseErr.value = '';
  try {
    const res = await api.enrichWord(input);
    phraseForm.value.zh = res.word.hanzi;
    phraseForm.value.pinyin = res.word.pinyin;
    if (!phraseForm.value.ru.trim()) {
      phraseForm.value.ru = res.word.translation;
    }
  } catch (err) {
    phraseErr.value = err instanceof Error ? err.message : 'Не удалось перевести через AI';
  } finally {
    translatingPhrase.value = false;
  }
}

async function saveCustomPhrase() {
  if (!phraseForm.value.zh.trim() || !phraseForm.value.ru.trim() || savingPhrase.value) return;
  savingPhrase.value = true;
  phraseMsg.value = '';
  phraseErr.value = '';
  try {
    const today = new Date().toISOString().slice(0, 10);
    await api.createPhrase({
      zh: phraseForm.value.zh,
      pinyin: phraseForm.value.pinyin,
      ru: phraseForm.value.ru,
      note: phraseForm.value.note,
      author: phraseForm.value.author,
      targetDate: phraseForm.value.forToday ? today : undefined,
    });
    phraseForm.value.zh = '';
    phraseForm.value.pinyin = '';
    phraseForm.value.ru = '';
    phraseForm.value.note = '';
    phraseMsg.value = phraseForm.value.forToday
      ? 'Добавлено на главный экран на сегодня!'
      : 'Добавлено в общую ротацию фраз дня!';
    await Promise.all([loadCustomPhrases(), store.loadTodayPhrase()]);
  } catch (err) {
    phraseErr.value = err instanceof Error ? err.message : 'Не удалось сохранить фразу';
  } finally {
    savingPhrase.value = false;
  }
}

async function deleteCustomPhrase(id: number) {
  await api.deletePhrase(id);
  await Promise.all([loadCustomPhrases(), store.loadTodayPhrase()]);
}

onMounted(async () => {
  try {
    aiStatus.value = await api.getAiStatus();
  } catch {
    aiStatus.value = null;
  }
  loadCustomPhrases();
});

async function savePin(clear = false) {
  pinMessage.value = '';
  pinError.value = '';
  savingPin.value = true;
  try {
    const res = await api.setPin(clear ? '' : newPin.value.trim());
    store.pinEnabled = res.pinEnabled;
    store.settings.pinEnabled = res.pinEnabled;
    newPin.value = '';
    pinMessage.value = res.pinEnabled ? 'PIN-код включён!' : 'PIN-код отключён';
  } catch (err) {
    pinError.value = err instanceof Error ? err.message : 'Ошибка сохранения PIN';
  } finally {
    savingPin.value = false;
  }
}
</script>

<template>
  <div class="space-y-8">
    <header class="pb-5 border-b border-[var(--border-subtle)]">
      <h1 class="font-display font-semibold text-[38px] leading-tight">Настройки</h1>
      <p class="text-[14px] text-[var(--text-secondary)] mt-1">
        Оформление, озвучка, защита PIN-кодом и личные фразы дня
      </p>
    </header>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div class="lg:col-span-6 space-y-6">

    <!-- Appearance & Learning Preferences -->
    <section class="surface p-6 space-y-5">
      <h2 class="text-[15px] font-semibold">Оформление и обучение</h2>

      <!-- Theme -->
      <div class="flex items-center justify-between gap-4">
        <div>
          <p class="text-[15px] font-medium">Тема</p>
          <p class="text-[13px] text-[var(--text-secondary)]">Светлый фарфор или глубокий нефрит</p>
        </div>
        <div class="chip-row">
          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="store.settings.theme === 'light' ? 'is-active' : ''"
            @click="store.updateSettings({ theme: 'light' })"
          >
            <Sun class="w-3.5 h-3.5" :stroke-width="1.65" />
            Светлая
          </button>
          <button
            type="button"
            class="chip inline-flex items-center gap-1.5"
            :class="store.settings.theme === 'dark' ? 'is-active' : ''"
            @click="store.updateSettings({ theme: 'dark' })"
          >
            <Moon class="w-3.5 h-3.5" :stroke-width="1.65" />
            Тёмная
          </button>
        </div>
      </div>

      <!-- Daily Goal -->
      <div class="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
        <div>
          <p class="text-[15px] font-medium">Дневная цель</p>
          <p class="text-[13px] text-[var(--text-secondary)]">Комфортное число повторений в день</p>
        </div>
        <div class="chip-row">
          <button
            v-for="g in [10, 15, 20, 30]"
            :key="g"
            type="button"
            class="chip font-mono-num"
            :class="store.settings.dailyGoal === g ? 'is-active' : ''"
            @click="store.updateSettings({ dailyGoal: g })"
          >
            {{ g }}
          </button>
        </div>
      </div>

      <!-- Tone colors -->
      <div class="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)]">
        <div>
          <p class="text-[15px] font-medium">Цветная разметка тонов</p>
          <p class="text-[13px] text-[var(--text-secondary)]">
            <span class="tone-1 font-medium">1-й</span> ·
            <span class="tone-2 font-medium">2-й</span> ·
            <span class="tone-3 font-medium">3-й</span> ·
            <span class="tone-4 font-medium">4-й</span>
          </p>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="store.settings.showToneColors"
          aria-label="Цветная разметка тонов"
          class="w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer"
          :class="store.settings.showToneColors ? 'bg-[var(--text-primary)]' : 'bg-[var(--border-strong)]'"
          @click="store.updateSettings({ showToneColors: !store.settings.showToneColors })"
        >
          <div
            class="w-5 h-5 rounded-full bg-[var(--bg-surface)] transition-transform"
            :class="store.settings.showToneColors ? 'translate-x-5' : 'translate-x-0'"
          />
        </button>
      </div>
    </section>

    <!-- Audio / TTS settings -->
    <section class="surface p-6 space-y-5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-[15px] font-semibold">Озвучка</h2>
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-9 px-3.5 text-[13px]"
          @click="speak('你好！欢迎来到慢慢。')"
        >
          <Volume2 class="w-3.5 h-3.5" :stroke-width="1.65" />
          Проверить голос
        </button>
      </div>

      <div class="space-y-2.5">
        <p class="text-[13px] font-medium text-[var(--text-secondary)]">Источник голоса</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            class="p-4 rounded-[var(--r-md)] border text-left transition-colors cursor-pointer"
            :class="
              store.settings.ttsEngine === 'server'
                ? 'bg-[var(--bg-soft)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            "
            @click="store.updateSettings({ ttsEngine: 'server' })"
          >
            <p class="text-[14px] font-semibold text-[var(--text-primary)]">Серверная озвучка</p>
            <p class="text-[13px] text-[var(--text-secondary)] mt-1 leading-snug">
              Youdao / Google с кэшем в PWA, автопереход на Apple офлайн
            </p>
          </button>

          <button
            type="button"
            class="p-4 rounded-[var(--r-md)] border text-left transition-colors cursor-pointer"
            :class="
              store.settings.ttsEngine === 'browser'
                ? 'bg-[var(--bg-soft)] border-[var(--text-primary)]'
                : 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
            "
            @click="store.updateSettings({ ttsEngine: 'browser' })"
          >
            <p class="text-[14px] font-semibold text-[var(--text-primary)]">Голос устройства</p>
            <p class="text-[13px] text-[var(--text-secondary)] mt-1 leading-snug">
              Встроенный синтезатор iPhone / MacBook — мгновенно без сети
            </p>
          </button>
        </div>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)]">
        <div>
          <p class="text-[15px] font-medium">Скорость по умолчанию</p>
          <p class="text-[13px] text-[var(--text-secondary)]">Медленную всегда можно нажать отдельно</p>
        </div>
        <div class="chip-row">
          <button
            type="button"
            class="chip"
            :class="store.settings.speechRate === 'normal' ? 'is-active' : ''"
            @click="store.updateSettings({ speechRate: 'normal' })"
          >
            Обычная
          </button>
          <button
            type="button"
            class="chip font-mono-num"
            :class="store.settings.speechRate === 'slow' ? 'is-active' : ''"
            @click="store.updateSettings({ speechRate: 'slow' })"
          >
            0.7×
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)]">
        <div>
          <p class="text-[15px] font-medium">Автоозвучка карточки</p>
          <p class="text-[13px] text-[var(--text-secondary)]">Автоматически произносить слово при открытии карточки</p>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="store.settings.autoPlayAudio"
          aria-label="Автоозвучка карточки"
          class="w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0"
          :class="store.settings.autoPlayAudio ? 'bg-[var(--text-primary)]' : 'bg-[var(--border-strong)]'"
          @click="store.updateSettings({ autoPlayAudio: !store.settings.autoPlayAudio })"
        >
          <div
            class="w-5 h-5 rounded-full bg-[var(--bg-surface)] transition-transform"
            :class="store.settings.autoPlayAudio ? 'translate-x-5' : 'translate-x-0'"
          />
        </button>
      </div>
    </section>
      </div>

      <div class="lg:col-span-6 space-y-6">
    <!-- PIN Lock -->
    <section class="surface p-6 space-y-4">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="text-[15px] font-semibold flex items-center gap-2">
            <Lock v-if="store.pinEnabled" class="w-4 h-4 text-[var(--sage)]" :stroke-width="1.65" />
            <Unlock v-else class="w-4 h-4 text-[var(--text-muted)]" :stroke-width="1.65" />
            Защита PIN-кодом
          </h2>
          <p class="text-[13px] text-[var(--text-secondary)] mt-0.5">
            Чтобы доступом к словарю и прогрессу пользовалась только она
          </p>
        </div>
        <span
          class="text-[13px] font-medium shrink-0"
          :class="store.pinEnabled ? 'text-[var(--sage)]' : 'text-[var(--text-muted)]'"
        >
          {{ store.pinEnabled ? 'Включён' : 'Выключен' }}
        </span>
      </div>

      <form class="flex flex-wrap gap-2" @submit.prevent="savePin(false)">
        <input
          v-model="newPin"
          type="password"
          inputmode="numeric"
          placeholder="4–8 цифр..."
          maxlength="8"
          class="flex-1 min-w-[140px] h-10 px-3.5 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          :disabled="savingPin || !newPin"
          class="cozy-btn cozy-btn-primary h-10 px-4 text-[13px] disabled:opacity-50"
        >
          {{ store.pinEnabled ? 'Сменить PIN' : 'Включить PIN' }}
        </button>
        <button
          v-if="store.pinEnabled"
          type="button"
          :disabled="savingPin"
          class="cozy-btn cozy-btn-soft h-10 px-3.5 text-[13px]"
          @click="savePin(true)"
        >
          Отключить
        </button>
      </form>

      <p v-if="pinMessage" class="text-[13px] text-[var(--sage)] font-medium">{{ pinMessage }}</p>
      <p v-if="pinError" class="text-[13px] text-[var(--tone-1)]">{{ pinError }}</p>
    </section>

    <!-- AI Assistant Status -->
    <section class="surface p-6 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-[15px] font-semibold">AI-помощник (Groq)</h2>
        <span
          v-if="aiStatus"
          class="text-[13px] font-medium"
          :class="aiStatus.configured ? 'text-[var(--sage)]' : 'text-[var(--text-muted)]'"
        >
          {{ aiStatus.configured ? 'Подключён' : 'Не настроен' }}
        </span>
      </div>

      <p v-if="aiStatus?.configured" class="text-[14px] text-[var(--text-secondary)] leading-relaxed">
        Работают распознавание слов с фото, автозаполнение карточек, объяснения, проверка произношения, генерация историй и AI-диалоги.
      </p>

      <p v-else class="text-[14px] text-[var(--text-secondary)] leading-relaxed">
        Для AI-функций добавьте ключ Groq (<code>AI_API_KEY</code>) в <code>.env</code> на сервере.
      </p>
    </section>

    <!-- Personal Daily Phrases Manager -->
    <section class="surface p-6 space-y-4">
      <button
        type="button"
        class="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        @click="showPhrasesManager = !showPhrasesManager"
      >
        <div>
          <h2 class="text-[15px] font-semibold flex items-center gap-2">
            <Heart class="w-4 h-4 text-[var(--accent)]" :stroke-width="1.65" />
            <span>Личные фразы дня</span>
          </h2>
          <p class="text-[13px] text-[var(--text-secondary)] mt-0.5">
            Добавить своё тёплое послание на китайском для главного экрана
          </p>
        </div>
        <ChevronDown
          class="w-4 h-4 text-[var(--text-muted)] transition-transform shrink-0"
          :stroke-width="1.65"
          :class="showPhrasesManager ? 'rotate-180' : ''"
        />
      </button>

      <div v-if="showPhrasesManager" class="pt-4 border-t border-[var(--border-subtle)] space-y-4">
        <form class="space-y-2.5" @submit.prevent="saveCustomPhrase">
          <div class="flex gap-2">
            <input
              v-model="phraseForm.ru"
              required
              placeholder="Послание по-русски (напр. «Ты у меня самая лучшая!»)"
              class="flex-1 min-w-0 h-10 px-3 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              :disabled="translatingPhrase || !phraseForm.ru.trim()"
              class="cozy-btn cozy-btn-soft h-10 px-3.5 text-[13px] shrink-0 disabled:opacity-50"
              title="Перевести на китайский с пиньинем через AI"
              @click="translatePhraseWithAi"
            >
              <Loader2 v-if="translatingPhrase" class="w-3.5 h-3.5 animate-spin" :stroke-width="1.65" />
              <span>{{ translatingPhrase ? '...' : 'Перевести' }}</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              v-model="phraseForm.zh"
              required
              placeholder="По-китайски (напр. 你是最棒的！)"
              class="h-10 px-3 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] font-hanzi text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              v-model="phraseForm.pinyin"
              placeholder="Пиньинь (Nǐ shì zuì bàng de!)"
              class="h-10 px-3 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              v-model="phraseForm.author"
              placeholder="Подпись (напр. от Артёма)"
              class="h-10 px-3 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              v-model="phraseForm.note"
              placeholder="Короткая заметка (необязательно)"
              class="h-10 px-3 rounded-[var(--r-btn)] bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[14px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <label class="flex items-center gap-2 text-[13px] text-[var(--text-secondary)] cursor-pointer select-none pt-1">
            <input v-model="phraseForm.forToday" type="checkbox" class="accent-[var(--accent)]" />
            <span>Показать на главном экране прямо сегодня</span>
          </label>

          <p v-if="phraseMsg" class="text-[13px] text-[var(--sage)] font-medium">{{ phraseMsg }}</p>
          <p v-if="phraseErr" class="text-[13px] text-[var(--tone-1)]">{{ phraseErr }}</p>

          <button
            type="submit"
            :disabled="savingPhrase"
            class="cozy-btn cozy-btn-primary h-10 px-4 text-[13px] disabled:opacity-50"
          >
            <Plus class="w-3.5 h-3.5" :stroke-width="1.65" />
            {{ savingPhrase ? 'Сохраняю...' : 'Добавить фразу' }}
          </button>
        </form>

        <div v-if="customPhrases.length > 0" class="pt-3 border-t border-[var(--border-subtle)] space-y-2">
          <p class="text-[13px] font-medium text-[var(--text-muted)]">Добавленные послания</p>
          <div class="ruled-list">
            <div
              v-for="p in customPhrases"
              :key="p.id"
              class="ruled-row py-3 cursor-default"
            >
              <div class="min-w-0">
                <p class="font-hanzi text-[15px] text-[var(--text-primary)] truncate">{{ p.zh }}</p>
                <p class="text-[13px] text-[var(--text-secondary)] truncate">
                  {{ p.ru }}
                  <span v-if="p.target_date" class="font-mono-num text-[var(--text-muted)]">· {{ p.target_date }}</span>
                </p>
              </div>
              <button
                type="button"
                class="w-8 h-8 rounded-[var(--r-btn)] text-[var(--text-muted)] hover:text-[var(--tone-1)] flex items-center justify-center cursor-pointer shrink-0"
                title="Удалить"
                @click="deleteCustomPhrase(p.id)"
              >
                <Trash2 class="w-4 h-4" :stroke-width="1.65" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
      </div>
    </div>
  </div>
</template>
