import { defineStore } from 'pinia';
import { ref } from 'vue';
import {
  api,
  flushOfflineOutbox,
  type DailyPhrase,
  type TodayStats,
  type UserSettings,
} from '@/api/client';
import { outboxCount } from '@/utils/offline';

export const useAppStore = defineStore('app', () => {
  const ready = ref(false);
  const authenticated = ref(true);
  const pinEnabled = ref(false);

  const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const pendingSyncCount = ref(0);
  const syncing = ref(false);
  const justSyncedMessage = ref('');

  const settings = ref<UserSettings>({
    dailyGoal: 15,
    ttsEngine: 'server',
    speechRate: 'normal',
    theme: 'light',
    showToneColors: true,
    autoPlayAudio: false,
    pinEnabled: false,
  });

  const today = ref<TodayStats | null>(null);
  const todayPhrase = ref<DailyPhrase | null>(null);

  function applyTheme(theme: 'light' | 'dark') {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#08171A' : '#F7F9F8');
    }
  }

  async function refreshPendingCount() {
    pendingSyncCount.value = await outboxCount();
  }

  async function syncOfflineQueue() {
    if (!isOnline.value || !authenticated.value) return;
    const count = await outboxCount();
    pendingSyncCount.value = count;
    if (count === 0) return;

    syncing.value = true;
    try {
      const flushed = await flushOfflineOutbox();
      await refreshPendingCount();
      if (flushed > 0) {
        justSyncedMessage.value = `Синхронизировано: ${flushed}`;
        await loadToday();
        setTimeout(() => {
          justSyncedMessage.value = '';
        }, 3500);
      }
    } finally {
      syncing.value = false;
    }
  }

  function warmOfflineCaches() {
    if (!isOnline.value) return;
    // Quietly populate IndexedDB so flashcards, dictionary & dialogues work in subway/flight
    api.getWords({}).catch(() => {});
    api.getLessons().catch(() => {});
    api.getDialogues().catch(() => {});
    api.getQueue({ mode: 'mixed', limit: 15 }).catch(() => {});
  }

  async function bootstrap() {
    await refreshPendingCount();

    try {
      if (isOnline.value) {
        const auth = await api.authStatus();
        pinEnabled.value = auth.pinEnabled;
        authenticated.value = auth.authenticated;
      }

      if (authenticated.value) {
        await syncOfflineQueue();
        await Promise.allSettled([loadSettings(), loadToday(), loadTodayPhrase()]);
        warmOfflineCaches();
      }
    } catch {
      // Offline startup: load from IndexedDB cache gracefully
      await Promise.allSettled([loadSettings(), loadToday(), loadTodayPhrase()]);
    } finally {
      ready.value = true;
    }
  }

  async function loadSettings() {
    const data = await api.getSettings();
    settings.value = data;
    pinEnabled.value = data.pinEnabled;
    applyTheme(data.theme);
  }

  async function updateSettings(patch: Partial<Omit<UserSettings, 'pinEnabled'>>) {
    settings.value = { ...settings.value, ...patch };
    if (patch.theme) {
      applyTheme(patch.theme);
    }
    await api.updateSettings(patch);
    if (patch.dailyGoal !== undefined) {
      await loadToday();
    }
  }

  async function loadToday() {
    try {
      today.value = await api.getToday();
    } catch {
      // keep existing state when offline without cache
    }
  }

  async function loadTodayPhrase() {
    try {
      const res = await api.getTodayPhrase();
      todayPhrase.value = res.phrase;
    } catch {
      // non-fatal
    }
  }

  async function loginWithPin(pin: string) {
    await api.login(pin);
    authenticated.value = true;
    await syncOfflineQueue();
    await Promise.allSettled([loadSettings(), loadToday(), loadTodayPhrase()]);
    warmOfflineCaches();
  }

  function handleUnauthorized() {
    authenticated.value = false;
    pinEnabled.value = true;
  }

  function setOnlineState(online: boolean) {
    isOnline.value = online;
    if (online) {
      syncOfflineQueue();
    }
  }

  return {
    ready,
    authenticated,
    pinEnabled,
    isOnline,
    pendingSyncCount,
    syncing,
    justSyncedMessage,
    settings,
    today,
    todayPhrase,
    bootstrap,
    loadSettings,
    updateSettings,
    loadToday,
    loadTodayPhrase,
    loginWithPin,
    handleUnauthorized,
    applyTheme,
    setOnlineState,
    refreshPendingCount,
    syncOfflineQueue,
  };
});
