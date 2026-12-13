<script setup lang="ts">
import { Lock } from 'lucide-vue-next';
import { ref } from 'vue';
import { useAppStore } from '@/stores/app';

const store = useAppStore();
const pin = ref('');
const error = ref('');
const submitting = ref(false);

async function submit() {
  if (!pin.value.trim()) return;
  submitting.value = true;
  error.value = '';
  try {
    await store.loginWithPin(pin.value.trim());
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Неверный PIN-код';
    pin.value = '';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="min-h-dvh flex items-center justify-center p-6 bg-[var(--bg-page)]">
    <div class="cozy-card w-full max-w-sm p-7 text-center">
      <div
        class="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[var(--accent)] text-[#fffdf9] flex items-center justify-center font-hanzi-serif text-3xl shadow-sm"
      >
        慢
      </div>
      <h1 class="text-xl font-bold mb-1">慢慢 · Mànmàn</h1>
      <p class="text-sm text-[var(--text-secondary)] mb-6">
        Введите PIN-код, чтобы открыть занятия
      </p>

      <form class="space-y-4" @submit.prevent="submit">
        <input
          v-model="pin"
          type="password"
          inputmode="numeric"
          autocomplete="one-time-code"
          placeholder="••••"
          maxlength="8"
          class="w-full text-center text-2xl tracking-[0.5em] py-3 px-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] focus:outline-none focus:border-[var(--accent)]"
        />

        <p v-if="error" class="text-xs text-[var(--tone-1)]">{{ error }}</p>

        <button
          type="submit"
          :disabled="submitting || !pin"
          class="cozy-btn cozy-btn-primary w-full py-3 text-sm disabled:opacity-50"
        >
          <Lock class="w-4 h-4" />
          {{ submitting ? 'Проверяю...' : 'Войти' }}
        </button>
      </form>
    </div>
  </div>
</template>
