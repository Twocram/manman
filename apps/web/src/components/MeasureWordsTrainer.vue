<script setup lang="ts">
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import AudioButton from '@/components/AudioButton.vue';
import ToneText from '@/components/ToneText.vue';
import { useSpeech } from '@/composables/useSpeech';

interface ClassifierRef {
  zh: string;
  pinyin: string;
  use: string;
  example: string;
}

interface ClassifierQuestion {
  numZh: string;
  nounZh: string;
  nounPinyin: string;
  ru: string;
  answer: string;
  options: string[];
  fullZh: string;
  fullPinyin: string;
  tip: string;
}

const CLASSIFIERS: ClassifierRef[] = [
  { zh: '个', pinyin: 'gè', use: 'универсальное (люди, яблоки, идеи)', example: '一个苹果' },
  { zh: '杯', pinyin: 'bēi', use: 'чашки и стаканы напитков', example: '一杯茶' },
  { zh: '本', pinyin: 'běn', use: 'книги, тетради, словари', example: '一本书' },
  { zh: '只', pinyin: 'zhī', use: 'кошки, птицы, небольшие животные', example: '一只猫' },
  { zh: '张', pinyin: 'zhāng', use: 'плоские предметы: столы, билеты, фото', example: '一张桌子' },
  { zh: '条', pinyin: 'tiáo', use: 'длинные и узкие: улицы, рыбы, юбки', example: '一条路' },
  { zh: '件', pinyin: 'jiàn', use: 'одежда (верх), дела, события', example: '一件衣服' },
  { zh: '辆', pinyin: 'liàng', use: 'колёсный транспорт: авто, велосипед', example: '一辆车' },
  { zh: '双', pinyin: 'shuāng', use: 'парные предметы: обувь, палочки', example: '一双鞋' },
  { zh: '家', pinyin: 'jiā', use: 'заведения: кафе, магазины, рестораны', example: '一家店' },
];

