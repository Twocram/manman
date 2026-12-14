<script setup lang="ts">
import {
  AudioLines,
  BookOpen,
  Home,
  Layers,
  MessageCircle,
  Moon,
  PenTool,
  Settings,
  Sun,
  WifiOff,
} from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, RouterView, useRoute } from 'vue-router';
import PinLockScreen from '@/components/PinLockScreen.vue';
import PwaUpdateBanner from '@/components/PwaUpdateBanner.vue';
import { useAppStore } from '@/stores/app';

const store = useAppStore();
const route = useRoute();
const isOffline = ref(typeof navigator !== 'undefined' ? !navigator.onLine : false);

const navItems = [
  { name: 'home', path: '/', label: 'Сегодня', icon: Home },
  { name: 'study', path: '/study', label: 'Карточки', icon: Layers },
  { name: 'writing', path: '/writing', label: 'Прописи', icon: PenTool },
  { name: 'dialogues', path: '/dialogues', label: 'Диалоги', icon: MessageCircle },
  { name: 'pinyin', path: '/pinyin', label: 'Тоны', icon: AudioLines },
  { name: 'dictionary', path: '/dictionary', label: 'Словарь', icon: BookOpen },
];

function isActive(name: string) {
  return route.name === name;
}

function toggleTheme() {
  store.updateSettings({
    theme: store.settings.theme === 'dark' ? 'light' : 'dark',
  });
}

function handleOnline() {
  isOffline.value = false;
  store.setOnlineState(true);
}

function handleOffline() {
  isOffline.value = true;
  store.setOnlineState(false);
}

onMounted(() => {
  store.bootstrap();
  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
});

onBeforeUnmount(() => {
  window.removeEventListener('online', handleOnline);
  window.removeEventListener('offline', handleOffline);
});
</script>

<template>
  <!-- PIN Lock Gate -->
  <PinLockScreen v-if="store.ready && !store.authenticated" />

  <!-- Main Shell: Editorial Top Navigation + Full-Width Porcelain Canvas -->
  <div v-else class="min-h-dvh flex flex-col bg-[var(--bg-page)]">
    <!-- Top Editorial Navigation Bar (Desktop & Mobile) -->
    <header
      class="sticky top-0 z-30 safe-top bg-[var(--bg-page)] border-b border-[var(--border-subtle)]"
    >
      <div class="max-w-[1160px] mx-auto px-4 sm:px-8 h-[64px] flex items-center justify-between gap-6">
        <!-- Brand Mark -->
        <RouterLink to="/" class="flex items-center gap-3 group shrink-0">
          <span class="seal-mark w-8 h-8 text-[16px]">慢</span>
          <div class="flex items-baseline gap-2">
            <span class="font-hanzi-serif text-[20px] leading-none text-[var(--text-primary)]">
              慢慢
            </span>
            <span class="font-display italic text-[17px] text-[var(--text-secondary)] hidden sm:inline">
              Mànmàn
            </span>
          </div>
        </RouterLink>

        <!-- Desktop Horizontal Nav -->
        <nav class="hidden md:flex items-center gap-7 h-full" aria-label="Основная навигация">
          <RouterLink
            v-for="item in navItems"
            :key="item.name"
            :to="item.path"
            class="relative h-full inline-flex items-center text-[14px] transition-colors"
            :class="
              isActive(item.name)
                ? 'text-[var(--text-primary)] font-semibold'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            "
          >
            {{ item.label }}
            <span
              v-if="isActive(item.name)"
              class="absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--accent)]"
            />
          </RouterLink>
        </nav>

        <!-- Right Controls: Offline dot, Quick Theme Switch, Settings -->
        <div class="flex items-center gap-1.5 shrink-0">
          <span
            v-if="isOffline"
            class="inline-flex items-center gap-1 text-[12px] text-[var(--amber)] px-2 py-1"
            title="Офлайн-режим"
          >
            <WifiOff class="w-3.5 h-3.5" :stroke-width="1.75" />
            <span class="hidden sm:inline">Офлайн</span>
          </span>

          <button
            type="button"
            class="w-9 h-9 rounded-[var(--r-btn)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-soft)] transition-colors cursor-pointer"
            :title="store.settings.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'"
            :aria-label="store.settings.theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'"
            @click="toggleTheme"
          >
            <Sun v-if="store.settings.theme === 'dark'" class="w-[18px] h-[18px]" :stroke-width="1.65" />
            <Moon v-else class="w-[18px] h-[18px]" :stroke-width="1.65" />
          </button>

          <RouterLink
            to="/settings"
            class="w-9 h-9 rounded-[var(--r-btn)] flex items-center justify-center transition-colors"
            :class="
              isActive('settings')
                ? 'bg-[var(--bg-soft)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-soft)]'
            "
            aria-label="Настройки"
            title="Настройки"
          >
            <Settings class="w-[18px] h-[18px]" :stroke-width="1.65" />
          </RouterLink>
        </div>
      </div>
    </header>

    <!-- Main Editorial Canvas -->
    <main class="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-8 pt-7 sm:pt-10 pb-28 md:pb-16">
      <RouterView v-slot="{ Component }">
        <div :key="route.fullPath" class="view-enter">
          <component :is="Component" />
        </div>
      </RouterView>
    </main>

    <!-- Mobile Bottom Tab Bar -->
    <nav
      class="md:hidden fixed bottom-0 inset-x-0 z-30 safe-bottom bg-[var(--bg-surface)] border-t border-[var(--border-subtle)]"
      aria-label="Нижняя навигация"
    >
      <div class="grid grid-cols-6 max-w-lg mx-auto">
        <RouterLink
          v-for="item in navItems"
          :key="item.name"
          :to="item.path"
          class="relative flex flex-col items-center justify-center gap-1 pt-2.5 pb-2 text-[11px] font-medium transition-colors"
          :class="
            isActive(item.name)
              ? 'text-[var(--text-primary)] font-semibold'
              : 'text-[var(--text-muted)]'
          "
        >
          <span
            v-if="isActive(item.name)"
            class="absolute top-0 left-3 right-3 h-[2px] bg-[var(--accent)]"
          />
          <component :is="item.icon" class="w-5 h-5" :stroke-width="1.65" />
          <span class="truncate max-w-full px-0.5">{{ item.label }}</span>
        </RouterLink>
      </div>
    </nav>

    <!-- Non-intrusive PWA update toast -->
    <PwaUpdateBanner />
  </div>
</template>
