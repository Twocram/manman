<script setup lang="ts">
import { Loader2, Sparkles } from 'lucide-vue-next';
import { ref, watch } from 'vue';
import { api, type WordExplanation } from '@/api/client';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';

const props = defineProps<{
  wordId: number;
}>();

const loading = ref(false);
const errorMsg = ref('');
const explanation = ref<WordExplanation | null>(null);

async function fetchExplanation(e: Event) {
  e.stopPropagation();
  if (loading.value) return;
  loading.value = true;
  errorMsg.value = '';
  try {
    const res = await api.explainWord(props.wordId);
    explanation.value = res.explanation;
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Не удалось загрузить объяснение';
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.wordId,
  () => {
    explanation.value = null;
    errorMsg.value = '';
  }
);
</script>

<template>
  <div class="space-y-2" @click.stop>
    <div v-if="!explanation" class="flex justify-center">
      <button
        type="button"
        :disabled="loading"
        class="cozy-btn cozy-btn-soft px-3.5 py-1.5 text-xs"
        @click="fetchExplanation"
      >
        <Loader2 v-if="loading" class="w-3.5 h-3.5 animate-spin" />
        <Sparkles v-else class="w-3.5 h-3.5 text-[var(--accent)]" />
        <span>{{ loading ? 'Думаю...' : 'Объясни проще (AI)' }}</span>
      </button>
    </div>

    <p v-if="errorMsg" class="text-xs text-center text-[var(--tone-1)]">{{ errorMsg }}</p>

    <div
      v-if="explanation"
      class="rounded-2xl bg-[var(--bg-page)] border border-[var(--accent)]/30 p-3.5 space-y-2 text-xs leading-relaxed"
    >
      <div class="flex items-center justify-between">
        <span class="font-bold text-[var(--accent)] flex items-center gap-1.5">
          <Sparkles class="w-3.5 h-3.5" />
          Объяснение AI
        </span>
        <span v-if="explanation.cached" class="text-[10px] text-[var(--text-muted)]">из кэша</span>
      </div>

      <p v-if="explanation.summary" class="text-[var(--text-primary)]">{{ explanation.summary }}</p>

      <p v-if="explanation.usageTip" class="text-[var(--text-secondary)]">
        <strong class="text-[var(--text-primary)]">Совет:</strong> {{ explanation.usageTip }}
      </p>

      <p v-if="explanation.commonMistake" class="text-[var(--text-secondary)]">
        <strong class="text-[var(--text-primary)]">На заметку:</strong> {{ explanation.commonMistake }}
      </p>

      <div
        v-if="explanation.extraExample?.zh"
        class="rounded-xl bg-[var(--bg-soft)] p-2.5 space-y-1 mt-1"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="font-hanzi text-sm font-medium">{{ explanation.extraExample.zh }}</p>
          <AudioButton :text="explanation.extraExample.zh" compact />
        </div>
        <p><ToneText :pinyin="explanation.extraExample.pinyin" /></p>
        <p class="text-[var(--text-secondary)]">{{ explanation.extraExample.ru }}</p>
      </div>
    </div>
  </div>
</template>
