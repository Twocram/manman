<script setup lang="ts">
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';

interface TwinChar {
  zh: string;
  pinyin: string;
  ru: string;
}

interface LookalikeGroup {
  id: string;
  items: TwinChar[];
  tip: string;
}

const GROUPS: LookalikeGroup[] = [
  {
    id: 'ren-ru-ba',
    items: [
      { zh: '人', pinyin: 'rén', ru: 'человек' },
      { zh: '入', pinyin: 'rù', ru: 'входить' },
      { zh: '八', pinyin: 'bā', ru: 'восемь' },
    ],
    tip: 'У 人 (человек) левая черта выше, у 入 (вход) правая черта выше, а у 八 (восемь) черты сверху не соприкасаются.',
  },
  {
    id: 'da-tai-tian',
    items: [
      { zh: '大', pinyin: 'dà', ru: 'большой' },
      { zh: '太', pinyin: 'tài', ru: 'слишком' },
      { zh: '天', pinyin: 'tiān', ru: 'небо, день' },
    ],
    tip: '大 — человек с раскинутыми руками; добавь точку внизу → 太 («слишком»); добавь «небо» над головой → 天.',
  },
  {
    id: 'mai-mai',
    items: [
      { zh: '买', pinyin: 'mǎi', ru: 'покупать (3-й тон)' },
      { zh: '卖', pinyin: 'mài', ru: 'продавать (4-й тон)' },
    ],
    tip: 'У 卖 («продавать») сверху крестик 十 — представь, что продавец выставил товар на прилавок.',
  },
  {
    id: 'yi-ji',
    items: [
      { zh: '已', pinyin: 'yǐ', ru: 'уже (已经)' },
      { zh: '己', pinyin: 'jǐ', ru: 'сам (自己)' },
    ],
    tip: 'У 己 («сам») левый крючок полностью открыт (не доходит до середины), а у 已 («уже») закрыт наполовину.',
  },
  {
    id: 'ri-mu-bai-bai',
    items: [
      { zh: '日', pinyin: 'rì', ru: 'солнце, день' },
      { zh: '目', pinyin: 'mù', ru: 'глаз' },
      { zh: '白', pinyin: 'bái', ru: 'белый' },
      { zh: '百', pinyin: 'bǎi', ru: 'сто (100)' },
    ],
    tip: 'У 日 одна черта внутри, у 目 две («реснички»), у 白 сверху лучик, а у 百 поверх 白 лежит «единица» 一.',
  },
  {
    id: 'tu-shi',
    items: [
      { zh: '土', pinyin: 'tǔ', ru: 'земля' },
      { zh: '士', pinyin: 'shì', ru: 'учёный, воин' },
    ],
    tip: 'У 土 («земля») нижняя черта шире (земля — прочная опора); у 士 («воин») шире верхняя черта (широкие плечи).',
  },
  {
    id: 'mu-ben-he',
    items: [
      { zh: '木', pinyin: 'mù', ru: 'дерево' },
      { zh: '本', pinyin: 'běn', ru: 'корень; книга' },
      { zh: '禾', pinyin: 'hé', ru: 'колос, злак' },
    ],
    tip: '木 — дерево; черта у корня делает 本 («корень / книга»); наклонный колосок сверху делает 禾.',
  },
  {
    id: 'wu-niu',
    items: [
      { zh: '午', pinyin: 'wǔ', ru: 'полдень' },
      { zh: '牛', pinyin: 'niú', ru: 'корова, бык' },
    ],
    tip: 'У 牛 («корова») вертикальная черта протыкает верх, словно рог; у 午 («полдень») она не выходит наверх.',
  },
  {
    id: 'wang-yu-zhu',
    items: [
      { zh: '王', pinyin: 'wáng', ru: 'король; фамилия Ван' },
      { zh: '玉', pinyin: 'yù', ru: 'нефрит' },
      { zh: '主', pinyin: 'zhǔ', ru: 'хозяин, главный' },
    ],
    tip: 'В центре 王; точка на боку — драгоценный камень 玉 («нефрит»); точка-корона сверху — 主 («хозяин»).',
  },
  {
    id: 'qing-family',
    items: [
      { zh: '请', pinyin: 'qǐng', ru: 'пожалуйста' },
      { zh: '晴', pinyin: 'qíng', ru: 'ясный (о погоде)' },
      { zh: '睛', pinyin: 'jīng', ru: 'глазное яблоко (眼睛)' },
      { zh: '清', pinyin: 'qīng', ru: 'чистый, прозрачный' },
    ],
    tip: 'Правая часть 青 даёт похожее звучание, а ключ слева меняет смысл: 讠 речь → 请, 日 солнце → 晴, 目 глаз → 睛, 氵 вода → 清.',
  },
  {
    id: 'he-ke',
    items: [
      { zh: '喝', pinyin: 'hē', ru: 'пить' },
      { zh: '渴', pinyin: 'kě', ru: 'хотеть пить, жажда' },
    ],
    tip: 'Пьём ртом (口 → 喝), а при жажде мечтаем о воде (氵 → 渴)!',
  },
  {
    id: 'hua-huo',
    items: [
      { zh: '话', pinyin: 'huà', ru: 'речь, слова' },
      { zh: '活', pinyin: 'huó', ru: 'жить, живой (生活)' },
    ],
    tip: 'Правая часть 舌 («язык») одинаковая: с речью 讠 — слова 话, с водой 氵 — жизнь 活.',
  },
  {
    id: 'zhao-wo',
    items: [
      { zh: '找', pinyin: 'zhǎo', ru: 'искать' },
      { zh: '我', pinyin: 'wǒ', ru: 'я' },
    ],
    tip: 'У 找 («искать») слева ключ «рука» 扌 — ищем руками! У 我 левая часть сложнее и без 扌.',
  },
  {
    id: 'wen-jian',
    items: [
      { zh: '问', pinyin: 'wèn', ru: 'спрашивать' },
      { zh: '间', pinyin: 'jiān', ru: 'комната; промежуток' },
    ],
    tip: 'Внутри двери 门: если рот 口 — спрашиваем (问); если солнце 日 — свет в комнате (间).',
  },
  {
    id: 'leng-bing',
    items: [
      { zh: '冷', pinyin: 'lěng', ru: 'холодный' },
      { zh: '冰', pinyin: 'bīng', ru: 'лёд' },
    ],
    tip: 'Оба начинаются с двух ледышек 冫: 冰 — это «лёд + вода 水», а 冷 — «лёд + 令».',
  },
  {
    id: 'dao-li',
    items: [
      { zh: '刀', pinyin: 'dāo', ru: 'нож' },
      { zh: '力', pinyin: 'lì', ru: 'сила' },
    ],
    tip: 'У 力 («сила») откидная черта пробивает верхнюю линию насквозь, а у 刀 («нож») остаётся под крышкой.',
  },
];

