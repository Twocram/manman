<script setup lang="ts">
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  XCircle,
} from 'lucide-vue-next';
import { computed, ref } from 'vue';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';

interface SentencePuzzle {
  id: number;
  hsk: 1 | 2 | 3;
  ru: string;
  tiles: { zh: string; pinyin: string }[];
  zh: string;
  pinyin: string;
  tip: string;
}

const PUZZLES: SentencePuzzle[] = [
  // HSK 1
  {
    id: 1,
    hsk: 1,
    ru: 'Я дома читаю книгу.',
    tiles: [
      { zh: '我', pinyin: 'wǒ' },
      { zh: '在家', pinyin: 'zài jiā' },
      { zh: '看书', pinyin: 'kànshū' },
    ],
    zh: '我在家看书。',
    pinyin: 'Wǒ zài jiā kànshū.',
    tip: 'В китайском место действия (在家 — дома) всегда ставится ДО глагола (看书 — читать)!',
  },
  {
    id: 2,
    hsk: 1,
    ru: 'Как тебя зовут?',
    tiles: [
      { zh: '你', pinyin: 'nǐ' },
      { zh: '叫', pinyin: 'jiào' },
      { zh: '什么', pinyin: 'shénme' },
      { zh: '名字', pinyin: 'míngzi' },
    ],
    zh: '你叫什么名字？',
    pinyin: 'Nǐ jiào shénme míngzi?',
    tip: 'Вопросительное слово 什么 стоит ровно на том месте, куда встанет ответ.',
  },
  {
    id: 3,
    hsk: 1,
    ru: 'Я очень люблю пить чай.',
    tiles: [
      { zh: '我', pinyin: 'wǒ' },
      { zh: '很', pinyin: 'hěn' },
      { zh: '喜欢', pinyin: 'xǐhuan' },
      { zh: '喝茶', pinyin: 'hē chá' },
    ],
    zh: '我很喜欢喝茶。',
    pinyin: 'Wǒ hěn xǐhuan hē chá.',
    tip: 'Наречие степени 很 ставится перед глаголом чувства 喜欢.',
  },
  {
    id: 4,
    hsk: 1,
    ru: 'Сегодня отличная погода.',
    tiles: [
      { zh: '今天', pinyin: 'jīntiān' },
      { zh: '天气', pinyin: 'tiānqì' },
      { zh: '很', pinyin: 'hěn' },
      { zh: '好', pinyin: 'hǎo' },
    ],
    zh: '今天天气很好。',
    pinyin: 'Jīntiān tiānqì hěn hǎo.',
    tip: 'Перед прилагательным 好 не нужен глагол 是 — вместо него ставят связку 很.',
  },
  {
    id: 5,
    hsk: 1,
    ru: 'Завтра мы пойдём в кино.',
    tiles: [
      { zh: '明天', pinyin: 'míngtiān' },
      { zh: '我们', pinyin: 'wǒmen' },
      { zh: '去', pinyin: 'qù' },
      { zh: '看电影', pinyin: 'kàn diànyǐng' },
    ],
    zh: '明天我们去看电影。',
    pinyin: 'Míngtiān wǒmen qù kàn diànyǐng.',
    tip: 'Время (明天) ставится в самом начале фразы или сразу после подлежащего.',
  },
  {
    id: 6,
    hsk: 1,
    ru: 'Сколько это стоит?',
    tiles: [
      { zh: '这个', pinyin: 'zhège' },
      { zh: '多少', pinyin: 'duōshao' },
      { zh: '钱', pinyin: 'qián' },
    ],
    zh: '这个多少钱？',
    pinyin: 'Zhège duōshao qián?',
    tip: 'Прямой порядок: «это + сколько + денег». Глагол «стоит» в китайском не нужен!',
  },
  {
    id: 7,
    hsk: 1,
    ru: 'Она моя хорошая подруга.',
    tiles: [
      { zh: '她', pinyin: 'tā' },
      { zh: '是', pinyin: 'shì' },
      { zh: '我的', pinyin: 'wǒ de' },
      { zh: '好朋友', pinyin: 'hǎo péngyou' },
    ],
    zh: '她是我的好朋友。',
    pinyin: 'Tā shì wǒ de hǎo péngyou.',
    tip: 'Здесь соединяются два существительных («она» и «подруга»), поэтому нужен глагол-связка 是.',
  },
  {
    id: 8,
    hsk: 1,
    ru: 'Ты умеешь писать этот иероглиф?',
    tiles: [
      { zh: '你', pinyin: 'nǐ' },
      { zh: '会', pinyin: 'huì' },
      { zh: '写', pinyin: 'xiě' },
      { zh: '这个字', pinyin: 'zhège zì' },
      { zh: '吗', pinyin: 'ma' },
    ],
    zh: '你会写这个字吗？',
    pinyin: 'Nǐ huì xiě zhège zì ma?',
    tip: 'Вопросительная частица 吗 всегда ставится в самом конце предложения.',
  },
  {
    id: 9,
    hsk: 1,
    ru: 'Я хочу купить два яблока.',
    tiles: [
      { zh: '我', pinyin: 'wǒ' },
      { zh: '想', pinyin: 'xiǎng' },
      { zh: '买', pinyin: 'mǎi' },
      { zh: '两个', pinyin: 'liǎng gè' },
      { zh: '苹果', pinyin: 'píngguǒ' },
    ],
    zh: '我想买两个苹果。',
    pinyin: 'Wǒ xiǎng mǎi liǎng gè píngguǒ.',
    tip: 'Для количества «два предмета» со счётным словом 个 всегда говорят 两 (liǎng), а не 二.',
  },
  {
    id: 10,
    hsk: 1,
    ru: 'Кошка на столе.',
    tiles: [
      { zh: '猫', pinyin: 'māo' },
      { zh: '在', pinyin: 'zài' },
      { zh: '桌子', pinyin: 'zhuōzi' },
      { zh: '上', pinyin: 'shàng' },
    ],
    zh: '猫在桌子上。',
    pinyin: 'Māo zài zhuōzi shàng.',
    tip: 'Послелог 上 («на») ставится ПОСЛЕ существительного: 桌子上 = «на столе».',
  },

  // HSK 2
  {
    id: 11,
    hsk: 2,
    ru: 'Сегодня намного теплее, чем вчера.',
    tiles: [
      { zh: '今天', pinyin: 'jīntiān' },
      { zh: '比', pinyin: 'bǐ' },
      { zh: '昨天', pinyin: 'zuótiān' },
      { zh: '暖和', pinyin: 'nuǎnhuo' },
      { zh: '多了', pinyin: 'duō le' },
    ],
    zh: '今天比昨天暖和多了。',
    pinyin: 'Jīntiān bǐ zuótiān nuǎnhuo duō le.',
    tip: 'Формула сравнения: A + 比 + B + прилагательное (+ 多了 «намного»).',
  },
  {
    id: 12,
    hsk: 2,
    ru: 'Станция метро очень близко к моему дому.',
    tiles: [
      { zh: '地铁站', pinyin: 'dìtiězhàn' },
      { zh: '离', pinyin: 'lí' },
      { zh: '我家', pinyin: 'wǒ jiā' },
      { zh: '很近', pinyin: 'hěn jìn' },
    ],
    zh: '地铁站离我家很近。',
    pinyin: 'Dìtiězhàn lí wǒ jiā hěn jìn.',
    tip: 'Расстояние между точками строится через 离: A + 离 + B + 很近/很远.',
  },
  {
    id: 13,
    hsk: 2,
    ru: 'Я каждый день езжу на работу на метро.',
    tiles: [
      { zh: '我', pinyin: 'wǒ' },
      { zh: '每天', pinyin: 'měitiān' },
      { zh: '坐地铁', pinyin: 'zuò dìtiě' },
      { zh: '上班', pinyin: 'shàngbān' },
    ],
    zh: '我每天坐地铁上班。',
    pinyin: 'Wǒ měitiān zuò dìtiě shàngbān.',
    tip: 'Способ передвижения (坐地铁) ставится ПЕРЕД целью поездки (上班).',
  },
  {
    id: 14,
    hsk: 2,
    ru: 'Я уже поужинала.',
    tiles: [
      { zh: '我', pinyin: 'wǒ' },
      { zh: '已经', pinyin: 'yǐjīng' },
      { zh: '吃过', pinyin: 'chīguò' },
      { zh: '晚饭', pinyin: 'wǎnfàn' },
      { zh: '了', pinyin: 'le' },
    ],
    zh: '我已经吃过晚饭了。',
    pinyin: 'Wǒ yǐjīng chīguò wǎnfàn le.',
    tip: '已经 («уже») любит идти в паре с частицей 了 в конце предложения.',
  },
  {
    id: 15,
    hsk: 2,
    ru: 'В выходные пойдём вместе в парк!',
    tiles: [
      { zh: '周末', pinyin: 'zhōumò' },
      { zh: '我们', pinyin: 'wǒmen' },
      { zh: '一起', pinyin: 'yìqǐ' },
      { zh: '去公园', pinyin: 'qù gōngyuán' },
      { zh: '吧', pinyin: 'ba' },
    ],
    zh: '周末我们一起去公园吧！',
    pinyin: 'Zhōumò wǒmen yìqǐ qù gōngyuán ba!',
    tip: 'Частица 吧 в конце делает фразу мягким предложением: «давай...».',
  },
  {
    id: 16,
    hsk: 2,
    ru: 'Это моя самая любимая песня.',
    tiles: [
      { zh: '这是', pinyin: 'zhè shì' },
      { zh: '我', pinyin: 'wǒ' },
      { zh: '最喜欢', pinyin: 'zuì xǐhuan' },
      { zh: '的', pinyin: 'de' },
      { zh: '歌', pinyin: 'gē' },
    ],
    zh: '这是我最喜欢的歌。',
    pinyin: 'Zhè shì wǒ zuì xǐhuan de gē.',
    tip: 'Всё определение (我最喜欢的 — «мною самая любимая») стоит ДО существительного 歌.',
  },

  // HSK 3
  {
    id: 17,
    hsk: 3,
    ru: 'Твой китайский становится всё лучше и лучше!',
    tiles: [
      { zh: '你的', pinyin: 'nǐ de' },
      { zh: '中文', pinyin: 'Zhōngwén' },
      { zh: '越来越', pinyin: 'yuèláiyuè' },
      { zh: '好了', pinyin: 'hǎo le' },
    ],
    zh: '你的中文越来越好了！',
    pinyin: 'Nǐ de Zhōngwén yuèláiyuè hǎo le!',
    tip: '越来越 + прилагательное + 了 показывает постепенное изменение состояния.',
  },
  {
    id: 18,
    hsk: 3,
    ru: 'Хотя иероглифы немного сложные, они очень интересные.',
    tiles: [
      { zh: '虽然', pinyin: 'suīrán' },
      { zh: '汉字', pinyin: 'Hànzì' },
      { zh: '有点难', pinyin: 'yǒudiǎn nán' },
      { zh: '但是', pinyin: 'dànshì' },
      { zh: '很有趣', pinyin: 'hěn yǒuqù' },
    ],
    zh: '虽然汉字有点难，但是很有趣。',
    pinyin: 'Suīrán Hànzì yǒudiǎn nán, dànshì hěn yǒuqù.',
    tip: 'Союзы 虽然 («хотя») и 但是 («но») в китайском всегда работают парой!',
  },
  {
    id: 19,
    hsk: 3,
    ru: 'Если у тебя есть время, пойдём пить чай.',
    tiles: [
      { zh: '如果', pinyin: 'rúguǒ' },
      { zh: '你有空', pinyin: 'nǐ yǒukòng' },
      { zh: '我们', pinyin: 'wǒmen' },
      { zh: '去喝茶', pinyin: 'qù hē chá' },
      { zh: '吧', pinyin: 'ba' },
    ],
    zh: '如果你有空，我们去喝茶吧。',
    pinyin: 'Rúguǒ nǐ yǒukòng, wǒmen qù hē chá ba.',
    tip: 'Условие с 如果 всегда идёт в первой части предложения, а предложение/результат — во второй.',
  },
  {
    id: 20,
    hsk: 3,
    ru: 'Не переживай, всё будет хорошо.',
    tiles: [
      { zh: '别担心', pinyin: 'bié dānxīn' },
      { zh: '一切', pinyin: 'yíqiè' },
      { zh: '都会', pinyin: 'dōu huì' },
      { zh: '好的', pinyin: 'hǎo de' },
    ],
    zh: '别担心，一切都会好的。',
    pinyin: 'Bié dānxīn, yíqiè dōu huì hǎo de.',
    tip: 'После 一切 («всё») в китайском почти всегда ставят обобщающее 都 (dōu).',
  },
];

