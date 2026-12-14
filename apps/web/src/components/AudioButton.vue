<script setup lang="ts">
import { Snail, Volume2 } from 'lucide-vue-next';
import { useSpeech } from '@/composables/useSpeech';

const props = withDefaults(
  defineProps<{
    text: string;
    rate?: 'normal' | 'slow';
    label?: string;
    compact?: boolean;
  }>(),
  {
    rate: 'normal',
    compact: false,
  }
);

const { speak, isSpeaking } = useSpeech();

function handlePlay(e: Event) {
  e.stopPropagation();
  speak(props.text, props.rate);
}
</script>

<template>
  <button
    type="button"
    class="cozy-btn cozy-btn-soft"
    :class="compact ? 'px-2.5 py-1.5 text-[13px]' : 'px-3.5 py-2 text-[14px]'"
    :title="rate === 'slow' ? 'Медленно (0.7×)' : 'Озвучить'"
    :aria-label="label || (rate === 'slow' ? 'Озвучить медленно' : 'Озвучить')"
    @click="handlePlay"
  >
    <Snail
      v-if="rate === 'slow'"
      :class="compact ? 'w-3.5 h-3.5' : 'w-4 h-4'"
      :stroke-width="1.65"
    />
    <Volume2
      v-else
      :class="[compact ? 'w-3.5 h-3.5' : 'w-4 h-4', isSpeaking ? 'text-[var(--accent)]' : '']"
      :stroke-width="1.65"
    />
    <span v-if="label">{{ label }}</span>
  </button>
</template>