const QUESTIONS: ClassifierQuestion[] = [
  { numZh: '一', nounZh: '咖啡', nounPinyin: 'kāfēi', ru: 'одна чашка кофе', answer: '杯', options: ['杯', '个', '本', '张'], fullZh: '一杯咖啡', fullPinyin: 'yì bēi kāfēi', tip: 'Для всех напитков в чашке или стакане (чай, кофе, вода, молоко) используют 杯 (bēi).' },
  { numZh: '两', nounZh: '中文书', nounPinyin: 'Zhōngwén shū', ru: 'две книги по китайскому', answer: '本', options: ['本', '张', '个', '件'], fullZh: '两本中文书', fullPinyin: 'liǎng běn Zhōngwén shū', tip: 'Книги, тетради и словари в переплёте всегда считаются через 本 (běn).' },
  { numZh: '一', nounZh: '小猫', nounPinyin: 'xiǎomāo', ru: 'один котёнок', answer: '只', options: ['只', '条', '个', '件'], fullZh: '一只小猫', fullPinyin: 'yì zhī xiǎomāo', tip: 'Для кошек, птиц и многих животных используют 只 (zhī).' },
  { numZh: '一', nounZh: '桌子', nounPinyin: 'zhuōzi', ru: 'один стол', answer: '张', options: ['张', '本', '把', '条'], fullZh: '一张桌子', fullPinyin: 'yì zhāng zhuōzi', tip: 'У стола ровная плоская поверхность — поэтому счётное слово 张 (zhāng).' },
  { numZh: '一', nounZh: '衣服', nounPinyin: 'yīfu', ru: 'одна вещь (одежда)', answer: '件', options: ['件', '条', '双', '个'], fullZh: '一件衣服', fullPinyin: 'yí jiàn yīfu', tip: 'Для свитеров, пальто и одежды в целом используют 件 (jiàn).' },
  { numZh: '一', nounZh: '电影票', nounPinyin: 'diànyǐngpiào', ru: 'один билет в кино', answer: '张', options: ['张', '本', '块', '件'], fullZh: '一张电影票', fullPinyin: 'yì zhāng diànyǐngpiào', tip: 'Билеты, фотографии, карты и листы бумаги — плоские, поэтому 张 (zhāng).' },
  { numZh: '一', nounZh: '安静的路', nounPinyin: 'ānjìng de lù', ru: 'одна тихая улица', answer: '条', options: ['条', '张', '辆', '家'], fullZh: '一条安静的路', fullPinyin: 'yì tiáo ānjìng de lù', tip: 'Улица длинная и вытянутая — всё длинное и гибкое считается через 条 (tiáo).' },
  { numZh: '一', nounZh: '自行车', nounPinyin: 'zìxíngchē', ru: 'один велосипед', answer: '辆', options: ['辆', '条', '个', '家'], fullZh: '一辆自行车', fullPinyin: 'yí liàng zìxíngchē', tip: 'Ключ 车 внутри 辆 подсказывает: это счётное слово для колёсного транспорта!' },
  { numZh: '一', nounZh: '鞋', nounPinyin: 'xié', ru: 'одна пара обуви', answer: '双', options: ['双', '件', '只', '条'], fullZh: '一双鞋', fullPinyin: 'yì shuāng xié', tip: 'Обувь, носки, перчатки и палочки для еды идут парой — 双 (shuāng).' },
  { numZh: '一', nounZh: '咖啡馆', nounPinyin: 'kāfēiguǎn', ru: 'одна кофейня', answer: '家', options: ['家', '个', '张', '辆'], fullZh: '一家咖啡馆', fullPinyin: 'yì jiā kāfēiguǎn', tip: 'Для магазинов, кафе, ресторанов и отелей используют 家 (jiā).' },
  { numZh: '三', nounZh: '苹果', nounPinyin: 'píngguǒ', ru: 'три яблока', answer: '个', options: ['个', '杯', '本', '只'], fullZh: '三个苹果', fullPinyin: 'sān gè píngguǒ', tip: 'Округлые плоды и большинство общих предметов используют универсальное 个 (gè).' },
  { numZh: '两', nounZh: '绿茶', nounPinyin: 'lǜchá', ru: 'две чашки зелёного чая', answer: '杯', options: ['杯', '家', '条', '双'], fullZh: '两杯绿茶', fullPinyin: 'liǎng bēi lǜchá', tip: 'Напитки в чашках и стаканах всегда с 杯 (bēi). И не забываем 两 для «двух»!' },
  { numZh: '一', nounZh: '鱼', nounPinyin: 'yú', ru: 'одна рыба', answer: '条', options: ['条', '只', '张', '杯'], fullZh: '一条鱼', fullPinyin: 'yì tiáo yú', tip: 'Рыба (鱼) вытянутая и гибкая — для неё используют 条 (tiáo), а не 只.' },
  { numZh: '一', nounZh: '词典', nounPinyin: 'cídiǎn', ru: 'один словарь', answer: '本', options: ['本', '张', '件', '家'], fullZh: '一本词典', fullPinyin: 'yì běn cídiǎn', tip: 'Словарь — это книга в переплёте, поэтому 本 (běn).' },
  { numZh: '一', nounZh: '床', nounPinyin: 'chuáng', ru: 'одна кровать', answer: '张', options: ['张', '件', '条', '辆'], fullZh: '一张床', fullPinyin: 'yì zhāng chuáng', tip: 'Кровать, как и стол, имеет большую плоскую поверхность — 张 (zhāng).' },
  { numZh: '一', nounZh: '出租车', nounPinyin: 'chūzūchē', ru: 'одно такси', answer: '辆', options: ['辆', '家', '只', '条'], fullZh: '一辆出租车', fullPinyin: 'yí liàng chūzūchē', tip: 'Такси, автобусы, машины — всё на колёсах считается через 辆 (liàng).' },
  { numZh: '一', nounZh: '小鸟', nounPinyin: 'xiǎoniǎo', ru: 'одна птичка', answer: '只', options: ['只', '双', '件', '本'], fullZh: '一只小鸟', fullPinyin: 'yì zhī xiǎoniǎo', tip: 'Птички, кошки, собаки и зайцы — через 只 (zhī).' },
  { numZh: '一', nounZh: '书店', nounPinyin: 'shūdiàn', ru: 'один книжный магазин', answer: '家', options: ['家', '本', '张', '个'], fullZh: '一家书店', fullPinyin: 'yì jiā shūdiàn', tip: 'Книжный магазин — это заведение, поэтому 家 (jiā), а не 本.' },
  { numZh: '一', nounZh: '事', nounPinyin: 'shì', ru: 'одно дело / история', answer: '件', options: ['件', '个', '本', '条'], fullZh: '一件事', fullPinyin: 'yí jiàn shì', tip: 'Важно запомнить: «одно дело» — это 一件事 (yí jiàn shì), через 件!' },
  { numZh: '一', nounZh: '地图', nounPinyin: 'dìtú', ru: 'одна карта', answer: '张', options: ['张', '本', '条', '家'], fullZh: '一张地图', fullPinyin: 'yì zhāng dìtú', tip: 'Карта — плоский лист, значит 张 (zhāng).' },
];