const { speak } = useSpeech();

const selectedHsk = ref<'all' | 1 | 2 | 3>('all');
const showPinyin = ref(true);
const puzzleIndex = ref(0);
const placedIndices = ref<number[]>([]);
const checked = ref<'idle' | 'correct' | 'wrong'>('idle');
const score = ref({ correct: 0, total: 0 });

const filteredPuzzles = computed(() =>
  selectedHsk.value === 'all'
    ? PUZZLES
    : PUZZLES.filter((p) => p.hsk === selectedHsk.value)
);

const currentPuzzle = computed(
  () => filteredPuzzles.value[puzzleIndex.value % filteredPuzzles.value.length] ?? PUZZLES[0]!
);

const shuffledOrder = ref<number[]>([]);

function shuffleForCurrent() {
  const n = currentPuzzle.value.tiles.length;
  const order = Array.from({ length: n }, (_, i) => i);
  // Fisher-Yates ensuring it isn't identical to solved order when n > 1
  for (let attempt = 0; attempt < 6; attempt++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    if (n <= 1 || order.some((v, idx) => v !== idx)) break;
  }
  shuffledOrder.value = order;
  placedIndices.value = [];
  checked.value = 'idle';
}

shuffleForCurrent();

function setHsk(lvl: 'all' | 1 | 2 | 3) {
  selectedHsk.value = lvl;
  puzzleIndex.value = 0;
  shuffleForCurrent();
}

