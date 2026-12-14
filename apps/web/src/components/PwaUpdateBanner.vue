<script setup lang="ts">
import { RefreshCw, X } from 'lucide-vue-next';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { registerSW } from 'virtual:pwa-register';

const needRefresh = ref(false);
const updating = ref(false);

let updateSw: ((reloadPage?: boolean) => Promise<void>) | null = null;
let swRegistration: ServiceWorkerRegistration | undefined;

function checkForUpdate() {
  swRegistration?.update().catch(() => {});
}

function handleVisibility() {
  if (document.visibilityState === 'visible') {
    checkForUpdate();
  }
}

async function applyUpdate() {
  if (!updateSw || updating.value) return;
  updating.value = true;
  try {
    await updateSw(true);
  } catch {
    window.location.reload();
  }
}

onMounted(() => {
  updateSw = registerSW({
    immediate: true,
    onNeedRefresh() {
      needRefresh.value = true;
    },
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
    },
  });

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('focus', checkForUpdate);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', handleVisibility);
  window.removeEventListener('focus', checkForUpdate);
});
</script>

<template>
  <div
    v-if="needRefresh"
    role="status"
    class="fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-6 z-40 max-w-sm md:w-auto mx-auto"
  >
    <div class="celadon-stage px-4 py-3 flex items-center justify-between gap-3 shadow-lg">
      <div class="min-w-0">
        <p class="text-[14px] font-medium text-[var(--stage-fg)] leading-snug">
          Вышло обновление 慢慢
        </p>
        <p class="text-[12px] text-[var(--stage-muted)]">
          Нажми, чтобы загрузить новую версию
        </p>
      </div>

      <div class="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          :disabled="updating"
          class="cozy-btn cozy-btn-porcelain h-9 px-3.5 text-[13px]"
          @click="applyUpdate"
        >
          <RefreshCw class="w-3.5 h-3.5" :class="updating ? 'animate-spin' : ''" :stroke-width="1.8" />
          <span>{{ updating ? '...' : 'Обновить' }}</span>
        </button>

        <button
          type="button"
          class="w-8 h-8 rounded-[var(--r-btn)] text-[var(--stage-muted)] hover:text-[var(--stage-fg)] flex items-center justify-center cursor-pointer"
          aria-label="Скрыть"
          @click="needRefresh = false"
        >
          <X class="w-4 h-4" :stroke-width="1.65" />
        </button>
      </div>
    </div>
  </div>
</template>
