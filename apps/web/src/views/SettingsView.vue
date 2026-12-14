<script setup lang="ts">
import {
  ChevronDown,
  Heart,
  Loader2,
  Lock,
  Moon,
  Plus,
  Sparkles,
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
  <div class="space-y-4">
    <!-- Appearance & Learning Preferences -->
    <section class="cozy-card p-5 space-y-5">
      <h2 class="text-base font-bold">Уют и обучение</h2>

      <!-- Theme -->
      <div class="flex items-center justify-between gap-4">
        <div>
          <p class="text-sm font-semibold">Оформление</p>
          <p class="text-xs text-[var(--text-secondary)]">Светлая рисовая бумага или тёплая тёмная тема</p>
        </div>
        <div class="flex gap-1.5 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            :class="store.settings.theme === 'light' ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)]'"
            @click="store.updateSettings({ theme: 'light' })"
          >
            <Sun class="w-3.5 h-3.5" />
            Светлая
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            :class="store.settings.theme === 'dark' ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)]'"
            @click="store.updateSettings({ theme: 'dark' })"
          >
            <Moon class="w-3.5 h-3.5" />
            Тёмная
          </button>
        </div>
      </div>

      <!-- Daily Goal -->
      <div class="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
        <div>
          <p class="text-sm font-semibold">Дневная цель</p>
          <p class="text-xs text-[var(--text-secondary)]">Сколько повторений в день комфортно</p>
        </div>
        <div class="flex gap-1.5">
          <button
            v-for="g in [10, 15, 20, 30]"
            :key="g"
            type="button"
            class="px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer"
            :class="
              store.settings.dailyGoal === g
                ? 'bg-[var(--accent)] text-[#fffdf9] border-[var(--accent)]'
                : 'bg-[var(--bg-soft)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            "
            @click="store.updateSettings({ dailyGoal: g })"
          >
            {{ g }}
          </button>
        </div>
      </div>

      <!-- Tone colors -->
      <div class="flex items-center justify-between gap-4 pt-4 border-t border-[var(--border-subtle)]">
        <div>
          <p class="text-sm font-semibold">Подсветка тонов цветом</p>
          <p class="text-xs text-[var(--text-secondary)]">
            <span class="tone-1 font-semibold">1-й</span> ·
            <span class="tone-2 font-semibold">2-й</span> ·
            <span class="tone-3 font-semibold">3-й</span> ·
            <span class="tone-4 font-semibold">4-й</span>
          </p>
        </div>
        <button
          type="button"
          class="w-12 h-7 rounded-full transition-colors p-1 cursor-pointer"
          :class="store.settings.showToneColors ? 'bg-[var(--accent)]' : 'bg-[var(--bg-muted)]'"
          @click="store.updateSettings({ showToneColors: !store.settings.showToneColors })"
        >
          <div
            class="w-5 h-5 rounded-full bg-white shadow transition-transform"
            :class="store.settings.showToneColors ? 'translate-x-5' : 'translate-x-0'"
          />
        </button>
      </div>
    </section>

    <!-- Audio / TTS settings -->
    <section class="cozy-card p-5 space-y-4">
      <div class="flex items-center justify-between">
        <h2 class="text-base font-bold">Озвучка</h2>
        <button
          type="button"
          class="cozy-btn cozy-btn-soft px-3 py-1.5 text-xs"
          @click="speak('你好！欢迎来到慢慢。')"
        >
          <Volume2 class="w-3.5 h-3.5" />
          Проверить голос
        </button>
      </div>

      <div class="space-y-2">
        <p class="text-xs font-semibold text-[var(--text-secondary)]">Источник голоса</p>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            class="p-3.5 rounded-xl border text-left transition cursor-pointer"
            :class="
              store.settings.ttsEngine === 'server'
                ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                : 'bg-[var(--bg-page)] border-[var(--border-subtle)]'
            "
            @click="store.updateSettings({ ttsEngine: 'server' })"
          >
            <p class="text-sm font-bold">Серверная озвучка (Youdao / Google)</p>
            <p class="text-xs text-[var(--text-secondary)] mt-0.5">
              Кэшируется на сервере и в PWA, автопереход на голос Apple офлайн
            </p>
          </button>

          <button
            type="button"
            class="p-3.5 rounded-xl border text-left transition cursor-pointer"
            :class="
              store.settings.ttsEngine === 'browser'
                ? 'bg-[var(--accent-soft)] border-[var(--accent)]'
                : 'bg-[var(--bg-page)] border-[var(--border-subtle)]'
            "
            @click="store.updateSettings({ ttsEngine: 'browser' })"
          >
            <p class="text-sm font-bold">Голос устройства (Apple)</p>
            <p class="text-xs text-[var(--text-secondary)] mt-0.5">
              Встроенный синтезатор iPhone / MacBook — мгновенно и без сети
            </p>
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between gap-4 pt-3 border-t border-[var(--border-subtle)]">
        <div>
          <p class="text-sm font-semibold">Скорость по умолчанию</p>
          <p class="text-xs text-[var(--text-secondary)]">Медленную всегда можно нажать отдельно</p>
        </div>
        <div class="flex gap-1.5 bg-[var(--bg-soft)] p-1 rounded-xl border border-[var(--border-subtle)]">
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            :class="store.settings.speechRate === 'normal' ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)]'"
            @click="store.updateSettings({ speechRate: 'normal' })"
          >
            Обычная
          </button>
          <button
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
            :class="store.settings.speechRate === 'slow' ? 'bg-[var(--bg-surface)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)]'"
            @click="store.updateSettings({ speechRate: 'slow' })"
          >
            0.7×
          </button>
        </div>
      </div>
    </section>

    <!-- PIN Lock -->
    <section class="cozy-card p-5 space-y-3">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold flex items-center gap-2">
            <Lock v-if="store.pinEnabled" class="w-4 h-4 text-[var(--sage)]" />
            <Unlock v-else class="w-4 h-4 text-[var(--text-muted)]" />
            Защита PIN-кодом
          </h2>
          <p class="text-xs text-[var(--text-secondary)] mt-0.5">
            Полезно при публикации на VPS, чтобы доступом пользовалась только она
          </p>
        </div>
        <span
          class="text-xs font-semibold px-2.5 py-1 rounded-full"
          :class="store.pinEnabled ? 'bg-[var(--sage-soft)] text-[var(--sage)]' : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'"
        >
          {{ store.pinEnabled ? 'Включён' : 'Выключен' }}
        </span>
      </div>

      <form class="flex flex-wrap gap-2 pt-1" @submit.prevent="savePin(false)">
        <input
          v-model="newPin"
          type="password"
          inputmode="numeric"
          placeholder="4–8 цифр..."
          maxlength="8"
          class="flex-1 min-w-[140px] px-3.5 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-sm focus:outline-none focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          :disabled="savingPin || !newPin"
          class="cozy-btn cozy-btn-primary px-4 py-2 text-xs disabled:opacity-50"
        >
          {{ store.pinEnabled ? 'Сменить PIN' : 'Включить PIN' }}
        </button>
        <button
          v-if="store.pinEnabled"
          type="button"
          :disabled="savingPin"
          class="cozy-btn cozy-btn-soft px-3.5 py-2 text-xs"
          @click="savePin(true)"
        >
          Отключить
        </button>
      </form>

      <p v-if="pinMessage" class="text-xs text-[var(--sage)] font-medium">{{ pinMessage }}</p>
      <p v-if="pinError" class="text-xs text-[var(--tone-1)]">{{ pinError }}</p>
    </section>

    <!-- AI Assistant Status -->
    <section class="cozy-card p-5 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 text-sm font-bold text-[var(--accent)]">
          <Sparkles class="w-4 h-4" />
          <span>AI-помощник (Groq)</span>
        </div>
        <span
          v-if="aiStatus"
          class="text-xs font-semibold px-2.5 py-0.5 rounded-full"
          :class="
            aiStatus.configured
              ? 'bg-[var(--sage-soft)] text-[var(--sage)]'
              : 'bg-[var(--bg-soft)] text-[var(--text-muted)]'
          "
        >
          {{ aiStatus.configured ? 'Подключён' : 'Не настроен' }}
        </span>
      </div>

      <p v-if="aiStatus?.configured" class="text-xs text-[var(--text-secondary)] leading-relaxed">
        Работают распознавание слов с фото, автозаполнение карточек, объяснения слов, проверка произношения и AI-диалоги.
      </p>

      <p v-else class="text-xs text-[var(--text-secondary)] leading-relaxed">
        Для AI-функций добавьте бесплатный ключ Groq (<code>AI_API_KEY</code>) в <code>.env</code> на сервере.
      </p>
    </section>

    <!-- Personal Daily Phrases Manager -->
    <section class="cozy-card p-5 space-y-3">
      <button
        type="button"
        class="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        @click="showPhrasesManager = !showPhrasesManager"
      >
        <div>
          <h2 class="text-sm font-bold flex items-center gap-2">
            <Heart class="w-4 h-4 text-[var(--accent)]" />
            <span>Личные фразы дня</span>
          </h2>
          <p class="text-xs text-[var(--text-secondary)] mt-0.5">
            Добавить своё тёплое послание на китайском для главного экрана
          </p>
        </div>
        <ChevronDown
          class="w-4 h-4 text-[var(--text-muted)] transition-transform shrink-0"
          :class="showPhrasesManager ? 'rotate-180' : ''"
        />
      </button>

      <div v-if="showPhrasesManager" class="pt-3 border-t border-[var(--border-subtle)] space-y-4">
        <form class="space-y-2.5" @submit.prevent="saveCustomPhrase">
          <div class="flex gap-2">
            <input
              v-model="phraseForm.ru"
              required
              placeholder="Послание по-русски (напр. «Ты у меня самая лучшая!»)"
              class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              :disabled="translatingPhrase || !phraseForm.ru.trim()"
              class="cozy-btn cozy-btn-soft px-3 py-2 text-xs shrink-0 disabled:opacity-50"
              title="Перевести на китайский с пиньинем через AI"
              @click="translatePhraseWithAi"
            >
              <Loader2 v-if="translatingPhrase" class="w-3.5 h-3.5 animate-spin" />
              <Sparkles v-else class="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>AI</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              v-model="phraseForm.zh"
              required
              placeholder="По-китайски (напр. 你是最棒的！)"
              class="px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] font-hanzi text-sm focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              v-model="phraseForm.pinyin"
              placeholder="Пиньинь (Nǐ shì zuì bàng de!)"
              class="px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              v-model="phraseForm.author"
              placeholder="Подпись (напр. от Артёма)"
              class="px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
            />
            <input
              v-model="phraseForm.note"
              placeholder="Короткая заметка (необязательно)"
              class="px-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <label class="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
            <input v-model="phraseForm.forToday" type="checkbox" class="accent-[var(--accent)]" />
            <span>Показать на главном экране прямо сегодня</span>
          </label>

          <p v-if="phraseMsg" class="text-xs text-[var(--sage)] font-medium">{{ phraseMsg }}</p>
          <p v-if="phraseErr" class="text-xs text-[var(--tone-1)]">{{ phraseErr }}</p>

          <button
            type="submit"
            :disabled="savingPhrase"
            class="cozy-btn cozy-btn-primary px-4 py-2 text-xs disabled:opacity-50"
          >
            <Plus class="w-3.5 h-3.5" />
            {{ savingPhrase ? 'Сохраняю...' : 'Добавить фразу' }}
          </button>
        </form>

        <div v-if="customPhrases.length > 0" class="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
          <p class="text-[11px] font-semibold text-[var(--text-muted)]">Добавленные послания:</p>
          <div
            v-for="p in customPhrases"
            :key="p.id"
            class="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] px-3 py-2"
          >
            <div class="min-w-0">
              <p class="font-hanzi text-sm font-medium truncate">{{ p.zh }}</p>
              <p class="text-xs text-[var(--text-secondary)] truncate">
                {{ p.ru }}
                <span v-if="p.target_date" class="text-[var(--text-muted)]">· {{ p.target_date }}</span>
              </p>
            </div>
            <button
              type="button"
              class="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--tone-1)] cursor-pointer shrink-0"
              title="Удалить"
              @click="deleteCustomPhrase(p.id)"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