function addTile(tileIdx: number) {
  if (checked.value === 'correct') return;
  if (placedIndices.value.includes(tileIdx)) return;
  placedIndices.value.push(tileIdx);
  checked.value = 'idle';
}

function removeTile(pos: number) {
  if (checked.value === 'correct') return;
  placedIndices.value.splice(pos, 1);
  checked.value = 'idle';
}

function checkAnswer() {
  const expected = currentPuzzle.value.tiles.map((t) => t.zh).join('');
  const actual = placedIndices.value.map((i) => currentPuzzle.value.tiles[i]!.zh).join('');
  const isOk = expected === actual;
  checked.value = isOk ? 'correct' : 'wrong';
  score.value.total += 1;
  if (isOk) {
    score.value.correct += 1;
    speak(currentPuzzle.value.zh, 'normal');
  }
}

function nextPuzzle() {
  puzzleIndex.value = (puzzleIndex.value + 1) % filteredPuzzles.value.length;
  shuffleForCurrent();
}
</script>

<template>
  <div class="space-y-5">
    <!-- Filter bar -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="chip-row">
        <button
          v-for="lvl in [
            { id: 'all' as const, label: 'Все' },
            { id: 1 as const, label: 'HSK 1' },
            { id: 2 as const, label: 'HSK 2' },
            { id: 3 as const, label: 'HSK 3' },
          ]"
          :key="String(lvl.id)"
          type="button"
          class="chip"
          :class="selectedHsk === lvl.id ? 'is-active' : ''"
          @click="setHsk(lvl.id)"
        >
          {{ lvl.label }}
        </button>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          class="chip inline-flex items-center gap-1.5"
          :class="showPinyin ? 'is-active' : ''"
          @click="showPinyin = !showPinyin"
        >
          <Eye v-if="showPinyin" class="w-3.5 h-3.5" :stroke-width="1.65" />
          <EyeOff v-else class="w-3.5 h-3.5" :stroke-width="1.65" />
          Пиньинь
        </button>
        <span class="font-mono-num text-[13px] text-[var(--text-muted)]">
          {{ (puzzleIndex % filteredPuzzles.length) + 1 }} / {{ filteredPuzzles.length }}
        </span>
      </div>
    </div>

    <!-- Puzzle Surface -->
    <section class="surface p-6 sm:p-7 space-y-6">
      <div class="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
        <span class="font-mono-num font-medium text-[var(--text-secondary)]">
          HSK {{ currentPuzzle.hsk }}
        </span>
        <span v-if="score.total > 0" class="font-mono-num">
          Верно: {{ score.correct }} / {{ score.total }}
        </span>
      </div>

      <div class="space-y-1">
        <p class="text-[13px] text-[var(--text-muted)]">Собери фразу на китайском</p>
        <h2 class="text-[20px] sm:text-[22px] font-semibold leading-snug">{{ currentPuzzle.ru }}</h2>
      </div>

      <!-- Assembled Answer Strip -->
      <div
        class="min-h-[76px] rounded-[var(--r-md)] border border-dashed p-3.5 flex flex-wrap items-center gap-2 transition-colors"
        :class="
          checked === 'correct'
            ? 'border-[var(--sage)] bg-[var(--sage-soft)]/50'
            : checked === 'wrong'
              ? 'border-[var(--tone-1)] bg-[var(--accent-soft)]/45'
              : 'border-[var(--border-strong)] bg-[var(--bg-page)]'
        "
      >
        <span
          v-if="placedIndices.length === 0"
          class="text-[14px] text-[var(--text-muted)] mx-auto select-none"
        >
          Нажимай на слова ниже по порядку
        </span>

        <button
          v-for="(tileIdx, pos) in placedIndices"
          :key="`placed-${pos}-${tileIdx}`"
          type="button"
          class="px-3.5 py-2 rounded-[var(--r-btn)] bg-[var(--bg-surface)] border border-[var(--accent)] text-center transition-transform active:scale-[0.98] cursor-pointer"
          @click="removeTile(pos)"
        >
          <div class="font-hanzi text-[19px] leading-tight text-[var(--text-primary)]">
            {{ currentPuzzle.tiles[tileIdx]!.zh }}
          </div>
          <div v-if="showPinyin" class="text-[13px] font-medium">
            <ToneText :pinyin="currentPuzzle.tiles[tileIdx]!.pinyin" />
          </div>
        </button>
      </div>

      <!-- Shuffled Word Bank -->
      <div class="flex flex-wrap gap-2 justify-center">
        <button
          v-for="tileIdx in shuffledOrder"
          :key="`bank-${tileIdx}`"
          type="button"
          :disabled="placedIndices.includes(tileIdx)"
          class="px-3.5 py-2 rounded-[var(--r-btn)] border transition-colors text-center"
          :class="
            placedIndices.includes(tileIdx)
              ? 'bg-[var(--bg-page)] border-dashed border-[var(--border-subtle)] opacity-30 cursor-default'
              : 'bg-[var(--bg-surface)] border-[var(--border-strong)] hover:border-[var(--text-primary)] active:scale-[0.98] cursor-pointer'
          "
          @click="addTile(tileIdx)"
        >
          <div class="font-hanzi text-[19px] leading-tight text-[var(--text-primary)]">
            {{ currentPuzzle.tiles[tileIdx]!.zh }}
          </div>
          <div v-if="showPinyin" class="text-[13px] font-medium">
            <ToneText :pinyin="currentPuzzle.tiles[tileIdx]!.pinyin" />
          </div>
        </button>
      </div>

      <!-- Feedback (editorial left rule, no nested card box) -->
      <div
        v-if="checked === 'correct'"
        class="border-l-2 border-[var(--sage)] pl-4 py-1 space-y-1.5"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="text-[15px] font-semibold text-[var(--sage)] flex items-center gap-1.5">
            <CheckCircle2 class="w-4 h-4" :stroke-width="1.8" />
            Верно · {{ currentPuzzle.zh }}
          </span>
          <div class="flex gap-1">
            <AudioButton :text="currentPuzzle.zh" compact />
            <AudioButton :text="currentPuzzle.zh" rate="slow" compact />
          </div>
        </div>
        <p class="text-[14px] font-medium"><ToneText :pinyin="currentPuzzle.pinyin" /></p>
        <p class="text-[14px] text-[var(--text-secondary)] flex items-start gap-1.5 pt-0.5">
          <Lightbulb class="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" :stroke-width="1.65" />
          <span>{{ currentPuzzle.tip }}</span>
        </p>
      </div>

      <div
        v-else-if="checked === 'wrong'"
        class="border-l-2 border-[var(--tone-1)] pl-4 py-1 space-y-1 text-[14px]"
      >
        <p class="font-semibold text-[var(--tone-1)] flex items-center gap-1.5">
          <XCircle class="w-4 h-4" :stroke-width="1.8" />
          Порядок слов чуть другой — попробуй переставить
        </p>
        <p class="text-[var(--text-secondary)]">
          Подсказка: {{ currentPuzzle.tip }}
        </p>
      </div>

      <!-- Actions -->
      <div class="flex items-center justify-between gap-2 pt-4 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-10 px-3.5 text-[13px]"
          @click="
            () => {
              placedIndices = [];
              checked = 'idle';
            }
          "
        >
          <RotateCcw class="w-3.5 h-3.5" :stroke-width="1.65" />
          Сбросить
        </button>

        <button
          v-if="checked === 'correct'"
          type="button"
          class="cozy-btn cozy-btn-primary h-10 px-5 text-[14px]"
          @click="nextPuzzle"
        >
          Следующая фраза
          <ArrowRight class="w-4 h-4" :stroke-width="1.65" />
        </button>

        <button
          v-else
          type="button"
          :disabled="placedIndices.length !== currentPuzzle.tiles.length"
          class="cozy-btn cozy-btn-primary h-10 px-5 text-[14px] disabled:opacity-45"
          @click="checkAnswer"
        >
          Проверить
        </button>
      </div>
    </section>
  </div>
</template>