const { speak } = useSpeech();

const viewMode = ref<'guide' | 'quiz'>('guide');

// Quiz state: pick a random group and ask to spot one specific character among its twins
const quizGroupIdx = ref(0);
const quizTargetIdx = ref(0);
const quizPicked = ref<string | null>(null);
const quizScore = ref({ correct: 0, total: 0 });

const quizGroup = computed(() => GROUPS[quizGroupIdx.value]!);
const quizTarget = computed(() => quizGroup.value.items[quizTargetIdx.value]!);

function nextQuiz() {
  quizPicked.value = null;
  let nextG = Math.floor(Math.random() * GROUPS.length);
  if (GROUPS.length > 1 && nextG === quizGroupIdx.value) {
    nextG = (nextG + 1) % GROUPS.length;
  }
  quizGroupIdx.value = nextG;
  quizTargetIdx.value = Math.floor(Math.random() * GROUPS[nextG]!.items.length);
}

function startQuiz() {
  viewMode.value = 'quiz';
  quizScore.value = { correct: 0, total: 0 };
  nextQuiz();
}

function answerQuiz(char: string) {
  if (quizPicked.value !== null) return;
  quizPicked.value = char;
  quizScore.value.total += 1;
  if (char === quizTarget.value.zh) {
    quizScore.value.correct += 1;
  }
  speak(quizTarget.value.zh, 'normal');
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-[14px] text-[var(--text-secondary)] max-w-2xl">
        Пары иероглифов, которые чаще всего путают на старте — с наглядным разбором отличий.
      </p>

      <div class="chip-row">
        <button
          type="button"
          class="chip"
          :class="viewMode === 'guide' ? 'is-active' : ''"
          @click="viewMode = 'guide'"
        >
          Справочник ({{ GROUPS.length }})
        </button>
        <button
          type="button"
          class="chip"
          :class="viewMode === 'quiz' ? 'is-active' : ''"
          @click="startQuiz"
        >
          Квиз: найди отличие
        </button>
      </div>
    </div>

    <!-- GUIDE MODE: 2-col porcelain comparison cards -->
    <div v-if="viewMode === 'guide'" class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <article
        v-for="g in GROUPS"
        :key="g.id"
        class="surface p-5 sm:p-6 flex flex-col justify-between gap-4"
      >
        <div
          class="grid gap-2.5"
          :class="
            g.items.length === 2
              ? 'grid-cols-2'
              : g.items.length === 3
                ? 'grid-cols-3'
                : 'grid-cols-2 sm:grid-cols-4'
          "
        >
          <button
            v-for="item in g.items"
            :key="item.zh"
            type="button"
            class="p-3 rounded-[var(--r-md)] bg-[var(--bg-page)] border border-[var(--border-subtle)] hover:border-[var(--accent)] transition-colors text-center cursor-pointer space-y-1"
            @click="speak(item.zh, 'normal')"
          >
            <div class="font-hanzi-serif text-[36px] leading-none text-[var(--text-primary)]">
              {{ item.zh }}
            </div>
            <div class="text-[13px] font-medium">
              <ToneText :pinyin="item.pinyin" />
            </div>
            <div class="text-[12px] text-[var(--text-secondary)] leading-snug">
              {{ item.ru }}
            </div>
          </button>
        </div>

        <p class="text-[13px] text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-subtle)] pt-3">
          {{ g.tip }}
        </p>
      </article>
    </div>

    <!-- QUIZ MODE -->
    <section v-else class="max-w-[680px] mx-auto surface p-6 sm:p-8 space-y-6">
      <div class="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
        <span>Найди нужный иероглиф среди близнецов</span>
        <span v-if="quizScore.total > 0" class="font-mono-num">
          Верно: <strong class="text-[var(--text-primary)]">{{ quizScore.correct }}/{{ quizScore.total }}</strong>
        </span>
      </div>

      <div class="text-center space-y-2 py-2">
        <p class="text-[13px] text-[var(--text-muted)]">Выбери иероглиф со значением:</p>
        <h2 class="font-display font-semibold text-[32px] leading-tight text-[var(--text-primary)]">
          {{ quizTarget.ru }}
        </h2>
        <div class="flex items-center justify-center gap-2 pt-1">
          <span class="text-[16px] font-medium">
            <ToneText :pinyin="quizTarget.pinyin" />
          </span>
          <AudioButton :text="quizTarget.zh" compact />
        </div>
      </div>

      <div
        class="grid gap-3"
        :class="
          quizGroup.items.length === 2
            ? 'grid-cols-2'
            : quizGroup.items.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4'
        "
      >
        <button
          v-for="opt in quizGroup.items"
          :key="opt.zh"
          type="button"
          :disabled="quizPicked !== null"
          class="cozy-btn flex-col py-5 px-3 rounded-[var(--r-md)] border transition-colors"
          :class="
            quizPicked === null
              ? 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--accent)]'
              : opt.zh === quizTarget.zh
                ? 'bg-[var(--sage-soft)] border-[var(--sage)]'
                : quizPicked === opt.zh
                  ? 'bg-[var(--seal-soft)] border-[var(--tone-1)]'
                  : 'bg-[var(--bg-page)] border-[var(--border-subtle)] opacity-45'
          "
          @click="answerQuiz(opt.zh)"
        >
          <span class="font-hanzi-serif text-[46px] leading-none text-[var(--text-primary)]">
            {{ opt.zh }}
          </span>
          <span v-if="quizPicked !== null" class="text-[12px] text-[var(--text-secondary)] mt-2">
            {{ opt.ru }}
          </span>
        </button>
      </div>

      <div
        v-if="quizPicked !== null"
        class="border-l-2 pl-4 py-1 space-y-1.5"
        :class="quizPicked === quizTarget.zh ? 'border-[var(--sage)]' : 'border-[var(--tone-1)]'"
      >
        <p
          class="text-[15px] font-semibold flex items-center gap-1.5"
          :class="quizPicked === quizTarget.zh ? 'text-[var(--sage)]' : 'text-[var(--tone-1)]'"
        >
          <CheckCircle2 v-if="quizPicked === quizTarget.zh" class="w-4 h-4" :stroke-width="1.8" />
          <XCircle v-else class="w-4 h-4" :stroke-width="1.8" />
          <span>{{ quizPicked === quizTarget.zh ? 'Верно!' : `Нужный знак — ${quizTarget.zh}` }}</span>
        </p>
        <p class="text-[14px] text-[var(--text-secondary)] leading-relaxed">
          {{ quizGroup.tip }}
        </p>
      </div>

      <div class="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-10 px-3.5 text-[13px]"
          @click="startQuiz"
        >
          <RotateCcw class="w-3.5 h-3.5" :stroke-width="1.65" />
          Сбросить счёт
        </button>

        <button
          v-if="quizPicked !== null"
          type="button"
          class="cozy-btn cozy-btn-primary h-10 px-5 text-[14px]"
          @click="nextQuiz"
        >
          Следующая пара
          <ArrowRight class="w-4 h-4" :stroke-width="1.65" />
        </button>
      </div>
    </section>
  </div>
</template>