const { speak } = useSpeech();

const showCheatSheet = ref(false);
const order = ref<number[]>(shuffleIndices(QUESTIONS.length));
const cursor = ref(0);
const picked = ref<string | null>(null);
const score = ref({ correct: 0, total: 0, streak: 0 });

function shuffleIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  return arr;
}

const current = computed(() => QUESTIONS[order.value[cursor.value % order.value.length]!]!);

const shuffledOptions = computed(() => {
  // Deterministic light shuffle based on cursor so options don't always start with answer
  const opts = [...current.value.options];
  const shift = (cursor.value * 3 + 1) % opts.length;
  return [...opts.slice(shift), ...opts.slice(0, shift)];
});

function choose(opt: string) {
  if (picked.value !== null) return;
  picked.value = opt;
  score.value.total += 1;
  if (opt === current.value.answer) {
    score.value.correct += 1;
    score.value.streak += 1;
  } else {
    score.value.streak = 0;
  }
  speak(current.value.fullZh, 'normal');
}

function nextQuestion() {
  picked.value = null;
  cursor.value += 1;
  if (cursor.value % order.value.length === 0) {
    order.value = shuffleIndices(QUESTIONS.length);
  }
}

function resetQuiz() {
  order.value = shuffleIndices(QUESTIONS.length);
  cursor.value = 0;
  picked.value = null;
  score.value = { correct: 0, total: 0, streak: 0 };
}
</script>

