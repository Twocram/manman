import { defineStore } from 'pinia';
import { ref } from 'vue';
import { api, type TodayStats, type UserSettings } from '@/api/client';

export const useAppStore = defineStore('app', () => {
  const ready = ref(false);
  const authenticated = ref(true);
  const pinEnabled = ref(false);

  const settings = ref<UserSettings>({
    dailyGoal: 15,
    ttsEngine: 'server',
    speechRate: 'normal',
    theme: 'light',
    showToneColors: true,
    pinEnabled: false,
  });

  const today = ref<TodayStats | null>(null);

  function applyTheme(theme: 'light' | 'dark') {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#191715' : '#FAF6F0');
    }
  }

  async function bootstrap() {
    try {
      const auth = await api.authStatus();
      pinEnabled.value = auth.pinEnabled;
      authenticated.value = auth.authenticated;

      if (authenticated.value) {
        await Promise.all([loadSettings(), loadToday()]);
      }
    } catch {
      // keep defaults offline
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
    today.value = await api.getToday();
  }

  async function loginWithPin(pin: string) {
    await api.login(pin);
    authenticated.value = true;
    await Promise.all([loadSettings(), loadToday()]);
  }

  function handleUnauthorized() {
    authenticated.value = false;
    pinEnabled.value = true;
  }

  return {
    ready,
    authenticated,
    pinEnabled,
    settings,
    today,
    bootstrap,
    loadSettings,
    updateSettings,
    loadToday,
    loginWithPin,
    handleUnauthorized,
    applyTheme,
  };
});
