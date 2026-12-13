<script setup lang="ts">
import { CheckCircle2, Loader2, Mic, Square, Volume2 } from 'lucide-vue-next';
import { onBeforeUnmount, ref, watch } from 'vue';
import { api, type PronunciationResult } from '@/api/client';

const props = withDefaults(
  defineProps<{
    targetHanzi?: string;
    compact?: boolean;
    label?: string;
  }>(),
  {
    compact: false,
    label: 'Проверить произношение',
  }
);

const emit = defineEmits<{
  result: [payload: PronunciationResult];
}>();

const recording = ref(false);
const checking = ref(false);
const errorMsg = ref('');
const lastResult = ref<PronunciationResult | null>(null);

let mediaRecorder: MediaRecorder | null = null;
let mediaStream: MediaStream | null = null;
let chunks: Blob[] = [];
let autoStopTimer: ReturnType<typeof setTimeout> | null = null;

function pickMimeType(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
    { mimeType: 'audio/webm', ext: 'webm' },
    { mimeType: 'audio/mp4', ext: 'm4a' },
    { mimeType: 'audio/aac', ext: 'aac' },
  ];
  if (typeof MediaRecorder !== 'undefined') {
    for (const c of candidates) {
      if (MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function cleanupStream() {
  if (autoStopTimer) {
    clearTimeout(autoStopTimer);
    autoStopTimer = null;
  }
  if (mediaStream) {
    for (const track of mediaStream.getTracks()) track.stop();
    mediaStream = null;
  }
  mediaRecorder = null;
}

async function toggleRecording(e?: Event) {
  e?.stopPropagation();
  errorMsg.value = '';

  if (recording.value) {
    stopRecording();
    return;
  }

  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof MediaRecorder === 'undefined'
  ) {
    errorMsg.value = 'Микрофон недоступен в этом браузере (нужен HTTPS)';
    return;
  }

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const picked = pickMimeType();
    chunks = [];

    mediaRecorder = picked.mimeType
      ? new MediaRecorder(mediaStream, { mimeType: picked.mimeType })
      : new MediaRecorder(mediaStream);

    mediaRecorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    mediaRecorder.onstop = async () => {
      recording.value = false;
      const actualMime = mediaRecorder?.mimeType || picked.mimeType || 'audio/webm';
      const ext = actualMime.includes('mp4') ? 'm4a' : actualMime.includes('ogg') ? 'ogg' : 'webm';
      const blob = new Blob(chunks, { type: actualMime });
      cleanupStream();

      if (blob.size < 400) {
        errorMsg.value = 'Запись слишком короткая — попробуй сказать слово целиком';
        return;
      }

      checking.value = true;
      try {
        const res = await api.checkPronunciation(blob, `speech.${ext}`, props.targetHanzi);
        lastResult.value = res.result;
        emit('result', res.result);
      } catch (err) {
        errorMsg.value = err instanceof Error ? err.message : 'Не удалось проверить произношение';
      } finally {
        checking.value = false;
      }
    };

    mediaRecorder.start();
    recording.value = true;
    lastResult.value = null;

    // Auto-stop after 7 seconds so user doesn't record huge files accidentally
    autoStopTimer = setTimeout(() => {
      if (recording.value) stopRecording();
    }, 7000);
  } catch {
    cleanupStream();
    errorMsg.value = 'Нет доступа к микрофону — разрешите доступ в настройках браузера';
  }
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  } else {
    recording.value = false;
    cleanupStream();
  }
}

watch(
  () => props.targetHanzi,
  () => {
    lastResult.value = null;
    errorMsg.value = '';
  }
);

onBeforeUnmount(() => {
  cleanupStream();
});
</script>

<template>
  <div class="space-y-2" @click.stop>
    <div class="flex items-center justify-center">
      <button
        type="button"
        :disabled="checking"
        class="cozy-btn transition"
        :class="[
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs sm:text-sm',
          recording
            ? 'bg-[var(--tone-1)] text-[#fffdf9] animate-pulse'
            : 'cozy-btn-soft',
        ]"
        @click="toggleRecording"
      >
        <Loader2 v-if="checking" class="w-4 h-4 animate-spin" />
        <Square v-else-if="recording" class="w-3.5 h-3.5" />
        <Mic v-else class="w-4 h-4 text-[var(--accent)]" />
        <span>
          {{
            checking
              ? 'Слушаю запись...'
              : recording
                ? 'Говори... (нажми чтобы закончить)'
                : label
          }}
        </span>
      </button>
    </div>

    <p v-if="errorMsg" class="text-xs text-center text-[var(--tone-1)]">
      {{ errorMsg }}
    </p>

    <div
      v-if="lastResult && targetHanzi"
      class="rounded-xl p-3 text-xs space-y-1 border"
      :class="
        lastResult.matched
          ? 'bg-[var(--sage-soft)]/80 border-[var(--sage)]/40 text-[var(--text-primary)]'
          : 'bg-[var(--amber-soft)]/80 border-[var(--amber)]/40 text-[var(--text-primary)]'
      "
    >
      <div class="flex items-center justify-between gap-2">
        <span class="font-semibold flex items-center gap-1.5">
          <CheckCircle2 v-if="lastResult.matched" class="w-4 h-4 text-[var(--sage)] shrink-0" />
          <Volume2 v-else class="w-4 h-4 text-[var(--amber)] shrink-0" />
          <span>{{ lastResult.feedback }}</span>
        </span>
      </div>
      <p class="text-[var(--text-secondary)]">
        Услышано: <span class="font-hanzi text-sm font-medium text-[var(--text-primary)]">{{ lastResult.transcript || '—' }}</span>
      </p>
    </div>
  </div>
</template>
