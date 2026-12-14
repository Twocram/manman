<script setup lang="ts">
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
    <div class="surface w-full max-w-sm p-8">
      <div class="flex items-center gap-3 mb-6">
        <div class="seal-mark w-10 h-10 text-xl">慢</div>
        <div>
          <h1 class="text-lg font-semibold leading-tight">慢慢 Mànmàn</h1>
          <p class="text-[13px] text-[var(--text-muted)]">Личный дневник китайского</p>
        </div>
      </div>

      <form class="space-y-4" @submit.prevent="submit">
        <div>
          <label for="pin-input" class="block text-[13px] font-medium text-[var(--text-secondary)] mb-1.5">
            PIN-код для входа
          </label>
          <input
            id="pin-input"
            v-model="pin"
            type="password"
            inputmode="numeric"
            autocomplete="one-time-code"
            placeholder="••••"
            maxlength="8"
            class="w-full text-center font-mono-num text-2xl tracking-[0.45em] h-12 px-4 rounded-[var(--r-md)] border border-[var(--border-strong)] bg-[var(--bg-page)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <p v-if="error" class="text-[13px] text-[var(--tone-1)]">{{ error }}</p>

        <button
          type="submit"
          :disabled="submitting || !pin"
          class="cozy-btn cozy-btn-primary w-full h-11 text-[15px] disabled:opacity-45"
        >
          {{ submitting ? 'Проверяю...' : 'Открыть занятия' }}
        </button>
      </form>
    </div>
  </div>
</template>
