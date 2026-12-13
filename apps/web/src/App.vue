<script setup lang="ts">
import {
  AudioLines,
  BookOpen,
  Home,
  Layers,
  MessageCircle,
  PenTool,
  Settings,
} from 'lucide-vue-next';
import { onBeforeUnmount, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import PinLockScreen from '@/components/PinLockScreen.vue';
import { useAppStore } from '@/stores/app';

const route = useRoute();
const router = useRouter();
const store = useAppStore();

const NAV_ITEMS = [
  { name: 'home', label: 'Сегодня', icon: Home },
  { name: 'study', label: 'Карточки', icon: Layers },
  { name: 'writing', label: 'Прописи', icon: PenTool },
  { name: 'dialogues', label: 'Диалоги', icon: MessageCircle },
  { name: 'pinyin', label: 'Тоны', icon: AudioLines },
  { name: 'dictionary', label: 'Словарь', icon: BookOpen },
];

function onUnauthorized() {
  store.handleUnauthorized();
}

onMounted(() => {
  window.addEventListener('manman:unauthorized', onUnauthorized);
  store.bootstrap();
});

onBeforeUnmount(() => {
  window.removeEventListener('manman:unauthorized', onUnauthorized);
});
</script>

<template>
  <!-- Loading splash -->
  <div
    v-if="!store.ready"
    class="min-h-dvh flex flex-col items-center justify-center gap-3 bg-[var(--bg-page)]"
  >
    <div
      class="w-14 h-14 rounded-2xl bg-[var(--accent)] text-[#fffdf9] flex items-center justify-center font-hanzi-serif text-3xl animate-pulse"
    >
      慢
    </div>
    <p class="text-xs text-[var(--text-muted)]">慢慢 · Mànmàn</p>
  </div>

  <!-- PIN Gate -->
  <PinLockScreen v-else-if="!store.authenticated" />

  <!-- Main Responsive PWA Shell -->
  <div v-else class="min-h-dvh flex bg-[var(--bg-page)] text-[var(--text-primary)]">
    <!-- Desktop Sidebar (MacBook) -->
    <aside
      class="hidden md:flex md:flex-col w-60 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sticky top-0 h-dvh"
    >
      <button
        type="button"
        class="flex items-center gap-3 text-left mb-7 cursor-pointer"
        @click="router.push({ name: 'home' })"
      >
        <span
          class="w-10 h-10 rounded-xl bg-[var(--accent)] text-[#fffdf9] flex items-center justify-center font-hanzi-serif text-xl shadow-sm"
        >
          慢
        </span>
        <div>
          <div class="font-bold text-base leading-tight">慢慢 Mànmàn</div>
          <div class="text-[11px] text-[var(--text-muted)]">Китайский не спеша</div>
        </div>
      </button>

      <nav class="space-y-1 flex-1">
        <button
          v-for="item in NAV_ITEMS"
          :key="item.name"
          type="button"
          class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer"
          :class="
            route.name === item.name
              ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]'
          "
          @click="router.push({ name: item.name })"
        >
          <component :is="item.icon" class="w-4 h-4" />
          <span>{{ item.label }}</span>
        </button>
      </nav>

      <button
        type="button"
        class="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer"
        :class="
          route.name === 'settings'
            ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-primary)]'
        "
        @click="router.push({ name: 'settings' })"
      >
        <Settings class="w-4 h-4" />
        <span>Настройки</span>
      </button>
    </aside>

    <!-- Content Column -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- Mobile Top Header (iPhone) -->
      <header
        class="md:hidden sticky top-0 z-30 safe-top px-4 pb-3 bg-[var(--bg-page)]/90 backdrop-blur-md border-b border-[var(--border-subtle)]/70 flex items-center justify-between"
      >
        <div class="flex items-center gap-2.5">
          <span
            class="w-8 h-8 rounded-lg bg-[var(--accent)] text-[#fffdf9] flex items-center justify-center font-hanzi-serif text-base"
          >
            慢
          </span>
          <span class="font-bold text-base">{{ route.meta.title || '慢慢' }}</span>
        </div>

        <button
          type="button"
          class="p-2 rounded-xl transition cursor-pointer"
          :class="
            route.name === 'settings'
              ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-soft)]'
          "
          aria-label="Настройки"
          @click="router.push({ name: 'settings' })"
        >
          <Settings class="w-5 h-5" />
        </button>
      </header>

      <!-- Main Viewport -->
      <main class="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-5 pb-24 md:py-8 md:pb-10">
        <RouterView />
      </main>

      <!-- Mobile Bottom Tab Bar (iPhone thumb-friendly) -->
      <nav
        class="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-t border-[var(--border-subtle)] safe-bottom px-1 pt-1.5"
      >
        <div class="grid grid-cols-6 max-w-md mx-auto">
          <button
            v-for="item in NAV_ITEMS"
            :key="item.name"
            type="button"
            class="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition cursor-pointer"
            :class="
              route.name === item.name
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-muted)]'
            "
            @click="router.push({ name: item.name })"
          >
            <component :is="item.icon" class="w-5 h-5" />
            <span class="text-[10px] font-semibold">{{ item.label }}</span>
          </button>
        </div>
      </nav>
    </div>
  </div>
</template>
