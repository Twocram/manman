<script setup lang="ts">
import { BookOpen, Loader2 } from 'lucide-vue-next';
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
        class="cozy-btn cozy-btn-soft h-9 px-3.5 text-[13px]"
        @click="fetchExplanation"
      >
        <Loader2 v-if="loading" class="w-3.5 h-3.5 animate-spin" :stroke-width="1.65" />
        <BookOpen v-else class="w-3.5 h-3.5 text-[var(--accent)]" :stroke-width="1.65" />
        <span>{{ loading ? 'Думаю...' : 'Объяснить проще' }}</span>
      </button>
    </div>

    <p v-if="errorMsg" class="text-[13px] text-center text-[var(--tone-1)]">{{ errorMsg }}</p>

    <div
      v-if="explanation"
      class="border-l-2 border-[var(--accent)] pl-4 py-1 space-y-2 text-[14px] leading-relaxed text-left"
    >
      <div class="flex items-center justify-between">
        <span class="text-[13px] font-medium text-[var(--accent)]">Разбор слова</span>
        <span v-if="explanation.cached" class="text-[12px] text-[var(--text-muted)]">сохранено</span>
      </div>

      <p v-if="explanation.summary" class="text-[var(--text-primary)]">{{ explanation.summary }}</p>

      <p v-if="explanation.usageTip" class="text-[var(--text-secondary)]">
        <span class="font-medium text-[var(--text-primary)]">Совет:</span> {{ explanation.usageTip }}
      </p>

      <p v-if="explanation.commonMistake" class="text-[var(--text-secondary)]">
        <span class="font-medium text-[var(--text-primary)]">На заметку:</span> {{ explanation.commonMistake }}
      </p>

      <div
        v-if="explanation.extraExample?.zh"
        class="pt-2 border-t border-[var(--border-subtle)] space-y-0.5"
      >
        <div class="flex items-start justify-between gap-2">
          <p class="font-hanzi text-[16px] text-[var(--text-primary)]">{{ explanation.extraExample.zh }}</p>
          <AudioButton :text="explanation.extraExample.zh" compact />
        </div>
        <p class="text-[13px]"><ToneText :pinyin="explanation.extraExample.pinyin" /></p>
        <p class="text-[13px] text-[var(--text-secondary)]">{{ explanation.extraExample.ru }}</p>
      </div>
    </div>
  </div>
</template>
