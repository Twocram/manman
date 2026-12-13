<script setup lang="ts">
import { computed } from 'vue';
import { useAppStore } from '@/stores/app';
import { tokenizePinyin } from '@/utils/pinyin';

const props = defineProps<{
  pinyin: string;
}>();

const store = useAppStore();

const tokens = computed(() => tokenizePinyin(props.pinyin));
</script>

<template>
  <span class="tracking-wide">
    <template v-if="store.settings.showToneColors">
      <span
        v-for="(token, idx) in tokens"
        :key="idx"
        :class="`tone-${token.tone}`"
      >{{ token.text }}</span>
    </template>
    <template v-else>{{ pinyin }}</template>
  </span>
</template>