<template>
  <div class="space-y-5">
    <!-- Top bar -->
    <div class="flex flex-wrap items-center justify-between gap-2">
      <button
        type="button"
        class="chip"
        :class="showCheatSheet ? 'is-active' : ''"
        @click="showCheatSheet = !showCheatSheet"
      >
        {{ showCheatSheet ? 'Скрыть шпаргалку' : 'Шпаргалка: 10 счётных слов' }}
      </button>

      <div class="flex items-center gap-3 text-[13px] text-[var(--text-muted)] font-mono-num">
        <span>Серия: <strong class="text-[var(--text-primary)]">{{ score.streak }}</strong></span>
        <span v-if="score.total > 0">
          Верно: {{ score.correct }}/{{ score.total }}
        </span>
      </div>
    </div>

    <!-- Collapsible Cheat Sheet -->
    <section v-if="showCheatSheet" class="surface p-5 sm:p-6 space-y-3">
      <p class="text-[13px] text-[var(--text-secondary)]">
        В китайском между числом и предметом всегда ставится счётное слово (классификатор):
        <strong class="text-[var(--text-primary)]">число + счётное слово + предмет</strong>.
      </p>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div
          v-for="c in CLASSIFIERS"
          :key="c.zh"
          class="flex items-center justify-between gap-3 p-3 rounded-[var(--r-md)] bg-[var(--bg-page)] border border-[var(--border-subtle)]"
        >
          <div class="flex items-baseline gap-2.5 min-w-0">
            <span class="font-hanzi-serif text-[26px] leading-none text-[var(--text-primary)] shrink-0">
              {{ c.zh }}
            </span>
            <div class="min-w-0">
              <div class="text-[13px] font-medium">
                <ToneText :pinyin="c.pinyin" /> · <span class="font-hanzi text-[var(--text-primary)]">{{ c.example }}</span>
              </div>
              <p class="text-[12px] text-[var(--text-secondary)] truncate">{{ c.use }}</p>
            </div>
          </div>
          <AudioButton :text="c.example" compact />
        </div>
      </div>
    </section>

    <!-- Main Quiz Surface -->
    <section class="surface p-6 sm:p-8 space-y-6">
      <div class="flex items-center justify-between text-[13px] text-[var(--text-muted)]">
        <span>Выбери правильное счётное слово</span>
        <span class="font-mono-num">{{ (cursor % QUESTIONS.length) + 1 }} / {{ QUESTIONS.length }}</span>
      </div>

      <!-- Prompt -->
      <div class="text-center space-y-3 py-3">
        <div class="font-hanzi-serif text-[44px] sm:text-[54px] leading-tight text-[var(--text-primary)] flex items-center justify-center gap-2 flex-wrap">
          <span>{{ current.numZh }}</span>
          <span
            class="inline-flex items-center justify-center min-w-[58px] h-[58px] px-3 rounded-[var(--r-md)] border-2 transition-colors"
            :class="
              picked === null
                ? 'border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] text-[var(--text-muted)]'
                : picked === current.answer
                  ? 'border-[var(--sage)] bg-[var(--sage-soft)] text-[var(--sage)]'
                  : 'border-[var(--tone-1)] bg-[var(--seal-soft)] text-[var(--tone-1)]'
            "
          >
            {{ picked ?? '?' }}
          </span>
          <span>{{ current.nounZh }}</span>
        </div>

        <p class="text-[15px] text-[var(--text-secondary)]">
          {{ current.ru }}
          <span class="text-[var(--text-muted)]">· {{ current.nounPinyin }}</span>
        </p>
      </div>

      <!-- 4 Options -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          v-for="opt in shuffledOptions"
          :key="opt"
          type="button"
          :disabled="picked !== null"
          class="cozy-btn flex-col py-4 px-3 rounded-[var(--r-md)] border transition-colors"
          :class="
            picked === null
              ? 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--accent)]'
              : opt === current.answer
                ? 'bg-[var(--sage-soft)] border-[var(--sage)]'
                : picked === opt
                  ? 'bg-[var(--seal-soft)] border-[var(--tone-1)]'
                  : 'bg-[var(--bg-page)] border-[var(--border-subtle)] opacity-45'
          "
          @click="choose(opt)"
        >
          <span class="font-hanzi-serif text-[32px] leading-none text-[var(--text-primary)]">{{ opt }}</span>
          <span class="text-[12px] text-[var(--text-muted)] mt-1">
            {{ CLASSIFIERS.find((c) => c.zh === opt)?.pinyin ?? '' }}
          </span>
        </button>
      </div>

      <!-- Feedback -->
      <div
        v-if="picked !== null"
        class="border-l-2 pl-4 py-1 space-y-2"
        :class="picked === current.answer ? 'border-[var(--sage)]' : 'border-[var(--tone-1)]'"
      >
        <div class="flex items-center justify-between gap-2">
          <span
            class="text-[15px] font-semibold flex items-center gap-1.5"
            :class="picked === current.answer ? 'text-[var(--sage)]' : 'text-[var(--tone-1)]'"
          >
            <CheckCircle2 v-if="picked === current.answer" class="w-4 h-4" :stroke-width="1.8" />
            <XCircle v-else class="w-4 h-4" :stroke-width="1.8" />
            <span>{{ picked === current.answer ? 'Точно!' : `Правильно: ${current.fullZh}` }}</span>
          </span>

          <div class="flex items-center gap-1">
            <AudioButton :text="current.fullZh" compact />
            <AudioButton :text="current.fullZh" rate="slow" compact />
          </div>
        </div>

        <p class="text-[14px] font-medium">
          <ToneText :pinyin="current.fullPinyin" />
        </p>
        <p class="text-[14px] text-[var(--text-secondary)] leading-relaxed">
          {{ current.tip }}
        </p>
      </div>

      <!-- Footer actions -->
      <div class="flex items-center justify-between gap-2 pt-4 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          class="cozy-btn cozy-btn-soft h-10 px-3.5 text-[13px]"
          @click="resetQuiz"
        >
          <RotateCcw class="w-3.5 h-3.5" :stroke-width="1.65" />
          Сначала
        </button>

        <button
          v-if="picked !== null"
          type="button"
          class="cozy-btn cozy-btn-primary h-10 px-5 text-[14px]"
          @click="nextQuestion"
        >
          Дальше
          <ArrowRight class="w-4 h-4" :stroke-width="1.65" />
        </button>
      </div>
    </section>
  </div>
</template>
